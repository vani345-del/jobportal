import { Injectable, Logger, HttpException, HttpStatus } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import OpenAI from 'openai';
import { Resume } from '../profile/entities/resume.entity';
import { ResumeParserService } from '../cover-letters/services/resume-parser.service';
import { ResumeBuilderService } from '../resume-builder/services/resume-builder.service';
import { UsersService } from '../users/users.service';
import type { Multer } from 'multer';

/**
 * Structured resume data returned by AI extraction.
 * All fields mirror the UpdateResumeDto shape so they can be
 * forwarded directly to ResumeBuilderService.updateResume().
 */
interface ExtractedResumeData {
  headline?: string;
  about?: string;
  personal_info?: {
    first_name?: string;
    last_name?: string;
    headline?: string;
    phone?: string;
    email?: string;
    linkedin?: string;
    github?: string;
    website?: string;
    address?: string;
  };
  experiences?: Array<{
    company?: string;
    role?: string;
    start_date?: string;
    end_date?: string;
    is_current?: boolean;
    description?: string;
  }>;
  educations?: Array<{
    institution?: string;
    degree?: string;
    field_of_study?: string;
    start_date?: string;
    end_date?: string;
    gpa?: string;
    location?: string;
    description?: string;
  }>;
  skills?: Array<{
    name: string;
    category?: string;
  }>;
  projects?: Array<{
    name?: string;
    description?: string;
    start_date?: string;
    end_date?: string;
    url?: string;
  }>;
  certifications?: Array<{
    name?: string;
    issuer?: string;
    issue_date?: string;
    expiry_date?: string;
  }>;
  publications?: Array<{
    title?: string;
    publisher?: string;
    publication_date?: string;
    url?: string;
    description?: string;
  }>;
}

@Injectable()
export class ResumeImportService {
  private readonly logger = new Logger(ResumeImportService.name);
  private openai: OpenAI;
  private readonly model: string;

  constructor(
    private configService: ConfigService,
    @InjectRepository(Resume)
    private resumeRepo: Repository<Resume>,
    private resumeParserService: ResumeParserService,
    private resumeBuilderService: ResumeBuilderService,
    private usersService: UsersService,
  ) {
    const apiKey = this.configService.get('OPENAI_API_KEY');
    const baseURL = this.configService.get('OPENAI_BASE_URL');
    this.model = this.configService.get('OPENAI_MODEL') || 'gpt-4';

    this.openai = new OpenAI({
      apiKey,
      baseURL: baseURL || undefined,
    });

    this.logger.log(
      `ResumeImportService initialized with model: ${this.model}`,
    );
  }

