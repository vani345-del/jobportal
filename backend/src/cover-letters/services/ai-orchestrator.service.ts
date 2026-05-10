import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import OpenAI from 'openai';

interface ResumeData {
    headline?: string;
    about?: string;
    experiences?: any[];
    projects?: any[];
    educations?: any[];
    skills?: any[];
    parsed_text?: string;
}

interface Placeholder {
    name: string;
    label: string;
    type: string;
}

@Injectable()
export class AiOrchestratorService {
    private readonly logger = new Logger(AiOrchestratorService.name);
    private openai: OpenAI;
    private readonly model: string;

    constructor(private configService: ConfigService) {
        const apiKey = this.configService.get('OPENAI_API_KEY');
        const baseURL = this.configService.get('OPENAI_BASE_URL');
        this.model = this.configService.get('OPENAI_MODEL') || 'gpt-4';

        // Debug logging
        this.logger.log(`OPENAI_API_KEY exists: ${!!apiKey}`);
        this.logger.log(`OPENAI_API_KEY length: ${apiKey?.length || 0}`);
        this.logger.log(`OPENAI_API_KEY first 10 chars: ${apiKey?.substring(0, 10) || 'undefined'}`);

        if (!apiKey) {
            this.logger.error('OPENAI_API_KEY is missing or empty!');
            this.logger.error('Available env vars:', Object.keys(process.env).filter(k => k.includes('OPENAI')));
        }

        this.openai = new OpenAI({
            apiKey,
            baseURL: baseURL || undefined,
        });

        this.logger.log(`OpenAI configured with model: ${this.model}`);
    }

    async generateContent(
        resumeData: ResumeData,
        jobTitle: string,
        companyName: string,
        jobDescription: string,
        placeholders: Placeholder[],
        retryCount = 0,
    ): Promise<Record<string, string>> {
        const MAX_RETRIES = 2;

        try {
            this.logger.log(`Generating cover letter content for ${jobTitle} at ${companyName} (attempt ${retryCount + 1})`);

            const prompt = this.buildPrompt(
                resumeData,
                jobTitle,
                companyName,
                jobDescription,
                placeholders,
            );

            // Build API parameters based on model capabilities
            const apiParams: any = {
                model: this.model,
                messages: [
                    {
                        role: 'system',
                        content: 'You are an elite professional cover letter writer. Your goal is to write a compelling, specific, and authentic cover letter that directly references the job description and the candidate\'s actual experience. Rules: (1) Do NOT use cliché phrases like "I am a passionate team player", "I thrive in fast-paced environments", "I am excited to leverage my skills", "I would be a great fit" or any similar hollow filler. (2) No more than 2 sentences across the entire letter may start with "I". (3) Every paragraph must reference something specific from the job description or the candidate\'s actual resume — no generic content. (4) Do not fabricate experiences or achievements not in the resume. (5) Return ONLY a valid JSON object with no markdown formatting.',
                    },
                    {
                        role: 'user',
                        content: prompt,
                    },
                ],
            };

            // Use max_completion_tokens (supported by all current OpenAI models)
            // Reasoning models (o1, o3, o4-mini, etc.) and the GPT-5 family
            // (gpt-5, gpt-5-mini, gpt-5-nano, ...) only support temperature=1 (default).
            const modelLower = (this.model || '').toLowerCase();
            const isFixedTemperatureModel =
                /^o\d/i.test(this.model) || modelLower.startsWith('gpt-5');
            if (!isFixedTemperatureModel) {
                apiParams.temperature = 0.7;
            }
            apiParams.max_completion_tokens = 4000;

            this.logger.log(`API params: model=${this.model}, token_limit=${apiParams.max_completion_tokens || apiParams.max_tokens}`);

            // Call OpenAI API with timeout
            const completion = await Promise.race([
                this.openai.chat.completions.create(apiParams),
                new Promise<never>((_, reject) =>
                    setTimeout(() => reject(new Error('AI generation timeout (90s)')), 90000)
                ),
            ]);

            // Detailed logging
            const choice = completion.choices[0];
            const finishReason = choice?.finish_reason;
            const responseText = choice?.message?.content;
            const contentLength = responseText ? responseText.length : 0;

            this.logger.log(`AI Response: finish_reason=${finishReason}, content_length=${contentLength}, usage=${JSON.stringify(completion.usage || {})}`);

            if (!responseText || contentLength === 0) {
                this.logger.error(`Empty response from AI. finish_reason=${finishReason}. Returning fallback content.`);
                // Instead of retrying endlessly on empty response, return fallback
                return this.generateFallbackContent(jobTitle, companyName, resumeData);
            }

            if (finishReason === 'length') {
                this.logger.warn(`Response truncated (finish_reason=length). Attempting to parse partial content...`);
            }

            // Parse AI response
            const generatedContent = this.parseAIResponse(responseText, placeholders);

            this.logger.log('Successfully generated cover letter content');
            return generatedContent;
        } catch (error) {
            this.logger.error(`AI generation error (attempt ${retryCount + 1}): ${error.message}`);

            // Retry only for transient errors, up to MAX_RETRIES
            if (retryCount < MAX_RETRIES) {
                this.logger.log(`Retrying AI generation... (attempt ${retryCount + 2} of ${MAX_RETRIES + 1})`);
                await new Promise(resolve => setTimeout(resolve, 1000 * (retryCount + 1))); // Exponential backoff
                return this.generateContent(resumeData, jobTitle, companyName, jobDescription, placeholders, retryCount + 1);
            }

            // All retries exhausted — return fallback content instead of throwing
            this.logger.warn('All retries exhausted. Returning fallback cover letter content.');
            return this.generateFallbackContent(jobTitle, companyName, resumeData);
        }
    }

