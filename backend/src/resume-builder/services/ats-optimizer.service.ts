import {
  Injectable,
  Logger,
  NotFoundException,
  BadRequestException,
  InternalServerErrorException,
  GatewayTimeoutException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import OpenAI from 'openai';
import { ResumeBuilderService } from './resume-builder.service';
import { TemplateRendererService } from './template-renderer.service';
import { AtsOptimizeDto } from '../dto/ats-optimize.dto';
import { Resume } from '../../profile/entities/resume.entity';
import { AtsRun } from '../../profile/entities/ats-run.entity';
import { ResumeTemplate } from '../entities/resume-template.entity';
import { ResumeParserService } from '../../cover-letters/services/resume-parser.service';
import { buildDefaultResumeFileName } from '../utils/resume-naming';

/**
 * AtsOptimizerService
 *
 * Completely separate from the existing AI optimizer (job-tailoring flow).
 * This service takes an ATS report JSON + resume and produces an ATS-optimized
 * version of the resume that directly addresses detected ATS issues.
 *
 * Rules:
 *  - NEVER modify existing ATS scoring pipeline
 *  - NEVER share state with AIOptimizerService
 *  - ONLY fix real ATS issues — never invent data
 */
@Injectable()
export class AtsOptimizerService {
  private readonly logger = new Logger(AtsOptimizerService.name);
  private readonly openai: OpenAI;
  private readonly model: string;
  private readonly templateCache = new Map<
    number,
    { html: string; cachedAt: number }
  >();
  private readonly CACHE_TTL_MS = 60 * 60 * 1000; // 1 hour

  constructor(
    private readonly resumeBuilderService: ResumeBuilderService,
    private readonly templateRendererService: TemplateRendererService,
    private readonly configService: ConfigService,
    private readonly resumeParserService: ResumeParserService,
    @InjectRepository(ResumeTemplate)
    private readonly templateRepository: Repository<ResumeTemplate>,
    @InjectRepository(Resume)
    private readonly resumeRepository: Repository<Resume>,
    @InjectRepository(AtsRun)
    private readonly atsRunRepository: Repository<AtsRun>,
  ) {
    const apiKey = this.configService.get('OPENAI_API_KEY');
    const baseURL = this.configService.get('OPENAI_BASE_URL');
    this.model = this.configService.get('OPENAI_MODEL') || 'gpt-4';
    this.openai = new OpenAI({ apiKey, baseURL: baseURL || undefined });
    this.logger.log(
      `ATS Optimizer Service configured with model: ${this.model}`,
    );
  }

  /**
   * Wraps an operation with retry logic for connection drops.
   * Retries up to 3 times with delays of 500ms, 1500ms, 3000ms.
   */
  private async retryOnConnDrop<T>(fn: () => Promise<T>): Promise<T> {
    const MAX_RETRIES = 3;
    const DELAYS = [500, 1500, 3000];

    for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
      try {
        return await fn();
      } catch (err: any) {
        const msg = `${err?.message || ''} ${err?.driverError?.message || ''}`;
        const isConnDrop =
          msg.includes('Connection terminated') ||
          msg.includes('connection terminated') ||
          msg.includes('ECONNRESET') ||
          msg.includes('terminating connection');

        if (isConnDrop && attempt < MAX_RETRIES) {
          const delay = DELAYS[attempt];
          this.logger.warn(
            `[ATS-OPT] DB connection terminated, retrying in ${delay}ms... (attempt ${attempt + 1}/${MAX_RETRIES})`,
          );
          await new Promise((r) => setTimeout(r, delay));
          continue;
        }
        throw err;
      }
    }
    throw new Error('retryOnConnDrop: exhausted retries');
  }

  /**
   * Main entry point.
   * Reads the ATS run report, fetches the resume, calls AI to fix ATS issues,
   * and stores the result as a new cp.resumes row.
   */
  async optimizeForAts(
    userId: number,
    dto: AtsOptimizeDto,
  ): Promise<{
    resume: Resume;
    templateSections: string[];
    beforeScore: number;
  }> {
    this.logger.log(
      `[ATS-OPT] Starting ATS optimization for user=${userId} resume=${dto.resume_id} template=${dto.template_id}`,
    );

    // ── 1. Fetch source resume ────────────────────────────────────────────────
    const sourceResume = await this.resumeBuilderService.getResumeById(
      userId,
      dto.resume_id,
    );
    if (!sourceResume) throw new NotFoundException('Resume not found');

    // ── 2. Fetch ATS run ──────────────────────────────────────────────────────
    const atsRun = await this.resolveAtsRun(
      userId,
      dto.resume_id,
      dto.ats_run_id,
    );
    const atsReport = atsRun.result_json;
    const beforeScore = atsRun.score;

    this.logger.log(
      `[ATS-OPT] ATS run ${atsRun.id} loaded — score=${beforeScore}`,
    );

    // ── 3. Fetch template HTML and LOCK section order ─────────────────────────
    // CRITICAL: Extract and lock section order BEFORE calling AI
    // This ensures the template-defined order is immutable throughout the flow
    const templateHtml = await this.fetchTemplateHtml(dto.template_id);
    const lockedSectionOrder = this.extractTemplateSectionOrder(templateHtml);
    
    this.logger.log(
      `[ATS-OPT] Locked section order from template: ${lockedSectionOrder.join(', ')}`,
    );

    // ── 4. Build resume text for AI ───────────────────────────────────────────
    const sanitize = (t: string | null | undefined): string =>
      (t || '')
        .replace(/\0/g, '')
        .replace(/[\x00-\x08\x0B-\x0C\x0E-\x1F\x7F]/g, '');

    let parsedText = sanitize(sourceResume.parsed_text);

    // Re-parse uploaded file if needed
    if (
      sourceResume.is_manual &&
      (!parsedText || sourceResume.parsing_failed) &&
      sourceResume.pdf_path
    ) {
      try {
        const parsed = await this.resumeParserService.parseResumeFromUrl(
          sourceResume.pdf_path,
          sourceResume.file_name || undefined,
        );
        if (!parsed.parsingFailed && parsed.parsedText) {
          parsedText = sanitize(parsed.parsedText);
        }
      } catch (e) {
        this.logger.warn(`[ATS-OPT] Re-parse failed: ${e?.message}`);
      }
    }

    const hasParsedText = parsedText.trim().length >= 50;
    const hasStructuredData =
      (sourceResume.experiences?.length || 0) > 0 ||
      (sourceResume.educations?.length || 0) > 0 ||
      (sourceResume.profile_skills?.length || 0) > 0 ||
      (sourceResume.projects?.length || 0) > 0;

    if (sourceResume.is_manual && !hasParsedText && !hasStructuredData) {
      throw new BadRequestException({
        code: 'RESUME_TEXT_UNREADABLE',
        message:
          "We couldn't read any text from your uploaded resume. Please upload a PDF or DOCX with selectable text.",
      });
    }

    const sourceUser = sourceResume.user as any;

    // ── 5. Call AI (patch-based approach - AI returns ONLY fields to improve) ──
    const optimizedContent = await this.callAtsAI({
      atsReport,
      resumeContent: {
        personal_info: {
          first_name: sanitize(
            sourceResume.first_name || sourceUser?.first_name,
          ),
          last_name: sanitize(sourceResume.last_name || sourceUser?.last_name),
          email: sanitize(sourceResume.email || sourceUser?.email),
          phone: sanitize(sourceResume.mobile_no || sourceUser?.contact_number),
          location: sanitize(
            sourceResume.city ||
              [sourceUser?.city, sourceUser?.state, sourceUser?.country]
                .filter(Boolean)
                .join(', '),
          ),
          linkedin_url: sanitize(
            sourceResume.linkedin_url || sourceUser?.linkedin_url,
          ),
          website_url: sanitize(
            sourceResume.website_url || sourceUser?.website_url,
          ),
        },
        headline: sanitize(sourceResume.headline),
        about: sanitize(sourceResume.about),
        parsed_text: parsedText,
        experiences: (sourceResume.experiences || []).map((exp) => ({
          ...exp,
          company_name: sanitize(exp.company_name),
          description: sanitize(exp.description),
        })),
        educations: (sourceResume.educations || []).map((edu) => ({
          ...edu,
          school_name: sanitize(edu.school_name),
          degree: sanitize(edu.degree),
          description: sanitize((edu as any).description),
        })),
        skills: (
          sourceResume.profile_skills?.map((s) =>
            sanitize((s as any).skill?.name || ''),
          ) || []
        ).filter(Boolean),
        projects: (sourceResume.projects || []).map((proj) => ({
          ...proj,
          title: sanitize((proj as any).title),
          description: sanitize((proj as any).description),
        })),
        certifications: (sourceResume.certifications || []).map((cert) => ({
          ...cert,
          name: sanitize((cert as any).name),
          issuer: sanitize((cert as any).issuer),
        })),
        publications: (sourceResume.publications || []).map((pub) => ({
          ...pub,
          title: sanitize((pub as any).title),
        })),
      },
      // NOTE: We no longer pass templateSections to AI - AI should not know about sections
    });

    // ── 6. Content preservation — ensure ALL source content is preserved ──────
    // Merge back any content that AI may have dropped
    this.preserveSourceContent(optimizedContent, sourceResume);

    // ── 7. Date preservation — overwrite ALL dates with source dates ──────────
    // Never trust AI-provided dates; always use source dates
    this.preserveSourceDates(optimizedContent, sourceResume);

    // ── 7b. Fix "May 2026" dates for uploaded resumes ─────────────────────────
    // If source has no structured experiences but has parsed_text, extract dates from text
    if (
      (!sourceResume.experiences || sourceResume.experiences.length === 0) &&
      sourceResume.parsed_text
    ) {
      this.fixDatesFromParsedText(optimizedContent, sourceResume.parsed_text);
    }

    // ── 7c. Ensure bullet points are preserved in descriptions ────────────────
    this.ensureBulletPoints(optimizedContent);

    // ── 8. Create new resume row with LOCKED section order ────────────────────
    // Pass the locked section order directly - do NOT compute or modify it
    const newResume = await this.createOptimizedResume(
      userId,
      dto.template_id,
      optimizedContent,
      sourceResume,
      lockedSectionOrder, // Use locked order, not computed
      atsRun.id,
    );

    this.logger.log(
      `[ATS-OPT] Created optimized resume ${newResume.id} for user ${userId}`,
    );

    return {
      resume: newResume,
      templateSections: lockedSectionOrder, // Return locked order
      beforeScore,
    };
  }

  /**
   * Preserve all source content - merge back any items AI may have dropped.
   * Ensures output has >= same number of items as source for all sections.
   */
  private preserveSourceContent(
    optimizedContent: any,
    sourceResume: Resume,
  ): void {
    // Summary/about preservation - if AI returned empty, use source
    if (!optimizedContent.about && sourceResume.about) {
      this.logger.warn(
        `[ATS-OPT] AI dropped summary/about — restoring from source`,
      );
      optimizedContent.about = sourceResume.about;
    }

    // Skills preservation
    const srcSkillNames = (sourceResume.profile_skills || [])
      .map((ps: any) => ((ps.skill?.name || ps.name || '') as string).trim())
      .filter(Boolean);

    // For uploaded resumes with no structured skills, extract from parsed_text
    let parsedTextSkills: string[] = [];
    let parsedTextSkillsWithCategories: Array<{ name: string; category: string }> = [];
    if (srcSkillNames.length === 0 && sourceResume.parsed_text) {
      // Extract skills section from parsed text
      const text = sourceResume.parsed_text;
      const skillsMatch = text.match(/(?:SKILLS|TECHNICAL SKILLS|CORE COMPETENCIES)[:\s]*\n([\s\S]*?)(?:\n(?:PROFESSIONAL EXPERIENCE|EXPERIENCE|EDUCATION|CERTIFICATIONS|PROJECTS|$))/i);
      if (skillsMatch) {
        const skillsBlock = skillsMatch[1];
        // Try to extract categorized skills (e.g., "Hardware: Dell, HPE, Cisco")
        const categoryLines = skillsBlock.split('\n').filter((l: string) => l.includes(':'));
        if (categoryLines.length > 0) {
          for (const line of categoryLines) {
            const colonIdx = line.indexOf(':');
            if (colonIdx > 0) {
              const category = line.slice(0, colonIdx).replace(/^[-•·*]\s*/, '').trim();
              const skills = line.slice(colonIdx + 1)
                .split(/[,;]+/)
                .map((s: string) => s.trim())
                .filter((s: string) => s.length > 1 && s.length < 60);
              for (const skill of skills) {
                parsedTextSkillsWithCategories.push({ name: skill, category: category || 'Skills' });
                parsedTextSkills.push(skill);
              }
            }
          }
        }
        // Also extract non-categorized skills
        if (parsedTextSkills.length === 0) {
          const rawSkills = skillsBlock
            .split(/[,•·\n|]+/)
            .map((s: string) => s.replace(/^[-•·*]\s*/, '').trim())
            .filter((s: string) => s.length > 1 && s.length < 60 && !s.includes(':'));
          parsedTextSkills = rawSkills;
          parsedTextSkillsWithCategories = rawSkills.map((name: string) => ({ name, category: 'Skills' }));
        }
      }
    }

    const effectiveSrcSkills = srcSkillNames.length > 0 ? srcSkillNames : parsedTextSkills;

    const aiSkillNames = (optimizedContent.skills || []).map((s: any) =>
      (typeof s === 'string' ? s : s.name || '').trim(),
    );

    if (effectiveSrcSkills.length > 0 && aiSkillNames.length < effectiveSrcSkills.length) {
      this.logger.warn(
        `[ATS-OPT] AI dropped skills (${aiSkillNames.length} < ${effectiveSrcSkills.length}) — restoring from source`,
      );
      // For uploaded resumes with categories, use the categorized version
      if (parsedTextSkillsWithCategories.length > 0 && srcSkillNames.length === 0) {
        // Merge: keep AI output but add back ALL missing skills with proper categories
        const aiSkillSet = new Set(aiSkillNames.map((n: string) => n.toLowerCase()));
        const missingSkills = parsedTextSkillsWithCategories
          .filter(s => !aiSkillSet.has(s.name.toLowerCase()));
        optimizedContent.skills = [...(optimizedContent.skills || []), ...missingSkills];
      } else {
        // Merge: keep AI output but add back missing skills
        const aiSkillSet = new Set(aiSkillNames.map((n: string) => n.toLowerCase()));
        const missingSkills = effectiveSrcSkills
          .filter((name: string) => !aiSkillSet.has(name.toLowerCase()))
          .map((name: string) => ({ name, category: 'Skills' }));
        optimizedContent.skills = [...(optimizedContent.skills || []), ...missingSkills];
      }
    }
    if (!optimizedContent.skills || optimizedContent.skills.length === 0) {
      // Use categorized skills if available
      if (parsedTextSkillsWithCategories.length > 0) {
        optimizedContent.skills = parsedTextSkillsWithCategories;
      } else {
        optimizedContent.skills = effectiveSrcSkills.map((name: string) => ({
          name,
          category: 'Skills',
        }));
      }
    }

    // Experiences preservation
    const srcExperiences = sourceResume.experiences || [];
    const aiExperiences = optimizedContent.experiences || [];
    if (aiExperiences.length < srcExperiences.length) {
      this.logger.warn(
        `[ATS-OPT] AI dropped experiences (${aiExperiences.length} < ${srcExperiences.length}) — restoring from source`,
      );
      // Use source experiences entirely if AI dropped any
      optimizedContent.experiences = srcExperiences.map((exp: any) => ({
        role: exp.role || exp.job_role?.name || '',
        company: exp.company_name || exp.company || '',
        start_date: exp.start_date || null,
        end_date: exp.end_date || null,
        is_current: exp.is_current || false,
        description: exp.description || '',
      }));
    }

    // Educations preservation
    const srcEducations = sourceResume.educations || [];
    const aiEducations = optimizedContent.educations || [];
    if (aiEducations.length < srcEducations.length) {
      this.logger.warn(
        `[ATS-OPT] AI dropped educations (${aiEducations.length} < ${srcEducations.length}) — restoring from source`,
      );
      optimizedContent.educations = srcEducations.map((edu: any) => ({
        degree: edu.degree || '',
        field_of_study: edu.field_of_study || '',
        school_name: edu.school_name || '',
        start_year: edu.start_year || null,
        end_year: edu.end_year || null,
        start_date: edu.start_date || null,
        end_date: edu.end_date || null,
        description: edu.description || '',
      }));
    }

    // Projects preservation
    const srcProjects = sourceResume.projects || [];
    const aiProjects = optimizedContent.projects || [];
    if (aiProjects.length < srcProjects.length) {
      this.logger.warn(
        `[ATS-OPT] AI dropped projects (${aiProjects.length} < ${srcProjects.length}) — restoring from source`,
      );
      optimizedContent.projects = srcProjects.map((proj: any) => ({
        title: proj.title || '',
        description: proj.description || '',
        start_date: proj.start_date || null,
        end_date: proj.end_date || null,
        project_url: proj.project_url || '',
      }));
    }

    // Certifications preservation
    const srcCertifications = sourceResume.certifications || [];
    const aiCertifications = optimizedContent.certifications || [];
    if (aiCertifications.length < srcCertifications.length) {
      this.logger.warn(
        `[ATS-OPT] AI dropped certifications (${aiCertifications.length} < ${srcCertifications.length}) — restoring from source`,
      );
      optimizedContent.certifications = srcCertifications.map((cert: any) => ({
        name: cert.name || '',
        issuer: cert.issuer || '',
        issue_date: cert.issue_date || null,
        expiry_date: cert.expiry_date || null,
      }));
    }

    // Publications preservation
    const srcPublications = sourceResume.publications || [];
    const aiPublications = optimizedContent.publications || [];
    if (aiPublications.length < srcPublications.length) {
      this.logger.warn(
        `[ATS-OPT] AI dropped publications (${aiPublications.length} < ${srcPublications.length}) — restoring from source`,
      );
      optimizedContent.publications = srcPublications.map((pub: any) => ({
        title: pub.title || '',
        publisher: pub.publisher || '',
        publication_date: pub.publication_date || null,
      }));
    }
  }

  /**
   * Preserve all dates from source resume - never trust AI-provided dates.
   * Overwrites ALL date fields with source resume dates.
   */
  private preserveSourceDates(
    optimizedContent: any,
    sourceResume: Resume,
  ): void {
    const srcExperiences = sourceResume.experiences || [];
    const aiExperiences = optimizedContent.experiences || [];
    
    // Only overwrite dates if source has structured experiences
    // For uploaded resumes with no structured data, trust AI-extracted dates from parsed_text
    if (srcExperiences.length > 0) {
      // Match experiences by index and overwrite dates
      for (let i = 0; i < aiExperiences.length && i < srcExperiences.length; i++) {
        const srcExp = srcExperiences[i] as any;
        if (srcExp.start_date) aiExperiences[i].start_date = srcExp.start_date;
        if (srcExp.end_date) aiExperiences[i].end_date = srcExp.end_date;
        aiExperiences[i].is_current = srcExp.is_current || false;
      }
    }

    const srcEducations = sourceResume.educations || [];
    const aiEducations = optimizedContent.educations || [];
    
    if (srcEducations.length > 0) {
      for (let i = 0; i < aiEducations.length && i < srcEducations.length; i++) {
        const srcEdu = srcEducations[i] as any;
        if (srcEdu.start_year) aiEducations[i].start_year = srcEdu.start_year;
        if (srcEdu.end_year) aiEducations[i].end_year = srcEdu.end_year;
        if (srcEdu.start_date) aiEducations[i].start_date = srcEdu.start_date;
        if (srcEdu.end_date) aiEducations[i].end_date = srcEdu.end_date;
      }
    }

    const srcProjects = sourceResume.projects || [];
    const aiProjects = optimizedContent.projects || [];
    
    if (srcProjects.length > 0) {
      for (let i = 0; i < aiProjects.length && i < srcProjects.length; i++) {
        const srcProj = srcProjects[i] as any;
        if (srcProj.start_date) aiProjects[i].start_date = srcProj.start_date;
        if (srcProj.end_date) aiProjects[i].end_date = srcProj.end_date;
      }
    }

    const srcCertifications = sourceResume.certifications || [];
    const aiCertifications = optimizedContent.certifications || [];
    
    if (srcCertifications.length > 0) {
      for (let i = 0; i < aiCertifications.length && i < srcCertifications.length; i++) {
        const srcCert = srcCertifications[i] as any;
        if (srcCert.issue_date) aiCertifications[i].issue_date = srcCert.issue_date;
        if (srcCert.expiry_date) aiCertifications[i].expiry_date = srcCert.expiry_date;
      }
    }
  }

  /**
   * Extract dates from parsed text and fix placeholder dates.
   * For uploaded resumes where we have no structured date data.
   */
  private fixDatesFromParsedText(optimizedContent: any, parsedText: string): void {
    // Extract date patterns from parsed text - covers many common formats:
    // "02/2024 – present", "09/2021 – 07/2022", "08/2022 - 04/2024"
    // "Feb 2024 – Present", "Jan 2021 - Dec 2023"
    // "2021 – 2024"
    const datePatterns = [
      // MM/YYYY – MM/YYYY or MM/YYYY – Present
      /(\d{1,2}\/\d{4})\s*[-–—to]+\s*(\d{1,2}\/\d{4}|[Pp]resent|[Cc]urrent)/g,
      // Month YYYY – Month YYYY or Month YYYY – Present  
      /([A-Za-z]{3,9}\s+\d{4})\s*[-–—to]+\s*([A-Za-z]{3,9}\s+\d{4}|[Pp]resent|[Cc]urrent)/g,
      // YYYY – YYYY or YYYY – Present
      /(\d{4})\s*[-–—to]+\s*(\d{4}|[Pp]resent|[Cc]urrent)/g,
    ];
    
    const foundDates: Array<{ start: string; end: string }> = [];
    
    for (const pattern of datePatterns) {
      let match: RegExpExecArray | null;
      pattern.lastIndex = 0; // Reset
      while ((match = pattern.exec(parsedText)) !== null) {
        // Avoid duplicates from overlapping patterns
        const exists = foundDates.some(d => d.start === match![1] && d.end === match![2]);
        if (!exists) {
          foundDates.push({ start: match[1], end: match[2] });
        }
      }
    }

    if (foundDates.length === 0) {
      this.logger.warn(`[ATS-OPT] No dates found in parsed text`);
      return;
    }

    this.logger.log(
      `[ATS-OPT] Extracted ${foundDates.length} date ranges from parsed text: ${JSON.stringify(foundDates)}`,
    );

    // Apply extracted dates to experiences (in order)
    const aiExperiences = optimizedContent.experiences || [];
    for (let i = 0; i < aiExperiences.length && i < foundDates.length; i++) {
      const exp = aiExperiences[i];
      const dates = foundDates[i];
      
      // ALWAYS overwrite with extracted dates from parsed text
      // (AI dates are unreliable for uploaded resumes)
      exp.start_date = dates.start;
      const isCurrent = /^(present|current)$/i.test(dates.end);
      if (isCurrent) {
        exp.end_date = null;
        exp.is_current = true;
      } else {
        exp.end_date = dates.end;
        exp.is_current = false;
      }
    }
  }

  /**
   * Ensure experience/project descriptions use bullet points (newline-separated with • prefix).
   * Same logic as the job optimizer flow which works correctly.
   */
  private ensureBulletPoints(optimizedContent: any): void {
    // Strip any existing bullet prefix and re-wrap with clean • U+2022
    const toBulletLine = (line: string): string => {
      const stripped = line.replace(/^(â€¢|•|\*|-)\s*/, '').trim();
      return stripped ? `• ${stripped}` : '';
    };

    const ensureBullets = (desc: string | string[] | undefined | null): string => {
      // Handle array format (some models return bullets as array)
      if (Array.isArray(desc)) {
        return desc
          .map((line: any) =>
            typeof line === 'string' ? line.trim() : String(line ?? '').trim(),
          )
          .filter((line) => line.length > 0)
          .map(toBulletLine)
          .filter((line) => line.length > 0)
          .join('\n');
      }
      // Normalize non-string primitives
      if (desc !== null && desc !== undefined && typeof desc !== 'string') {
        desc = String(desc);
      }
      if (!desc || !desc.trim()) return '';
      
      const text = desc.trim();
      
      // If it's a single long paragraph (no newlines), split it on sentence boundaries
      if (!text.includes('\n') && text.length > 150) {
        const sentences = text.split(/\.\s+(?=[A-Z])/);
        if (sentences.length >= 2) {
          return sentences
            .map(s => s.trim())
            .filter(s => s.length > 0)
            .map(s => s.endsWith('.') ? s : s + '.')
            .map(toBulletLine)
            .filter((line) => line.length > 0)
            .join('\n');
        }
      }
      
      // Split on newlines and wrap each line with •
      return text
        .split('\n')
        .map((line) => line.trim())
        .filter((line) => line.length > 0)
        .map(toBulletLine)
        .filter((line) => line.length > 0)
        .join('\n');
    };

    // Fix experience descriptions
    for (const exp of (optimizedContent.experiences || [])) {
      // Handle array bullets format
      if (Array.isArray(exp.bullets) && exp.bullets.length > 0 && (!exp.description || !exp.description.trim())) {
        exp.description = ensureBullets(exp.bullets);
      } else if (exp.description) {
        exp.description = ensureBullets(exp.description);
      }
    }

    // Fix project descriptions
    for (const proj of (optimizedContent.projects || [])) {
      if (Array.isArray(proj.bullets) && proj.bullets.length > 0 && (!proj.description || !proj.description.trim())) {
        proj.description = ensureBullets(proj.bullets);
      } else if (proj.description) {
        proj.description = ensureBullets(proj.description);
      }
    }
  }

  // ──────────────────────────────────────────────────────────────────────────────
  // AI call
  // ──────────────────────────────────────────────────────────────────────────────

  private async callAtsAI(payload: {
    atsReport: any;
    resumeContent: any;
  }): Promise<any> {
    const { atsReport, resumeContent } = payload;

    // Build human-readable issues list for the prompt
    const issueLines: string[] = [];
    const gr = atsReport?.grammar_readability || {};

    const addIssues = (items: any[], prefix: string) => {
      (items || []).forEach((issue: any) => {
        if (issue?.label)
          issueLines.push(
            `- [${prefix}] ${issue.label}: ${issue.explanation || ''}`,
          );
      });
    };

    addIssues(gr.spelling_issues, 'SPELLING');
    addIssues(gr.grammar_issues, 'GRAMMAR');
    addIssues(gr.passive_voice, 'PASSIVE VOICE');
    addIssues(gr.bullet_point_issues, 'BULLET FORMAT');
    addIssues(gr.readability_issues, 'READABILITY');

    const missing: string[] = [];
    const must = atsReport?.must_have_sections || {};
    if (!must.professional_summary) missing.push('professional_summary');
    if (!must.skills) missing.push('skills');

    const recruiterIssues: string[] = [];
    const rc = atsReport?.recruiter_check || {};
    // Only report missing items — DO NOT invent them
    if (!rc.phone_present)
      recruiterIssues.push('Phone number missing (DO NOT invent one)');
    if (!rc.email_present)
      recruiterIssues.push('Email missing (DO NOT invent one)');
    if (!rc.linkedin_present)
      recruiterIssues.push('LinkedIn URL missing (DO NOT invent one)');
    if (!rc.headline_present) recruiterIssues.push('Headline missing');

    const pronouns = (atsReport?.personal_pronouns?.detected || []).join(', ');
    const buzzwords = (atsReport?.buzzwords?.detected || []).join(', ');
    const bestPracticesFeedback =
      atsReport?.best_practices?.keyword_balance || '';

    const catScores = atsReport?.category_scores || {};

    const systemPrompt = `You are an expert ATS resume optimizer using a PATCH-BASED approach. Your job is to fix ONLY the specific ATS issues detected - NOT rebuild the entire resume.

=== CRITICAL: PATCH-BASED APPROACH ===
Return ONLY the fields that need improvement. Omit fields that don't need changes.
The system will merge your improvements with the original resume, preserving everything you don't return.

=== ABSOLUTE RULES (NEVER VIOLATE) ===
1. NEVER invent fake experience, companies, education, degrees, dates, or metrics
2. NEVER add contact details not already present (phone, email, LinkedIn, address)
3. NEVER add achievements or numbers not in the original resume
4. NEVER create fake URLs or credentials
5. ONLY work with content that exists in the original resume
6. DO NOT introduce new buzzwords or vague claims (e.g., "hardworking", "motivated", "dynamic")
7. You MUST preserve ALL original content - never remove jobs, education, projects, skills, certifications, or achievements
8. Copy ALL dates exactly as they appear in the source - never modify, omit, or replace dates

=== CONTENT PRESERVATION RULES ===
- If the source has 5 jobs, your output MUST have 5 jobs
- If the source has 3 projects, your output MUST have 3 projects  
- If the source has 10 skills, your output MUST have at least 10 skills
- NEVER drop or omit any items from any section
- You may IMPROVE text quality but NEVER REMOVE content
- PRESERVE ALL BULLET POINTS: If a job has 12 bullet points, your output MUST have 12 bullet points for that job
- Each bullet point in the description MUST be separated by a newline character (\n)
- Do NOT merge multiple bullet points into a single paragraph
- Do NOT summarize or condense bullet points — keep each one as a separate line
- PRESERVE ALL SKILLS: Include every skill category and every skill from the source
- PRESERVE ALL DATES: Copy start_date, end_date exactly as they appear (e.g., "09/2021", "04/2024", "Present")
- If the source has certifications, projects, or publications sections, your output MUST include them
- NEVER output "May 2026" or current date — use the EXACT dates from the source resume

=== TEMPLATE LAYOUT CONSTRAINTS ===
- Keep bullet points under 150 characters to fit template column width
- Use concise, impactful language that fits within template constraints
- Do NOT add long paragraphs; keep each bullet 1-2 lines

=== WHAT YOU MAY DO ===
- Rewrite the professional summary from existing resume content
- Fix all grammar and spelling errors
- Remove personal pronouns (I, me, my, myself) — rewrite in third-person professional style
- Replace buzzwords with specific, factual wording already implied by the resume
- Add action verbs to bullet points (rewrite existing bullets, not invent new achievements)
- Improve bullet point formatting and structure
- Improve ATS readability (clear section headings, clean structure)
- Improve professional tone throughout
- Add missing headline using only information from the existing resume
- Add professional summary if missing — generate ONLY from existing content (experience, skills, education)
- Improve skills section formatting and completeness (based on what is actually in the resume)
- Extract skills and keywords already present in the resume text/experience and include them in the skills section (do NOT invent new skills)
- If a section exists in the resume text but is missing in structured data, rebuild that section from the existing content only
- For every ATS issue you fix, add a matching entry in the "improvements" array with the correct type

=== ANTI-ISSUE RULES ===
- Avoid buzzwords entirely; if the source contains buzzwords, rewrite to neutral, factual phrasing
- Ensure every experience bullet starts with a strong action verb and includes only factual details already in the resume
- If content is too thin to improve quality without inventing facts, keep it concise instead of adding fluff

=== CONSISTENCY WITH ATS SCANNER ===
Buzzword list (NEVER use these words in the new resume):
passionate, impactful, results-driven, hardworking, team player, self-starter, dynamic, motivated, dedicated, synergy, proactive, detail-oriented, go-getter, enthusiastic, eager
If any of the above appear in the source, replace them with neutral, factual wording.

Content quality rules (match ATS scoring):
- No personal pronouns (I, me, my, myself)
- No vague claims or fluff (do not say "hardworking" or "results-driven")
- Use concise, concrete bullets with clear action verbs
- Do not add long paragraphs; keep each bullet 1-2 lines when possible

=== ATS ISSUES TO FIX ===
Category Scores (higher is better):
- Resume Structure: ${catScores.resume_structure}/20 ${catScores.resume_structure < 16 ? '⚠️ Needs improvement' : '✓'}
- Formatting/ATS: ${catScores.formatting_compatibility}/15 ${catScores.formatting_compatibility < 10 ? '⚠️ Needs improvement' : '✓'}
- Content Quality: ${catScores.content_quality}/15 ${catScores.content_quality < 10 ? '⚠️ Needs improvement' : '✓'}
- Grammar/Spelling: ${catScores.grammar_spelling}/10 ${catScores.grammar_spelling < 8 ? '⚠️ Needs improvement' : '✓'}
- Work Experience: ${catScores.work_experience}/15 ${catScores.work_experience < 10 ? '⚠️ Needs improvement' : '✓'}
- Skills Section: ${catScores.skills_section}/5 ${catScores.skills_section < 3 ? '⚠️ Needs improvement' : '✓'}
- Action Verbs: ${catScores.action_verbs}/3 ${catScores.action_verbs < 2 ? '⚠️ Needs improvement' : '✓'}
- Buzzwords: ${catScores.buzzwords}/2

Missing sections: ${missing.length > 0 ? missing.join(', ') : 'None'}
Recruiter issues (DO NOT INVENT DATA): ${recruiterIssues.length > 0 ? recruiterIssues.join('; ') : 'None'}
Personal pronouns detected: ${pronouns || 'None'}
Buzzwords detected: ${buzzwords || 'None'}
Keyword balance: ${bestPracticesFeedback}

Specific issues:
${issueLines.length > 0 ? issueLines.join('\n') : 'No specific grammar/readability issues flagged'}

=== OUTPUT FORMAT ===
Return ONLY valid JSON (no markdown, no explanation). Use this exact structure:

{
  "headline": "string — ATS-friendly professional headline",
  "about": "string — professional summary (max 4 sentences, no personal pronouns, action-verb focus). Generate from existing content only. Empty string if no experience to base it on.",
  "experiences": [
    {
      "role": "exact role from source",
      "company": "exact company from source",
      "start_date": "REQUIRED: exact date from source in MM/YYYY format (e.g., '02/2024', '09/2021'). Extract from parsed_text if structured data missing. NEVER use today's date or 2026.",
      "end_date": "exact date from source in MM/YYYY format, or null if current job",
      "is_current": "boolean: true if 'Present' or 'Current' in source, false otherwise",
      "description": "REQUIRED: bullet points joined with \\n newlines. Each line starts with • U+2022. Example: '• Managed backup operations for 500+ VMs achieving 99.99% uptime\\n• Deployed VMware vSphere environments including vCenter Server and ESXi hosts\\n• Monitored system performance using vRealize Operations'. NEVER return as a single paragraph. NEVER merge bullets. ALWAYS separate with \\n.",
      "bullets": ["alternative format: array of bullet strings (without • prefix). System will join them. Use this if you find it easier."]
    }
  ],
  "educations": [
    {
      "degree": "exact from source",
      "field_of_study": "exact from source",
      "school_name": "exact from source",
      "start_year": "exact from source",
      "end_year": "exact from source",
      "description": "optional improved description, factual only"
    }
  ],
  "skills": [
    { "name": "skill name", "category": "category name" }
  ],
  "projects": [
    {
      "title": "exact title from source",
      "description": "REQUIRED: bullet points joined with \\n newlines. Each line starts with • U+2022. NEVER return as a paragraph. ALWAYS separate bullets with \\n.",
      "bullets": ["alternative: array of bullet strings"],
      "start_date": "exact from source",
      "end_date": "exact from source"
    }
  ],
  "certifications": [
    {
      "name": "exact from source",
      "issuer": "exact from source",
      "issue_date": "EXACT from source. If source has NO date, return empty string ''. NEVER invent or guess dates."
    }
  ],
  "publications": [
    {
      "title": "exact from source",
      "publisher": "exact from source",
      "publication_date": "exact from source"
    }
  ],
  "improvements": [
    {
      "section": "section name",
      "type": "grammar|pronoun|buzzword|action_verb|summary|formatting|structure",
      "original": "original text or description",
      "improved": "improved text or description",
      "reason": "why this was changed"
    }
  ]
}

The "improvements" array is CRITICAL — it powers the review page and shows the user exactly what changed.
RULES FOR IMPROVEMENTS:
1. You MUST document EVERY change you make — not just 2-3 examples
2. For EACH experience bullet you rewrite, add an improvement entry with type "action_verb" or "grammar"
3. For EACH buzzword you remove, add an improvement entry with type "buzzword"
4. For EACH pronoun you remove, add an improvement entry with type "pronoun"
5. If you improve/add a summary, add an improvement entry with type "summary"
6. If you categorize skills, add an improvement entry with type "formatting"
7. If you improve structure, add an improvement entry with type "structure"
8. The "original" field must show the ACTUAL original text (not a description)
9. The "improved" field must show the ACTUAL improved text (not a description)
10. NEVER have original === improved — if they're the same, don't include it
11. Aim for 5-15 improvements minimum for a typical resume optimization
Each improvement must use the correct "type" so the ATS score estimator can credit the right category.
`;

    const userMessage = `Here is the current resume content to optimize:\n\n${JSON.stringify(resumeContent, null, 2)}`;

    try {
      const completion = await this.openai.chat.completions.create({
        model: this.model,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userMessage },
        ],
        temperature: 0.2,
        max_tokens: 8000,
        response_format: { type: 'json_object' },
      });

      const raw = completion.choices[0]?.message?.content || '{}';
      try {
        return JSON.parse(raw);
      } catch {
        // Strip markdown fences if present
        const cleaned = raw
          .replace(/^```(?:json)?\n?/i, '')
          .replace(/```\s*$/i, '')
          .trim();
        return JSON.parse(cleaned);
      }
    } catch (err: any) {
      if (err?.status === 408 || err?.message?.includes('timeout')) {
        throw new GatewayTimeoutException(
          'ATS optimization timed out. Please try again.',
        );
      }
      this.logger.error(`[ATS-OPT] AI call failed: ${err.message}`);
      throw new InternalServerErrorException(
        'AI service failed to optimize resume',
      );
    }
  }

  // ──────────────────────────────────────────────────────────────────────────────
  // Resume creation — mirrors AIOptimizerService.createOptimizedResume pattern
  // ──────────────────────────────────────────────────────────────────────────────

  private async createOptimizedResume(
    userId: number,
    templateId: number,
    optimizedContent: any,
    sourceResume: Resume,
    lockedSectionOrder: string[],
    atsRunId: number,
  ): Promise<Resume> {
    // Use the same naming logic as normal resume builder - NO "ATS Optimized" suffix
    const src: any = {
      first_name:
        optimizedContent.personal_info?.first_name ||
        sourceResume.first_name ||
        (sourceResume.user as any)?.first_name ||
        '',
      last_name:
        optimizedContent.personal_info?.last_name ||
        sourceResume.last_name ||
        (sourceResume.user as any)?.last_name ||
        '',
      headline: optimizedContent.headline || sourceResume.headline || '',
      resume_origin: 'ai_generated',
    };
    // Clean file name - no suffix, no unicode characters
    const fileName = buildDefaultResumeFileName(src);

    const updateResumeDto: any = {
      template_id: templateId,
      headline: optimizedContent.headline || sourceResume.headline || '',
      about: optimizedContent.about || sourceResume.about || '',
      // Personal info: ALWAYS carry through from source (never override contact from AI)
      // Must be in personal_info nested object for updateResume to process it
      personal_info: {
        first_name:
          sourceResume.first_name || (sourceResume.user as any)?.first_name || '',
        last_name:
          sourceResume.last_name || (sourceResume.user as any)?.last_name || '',
        email: sourceResume.email || (sourceResume.user as any)?.email || '',
        phone:
          sourceResume.mobile_no ||
          (sourceResume.user as any)?.contact_number ||
          '',
        address: sourceResume.city || (sourceResume.user as any)?.city || '',
        linkedin:
          sourceResume.linkedin_url ||
          (sourceResume.user as any)?.linkedin_url ||
          '',
        website:
          sourceResume.website_url ||
          (sourceResume.user as any)?.website_url ||
          '',
        github:
          sourceResume.github_url || (sourceResume.user as any)?.github_url || '',
      },
      // Use LOCKED section order - do NOT allow AI to override
      section_order: lockedSectionOrder,
      experiences: (optimizedContent.experiences || []).map((exp: any) => ({
        role: exp.role || '',
        company: exp.company || '',
        start_date: exp.start_date || null,
        end_date: exp.end_date || null,
        is_current: exp.is_current || false,
        description: exp.description || '',
      })),
      educations: (optimizedContent.educations || []).map((edu: any) => ({
        degree: edu.degree || '',
        field_of_study: edu.field_of_study || '',
        school_name: edu.school_name || '',
        start_year: edu.start_year || null,
        end_year: edu.end_year || null,
        description: edu.description || '',
      })),
      skills: (optimizedContent.skills || []).map((s: any) =>
        typeof s === 'string' ? { name: s, category: 'Skills' } : s,
      ),
      projects: (optimizedContent.projects || []).map((p: any) => ({
        title: p.title || '',
        description: p.description || '',
        start_date: p.start_date || null,
        end_date: p.end_date || null,
        project_url: p.project_url || '',
      })),
      certifications: (optimizedContent.certifications || []).map((c: any) => ({
        name: c.name || '',
        issuer: c.issuer || '',
        issue_date: c.issue_date || null,
      })),
      publications: (optimizedContent.publications || []).map((p: any) => ({
        title: p.title || '',
        publisher: p.publisher || '',
        publication_date: p.publication_date || null,
      })),
    };

    // Use the existing createResume-then-updateResume pattern from the codebase
    const newResume = await this.retryOnConnDrop(() =>
      this.resumeBuilderService.createResume(userId, {
        template_id: templateId,
      }),
    );

    // Update with all optimized content (retry on dropped connection after long AI call)
    await this.retryOnConnDrop(() =>
      this.resumeBuilderService.updateResume(
        userId,
        newResume.id,
        updateResumeDto,
      ),
    );

    // Set the file_name and origin after creation
    await this.resumeRepository.update(
      { id: newResume.id },
      {
        file_name: fileName, // Clean file name without suffix
        is_manual: false,
        resume_origin: 'ai_generated',
        // Store improvements + source run ID in ats_report field (repurposed as metadata store)
        ats_report: JSON.stringify({
          _type: 'ats_optimizer_meta',
          improvements: (optimizedContent.improvements || []).filter((imp: any) => {
            // Filter out fake/trivial improvements
            if (!imp || !imp.original || !imp.improved) return false;
            const before = (imp.original || '').trim();
            const after = (imp.improved || '').trim();
            // Exact same text
            if (before.toLowerCase() === after.toLowerCase()) return false;
            // Normalize whitespace and compare — filter out "removed spaces" type changes
            const normalizedBefore = before.replace(/\s+/g, ' ').replace(/[^\w\s]/g, '').toLowerCase();
            const normalizedAfter = after.replace(/\s+/g, ' ').replace(/[^\w\s]/g, '').toLowerCase();
            if (normalizedBefore === normalizedAfter) return false;
            // Filter out changes that only remove version numbers or parenthetical details
            // (these are not meaningful ATS improvements)
            const beforeWords = normalizedBefore.split(' ').filter(Boolean);
            const afterWords = normalizedAfter.split(' ').filter(Boolean);
            const wordDiff = Math.abs(beforeWords.length - afterWords.length);
            // If the only change is removing 1-2 words from a long sentence, it's trivial
            if (beforeWords.length > 10 && wordDiff <= 2) {
              const commonWords = afterWords.filter(w => beforeWords.includes(w));
              if (commonWords.length / Math.max(beforeWords.length, afterWords.length) > 0.9) return false;
            }
            return true;
          }),
          source_ats_run_id: atsRunId,
        }),
      },
    );

    // Re-fetch updated resume
    const updated = await this.resumeBuilderService.getResumeById(
      userId,
      newResume.id,
    );
    return updated;
  }

  // ──────────────────────────────────────────────────────────────────────────────
  // Helpers (mirroring patterns from AIOptimizerService)
  // ──────────────────────────────────────────────────────────────────────────────

  private async resolveAtsRun(
    userId: number,
    resumeId: number,
    atsRunId?: number,
  ): Promise<AtsRun> {
    const where: any = { resume_id: resumeId, user_id: userId };
    if (atsRunId) where.id = atsRunId;

    const run = await this.atsRunRepository.findOne({
      where,
      order: { created_on: 'DESC' },
    });

    if (!run) {
      throw new NotFoundException(
        'No ATS report found for this resume. Please run an ATS scan first.',
      );
    }

    return run;
  }

  private async fetchTemplateHtml(templateId: number): Promise<string> {
    const cached = this.templateCache.get(templateId);
    if (cached && Date.now() - cached.cachedAt < this.CACHE_TTL_MS) {
      return cached.html;
    }

    const template = await this.templateRepository.findOne({
      where: { id: templateId },
    });
    if (!template)
      throw new NotFoundException(`Template ${templateId} not found`);

    const html = template.htmlCode || '';
    this.templateCache.set(templateId, { html, cachedAt: Date.now() });
    return html;
  }

  /**
   * Extract section order from template HTML by finding data-section attributes
   * in the order they appear in the HTML. This ensures the locked section order
   * matches exactly what the template defines.
   */
  private extractTemplateSectionOrder(templateHtml: string): string[] {
    // Match data-section attributes in order of appearance
    const sectionRegex = /data-section="([^"]+)"/g;
    const sections: string[] = [];
    const seen = new Set<string>();
    
    let match;
    while ((match = sectionRegex.exec(templateHtml)) !== null) {
      const rawSection = match[1].toLowerCase();
      // Normalize section names
      let section = rawSection;
      if (rawSection === 'about') section = 'summary';
      if (rawSection === 'experience') section = 'experiences';
      if (rawSection === 'education') section = 'educations';
      
      if (!seen.has(section)) {
        seen.add(section);
        sections.push(section);
      }
    }
    
    // Fallback: also check for id attributes if no data-section found
    if (sections.length === 0) {
      const idRegex = /id="(summary|experiences?|educations?|skills|projects|certifications|publications)"/gi;
      while ((match = idRegex.exec(templateHtml)) !== null) {
        let section = match[1].toLowerCase();
        if (section === 'experience') section = 'experiences';
        if (section === 'education') section = 'educations';
        
        if (!seen.has(section)) {
          seen.add(section);
          sections.push(section);
        }
      }
    }

    // If still no sections found, return default order
    if (sections.length === 0) {
      return [
        'summary',
        'experiences',
        'educations',
        'skills',
        'projects',
        'certifications',
        'publications',
      ];
    }

    return sections;
  }
}
