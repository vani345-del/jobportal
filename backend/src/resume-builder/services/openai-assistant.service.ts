import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import OpenAI, { toFile } from 'openai';

@Injectable()
export class OpenAIAssistantService {
  private readonly logger = new Logger(OpenAIAssistantService.name);
  private readonly openai: OpenAI;
  private readonly model: string;

  constructor(private readonly configService: ConfigService) {
    const apiKey = this.configService.get('OPENAI_API_KEY');
    const baseURL = this.configService.get('OPENAI_BASE_URL');
    this.model = this.configService.get('OPENAI_MODEL') || 'gpt-4o';
    this.openai = new OpenAI({ apiKey, baseURL: baseURL || undefined });
  }

  async runAssistantTask(
    assistantName: string,
    assistantInstructions: string,
    promptText: string,
    pdfPath?: string | null,
    temperature: number = 0,
  ): Promise<any> {
    let cloudinaryImageUrl: string | null = null;
    let fileBuffer: Buffer | null = null;
    let openaiFileId: string | null = null;
    let assistantId: string | null = null;

    try {
      if (pdfPath && pdfPath.includes('cloudinary')) {
        cloudinaryImageUrl = pdfPath.replace(/\.pdf$/i, '.jpg');
        this.logger.log(`Included Cloudinary Image URL: ${cloudinaryImageUrl}`);
        try {
          const response = await fetch(pdfPath);
          if (response.ok) {
            const arrayBuffer = await response.arrayBuffer();
            fileBuffer = Buffer.from(arrayBuffer);
          }
        } catch (e: any) {
          this.logger.warn(`Failed to fetch PDF buffer from ${pdfPath}: ${e.message}`);
        }
      }

      if (fileBuffer) {
        const openaiFile = await this.openai.files.create({
          file: await toFile(fileBuffer, 'resume.pdf', { type: 'application/pdf' }),
          purpose: 'assistants',
        });
        openaiFileId = openaiFile.id;
        this.logger.log(`Uploaded PDF to OpenAI: ${openaiFileId}`);
      }

      const assistant = await this.openai.beta.assistants.create({
        name: assistantName,
        instructions: assistantInstructions,
        model: this.model,
        tools: [{ type: 'file_search' }],
        temperature,
      });
      assistantId = assistant.id;
      this.logger.log(`Created Assistant: ${assistant.id}`);

      const contentArr: any[] = [{ type: 'text', text: promptText }];
      if (cloudinaryImageUrl) {
        contentArr.push({ type: 'image_url', image_url: { url: cloudinaryImageUrl } });
      }

      const attachments: any[] = [];
      if (openaiFileId) {
        attachments.push({
          file_id: openaiFileId,
          tools: [{ type: 'file_search' }],
        });
      }

      const thread = await this.openai.beta.threads.create({
        messages: [
          {
            role: 'user',
            content: contentArr,
            attachments: attachments.length > 0 ? attachments : undefined,
          },
        ],
      });
      this.logger.log(`Created Thread: ${thread.id}`);

      const runResponse = await this.openai.beta.threads.runs.createAndPoll(
        thread.id,
        {
          assistant_id: assistant.id,
          response_format: { type: 'json_object' },
        },
        { pollIntervalMs: 2000 },
      );

      let responseText = '';
      if (runResponse.status === 'completed') {
        const messages = await this.openai.beta.threads.messages.list(thread.id);
        const lastMessage = messages.data.find((m: any) => m.role === 'assistant');
        if (lastMessage && lastMessage.content[0].type === 'text') {
          responseText = lastMessage.content[0].text.value;
        }
      } else {
        throw new Error(`Assistant run failed with status: ${runResponse.status}`);
      }

      if (!responseText) {
        throw new Error('AI returned empty response');
      }

      responseText = responseText.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '');

      return JSON.parse(responseText);

    } finally {
      // Cleanup
      try {
        if (openaiFileId) await this.openai.files.del(openaiFileId);
        if (assistantId) await this.openai.beta.assistants.del(assistantId);
      } catch (e: any) {
        this.logger.error(`Failed to cleanup OpenAI resources: ${e.message}`);
      }
    }
  }
}
