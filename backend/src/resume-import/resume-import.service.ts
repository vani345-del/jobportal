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

    // ── Step 3: Call OpenAI for pure extraction ────────────────────────────
    const extractedData = await this.extractResumeWithAI(parsedData.parsedText);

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
        await this.usersService.updateProfile(user.clerk_user_id, {
          first_name: updateDto.personal_info?.first_name || user.first_name,
          last_name: updateDto.personal_info?.last_name || user.last_name,
          current_position: updateDto.headline || user.current_position,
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
  ): Promise<ExtractedResumeData> {
    this.logger.log(
      `[extractResumeWithAI] Sending ${parsedText.length} chars to AI`,
    );

    const systemPrompt = `You are a resume data extractor. Your ONLY job is to extract structured information from resume text EXACTLY as written by the user.

CRITICAL RULES — FOLLOW EVERY ONE:
1. Extract data EXACTLY as it appears. Do NOT modify, optimize, improve, rewrite, or summarize any content.
2. Do NOT add information not present in the resume.
3. Do NOT remove information that IS present.
4. Preserve ALL bullet points and descriptions exactly as written.
5. If a section is not present, return an empty array for it.
6. For dates, convert to ISO format (YYYY-MM-DD). If only month/year is given (e.g. "Jan 2023" or "01/2023"), use "2023-01-01". If only a year is given (e.g. "2023"), use "2023-01-01". If the date says "Present" or "Current", set end_date to null and is_current to true.
7. For experience descriptions, preserve ALL bullet points joined by newline characters (\\n).
8. For skills, EACH skill must be a SEPARATE entry. NEVER combine multiple skills into one entry with commas or slashes. If the resume lists "Python, Java, C++" those are THREE separate skills. If skills are grouped under categories (e.g. "Programming: Python, Java"), use the group name as category and each skill as a separate entry.
9. Each skill name must be short (under 80 characters). If a skill name is longer, abbreviate it.
10. Return ONLY valid JSON. No markdown, no code blocks, no explanation.

Return a JSON object with this EXACT structure:
{
  "headline": "the job title or role name from the resume header, e.g. 'Software Engineer'",
  "about": "the summary, profile, or objective section text (often found at the top), exactly as written. Include any profile text. Empty string if not present.",
  "personal_info": {
    "first_name": "", "last_name": "", "email": "", "phone": "",
    "address": "city, state or full address as written",
    "linkedin": "full linkedin URL if present",
    "github": "full github URL if present",
    "website": "full website URL if present"
  },
  "experiences": [
    {
      "company": "company name",
      "role": "job title",
      "start_date": "YYYY-MM-DD",
      "end_date": "YYYY-MM-DD or null if current",
      "is_current": false,
      "description": "all bullet points joined by \\n, exactly as written"
    }
  ],
  "educations": [
    {
      "institution": "school name",
      "degree": "degree name (e.g. Bachelor of Science)",
      "field_of_study": "major or field",
      "start_date": "YYYY-MM-DD or null",
      "end_date": "YYYY-MM-DD or null",
      "gpa": "GPA value as string, or null",
      "location": "location if mentioned",
      "description": "any additional education details"
    }
  ],
  "skills": [
    { "name": "SkillName", "category": "CategoryName" }
  ],
  "projects": [
    {
      "name": "project name",
      "description": "all bullet points joined by \\n",
      "start_date": "YYYY-MM-DD or null",
      "end_date": "YYYY-MM-DD or null",
      "url": "project URL if present"
    }
  ],
  "certifications": [
    {
      "name": "certification name",
      "issuer": "issuing organization",
      "issue_date": "YYYY-MM-DD or null",
      "expiry_date": "YYYY-MM-DD or null"
    }
  ],
  "publications": [
    {
      "title": "publication title",
      "publisher": "journal or publisher name",
      "publication_date": "YYYY-MM-DD or null",
      "url": "URL if present",
      "description": "abstract or description"
    }
  ]
}`;

    const userMessage = `Extract all structured data from this resume text. Return ONLY the JSON object, nothing else.\n\n---\n${parsedText}\n---`;

    try {
      // Build API parameters matching the project's existing pattern
      const modelLower = (this.model || '').toLowerCase();
      const isFixedTemperatureModel =
        /^o\d/i.test(this.model) || modelLower.startsWith('gpt-5');

      const apiParams: any = {
        model: this.model,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userMessage },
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