    private generateFallbackContent(
        jobTitle: string,
        companyName: string,
        resumeData: ResumeData,
    ): Record<string, string> {
        this.logger.log('Generating fallback cover letter content locally');

        const skills = resumeData.skills?.map((s: any) => s.skill_name || s.name).filter(Boolean).join(', ') || 'relevant technical skills';
        // For uploaded resumes, headline may be the filename — use jobTitle as fallback
        const headline = (resumeData.headline && !resumeData.headline.match(/\.(pdf|docx|doc)$/i))
            ? resumeData.headline
            : jobTitle;

        return {
            opening_paragraph: `I am writing to express my strong interest in the ${jobTitle} position at ${companyName}. With my background as a ${headline}, I am confident that my skills and experience make me an excellent fit for this role. I am excited about the opportunity to contribute to your team and bring value to your organization.`,
            body_paragraph_1: `Throughout my career, I have developed strong expertise in ${skills}. My experience has equipped me with the technical knowledge and problem-solving abilities needed to excel in this role. I am passionate about delivering high-quality work and continuously improving my craft.`,
            body_paragraph_2: `I am drawn to ${companyName} because of its reputation for innovation and excellence. I am confident that my skills and dedication would allow me to make meaningful contributions to your team. I am eager to bring my experience to bear on the challenges and opportunities that this role presents.`,
            closing_paragraph: `I would welcome the opportunity to discuss how my background and skills align with the needs of your team at ${companyName}. Thank you for considering my application for the ${jobTitle} position. I look forward to the possibility of contributing to your organization's continued success.`,
        };
    }