  /**
   * Import a resume during onboarding.
   *
   * Flow:
   * 1. Parse the uploaded file (text extraction + Cloudinary upload)
   * 2. Send parsed text to OpenAI for PURE extraction (no optimization)
   * 3. Find the user's system_placeholder resume
   * 4. Update that resume with all extracted data
   *
   * @returns The updated resume ID
   */
  async importOnboardingResume(
    userId: number,
    file: Multer.File,
  ): Promise<{ resumeId: number }> {
    this.logger.log(
      `[importOnboardingResume] Starting for user ${userId}, file: ${file.originalname}`,
    );

    // ── Step 1: Parse the resume file ──────────────────────────────────────
    const parsedData = await this.resumeParserService.parseResume(file);

    // If Cloudinary upload failed, surface as 500
    if (
      parsedData.parsingFailed &&
      parsedData.errorMessage?.toLowerCase().includes('cloudinary')
    ) {
      throw new HttpException(
        {
          success: false,
          message: 'Failed to store resume file. Please try again.',
          error: parsedData.errorMessage,
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }

    // If text extraction failed (scanned PDF, corrupted, etc.)
    if (parsedData.parsingFailed) {
      this.logger.warn(
        `[importOnboardingResume] Text extraction failed for user ${userId}: ${parsedData.errorMessage}`,
      );
      throw new HttpException(
        {
          success: false,
          code: 'RESUME_TEXT_UNREADABLE',
          message:
            "We couldn't read any text from this file. " +
            'This usually happens with scanned or image-only PDFs. ' +
            'Please upload a PDF or DOCX where text can be selected and copied.',
        },
        HttpStatus.BAD_REQUEST,
      );
    }

    // ── Step 2: Find the system placeholder resume ─────────────────────────
    const placeholderResume = await this.resumeRepo.findOne({
      where: {
        user_id: userId,
        resume_origin: 'system_placeholder',
      },
      order: { created_on: 'ASC' },
    });

    if (!placeholderResume) {
      this.logger.error(
        `[importOnboardingResume] No system_placeholder resume found for user ${userId}`,
      );
      throw new HttpException(
        {
          success: false,
          message: 'No default resume found. Please contact support.',
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }

    this.logger.log(
      `[importOnboardingResume] Found placeholder resume ${placeholderResume.id} for user ${userId}`,
    );

    // ── Step 3: Call OpenAI using Files API directly ────────────────────────────
    const extractedData = await this.extractResumeWithAIAssistant(
      file.buffer,
      file.originalname
    );

    // ── Step 4: Build UpdateResumeDto and update the placeholder ──────────
    const updateDto = this.buildUpdateDto(extractedData);

    this.logger.log(
      `[importOnboardingResume] Updating placeholder resume ${placeholderResume.id} with extracted data`,
    );

    await this.resumeBuilderService.updateResume(
      userId,
      Number(placeholderResume.id),
      updateDto,
    );

    // ── Step 5: Update file metadata fields not in UpdateResumeDto ────────
    await this.resumeRepo.update(
      { id: placeholderResume.id },
      {
        pdf_path: parsedData.fileUrl,
        parsed_text: parsedData.parsedText,
        file_name: parsedData.fileName,
        is_manual: true,
        is_default: true,
        completeness_percent: 100,
        status: 'saved',
        parsing_failed: false,
        // resume_origin stays 'system_placeholder' — intentional
      },
    );

    // ── Step 6: Update cp.users profile with extracted data ──────────────
    try {
      const user = await this.usersService.findById(userId);
      if (user && user.clerk_user_id) {
        const firstExp = updateDto.experiences?.[0];
        await this.usersService.updateProfile(user.clerk_user_id, {
          first_name: updateDto.personal_info?.first_name || user.first_name,
          last_name: updateDto.personal_info?.last_name || user.last_name,
          current_position: firstExp?.role || updateDto.headline || user.current_position,
          current_company: firstExp?.company || user.current_company,
          about: updateDto.about || user.about,
          city: updateDto.personal_info?.address || user.city,
          contact_number: updateDto.personal_info?.phone || user.contact_number,
          linkedin_url: updateDto.personal_info?.linkedin || user.linkedin_url,
          github_url: updateDto.personal_info?.github || user.github_url,
          website_url: updateDto.personal_info?.website || user.website_url,
          university: (updateDto.educations && updateDto.educations.length > 0) ? updateDto.educations[0].institution || user.university : user.university,
        });
        this.logger.log(`[importOnboardingResume] Updated user profile for ${userId} with extracted resume data`);
      }
    } catch (err) {
      this.logger.error(`[importOnboardingResume] Failed to update user profile: ${err.message}`);
    }

    this.logger.log(
      `[importOnboardingResume] Successfully imported resume for user ${userId}, resume ${placeholderResume.id}`,
    );

    return { resumeId: Number(placeholderResume.id) };
  }

  /**
   * Send parsed resume text to OpenAI for PURE data extraction.
   * The AI must NOT optimize, rewrite, summarize, or modify any content.
   * It must extract exactly what the user wrote.
   */
  private async extractResumeWithAI(
    parsedText: string,
    fileUrl?: string,
    numPages?: number,
  ): Promise<ExtractedResumeData> {
    this.logger.log(
      `[extractResumeWithAI] Sending ${parsedText.length} chars to AI`,
    );

    const systemPrompt = `You are a resume data extractor. Extract structured information from resume text EXACTLY as written. Return ONLY valid JSON — no markdown, no code blocks, no commentary.

── INPUT ──────────────────────────────────────────
You will receive both raw extracted text AND visual images of the resume. ALWAYS treat the images as the authoritative source for layout (columns, sidebars, reading order). The raw text may be garbled or interleaved across columns.

── EXTRACTION RULES ───────────────────────────────
1. EXACT COPY — Do not modify, rewrite, optimize, summarize, or infer any content. Copy all text verbatim.
2. NO ADDITIONS — Do not invent or assume content not present in the resume.
3. NO OMISSIONS — Extract everything present, including minor details.
4. BULLET PRESERVATION — Join all bullet points in a field with \\n. Preserve original wording exactly.
5. EMPTY SECTIONS — Return [] for any array field with no data. Return "" for absent string fields. Never return null for arrays.

── DATE FORMATTING ────────────────────────────────
- Full date → ISO: "March 2023" → "2023-03-01"
- Month + year only → use 01 for day: "Jan 2023" → "2023-01-01"
- Year only → "2023" → "2023-01-01"
- "Present" / "Current" / "Now" → end_date: null, is_current: true
- Unknown start date → start_date: null

── SKILLS RULES ───────────────────────────────────
- Every skill is a SEPARATE object. Never combine with commas or slashes.
  ✓ "Python, Java, C++" → three entries: {"name":"Python"}, {"name":"Java"}, {"name":"C++"}
  ✗ {"name":"Python, Java, C++"}
- Grouped skills (e.g. "Languages: Python, Java") → use the group as "category".
- Ungrouped skills → category: ""
- Skill name must be ≤ 80 characters. Abbreviate if longer.
- Deduplicate: if the same skill appears in multiple sections, include it once.

── OUTPUT SCHEMA ──────────────────────────────────
{
  "headline": "Job title or role from resume header. Empty string if absent.",
  "about": "Summary / profile / objective section, verbatim. Empty string if absent.",
  "personal_info": {
    "first_name": "",
    "last_name": "",
    "email": "",
    "phone": "",
    "address": "City, State or full address as written. Empty string if absent.",
    "linkedin": "Full URL including https://. Empty string if absent.",
    "github": "Full URL including https://. Empty string if absent.",
    "website": "Full URL including https://. Empty string if absent."
  },
  "experiences": [
    {
      "company": "",
      "role": "",
      "start_date": "YYYY-MM-DD or null",
      "end_date": "YYYY-MM-DD or null",
      "is_current": false,
      "description": "All bullet points joined by \\n, verbatim."
    }
  ],
  "educations": [
    {
      "institution": "",
      "degree": "e.g. Bachelor of Science",
      "field_of_study": "",
      "start_date": "YYYY-MM-DD or null",
      "end_date": "YYYY-MM-DD or null",
      "gpa": "As string, e.g. '3.8/4.0'. null if absent.",
      "location": "",
      "description": "Honors, activities, or extra detail. Empty string if absent."
    }
  ],
  "skills": [
    { "name": "One skill only", "category": "Group name or empty string" }
  ],
  "projects": [
    {
      "name": "",
      "description": "All bullet points joined by \\n.",
      "start_date": "YYYY-MM-DD or null",
      "end_date": "YYYY-MM-DD or null",
      "url": "Full URL or empty string"
    }
  ],
  "certifications": [
    {
      "name": "",
      "issuer": "",
      "issue_date": "YYYY-MM-DD or null",
      "expiry_date": "YYYY-MM-DD or null"
    }
  ],
  "publications": [
    {
      "title": "",
      "publisher": "",
      "publication_date": "YYYY-MM-DD or null",
      "url": "Full URL or empty string",
      "description": ""
    }
  ]
}

── FINAL CHECK (run before outputting) ────────────
□ Is every skill a separate object (no comma-lists)?
□ Are all dates in YYYY-MM-DD or null?
□ Are all bullet points joined with \\n?
□ Is the output pure JSON with no wrapping text?
□ Did I copy all content verbatim without edits?
□ Are absent array fields [] and absent string fields ""?`;


    let userMessageContent: any[] = [
      {
        type: 'text',
        text: `Extract all structured data from this resume text. Return ONLY the JSON object, nothing else.\n\n---\n${parsedText}\n---`,
      },
    ];

    if (fileUrl && numPages && numPages > 0 && fileUrl.includes('/upload/')) {
      const imageUrls: string[] = [];
      for (let i = 1; i <= numPages; i++) {
        // Limit to max 5 pages to avoid massive token costs/limits
        if (i > 5) break;
        const imageUrl = fileUrl.replace(
          '/upload/',
          `/upload/f_jpg,pg_${i},dn_300,w_1500,q_auto:best/`
        );
        imageUrls.push(imageUrl);
        userMessageContent.push({
          type: 'image_url',
          image_url: {
            url: imageUrl,
            detail: 'high',
          },
        });
      }
      this.logger.log(`[extractResumeWithAI] ✅ Vision mode: Sending ${imageUrls.length} page image(s) to AI`);
      imageUrls.forEach((url, idx) => {
        this.logger.log(`[extractResumeWithAI] 📄 Page ${idx + 1} image URL: ${url}`);
      });
    } else {
      this.logger.warn(`[extractResumeWithAI] ⚠️ Text-only mode: No Cloudinary image URL available (fileUrl=${fileUrl || 'empty'}, numPages=${numPages || 0})`);
    }

    try {
      // Build API parameters matching the project's existing pattern
      const modelLower = (this.model || '').toLowerCase();
      const isFixedTemperatureModel =
        /^o\d/i.test(this.model) || modelLower.startsWith('gpt-5');

      const apiParams: any = {
        model: this.model,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userMessageContent },
        ],
        max_completion_tokens: 8000,
      };

      // Use temperature 0 for deterministic extraction (when model supports it)
      if (!isFixedTemperatureModel) {
        apiParams.temperature = 0;
      }

      const completion = await Promise.race([
        this.openai.chat.completions.create(apiParams),
        new Promise<never>((_, reject) =>
          setTimeout(
            () => reject(new Error('AI extraction timeout (90s)')),
            90000,
          ),
        ),
      ]);

      const responseText = completion.choices[0]?.message?.content;

      if (!responseText) {
        this.logger.error('[extractResumeWithAI] Empty response from AI');
        throw new Error('Empty response from AI');
      }

      this.logger.log(
        `[extractResumeWithAI] Got response: ${responseText.length} chars, finish_reason=${completion.choices[0]?.finish_reason}`,
      );

      return this.parseAIExtractionResponse(responseText);
    } catch (error) {
      this.logger.error(
        `[extractResumeWithAI] AI extraction failed: ${error.message}`,
      );
      throw new HttpException(
        {
          success: false,
          message:
            'Failed to analyze your resume. Please try again.',
          error: error.message,
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  /**
   * Send the raw PDF file directly to OpenAI using the Assistants API.
   * This is the new workflow requested by the user.
   */
  private async extractResumeWithAIAssistant(
    fileBuffer: Buffer,
    fileName: string,
  ): Promise<ExtractedResumeData> {
    this.logger.log(`[extractResumeWithAIAssistant] Uploading ${fileName} to OpenAI Files API`);
    
    // Import toFile from openai
    const { toFile } = require('openai');

    const systemPrompt = `You are a resume data extractor. Extract structured information from the provided resume document EXACTLY as written. Return ONLY valid JSON — no markdown, no code blocks, no commentary.

── INPUT ──────────────────────────────────────────
You will receive a resume document. Analyze the entire document carefully.

── EXTRACTION RULES ───────────────────────────────
1. EXACT COPY — Do not modify, rewrite, optimize, summarize, or infer any content. Copy all text verbatim.
2. NO ADDITIONS — Do not invent or assume content not present in the resume.
3. NO OMISSIONS — Extract everything present, including minor details (responsibilities, skills, projects, etc.).
4. BULLET PRESERVATION — If the original resume uses bullet points, you MUST include the literal bullet character (e.g., "• ") at the start of each extracted line. Join all bullet points in a field with \\n.
5. EMPTY SECTIONS — Return [] for any array field with no data. Return "" for absent string fields. Never return null for arrays.
6. HYPERLINKS — If a word like "LinkedIn", "GitHub", or "Portfolio" has an underlying hyperlink (href) embedded in the PDF, you MUST extract that underlying URL.

── DATE FORMATTING ────────────────────────────────
- Full date → ISO: "March 2023" → "2023-03-01"
- Month + year only → use 01 for day: "Jan 2023" → "2023-01-01"
- Year only → "2023" → "2023-01-02"
- "Present" / "Current" / "Now" → end_date: null, is_current: true
- Unknown start date → start_date: null

── SKILLS RULES ───────────────────────────────────
- Every skill is a SEPARATE object. Never combine with commas or slashes.
- Grouped skills (e.g. "Languages: Python, Java") → use the group as "category".
- Ungrouped skills → category: ""
- Skill name must be ≤ 80 characters. Abbreviate if longer.
- Deduplicate: if the same skill appears in multiple sections, include it once.

── OUTPUT SCHEMA ──────────────────────────────────
{
  "headline": "Job title or role from resume header. Empty string if absent.",
  "about": "Summary / profile / objective section, verbatim. Empty string if absent.",
  "personal_info": {
    "first_name": "",
    "last_name": "",
    "email": "",
    "phone": "",
    "address": "City, State or full address as written. Empty string if absent.",
    "linkedin": "Full URL including https://. Empty string if absent.",
    "github": "Full URL including https://. Empty string if absent.",
    "website": "Full URL including https://. Empty string if absent."
  },
  "experiences": [
    {
      "company": "",
      "role": "",
      "start_date": "YYYY-MM-DD or null",
      "end_date": "YYYY-MM-DD or null",
      "is_current": false,
      "description": "All bullet points joined by \\n, verbatim."
    }
  ],
  "educations": [
    {
      "institution": "",
      "degree": "e.g. Bachelor of Science",
      "field_of_study": "",
      "start_date": "YYYY-MM-DD or null",
      "end_date": "YYYY-MM-DD or null",
      "gpa": "As string, e.g. '3.8/4.0'. null if absent.",
      "location": "",
      "description": "Honors, activities, or extra detail. Empty string if absent."
    }
  ],
  "skills": [
    { "name": "One skill only", "category": "Group name or empty string" }
  ],
  "projects": [
    {
      "name": "",
      "description": "All bullet points joined by \\n.",
      "start_date": "YYYY-MM-DD or null",
      "end_date": "YYYY-MM-DD or null",
      "url": "Full URL or empty string"
    }
  ],
  "certifications": [
    {
      "name": "",
      "issuer": "",
      "issue_date": "YYYY-MM-DD or null",
      "expiry_date": "YYYY-MM-DD or null"
    }
  ],
  "publications": [
    {
      "title": "",
      "publisher": "",
      "publication_date": "YYYY-MM-DD or null",
      "url": "Full URL or empty string",
      "description": ""
    }
  ]
}

── FINAL CHECK (run before outputting) ────────────
□ Is every skill a separate object (no comma-lists)?
□ Are all dates in YYYY-MM-DD or null?
□ Are all bullet points joined with \\n?
□ Is the output pure JSON with no wrapping text?
□ Did I copy all content verbatim without edits?
□ Are absent array fields [] and absent string fields ""?`;

    let openaiFile;
    let assistant;
    let thread;

    try {
      // 1. Upload the PDF file
      const fileToUpload = await toFile(fileBuffer, fileName, { type: 'application/pdf' });
      openaiFile = await this.openai.files.create({
        file: fileToUpload,
        purpose: 'assistants',
      });
      this.logger.log(`[extractResumeWithAIAssistant] File uploaded successfully. File ID: ${openaiFile.id}`);

      // 2. Create the Assistant
      assistant = await this.openai.beta.assistants.create({
        name: "Resume Data Extractor",
        instructions: systemPrompt,
        model: this.model,
        tools: [{ type: "file_search" }],
      });
      this.logger.log(`[extractResumeWithAIAssistant] Assistant created. Assistant ID: ${assistant.id}`);

      // 3. Create the Thread with the file attachment
      thread = await this.openai.beta.threads.create({
        messages: [
          {
            role: "user",
            content: "Please extract the structured resume data from the attached PDF document and return it as a JSON object based on your instructions.",
            attachments: [
              {
                file_id: openaiFile.id,
                tools: [{ type: "file_search" }]
              }
            ]
          }
        ]
      });
      this.logger.log(`[extractResumeWithAIAssistant] Thread created. Thread ID: ${thread.id}`);

      // 4. Run the thread and poll for completion
      this.logger.log(`[extractResumeWithAIAssistant] Starting run and polling...`);
      let run = await this.openai.beta.threads.runs.createAndPoll(
        thread.id,
        { assistant_id: assistant.id },
        { pollIntervalMs: 2000 }
      );

      if (run.status === 'completed') {
        const messages = await this.openai.beta.threads.messages.list(thread.id);
        const lastMessage = messages.data.find(m => m.role === 'assistant');
        
        if (!lastMessage || lastMessage.content[0].type !== 'text') {
          throw new Error('Assistant did not return a valid text response.');
        }

        const responseText = lastMessage.content[0].text.value;
        this.logger.log(`[extractResumeWithAIAssistant] Extraction complete. Got response: ${responseText.length} chars`);
        return this.parseAIExtractionResponse(responseText);
      } else {
        throw new Error(`Assistant run failed with status: ${run.status}`);
      }
    } catch (error) {
      this.logger.error(`[extractResumeWithAIAssistant] File extraction failed: ${error.message}`);
      throw new HttpException(
        {
          success: false,
          message: 'Failed to analyze your resume using the File API. Please try again.',
          error: error.message,
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    } finally {
      // 5. Clean up temporary OpenAI resources
      try {
        if (openaiFile?.id) {
          await this.openai.files.del(openaiFile.id);
          this.logger.log(`[extractResumeWithAIAssistant] Cleaned up file ${openaiFile.id}`);
        }
        if (assistant?.id) {
          await this.openai.beta.assistants.del(assistant.id);
          this.logger.log(`[extractResumeWithAIAssistant] Cleaned up assistant ${assistant.id}`);
        }
      } catch (cleanupError) {
        this.logger.error(`[extractResumeWithAIAssistant] Cleanup failed: ${cleanupError.message}`);
      }
    }
  }

  /**
   * Parse the AI JSON response, handling markdown fences and validation.
   */
  private parseAIExtractionResponse(responseText: string): ExtractedResumeData {
    let cleanResponse = responseText.trim();
    // Strip markdown code fences if present
    cleanResponse = cleanResponse
      .replace(/```json\s*/gi, '')
      .replace(/```\s*/g, '');

    const jsonMatch = cleanResponse.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      throw new Error('No JSON found in AI response');
    }

    const parsed = JSON.parse(jsonMatch[0]);

    // Validate required top-level fields exist (default to empty if missing)
    const result: ExtractedResumeData = {
      headline: parsed.headline || '',
      about: parsed.about || '',
      personal_info: parsed.personal_info || {},
      experiences: Array.isArray(parsed.experiences) ? parsed.experiences : [],
      educations: Array.isArray(parsed.educations) ? parsed.educations : [],
      skills: Array.isArray(parsed.skills) ? parsed.skills : [],
      projects: Array.isArray(parsed.projects) ? parsed.projects : [],
      certifications: Array.isArray(parsed.certifications)
        ? parsed.certifications
        : [],
      publications: Array.isArray(parsed.publications)
        ? parsed.publications
        : [],
    };

    this.logger.log(
      `[parseAIExtractionResponse] Parsed: ${result.experiences?.length || 0} experiences, ` +
        `${result.educations?.length || 0} educations, ${result.skills?.length || 0} skills, ` +
        `${result.projects?.length || 0} projects, ${result.certifications?.length || 0} certifications, ` +
        `${result.publications?.length || 0} publications`,
    );

    return result;
  }

  /**
   * Convert ExtractedResumeData into the UpdateResumeDto format
   * expected by ResumeBuilderService.updateResume().
   *
   * This method normalizes dates to YYYY-MM-DD format that the
   * resume builder's parseValidDate() can handle.
   */
  private buildUpdateDto(data: ExtractedResumeData): any {
    const dto: any = {};

    // Headline & About
    if (data.headline) dto.headline = data.headline;
    if (data.about) dto.about = data.about;

    // Personal info — map AI field names to DTO field names
    if (data.personal_info) {
      dto.personal_info = {
        first_name: data.personal_info.first_name || undefined,
        last_name: data.personal_info.last_name || undefined,
        headline: data.headline || undefined,
        phone: data.personal_info.phone || undefined,
        email: data.personal_info.email || undefined,
        linkedin: data.personal_info.linkedin || undefined,
        github: data.personal_info.github || undefined,
        website: data.personal_info.website || undefined,
        address: data.personal_info.address || undefined,
      };
    }

    // Experiences — normalize dates
    if (data.experiences && data.experiences.length > 0) {
      dto.experiences = data.experiences.map((exp) => ({
        company: exp.company || '',
        role: exp.role || '',
        start_date: this.normalizeDate(exp.start_date),
        end_date: exp.is_current ? undefined : this.normalizeDate(exp.end_date),
        is_current: exp.is_current || false,
        description: exp.description || '',
      }));
    }

    // Educations — normalize dates
    if (data.educations && data.educations.length > 0) {
      dto.educations = data.educations.map((edu) => ({
        institution: edu.institution || '',
        degree: edu.degree || '',
        field_of_study: edu.field_of_study || '',
        start_date: this.normalizeDate(edu.start_date),
        end_date: this.normalizeDate(edu.end_date),
        gpa: edu.gpa || undefined,
        location: edu.location || '',
        description: edu.description || '',
      }));
    }

    // Skills — split comma-separated names, truncate to fit varchar(100)
    if (data.skills && data.skills.length > 0) {
      const expandedSkills: Array<{ name: string; category: string }> = [];

      for (const s of data.skills) {
        if (!s.name || !s.name.trim()) continue;
        const category = (s.category || 'Skills').trim().slice(0, 95);

        // Split if AI returned comma-separated or semicolon-separated skills
        const parts = s.name.split(/[,;|/]/).map((p) => p.trim()).filter(Boolean);

        if (parts.length > 1) {
          // Multiple skills in one entry — expand each
          for (const part of parts) {
            if (part.length > 0) {
              expandedSkills.push({
                name: part.slice(0, 95),
                category,
              });
            }
          }
        } else {
          // Single skill — truncate if needed
          expandedSkills.push({
            name: s.name.trim().slice(0, 95),
            category,
          });
        }
      }

      // Deduplicate by lowercase name
      const seen = new Set<string>();
      dto.skills = expandedSkills.filter((s) => {
        const key = s.name.toLowerCase();
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });

      this.logger.log(
        `[buildUpdateDto] Expanded to ${dto.skills.length} individual skills`,
      );
    }

    // Projects — normalize dates
    if (data.projects && data.projects.length > 0) {
      dto.projects = data.projects.map((proj) => ({
        name: proj.name || '',
        description: proj.description || '',
        start_date: this.normalizeDate(proj.start_date),
        end_date: this.normalizeDate(proj.end_date),
        url: proj.url || '',
      }));
    }

    // Certifications — normalize dates
    if (data.certifications && data.certifications.length > 0) {
      dto.certifications = data.certifications.map((cert) => ({
        name: cert.name || '',
        issuer: cert.issuer || '',
        issue_date: this.normalizeDate(cert.issue_date),
        expiry_date: this.normalizeDate(cert.expiry_date),
      }));
    }

    // Publications — normalize dates
    if (data.publications && data.publications.length > 0) {
      dto.publications = data.publications.map((pub) => ({
        title: pub.title || '',
        publisher: pub.publisher || '',
        publication_date: this.normalizeDate(pub.publication_date),
        url: pub.url || '',
        description: pub.description || '',
      }));
    }

    return dto;
  }

  /**
   * Normalize various date formats into YYYY-MM-DD string
   * that ResumeBuilderService.parseValidDate() can handle.
   *
   * Handles:
   *  - null/undefined/empty → undefined (skip)
   *  - "2023-01-01" → "2023-01-01" (already ISO)
   *  - "2023-01" → "2023-01-01"
   *  - "2023" → "2023-01-01"
   *  - "Jan 2023" → "2023-01-01"
   *  - "January 2023" → "2023-01-01"
   *  - "01/2023" → "2023-01-01"
   *  - "1/2023" → "2023-01-01"
   *  - "MM/DD/YYYY" → "YYYY-MM-DD"
   *  - "Present" / "Current" → undefined (handled by is_current flag)
   */
  private normalizeDate(dateStr: string | null | undefined): string | undefined {
    if (!dateStr || typeof dateStr !== 'string') return undefined;

    const trimmed = dateStr.trim();
    if (!trimmed) return undefined;

    // "Present", "Current", "Ongoing" etc. → skip
    if (/^(present|current|ongoing|now)$/i.test(trimmed)) {
      return undefined;
    }

    // Already YYYY-MM-DD
    if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
      return trimmed;
    }

    // YYYY-MM → YYYY-MM-01
    if (/^\d{4}-\d{2}$/.test(trimmed)) {
      return `${trimmed}-01`;
    }

    // YYYY only → YYYY-01-01
    if (/^\d{4}$/.test(trimmed)) {
      return `${trimmed}-01-01`;
    }

    // Month YYYY (e.g. "Jan 2023", "January 2023")
    const monthYearMatch = trimmed.match(
      /^(Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+(\d{4})$/i,
    );
    if (monthYearMatch) {
      const monthNum = this.monthNameToNumber(monthYearMatch[1]);
      return `${monthYearMatch[2]}-${String(monthNum).padStart(2, '0')}-01`;
    }

    // MM/YYYY or M/YYYY
    const slashMonthYear = trimmed.match(/^(\d{1,2})\/(\d{4})$/);
    if (slashMonthYear) {
      const month = String(slashMonthYear[1]).padStart(2, '0');
      return `${slashMonthYear[2]}-${month}-01`;
    }

    // MM/DD/YYYY or M/D/YYYY
    const fullSlashDate = trimmed.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
    if (fullSlashDate) {
      const month = String(fullSlashDate[1]).padStart(2, '0');
      const day = String(fullSlashDate[2]).padStart(2, '0');
      return `${fullSlashDate[3]}-${month}-${day}`;
    }

    // DD-MM-YYYY or DD.MM.YYYY
    const dashDotDate = trimmed.match(/^(\d{1,2})[.\-](\d{1,2})[.\-](\d{4})$/);
    if (dashDotDate) {
      const month = String(dashDotDate[2]).padStart(2, '0');
      const day = String(dashDotDate[1]).padStart(2, '0');
      return `${dashDotDate[3]}-${month}-${day}`;
    }

    // YYYY/MM/DD
    const isoSlash = trimmed.match(/^(\d{4})\/(\d{1,2})\/(\d{1,2})$/);
    if (isoSlash) {
      const month = String(isoSlash[2]).padStart(2, '0');
      const day = String(isoSlash[3]).padStart(2, '0');
      return `${isoSlash[1]}-${month}-${day}`;
    }

    // Fallback: try native Date parse
    try {
      const d = new Date(trimmed);
      if (!isNaN(d.getTime()) && d.getFullYear() > 1900) {
        const yyyy = d.getFullYear();
        const mm = String(d.getMonth() + 1).padStart(2, '0');
        const dd = String(d.getDate()).padStart(2, '0');
        return `${yyyy}-${mm}-${dd}`;
      }
    } catch {
      // ignore
    }

    this.logger.warn(`[normalizeDate] Could not parse date: "${trimmed}"`);
    return undefined;
  }

  private monthNameToNumber(monthName: string): number {
    const months: Record<string, number> = {
      jan: 1, january: 1,
      feb: 2, february: 2,
      mar: 3, march: 3,
      apr: 4, april: 4,
      may: 5,
      jun: 6, june: 6,
      jul: 7, july: 7,
      aug: 8, august: 8,
      sep: 9, september: 9,
      oct: 10, october: 10,
      nov: 11, november: 11,
      dec: 12, december: 12,
    };
    return months[monthName.toLowerCase()] || 1;
  }
}