    private buildPrompt(
        resumeData: ResumeData,
        jobTitle: string,
        companyName: string,
        jobDescription: string,
        placeholders: Placeholder[],
    ): string {
        // Format resume data
        let resumeText = '';

        if (resumeData.parsed_text) {
            // For uploaded resumes - truncate to avoid exceeding token limits
            resumeText = resumeData.parsed_text.slice(0, 3000);
        } else {
            // For builder resumes
            if (resumeData.headline && !resumeData.headline.match(/\.(pdf|docx|doc)$/i)) {
                resumeText += `Headline: ${resumeData.headline}\n`;
            }

            if (resumeData.about) {
                resumeText += `About: ${resumeData.about}\n`;
            }

            if (resumeData.experiences && resumeData.experiences.length > 0) {
                resumeText += 'Experience:\n';
                resumeData.experiences.slice(0, 3).forEach((exp: any) => {
                    resumeText += `- ${exp.job_title} at ${exp.company_name}\n`;
                    if (exp.description) {
                        resumeText += `  ${exp.description.slice(0, 200)}\n`;
                    }
                });
            }

            if (resumeData.skills && resumeData.skills.length > 0) {
                resumeText += 'Skills: ';
                resumeText += resumeData.skills.map((s: any) => s.skill_name || s.name).join(', ');
                resumeText += '\n';
            }

            if (resumeData.educations && resumeData.educations.length > 0) {
                resumeText += 'Education:\n';
                resumeData.educations.forEach((edu: any) => {
                    resumeText += `- ${edu.degree} in ${edu.field_of_study} from ${edu.institution}\n`;
                });
            }
        }

        // Shorter, more focused prompt to reduce token usage
        const prompt = `Write a highly specific and authentic cover letter for ${jobTitle} at ${companyName}.

RESUME:
${resumeText}

JOB DESCRIPTION:
${jobDescription.slice(0, 2000)}

Return ONLY a valid JSON object (no markdown, no code blocks) with these keys:
- opening_paragraph (3-4 sentences: state the specific role and company by name, mention 1-2 specific things about the company or role that genuinely interest the candidate based on the JD)
- body_paragraph_1 (3-4 sentences: connect the candidate's most relevant experience to specific requirements mentioned in the JD; use concrete role titles and company names from resume)
- body_paragraph_2 (3-4 sentences: highlight a specific achievement from the resume that demonstrates value for this role; if the resume has metrics, use them; if not, describe a specific outcome)
- closing_paragraph (2-3 sentences: clear call to action, reference the company name)

Do NOT use: "I am passionate", "team player", "fast-paced", "leverage", "synergy", or other hollow filler. Do NOT use placeholders like [Name] or [Company]. Be specific and direct.`;

        return prompt;
    }

    private parseAIResponse(
        response: string,
        placeholders: Placeholder[],
    ): Record<string, string> {
        try {
            // Clean response - remove markdown code blocks if present
            let cleanResponse = response.trim();
            cleanResponse = cleanResponse.replace(/```json\s*/gi, '').replace(/```\s*/g, '');

            // Try to extract JSON from the response
            const jsonMatch = cleanResponse.match(/\{[\s\S]*\}/);

            if (!jsonMatch) {
                throw new Error('No JSON found in AI response');
            }

            const parsed = JSON.parse(jsonMatch[0]);

            // Validate all required fields are present
            const requiredFields = ['opening_paragraph', 'body_paragraph_1', 'body_paragraph_2', 'closing_paragraph'];

            for (const field of requiredFields) {
                if (!parsed[field]) {
                    throw new Error(`Missing required field: ${field}`);
                }
            }

            return parsed;
        } catch (error) {
            this.logger.error(`Failed to parse AI response: ${error.message}`);
            this.logger.debug(`Raw AI response (first 500 chars): ${response.substring(0, 500)}`);

            // Return fallback content
            return {
                opening_paragraph: 'I am writing to express my strong interest in the position. With my background and skills, I am confident I would be a valuable addition to your team.',
                body_paragraph_1: 'My experience aligns well with the requirements outlined in the job description. I have developed strong skills that would enable me to contribute effectively to your organization.',
                body_paragraph_2: 'Throughout my career, I have consistently delivered results and demonstrated my ability to adapt to new challenges. I am excited about the opportunity to bring my expertise to your company.',
                closing_paragraph: 'I would welcome the opportunity to discuss how my background and skills would benefit your team. Thank you for considering my application, and I look forward to hearing from you.',
            };
        }
    }
}
