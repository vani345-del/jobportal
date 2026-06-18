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
import { OpenAIAssistantService } from './openai-assistant.service';
import {
  buildDefaultResumeFileName,
  isPlaceholderResumeName,
  sanitizeFilenameBase,
} from '../utils/resume-naming';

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
    private readonly openaiAssistantService: OpenAIAssistantService,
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
    estimatedAfterScore: number;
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

    // Extract contact info from parsed text if structured fields are missing
    const extractedInfo = this.extractContactInfo(parsedText);

    // ── 5. Call AI (patch-based approach - AI returns ONLY fields to improve) ──
    // Personal info comes ONLY from the resume — never fall back to cp.users table
    const optimizedContent = await this.callAtsAI({
      atsReport,
      pdfPath: sourceResume.pdf_path,
      resumeContent: {
        personal_info: {
          // For uploaded resumes with empty structured fields, pass the field as empty
          // so the AI knows to EXTRACT from the attached PDF. The AI prompt instructs:
          // "Extract ONLY if found in resume content/parsed_text"
          first_name: sanitize(
            sourceResume.first_name || extractedInfo.first_name || '',
          ),
          last_name: sanitize(
            sourceResume.last_name || extractedInfo.last_name || '',
          ),
          email: sanitize(sourceResume.email || extractedInfo.email || ''),
          phone: sanitize(sourceResume.mobile_no || extractedInfo.phone || ''),
          location: sanitize(sourceResume.city || extractedInfo.location || ''),
          linkedin_url: sanitize(
            sourceResume.linkedin_url || extractedInfo.linkedin_url || '',
          ),
          website_url: sanitize(
            sourceResume.website_url || extractedInfo.website_url || '',
          ),
          github_url: sanitize(
            sourceResume.github_url || extractedInfo.github_url || '',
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

    // ── 5b. Attach detected issues from ATS report for auto-diff classification ──
    optimizedContent._detectedBuzzwords = atsReport?.buzzwords?.detected || [];
    optimizedContent._detectedPronouns =
      atsReport?.personal_pronouns?.detected || [];

    // ── 6. Content preservation — ensure ALL source content is preserved ──────
    // Merge back any content that AI may have dropped
    this.preserveSourceContent(optimizedContent, sourceResume);

    // Date preservation is now handled directly in createOptimizedResume via sanitizeDate
    // + source fallback logic — no separate pass needed here.

    // ── 7b. Fix dates for uploaded resumes from the attached PDF ───────────────────
    // If source has no structured data for ANY section, extract dates from the attached PDF
    // Rely exclusively on sourceResume for structured dates to prevent cross-section date bleeding.

    // ── 7c. Ensure bullet points are preserved in descriptions ────────────────
    this.ensureBulletPoints(optimizedContent);

    // ── 7d. FINAL SAFETY NET: nuke any AI-emitted date that does not exist
    //        anywhere in parsed_text. This is the last line of defence after
    //        preserveSourceDates and fixDatesFromParsedText. If the AI sneaks a
    //        date past those, this will catch it. Source rows always win first.
    this.scrubFakeDatesAgainstSource(optimizedContent, sourceResume);

    // ── 8. Create new resume row with LOCKED section order ────────────────────
    // Pass the locked section order directly - do NOT compute or modify it
    const newResume = await this.createOptimizedResume(
      userId,
      dto.template_id,
      optimizedContent,
      sourceResume,
      lockedSectionOrder, // Use locked order, not computed
      atsRun.id,
      templateHtml,
      parsedText,
    );

    this.logger.log(
      `[ATS-OPT] Created optimized resume ${newResume.id} for user ${userId}`,
    );

    // ── 9. Estimate after-score from AI improvements ─────────────────────────
    const estimatedAfterScore = this.estimateAfterScore(
      atsReport,
      optimizedContent.improvements || [],
    );
    this.logger.log(
      `[ATS-OPT] Estimated after-score: ${beforeScore} → ${estimatedAfterScore}`,
    );

    // ── 10. Store a synthetic ATS run for the optimized resume ────────────────
    // This lets the frontend show the estimated score on the new resume card
    // WITHOUT consuming the user's ATS scan quota.
    try {
      const estimatedReport = this.buildEstimatedAtsReport(
        atsReport,
        optimizedContent.improvements || [],
        estimatedAfterScore,
      );
      const syntheticRun = this.atsRunRepository.create({
        user_id: userId,
        resume_id: newResume.id,
        snapshot_version: 1,
        score: estimatedAfterScore,
        score_band: this.calculateScoreBand(estimatedAfterScore),
        result_json: estimatedReport,
        source: 'builder',
      });
      await this.atsRunRepository.save(syntheticRun);
      this.logger.log(
        `[ATS-OPT] Stored synthetic ATS run ${syntheticRun.id} for resume ${newResume.id} with estimated score ${estimatedAfterScore}`,
      );
    } catch (err: any) {
      this.logger.warn(
        `[ATS-OPT] Failed to store synthetic ATS run: ${err?.message}`,
      );
    }

    return {
      resume: newResume,
      templateSections: lockedSectionOrder, // Return locked order
      beforeScore,
      estimatedAfterScore,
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

    // For uploaded resumes with no structured skills, extract from the attached PDF
    let parsedTextSkills: string[] = [];
    let parsedTextSkillsWithCategories: Array<{
      name: string;
      category: string;
    }> = [];
    if (srcSkillNames.length === 0 && sourceResume.parsed_text) {
      // Extract skills section from parsed text
      const text = sourceResume.parsed_text;
      // Stop at Accomplishments/Activities/Experience/Education sections (not just Experience)
      const skillsMatch = text.match(
        /(?:SKILLS|TECHNICAL SKILLS|CORE COMPETENCIES)[:\s]*\n([\s\S]*?)(?:\n(?:PROFESSIONAL EXPERIENCE|EXPERIENCE|EMPLOYMENT|EDUCATION|CERTIFICATIONS|PROJECTS|ACCOMPLISHMENTS?|ACTIVITIES|HONORS?|HOBBIES?|INTERESTS?|LANGUAGES?|$))/i,
      );
      if (skillsMatch) {
        const skillsBlock = skillsMatch[1];
        // Try to extract categorized skills (e.g., "Hardware: Dell, HPE, Cisco")
        const categoryLines = skillsBlock
          .split('\n')
          .filter((l: string) => l.includes(':'));
        if (categoryLines.length > 0) {
          for (const line of categoryLines) {
            const colonIdx = line.indexOf(':');
            if (colonIdx > 0) {
              const rawCategory = line
                .slice(0, colonIdx)
                .replace(/^[-•·*]\s*/, '')
                .trim();
              if (/^languages?$/i.test(rawCategory)) continue; // Do not treat languages as skills
              const skills = line
                .slice(colonIdx + 1)
                .split(/[,;]+/)
                .map((s: string) => s.trim())
                .filter((s: string) => s.length > 1 && s.length < 60);
              for (const skill of skills) {
                // FIX: Skip entries where the skill name equals the category name
                // (e.g., "Technology: Technology" → category="Technology", skill="Technology" — noise)
                if (skill.toLowerCase() === rawCategory.toLowerCase()) continue;
                // FIX: Skip generic category-label-only entries that aren't real skills
                const genericLabels = [
                  'technology',
                  'writing',
                  'business',
                  'management',
                  'communication',
                  'research',
                  'marketing',
                  'social sciences',
                  'languages',
                  'skills',
                ];
                if(
                  genericLabels.includes(skill.toLowerCase()) &&
                  skills.length === 1
                )
                  continue;
                parsedTextSkillsWithCategories.push({
                  name: skill,
                  category: rawCategory || 'Skills',
                });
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
            .filter(
              (s: string) => s.length > 1 && s.length < 60 && !s.includes(':'),
            );
          parsedTextSkills = rawSkills;
          parsedTextSkillsWithCategories = rawSkills.map((name: string) => ({
            name,
            category: 'Skills',
          }));
        }
      }
    }

    const effectiveSrcSkills =
      srcSkillNames.length > 0 ? srcSkillNames : parsedTextSkills;

    const aiSkillNames = (optimizedContent.skills || []).map((s: any) =>
      (typeof s === 'string' ? s : s.name || '').trim(),
    );

    if (
      effectiveSrcSkills.length > 0 &&
      aiSkillNames.length < effectiveSrcSkills.length
    ) {
      this.logger.warn(
        `[ATS-OPT] AI dropped skills (${aiSkillNames.length} < ${effectiveSrcSkills.length}) — restoring from source`,
      );
      // For uploaded resumes with categories, use the categorized version
      if (
        parsedTextSkillsWithCategories.length > 0 &&
        srcSkillNames.length === 0
      ) {
        // Merge: keep AI output but add back ALL missing skills with proper categories
        const aiSkillSet = new Set(
          aiSkillNames.map((n: string) => n.toLowerCase()),
        );
        const missingSkills = parsedTextSkillsWithCategories.filter(
          (s) => !aiSkillSet.has(s.name.toLowerCase()),
        );
        optimizedContent.skills = [
          ...(optimizedContent.skills || []),
          ...missingSkills,
        ];
      } else {
        // Merge: keep AI output but add back missing skills
        const aiSkillSet = new Set(
          aiSkillNames.map((n: string) => n.toLowerCase()),
        );
        const missingSkills = effectiveSrcSkills
          .filter((name: string) => !aiSkillSet.has(name.toLowerCase()))
          .map((name: string) => ({ name, category: 'Skills' }));
        optimizedContent.skills = [
          ...(optimizedContent.skills || []),
          ...missingSkills,
        ];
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

  // Preserve dates logic has been removed as it aggressively wiped out perfectly valid AI-extracted dates.
  // The ATS mapping logic already safely falls back to `sourceEdu` dates if the AI fails to extract them,
  // so this safety net was redundant and destructive.

  /**
   * FINAL safety net for fake AI dates.
   *
   * Policy (per-section, applied after preserveSourceDates + fixDatesFromParsedText):
   *  - If a source row exists at the same index and HAS a date, force it onto
   *    the AI item. The AI value is never trusted over a real source value.
   *  - If a source row exists at the same index but has NO date, AND the AI
   *    date does not appear as a substring in parsed_text in any plausible
   *    format (MM/YYYY, M/YYYY, YYYY, "Month YYYY"), null the AI date.
   *  - If there is no source row at all (uploaded resume), apply the same
   *    parsed_text validation: only keep AI dates that literally appear there.
   *
   * Kept conservative: we accept a wide set of date-like substrings to avoid
   * stripping legitimate values. False negatives (a real date the AI emitted
   * that we strip) can be re-extracted by fixDatesFromParsedText on the next
   * run; false positives (a fabricated date that survives) is the bug we're
   * fixing, and that costs the user trust.
   */
  private scrubFakeDatesAgainstSource(
    optimizedContent: any,
    sourceResume: Resume,
  ): void {
    const parsedText = (sourceResume.parsed_text || '').toLowerCase();

    // Build candidate string forms of a date so a substring check works
    // regardless of how the date is written in the attached PDF.
    const dateCandidates = (raw: any): string[] => {
      if (!raw) return [];
      const s = String(raw).trim();
      if (!s) return [];
      const out = new Set<string>();
      out.add(s.toLowerCase());
      // Date object → ISO
      const d = raw instanceof Date ? raw : new Date(s);
      if (!isNaN(d.getTime())) {
        const y = d.getUTCFullYear();
        const m = d.getUTCMonth(); // 0-11
        const monthNames = [
          'jan',
          'feb',
          'mar',
          'apr',
          'may',
          'jun',
          'jul',
          'aug',
          'sep',
          'oct',
          'nov',
          'dec',
        ];
        const longMonths = [
          'january',
          'february',
          'march',
          'april',
          'may',
          'june',
          'july',
          'august',
          'september',
          'october',
          'november',
          'december',
        ];
        out.add(`${y}`);
        out.add(`${m + 1}/${y}`);
        out.add(`${String(m + 1).padStart(2, '0')}/${y}`);
        out.add(`${m + 1}-${y}`);
        out.add(`${String(m + 1).padStart(2, '0')}-${y}`);
        out.add(`${y}-${String(m + 1).padStart(2, '0')}`);
        out.add(`${monthNames[m]} ${y}`);
        out.add(`${longMonths[m]} ${y}`);
      }
      return Array.from(out);
    };

    const isPresentValue = (raw: any): boolean => {
      if (!raw) return false;
      const s = String(raw).trim().toLowerCase();
      return ['present', 'current', 'now', 'ongoing'].includes(s);
    };

    const dateAppearsInSource = (raw: any): boolean => {
      if (isPresentValue(raw))
        return parsedText.includes('present') || parsedText.includes('current');
      const candidates = dateCandidates(raw);
      return candidates.some((c) => c && parsedText.includes(c));
    };

    const scrubItem = (
      item: any,
      sourceItem: any,
      dateFields: Array<{ ai: string; src?: string }>,
    ) => {
      for (const { ai, src } of dateFields) {
        const sourceVal = src ? sourceItem?.[src] : sourceItem?.[ai];
        if (sourceVal != null && sourceVal !== '') {
          // Source has a real date — always wins.
          item[ai] = sourceVal;
          continue;
        }
        // Source has no date for this field. Validate the AI date against parsed_text.
        const aiVal = item[ai];
        if (aiVal == null || aiVal === '') continue;
        if (!dateAppearsInSource(aiVal)) {
          this.logger.warn(
            `[ATS-OPT][SCRUB] Nulling fabricated ${ai}=${String(aiVal).slice(0, 30)} (not found in parsed_text)`,
          );
          item[ai] = null;
        }
      }
    };

    const expFields = [{ ai: 'start_date' }, { ai: 'end_date' }];
    const eduFields = [
      { ai: 'start_date' },
      { ai: 'end_date' },
      { ai: 'start_year' },
      { ai: 'end_year' },
    ];
    const projFields = [{ ai: 'start_date' }, { ai: 'end_date' }];
    const certFields = [{ ai: 'issue_date' }, { ai: 'expiry_date' }];
    const pubFields = [
      { ai: 'publication_date', src: 'publication_date' },
      { ai: 'publication_date', src: 'issue_date' },
      { ai: 'issue_date' },
    ];

    (optimizedContent.certifications || []).forEach((item: any, i: number) =>
      scrubItem(item, (sourceResume.certifications || [])[i], certFields),
    );
    (optimizedContent.publications || []).forEach((item: any, i: number) =>
      scrubItem(item, (sourceResume.publications || [])[i], pubFields),
    );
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

    const ensureBullets = (
      desc: string | string[] | undefined | null,
    ): string => {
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
            .map((s) => s.trim())
            .filter((s) => s.length > 0)
            .map((s) => (s.endsWith('.') ? s : s + '.'))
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
    for (const exp of optimizedContent.experiences || []) {
      // Handle array bullets format
      if (
        Array.isArray(exp.bullets) &&
        exp.bullets.length > 0 &&
        (!exp.description || !exp.description.trim())
      ) {
        exp.description = ensureBullets(exp.bullets);
      } else if (exp.description) {
        exp.description = ensureBullets(exp.description);
      }
    }

    // Fix project descriptions
    for (const proj of optimizedContent.projects || []) {
      if (
        Array.isArray(proj.bullets) &&
        proj.bullets.length > 0 &&
        (!proj.description || !proj.description.trim())
      ) {
        proj.description = ensureBullets(proj.bullets);
      } else if (proj.description) {
        proj.description = ensureBullets(proj.description);
      }
    }
  }

  // ──────────────────────────────────────────────────────────────────────────────
  // AI call
  // ──────────────────────────────────────────────────────────────────────────────

  /**
   * Count how many distinct experience entries exist in parsed_text.
   * Used to inject an explicit count into the AI prompt for uploaded resumes
   * where sourceResume.experiences[] is empty.
   */
  private countExperiencesInParsedText(parsedText: string): number {
    if (!parsedText) return 0;
    const lines = parsedText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    let count = 0;
    // Detect job title lines followed by a date pattern within the next few lines
    // A job entry typically has: ROLE NAME (all-caps or title case) + date range
    const datePattern =
      /(?:\d{1,2}\/\d{2,4}|(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+\d{4}|\d{4}\s*[-–]\s*(?:\d{4}|present|current))/i;
    const sectionHeadings =
      /^(skills?|education|certifications?|projects?|publications?|accomplishments?|activities|honors?|languages?|summary|objective|profile)$/i;
    let i = 0;
    while (i < lines.length) {
      const line = lines[i];
      // Skip known section headings
      if (sectionHeadings.test(line)) {
        i++;
        continue;
      }
      // Check if this line has a date or if the next 3 lines have a date
      const windowEnd = Math.min(i + 4, lines.length);
      const window = lines.slice(i, windowEnd).join(' ');
      if (datePattern.test(window) && line.length > 3 && line.length < 80) {
        // Make sure this looks like a job title/company line (not a bullet point)
        if (!/^[•\-\*]/.test(line)) {
          count++;
          // Skip ahead past the date lines to avoid double-counting
          i = windowEnd;
          continue;
        }
      }
      i++;
    }
    return count;
  }

  private async callAtsAI(payload: {
    atsReport: any;
    pdfPath: string | null;
    resumeContent: any;
  }): Promise<any> {
    const { atsReport, pdfPath, resumeContent } = payload;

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

=== CRITICAL RULE: BEFORE/AFTER DOCUMENTATION ===
You MUST document every single change you make in the 'improvements' array. Provide the exact text BEFORE and AFTER. This array is the only way the system knows what you did.
If you fix grammar, reword a bullet point, add a metric, or remove a buzzword, YOU MUST ADD AN ENTRY to the improvements array.
WARNING: IF YOU RETURN AN EMPTY "improvements" ARRAY ([]), YOU WILL BE PENALIZED AND THE USER WILL FAIL THEIR JOB APPLICATION. You MUST generate at least 5 improvements if you change the resume. Do NOT be lazy.

=== CRITICAL: PATCH-BASED APPROACH ===
Return ONLY the resume fields (like experiences, skills) that need improvement. Omit resume fields that don't need changes.
HOWEVER, YOU MUST ALWAYS INCLUDE THE "improvements" ARRAY IN YOUR JSON OUTPUT.
The system will merge your modified resume fields with the original resume, preserving everything you don't return.

=== ABSOLUTE RULES (NEVER VIOLATE) ===
1. NEVER invent fake experience, companies, education, degrees, dates, or metrics
2. ALWAYS extract contact details (name, phone, email, LinkedIn, address, website, GitHub) from the attached PDF even if the personal_info fields are empty. The attached PDF is the source of truth for contact information. Return empty string '' ONLY if the field truly does not exist anywhere in the attached PDF.
3. NEVER add achievements or numbers not in the original resume
4. NEVER create fake URLs or credentials. If no LinkedIn/website/GitHub URL exists in the resume, return '' — do NOT generate placeholder URLs like "www.website.com"
5. ONLY work with content that exists in the original resume
6. DO NOT introduce new buzzwords or vague claims (e.g., "hardworking", "motivated", "dynamic")
7. You MUST preserve ALL original content - never remove jobs, education, projects, skills, certifications, or achievements
8. PRESERVE DATES: Extract start_date and end_date EXACTLY as they appear in the parsed text (e.g., 'Oct 2023', '2020-05-01', 'Present'). NEVER invent or hallucinate dates. If a date is missing, return an empty string.
9. CERTIFICATIONS ONLY: When extracting certifications from the attached PDF, ONLY include items from the "Certifications" section. STOP at any of these section headings: Accomplishments, Activities, Honors, Awards, Hobbies, Interests. Do NOT include accomplishments, fellowship memberships, program memberships, or activity items as certifications.
10. PRESERVE EXPERIENCE ORDER: The experiences MUST be extracted and listed in the exact same chronological order as they appear in the attached PDF. Do NOT sort or reorder them.

=== CONTENT PRESERVATION RULES ===
- If the source structured data has experiences, your output MUST have the SAME number of experience entries
- If the source has 3 projects, your output MUST have 3 projects  
- If the source has 10 skills, your output MUST have at least 10 skills
- NEVER drop or omit any items from any section
- You may IMPROVE text quality but NEVER REMOVE content
- PRESERVE ALL BULLET POINTS: If a job has 12 bullet points, your output MUST have 12 bullet points for that job
- YOU MUST REWRITE AND OPTIMIZE every single experience bullet point to start with a strong action verb. Do NOT just copy the original text. Do NOT just add a bullet character. Change the wording to be more professional!
- Each bullet point in the description MUST be separated by a newline character (\n)
- Do NOT merge multiple bullet points into a single paragraph
- Do NOT summarize or condense bullet points — keep each one as a separate line
- PRESERVE ALL SKILLS: Include every skill category and every skill from the source. You may ADD skills found in the resume text but NEVER REMOVE existing skills. The output skills array must be a SUPERSET of the input skills.
- PRESERVE ALL PROJECT TITLES: Copy project titles EXACTLY as they appear in the source. Never rename, abbreviate, or omit project titles.
- If the source has certifications, projects, or publications sections, your output MUST include them
- NEVER invent "May 2026" or current date — only extract dates that actually exist in the text

=== TEMPLATE LAYOUT CONSTRAINTS ===
- Keep bullet points under 150 characters to fit template column width
- Use concise, impactful language that fits within template constraints
- Do NOT add long paragraphs; keep each bullet 1-2 lines

=== WHAT YOU MAY DO ===
- If the source has an existing professional summary, PRESERVE its structure and length — only make targeted fixes (remove pronouns, replace buzzwords, fix grammar). Do NOT rewrite a good summary from scratch.
- Add professional summary ONLY if missing — generate ONLY from existing content (experience, skills, education)
- Fix all grammar and spelling errors
- Remove personal pronouns (I, me, my, myself) — rewrite in third-person professional style
- Replace buzzwords with specific, factual wording already implied by the resume
- Add action verbs to bullet points (rewrite existing bullets, not invent new achievements)
- Improve bullet point formatting and structure
- Improve ATS readability (clear section headings, clean structure)
- Improve professional tone throughout
- Replace the headline ONLY if it looks like a file name (contains underscores, version numbers, file extensions, or parenthetical numbers) — extract the actual headline/role from the top of the resume text (e.g., "Backend Developer"). If no explicit professional title exists at the top, leave it as an empty string. DO NOT derive or fallback to a job title from the experience section.
- If the headline is empty or missing, do NOT generate one — leave the headline field as an empty string
- Do NOT rewrite the headline if it already contains a valid professional role/title (e.g., "Software Engineer", "Senior Data Analyst")
- Improve skills section formatting and completeness (based on what is actually in the resume)
- Extract skills and keywords already present in the resume text/experience and include them in the skills section (do NOT invent new skills)
- NEVER remove any existing skills — you may only ADD skills that are already mentioned elsewhere in the resume
- NEVER use a category name as a skill name (e.g. do NOT add "Technology" or "Writing" or "Business" as a skill — these are categories, not skills)
- NEVER include spoken languages (e.g. English, Hindi, Telugu, Spanish) in the skills section. Languages belong in a separate section.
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

**CRITICAL INSTRUCTION**: You MUST find and fix at least 10-15 issues in this resume. Every resume has room for improvement. Actively look for:
- Buzzwords to replace (passionate, results-driven, hardworking, team player, etc.)
- Personal pronouns to remove (I, me, my, myself)
- Weak verbs to strengthen (Managed → Led, Worked on → Delivered, Helped with → Implemented)
- Grammar/spelling errors
- Vague statements to make specific
If you don't find at least 10 improvements, you are not looking hard enough!

Missing sections: ${missing.length > 0 ? missing.join(', ') : 'None'}
Recruiter issues (DO NOT INVENT DATA): ${recruiterIssues.length > 0 ? recruiterIssues.join('; ') : 'None'}
Personal pronouns detected: ${pronouns || 'None'}
Buzzwords detected: ${buzzwords || 'None'}
Keyword balance: ${bestPracticesFeedback}

Specific issues:
${issueLines.length > 0 ? issueLines.join('\n') : 'No specific grammar/readability issues flagged'}

=== TARGETED FIXES REQUIRED ===
${(() => {
  const targetedFixes: string[] = [];
  const detectedBuzzwords = atsReport?.buzzwords?.detected || [];
  if (detectedBuzzwords.length > 0) {
    targetedFixes.push(
      `BUZZWORDS TO REPLACE (these exact words MUST be removed or replaced with specific, factual alternatives):\n` +
        detectedBuzzwords
          .map(
            (bw: string) =>
              `  - "${bw}" → replace with a specific, measurable descriptor`,
          )
          .join('\n'),
    );
  }
  const detectedPronouns = atsReport?.personal_pronouns?.detected || [];
  if (detectedPronouns.length > 0) {
    targetedFixes.push(
      `PRONOUNS TO REMOVE (rewrite sentences to eliminate these):\n` +
        detectedPronouns.map((p: string) => `  - "${p}"`).join('\n'),
    );
  }
  if ((catScores.action_verbs || 0) < 2) {
    targetedFixes.push(
      `ACTION VERBS NEEDED: Score is ${catScores.action_verbs}/3. Rewrite bullet points to start with strong action verbs (Led, Developed, Implemented, Optimized, etc.)`,
    );
  }
  return targetedFixes.length > 0
    ? targetedFixes.join('\n\n')
    : 'No targeted fixes required — all categories passing.';
})()}

=== IMPROVEMENTS ANTI-PATTERNS (NEVER report these as improvements) ===
- Adding bullet point characters (•, -, *) to lines — this is formatting, not content
- Restructuring skills into categories — this is reorganization, not improvement
- Adding spaces after colons in skills — this is whitespace, not content
- Re-ordering bullet points — this is structural, not content
- Converting paragraphs to bullet lists — this is formatting, not content

=== CRITICAL: IMPROVEMENTS FOR UPLOADED RESUMES ===
For uploaded resumes where you are extracting content from the attached PDF:
- If the PDF text contains buzzwords (passionate, results-driven, etc.) and you replace them with specific descriptors → REPORT as improvement type "buzzword"
- If the PDF text contains pronouns (I, me, my) and you remove them → REPORT as improvement type "pronoun"
- If the PDF bullet points lack action verbs and you add them → REPORT as improvement type "action_verb"
- If the PDF has grammar/spelling errors and you fix them → REPORT as improvement type "grammar"
- You MUST extract the EXACT ORIGINAL text from the PDF as the "original" field and show your improved version in the "improved" field
- Simply extracting unchanged text is NOT an improvement — you must show what you CHANGED

=== ONLY report improvements where WORDS ACTUALLY CHANGED ===
- A buzzword was replaced with a specific descriptor
- A pronoun was removed and sentence restructured
- A weak verb was replaced with a strong action verb
- Grammar was corrected (subject-verb agreement, tense, etc.)
- A vague claim was replaced with a specific, factual statement
- A professional summary was added or meaningfully rewritten

=== OUTPUT FORMAT ===
Return ONLY valid JSON (no markdown, no explanation). Use this exact structure:

{
  "personal_info": {
    "first_name": "REQUIRED: Extract first name from the attached PDF. Return empty string '' if not found. Do NOT hallucinate.",
    "last_name": "REQUIRED: Extract last name from the attached PDF. Return empty string '' if not found. Do NOT hallucinate.",
    "email": "REQUIRED: Extract email address from the attached PDF. Return empty string '' if not found. Do NOT hallucinate.",
    "phone": "REQUIRED: Extract phone number from the attached PDF. Return empty string '' if not found. Do NOT hallucinate.",
    "location": "Extract city/state/address from the attached PDF. Return empty string '' if not found. Do NOT hallucinate.",
    "linkedin_url": "Extract LinkedIn URL from the attached PDF. Return empty string '' if not found.",
    "website_url": "Extract personal portfolio/website URL ONLY from the contact info header. Return empty string '' if not found. Do NOT extract company websites from the experience section.",
    "github_url": "Extract GitHub URL from the attached PDF. Return empty string '' if not found."
  },
  "headline": "string — ATS-friendly professional headline. Extract it EXACTLY from the top of the resume (e.g., 'Backend Developer'). If there is no explicit professional title at the top, return an empty string. NEVER generate or make up a title, and NEVER return a file name.",
  "about": "string — professional summary. If the source already has a good summary, PRESERVE its structure and length — only fix pronouns, buzzwords, and grammar. Only generate a new 3-4 sentence summary if the source summary is empty or very poor quality. Never use personal pronouns.",
  "experiences": [
    {
      "role": "exact role from source",
      "company": "exact company from source",
      "start_date": "extract exactly from source (e.g. 'Oct 2023' or '2020-05-01')",
      "end_date": "extract exactly from source (e.g. 'Jul 2025' or 'Present')",
      "is_current": "boolean: true if 'Present' or 'Current' in source, false otherwise",
      "description": "REQUIRED: bullet points joined with \\n newlines. Each line starts with • U+2022. Example: '• Managed backup operations for 500+ VMs achieving 99.99% uptime\\n• Deployed VMware vSphere environments including vCenter Server and ESXi hosts\\n• Monitored system performance using vRealize Operations'. NEVER return as a single paragraph. NEVER merge bullets. ALWAYS separate with \\n.",
      "bullets": ["alternative format: array of bullet strings (without • prefix). System will join them. Use this if you find it easier."]
    }
  ],
  "educations": [
    {
      "degree": "exact from source",
      "field_of_study": "exact from source",
      "school_name": "exact institution name from source — NEVER include city/state/location here (put that in the location field instead). Example: 'University of Dayton' NOT 'University of Dayton, Ohio'",
      "location": "exact from source — NEVER omit city/state/country",
      "start_date": "extract exactly from source (e.g. 'Oct 2023' or '2020-05-01')",
      "end_date": "extract exactly from source (e.g. 'Jul 2025' or 'Present')",
      "gpa": "Use ONLY the numeric value (e.g. '4.0' or '9.0') — NEVER prefix it with 'GPA:'. If none exists, leave empty.",
      "description": "optional improved description, factual only"
    }
  ],
  "skills": [
    { "name": "skill name", "category": "category name" }
  ],
  "projects": [
    {
      "title": "EXACT title from source — NEVER change or omit project titles",
      "description": "REQUIRED: bullet points joined with \\n newlines. Each line starts with • U+2022. NEVER return as a paragraph. ALWAYS separate bullets with \\n.",
      "bullets": ["alternative: array of bullet strings"]
    }
  ],
  "certifications": [
    {
      "name": "exact from source",
      "issuer": "exact from source"
    }
  ],
  "publications": [
    {
      "title": "exact from source",
      "publisher": "exact from source",
      "authors": "exact from source",
      "journal": "exact from source",
      "url": "exact from source"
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
1. You MUST document EVERY SINGLE change you make — not just 2-3 examples. If you changed 10 bullets, include 10 improvement entries.
2. For EACH experience bullet you rewrite, add an improvement entry with type "action_verb" or "grammar" and section "experiences"
3. For EACH buzzword you remove, add an improvement entry with type "buzzword"
4. For EACH pronoun you remove, add an improvement entry with type "pronoun"
5. If you improve/add a summary, add an improvement entry with type "summary"
6. DO NOT report skills categorization or text extraction as an improvement. Only report actual wording changes.
7. If you improve structure, add an improvement entry with type "structure"
8. FULL SENTENCES ONLY: The "original" field must contain the FULL, COMPLETE original bullet point or sentence from the PDF. DO NOT return small text fragments or incomplete sentences!
9. FULL SENTENCES ONLY: The "improved" field must contain the FULL, COMPLETE improved bullet point or sentence. DO NOT return small text fragments!
10. NEVER have original === improved — if they're the same, don't include it
11. **UPLOADED RESUMES CRITICAL**: When extracting from an attached PDF, you MUST actively look for and fix: buzzwords, pronouns, weak action verbs, grammar errors. Extract the EXACT text from the PDF as "original" and show your improved version. The user expects to see 10-20 improvements minimum.
12. Aim for 10-20 improvements minimum for a typical resume optimization (especially for uploaded PDFs)
13. WORK EXPERIENCE IS CRITICAL: Every rewritten bullet point in experiences MUST have a corresponding improvement entry. Do NOT skip any.
14. If you rewrite a bullet from "Managed team of developers" to "Led cross-functional team of 8 developers delivering 3 major releases", that is ONE improvement entry with original="Managed team of developers" and improved="Led cross-functional team of 8 developers delivering 3 major releases"
15. The review page shows NOTHING if you don't add improvement entries — the user will think nothing was optimized
Each improvement must use the correct "type" so the ATS score estimator can credit the right category.
`;

    const parsedText = resumeContent.parsed_text || '';
    const missingSectionsToExtract: string[] = [];
    const lowerText = parsedText.toLowerCase();

    if ((resumeContent.educations || []).length === 0) {
      // Only extract if the keyword appears as a standalone section heading, not mid-sentence
      if (
        /^\s*(EDUCATION|ACADEMIC BACKGROUND|EDUCATIONAL QUALIFICATIONS)\s*$/im.test(
          lowerText,
        ) ||
        /^\s*(university|college)\b/im.test(lowerText) ||
        /^\s*(bachelor|master|degree|diploma|b\.?s\.?c|m\.?s\.?c|mca|bca)\b/im.test(
          lowerText,
        )
      ) {
        missingSectionsToExtract.push('educations');
      }
    }

    // Count experiences from the attached PDF for uploaded resumes with no structured data
    const parsedExpCount =
      (resumeContent.experiences || []).length === 0
        ? this.countExperiencesInParsedText(parsedText)
        : 0;

    if ((resumeContent.experiences || []).length === 0) {
      // Only extract if there is an actual EXPERIENCE / WORK HISTORY heading line
      if (
        /^\s*(PROFESSIONAL EXPERIENCE|WORK EXPERIENCE|EMPLOYMENT HISTORY|WORK HISTORY|EXPERIENCE)\s*$/im.test(
          parsedText,
        ) ||
        /^\s*(EMPLOYMENT|PROFESSIONAL HISTORY)\s*$/im.test(parsedText)
      ) {
        missingSectionsToExtract.push('experiences');
      }
    }

    if ((resumeContent.projects || []).length === 0) {
      if (
        /^\s*(PROJECTS?|PERSONAL PROJECTS?|ACADEMIC PROJECTS?)\s*$/im.test(
          parsedText,
        )
      ) {
        missingSectionsToExtract.push('projects');
      }
    }

    if ((resumeContent.certifications || []).length === 0) {
      if (
        /^\s*(CERTIFICATIONS?|LICENSES?|CREDENTIALS?)\s*$/im.test(parsedText)
      ) {
        missingSectionsToExtract.push('certifications');
      }
    }

    if ((resumeContent.publications || []).length === 0) {
      if (
        /^\s*(PUBLICATIONS?|PUBLISHED WORKS?|PATENTS?)\s*$/im.test(parsedText)
      ) {
        missingSectionsToExtract.push('publications');
      }
    }

        // Remove parsed_text from the AI's view so it is strictly forced to use the attached PDF
    const aiPayload = { ...resumeContent };
    delete aiPayload.parsed_text;
    let userMessage = `Here is the current resume content to optimize:\n\n${JSON.stringify(aiPayload, null, 2)}`;

    if (missingSectionsToExtract.length > 0) {
      userMessage += `\n\n=== CRITICAL EXTRACTION REQUEST ===\n`;
      userMessage += `The following sections exist in the attached PDF but are currently empty in the structured input. You MUST extract these sections from the 'parsed_text' and return them in your JSON response:\n`;
      for (const section of missingSectionsToExtract) {
        userMessage += `- ${section} (extract all items for this section from the attached PDF and populate the '${section}' array in the output JSON. Do NOT omit or leave it empty!)\n`;
      }
      userMessage += `\nNOTE: Do NOT report the mere extraction or categorization of these sections as "improvements". Only report actual optimizations (like rewrites, buzzword removal, action verbs) that you apply TO the extracted text.\n`;
    }

    // For uploaded resumes, inject the estimated experience count from the attached PDF
    if (parsedExpCount > 0) {
      userMessage += `\n\n=== EXPERIENCE COUNT ENFORCEMENT ===\n`;
      userMessage += `This uploaded resume contains approximately ${parsedExpCount} distinct experience/job entries in the attached PDF. Your output MUST contain EXACTLY ${parsedExpCount} experience entries in the "experiences" array. Do NOT merge multiple jobs into one. Do NOT drop any job. Extract every separate role with its own company, dates, and bullet points.\n`;
    }

    try {
      const raw = await this.openaiAssistantService.runAssistantTask(
        'ATS Optimizer AI',
        'You are an expert ATS resume optimizer.',
        systemPrompt + '\\n\\n' + userMessage,
        pdfPath,
        0.2
      );
      this.logger.log(`[ATS-OPT] AI returned ${raw.improvements?.length || 0} improvements`);
      
      // Critical validation: AI should return at least 5 improvements for any resume
      if (!raw.improvements || raw.improvements.length === 0) {
        this.logger.error(`[ATS-OPT] CRITICAL ERROR: AI returned ZERO improvements. This is a bug - every resume should have improvements.`);
        this.logger.error(`[ATS-OPT] ATS Report scores: ${JSON.stringify(catScores)}`);
        this.logger.error(`[ATS-OPT] Detected buzzwords: ${buzzwords || 'none'}`);
        this.logger.error(`[ATS-OPT] Detected pronouns: ${pronouns || 'none'}`);
        // Don't throw error - let it continue but log extensively for debugging
      } else if (raw.improvements.length < 5) {
        this.logger.warn(`[ATS-OPT] WARNING: AI returned only ${raw.improvements.length} improvements (expected 10-20). Resume may not be fully optimized.`);
      }
      
      this.logger.log(`[ATS-OPT] RAW IMPROVEMENTS SAMPLE: ${JSON.stringify((raw.improvements || []).slice(0, 3))}`);
      return raw;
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
    templateHtml: string = '',
    parsedText: string = '',
  ): Promise<Resume> {
    const sourceHeadline = (sourceResume.headline || '').trim();
    const isUploadedResume =
      sourceResume.resume_origin === 'user_upload' || sourceResume.is_manual;
    const headlineIsEmpty = !sourceHeadline;
    const fileNameWithoutExt = (sourceResume.file_name || '')
      .replace(/\.[^/.]+$/, '')
      .trim()
      .toLowerCase();
    const sourceHeadlineLower = sourceHeadline.toLowerCase();
    const headlineLooksLikeFilename = sourceHeadline
      ? /[_\(\)\d]{3,}|\.pdf|\.docx/i.test(sourceHeadline) ||
        sourceHeadlineLower === 'resume' ||
        sourceHeadlineLower === 'my resume' ||
        sourceHeadlineLower === 'new resume' ||
        sourceHeadlineLower === 'untitled resume' ||
        sourceHeadlineLower === fileNameWithoutExt
      : false;

    let resolvedHeadline: string;
    if (headlineIsEmpty || headlineLooksLikeFilename) {
      // Prefer AI-extracted headline. If AI couldn't find one, leave empty.
      // Do NOT fall back to experience role — that causes hallucinated headlines.
      resolvedHeadline = (optimizedContent.headline || '').trim();
    } else {
      // Keep the existing role name
      resolvedHeadline = sourceHeadline;
    }

    // File name logic:
    // Use the same naming logic as the job match flow: buildDefaultResumeFileName
    // This generates a clean "FirstName_LastName_Role" format without extensions or suffixes.
    // For uploaded resumes, use AI-extracted personal info (same as job match flow does).
    const extractedInfoForName = this.extractContactInfo(parsedText);
    const fileName = buildDefaultResumeFileName({
      first_name:
        optimizedContent.personal_info?.first_name ||
        sourceResume.first_name ||
        extractedInfoForName.first_name ||
        (sourceResume as any).user?.first_name ||
        '',
      last_name:
        optimizedContent.personal_info?.last_name ||
        sourceResume.last_name ||
        extractedInfoForName.last_name ||
        (sourceResume as any).user?.last_name ||
        '',
      headline:
        resolvedHeadline ||
        (headlineLooksLikeFilename ? '' : sourceResume.headline) ||
        '',
      job_id: null,
      resume_origin: 'ai_generated',
      experiences: sourceResume.experiences || [],
      user: (sourceResume as any).user || null,
    });

    // Personal info resolution:
    // For SAVED resumes (non-manual, built on website): use resume fields directly — they are authoritative
    // For UPLOADED/MANUAL resumes: use resume fields + AI-extracted data with validation
    let resolvedPersonalInfo: any;

    if (!isUploadedResume) {
      // Saved resume: use stored fields directly, no AI validation needed
      resolvedPersonalInfo = {
        first_name: sourceResume.first_name || '',
        last_name: sourceResume.last_name || '',
        email: sourceResume.email || '',
        phone: sourceResume.mobile_no || '',
        address: sourceResume.city || '',
        linkedin: sourceResume.linkedin_url || '',
        website: sourceResume.website_url || '',
        github: sourceResume.github_url || '',
      };
    } else {
      // Uploaded/manual resume: trust source DB fields first, then AI-extracted values,
      // then regex-extracted values from the attached PDF as final fallback.
      // The regex extractContactInfo reliably extracts emails, phones, URLs from text.
      resolvedPersonalInfo = {
        first_name:
          sourceResume.first_name ||
          (optimizedContent.personal_info?.first_name || '').trim() ||
          extractedInfoForName.first_name ||
          '',
        last_name:
          sourceResume.last_name ||
          (optimizedContent.personal_info?.last_name || '').trim() ||
          extractedInfoForName.last_name ||
          '',
        email:
          sourceResume.email ||
          (optimizedContent.personal_info?.email || '').trim() ||
          extractedInfoForName.email ||
          '',
        phone:
          sourceResume.mobile_no ||
          (optimizedContent.personal_info?.phone || '').trim() ||
          extractedInfoForName.phone ||
          '',
        address:
          sourceResume.city ||
          (
            optimizedContent.personal_info?.location ||
            optimizedContent.personal_info?.address ||
            ''
          ).trim() ||
          extractedInfoForName.location ||
          '',
        linkedin:
          sourceResume.linkedin_url ||
          (
            optimizedContent.personal_info?.linkedin_url ||
            optimizedContent.personal_info?.linkedin ||
            ''
          ).trim() ||
          extractedInfoForName.linkedin_url ||
          '',
        website:
          sourceResume.website_url ||
          (
            optimizedContent.personal_info?.website_url ||
            optimizedContent.personal_info?.website ||
            ''
          ).trim() ||
          extractedInfoForName.website_url ||
          '',
        github:
          sourceResume.github_url ||
          (
            optimizedContent.personal_info?.github_url ||
            optimizedContent.personal_info?.github ||
            ''
          ).trim() ||
          extractedInfoForName.github_url ||
          '',
      };
    }

    const updateResumeDto: any = {
      template_id: templateId,
      headline: resolvedHeadline,
      about: optimizedContent.about || sourceResume.about || '',
      // Personal info: from resume fields + AI-extracted data only (never cp.users)
      personal_info: resolvedPersonalInfo,
      // Use LOCKED section order - do NOT allow AI to override
      section_order: lockedSectionOrder,

      experiences: (optimizedContent.experiences || []).map(
        (exp: any, idx: number) => {
          const sourceExp = (sourceResume.experiences || [])[idx] as any;

          const sanitizeDate = (v: any): string => {
            if (!v || typeof v !== 'string') return '';
            const t = v.trim();
            if (!t) return '';
            const INVALID = [
              'present',
              'current',
              'now',
              'today',
              'ongoing',
              'n/a',
              'na',
              '-',
              '—',
            ];
            if (INVALID.includes(t.toLowerCase())) return '';
            return t;
          };

          let startDate = sanitizeDate(exp.start_date);
          let endDate = sanitizeDate(exp.end_date);
          if (!startDate && sourceExp?.start_date) {
            startDate =
              typeof sourceExp.start_date === 'string'
                ? sourceExp.start_date
                : sourceExp.start_date instanceof Date
                  ? sourceExp.start_date.toISOString().split('T')[0]
                  : '';
          }
          if (!endDate && sourceExp?.end_date) {
            endDate =
              typeof sourceExp.end_date === 'string'
                ? sourceExp.end_date
                : sourceExp.end_date instanceof Date
                  ? sourceExp.end_date.toISOString().split('T')[0]
                  : '';
          }

          return {
            role: exp.role || sourceExp?.role || '',
            company:
              exp.company ||
              sourceExp?.company_name ||
              sourceExp?.company ||
              '',
            start_date: startDate || null,
            end_date: endDate || null,
            is_current: exp.is_current ?? sourceExp?.is_current ?? false,
            description: exp.description || sourceExp?.description || '',
          };
        },
      ),
      educations: (optimizedContent.educations || []).map(
        (edu: any, idx: number) => {
          const sourceEdu = (sourceResume.educations || [])[idx] as any;

          // Resolve institution name — strip location suffix if it was appended
          let institution =
            edu.school_name ||
            edu.institution ||
            edu.school ||
            sourceEdu?.school_name ||
            '';
          let location = edu.location || sourceEdu?.location || '';

          // If location is missing but institution contains a comma, extract the location
          // to ensure it renders correctly on the right side of the template.
          if (!location && institution.includes(',')) {
            const commaIdx = institution.lastIndexOf(',');
            const afterComma = institution.slice(commaIdx + 1).trim();
            const isNotInstitution =
              !/college|university|academy|institute|school/i.test(afterComma);
            // Verify it looks like a location (e.g. "Secunderabad", "New York, NY")
            if (
              afterComma.length > 2 &&
              afterComma.length < 30 &&
              !/inc|llc|ltd|pvt/i.test(afterComma) &&
              isNotInstitution
            ) {
              location = afterComma;
              institution = institution.slice(0, commaIdx).trim();
            }
          }

          // If institution contains the location as a suffix (e.g., "University of Dayton, Ohio"),
          // strip it to avoid duplication since location is stored separately
          if (institution && location) {
            const locationLower = location.trim().toLowerCase();
            // Check for "Institution, Location" pattern
            const commaIdx = institution.lastIndexOf(',');
            if (commaIdx > 0) {
              const afterComma = institution
                .slice(commaIdx + 1)
                .trim()
                .toLowerCase();
              if (
                afterComma === locationLower ||
                locationLower.includes(afterComma) ||
                afterComma.includes(locationLower)
              ) {
                institution = institution.slice(0, commaIdx).trim();
              }
            }
          }

          // Clean up GPA if AI emitted "GPA: 9.0"
          const sourceGpaRaw =
            sourceEdu?.gpa != null ? String(sourceEdu.gpa).trim() : '';
          let rawAiGpa = (edu.gpa || edu.cgpa || '').toString().trim();
          rawAiGpa = rawAiGpa
            .replace(/^GPA\s*[:\-–]?\s*/i, '')
            .replace(/\s*GPA\s*$/i, '')
            .trim();
          const finalGpa = sourceGpaRaw || rawAiGpa || null;

          return {
            institution,
            degree: edu.degree || sourceEdu?.degree || '',
            field_of_study:
              edu.field_of_study || sourceEdu?.field_of_study || '',
            start_date: (() => {
              let d = edu.start_date || '';
              if (d && typeof d === 'string') d = d.trim();
              if (!d && edu.start_year) d = `${edu.start_year}-01-01`;
              if (!d && sourceEdu?.start_date) {
                d =
                  typeof sourceEdu.start_date === 'string'
                    ? sourceEdu.start_date
                    : sourceEdu.start_date instanceof Date
                      ? sourceEdu.start_date.toISOString().split('T')[0]
                      : '';
              }
              return d || null;
            })(),
            end_date: (() => {
              let d = edu.end_date || '';
              if (d && typeof d === 'string') d = d.trim();
              if (!d && edu.end_year) d = `${edu.end_year}-01-01`;
              if (!d && sourceEdu?.end_date) {
                d =
                  typeof sourceEdu.end_date === 'string'
                    ? sourceEdu.end_date
                    : sourceEdu.end_date instanceof Date
                      ? sourceEdu.end_date.toISOString().split('T')[0]
                      : '';
              }
              return d || null;
            })(),
            start_year: sourceEdu?.start_year || edu.start_year || null,
            end_year: sourceEdu?.end_year || edu.end_year || null,
            // Preserve location and GPA from source
            location,
            gpa: finalGpa,
            description: edu.description || sourceEdu?.description || '',
          };
        },
      ),
      skills: (optimizedContent.skills || []).map((s: any) =>
        typeof s === 'string' ? { name: s, category: 'Skills' } : s,
      ),
      projects: (optimizedContent.projects || []).map((p: any, idx: number) => {
        const sourceProject = (sourceResume.projects || [])[idx] as any;
        const sanitizeDate = (v: any): string => {
          if (!v || typeof v !== 'string') return '';
          const t = v.trim();
          if (!t) return '';
          const INVALID = [
            'present',
            'current',
            'now',
            'today',
            'ongoing',
            'n/a',
            'na',
            '-',
            '—',
          ];
          if (INVALID.includes(t.toLowerCase())) return '';
          return t;
        };

        let startDate = sanitizeDate(p.start_date);
        let endDate = sanitizeDate(p.end_date);
        if (!startDate && sourceProject?.start_date) {
          startDate =
            typeof sourceProject.start_date === 'string'
              ? sourceProject.start_date
              : sourceProject.start_date instanceof Date
                ? sourceProject.start_date.toISOString().split('T')[0]
                : '';
        }
        if (!endDate && sourceProject?.end_date) {
          endDate =
            typeof sourceProject.end_date === 'string'
              ? sourceProject.end_date
              : sourceProject.end_date instanceof Date
                ? sourceProject.end_date.toISOString().split('T')[0]
                : '';
        }

        return {
          name:
            p.title || p.name || p.project_name || sourceProject?.title || '',
          description: p.description || sourceProject?.description || '',
          start_date: startDate || null,
          end_date: endDate || null,
          url: p.project_url || p.url || sourceProject?.project_url || '',
        };
      }),
      certifications: (optimizedContent.certifications || []).map(
        (c: any, idx: number) => {
          const sourceCert = (sourceResume.certifications || [])[idx] as any;
          const sanitizeDate = (v: any): string => {
            if (!v || typeof v !== 'string') return '';
            const t = v.trim();
            if (!t) return '';
            const INVALID = [
              'present',
              'current',
              'now',
              'today',
              'ongoing',
              'n/a',
              'na',
              '-',
              '—',
            ];
            if (INVALID.includes(t.toLowerCase())) return '';
            return t;
          };

          let issueDate = sanitizeDate(c.issue_date);
          let expiryDate = sanitizeDate(c.expiry_date);
          if (!issueDate && sourceCert?.issue_date) {
            issueDate =
              typeof sourceCert.issue_date === 'string'
                ? sourceCert.issue_date
                : sourceCert.issue_date instanceof Date
                  ? sourceCert.issue_date.toISOString().split('T')[0]
                  : '';
          }
          if (!expiryDate && sourceCert?.expiry_date) {
            expiryDate =
              typeof sourceCert.expiry_date === 'string'
                ? sourceCert.expiry_date
                : sourceCert.expiry_date instanceof Date
                  ? sourceCert.expiry_date.toISOString().split('T')[0]
                  : '';
          }

          return {
            name: c.name || sourceCert?.name || '',
            issuer: c.issuer || sourceCert?.issuer || '',
            issue_date: issueDate || null,
            expiry_date: expiryDate || null,
            credential_id: sourceCert?.credential_id || '',
            credential_url: sourceCert?.credential_url || '',
            description: sourceCert?.description || '',
          };
        },
      ),
      publications: (optimizedContent.publications || []).map(
        (p: any, idx: number) => {
          const sourcePub = (sourceResume.publications || [])[idx] as any;
          const sanitizeDate = (v: any): string => {
            if (!v || typeof v !== 'string') return '';
            const t = v.trim();
            if (!t) return '';
            const INVALID = [
              'present',
              'current',
              'now',
              'today',
              'ongoing',
              'n/a',
              'na',
              '-',
              '—',
            ];
            if (INVALID.includes(t.toLowerCase())) return '';
            return t;
          };

          let pubDate = sanitizeDate(p.publication_date || p.issue_date);
          if (
            !pubDate &&
            (sourcePub?.publication_date || sourcePub?.issue_date)
          ) {
            const sPubDate = sourcePub.publication_date || sourcePub.issue_date;
            pubDate =
              typeof sPubDate === 'string'
                ? sPubDate
                : sPubDate instanceof Date
                  ? sPubDate.toISOString().split('T')[0]
                  : '';
          }

          return {
            title: p.title || sourcePub?.title || '',
            publisher: p.publisher || sourcePub?.publisher || '',
            publication_date: pubDate || null,
            type: sourcePub?.type || 'article',
            authors: sourcePub?.authors || p.authors || '',
            journal: sourcePub?.journal || p.journal || '',
            volume: sourcePub?.volume || '',
            issue: sourcePub?.issue || '',
            issue_date:
              sourcePub?.issue_date ||
              sourcePub?.publication_date ||
              p.publication_date ||
              null,
            url: sourcePub?.url || p.url || '',
            abstract: sourcePub?.abstract || '',
          };
        },
      ),
    };

    // ── CONTENT PRESERVATION: If AI returned fewer items than source, merge back missing ones ──
    const sourceExps = sourceResume.experiences || [];
    if (updateResumeDto.experiences.length < sourceExps.length) {
      for (
        let i = updateResumeDto.experiences.length;
        i < sourceExps.length;
        i++
      ) {
        const s = sourceExps[i] as any;
        updateResumeDto.experiences.push({
          role: s.role || '',
          company: s.company_name || s.company || '',
          start_date: s.start_date || null,
          end_date: s.end_date || null,
          is_current: s.is_current || false,
          description: s.description || '',
        });
      }
    }

    const sourceEdus = sourceResume.educations || [];
    if (updateResumeDto.educations.length < sourceEdus.length) {
      for (
        let i = updateResumeDto.educations.length;
        i < sourceEdus.length;
        i++
      ) {
        const s = sourceEdus[i] as any;
        updateResumeDto.educations.push({
          degree: s.degree || '',
          field_of_study: s.field_of_study || '',
          institution: s.school_name || '',
          start_date: s.start_date || null,
          end_date: s.end_date || null,
          start_year: s.start_year || null,
          end_year: s.end_year || null,
          location: s.location || '',
          gpa: s.gpa || null,
          description: s.description || '',
        });
      }
    }

    const sourceProjects = sourceResume.projects || [];
    if (updateResumeDto.projects.length < sourceProjects.length) {
      for (
        let i = updateResumeDto.projects.length;
        i < sourceProjects.length;
        i++
      ) {
        const s = sourceProjects[i] as any;
        updateResumeDto.projects.push({
          name: s.title || '',
          description: s.description || '',
          start_date: s.start_date || null,
          end_date: s.end_date || null,
          url: s.project_url || '',
        });
      }
    }

    const sourceCerts = sourceResume.certifications || [];
    if (updateResumeDto.certifications.length < sourceCerts.length) {
      for (
        let i = updateResumeDto.certifications.length;
        i < sourceCerts.length;
        i++
      ) {
        const s = sourceCerts[i] as any;
        updateResumeDto.certifications.push({
          name: s.name || '',
          issuer: s.issuer || '',
          issue_date: s.issue_date || null,
          expiry_date: s.expiry_date || null,
          credential_id: s.credential_id || '',
          credential_url: s.credential_url || '',
          description: s.description || '',
        });
      }
    }

    const sourcePubs = sourceResume.publications || [];
    if (updateResumeDto.publications.length < sourcePubs.length) {
      for (
        let i = updateResumeDto.publications.length;
        i < sourcePubs.length;
        i++
      ) {
        const s = sourcePubs[i] as any;
        updateResumeDto.publications.push({
          title: s.title || '',
          publisher: s.publisher || '',
          publication_date: s.publication_date || s.issue_date || null,
          type: s.type || 'article',
          authors: s.authors || '',
          journal: s.journal || '',
          volume: s.volume || '',
          issue: s.issue || '',
          issue_date: s.issue_date || null,
          url: s.url || '',
          abstract: s.abstract || '',
        });
      }
    }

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
    // ── AUTO-GENERATE MISSING IMPROVEMENTS FROM ACTUAL DIFF ──────────────────
    // The AI often fails to document all changes in the improvements array.
    // Compare source vs optimized bullets and generate entries for undocumented changes.
    const aiImprovements: any[] = optimizedContent.improvements || [];
    const documentedOriginals = new Set(
      aiImprovements
        .filter((imp: any) => imp?.original)
        .map((imp: any) =>
          (imp.original || '')
            .replace(/^[•\-\*]\s*/, '')
            .trim()
            .toLowerCase(),
        ),
    );

    // Extract detected buzzwords and pronouns for accurate auto-diff classification
    const detectedBuzzwords: string[] =
      optimizedContent._detectedBuzzwords || [];
    const detectedPronouns: string[] = optimizedContent._detectedPronouns || [];

    // Classify improvement type based on what actually changed
    const classifyImprovement = (
      srcBullet: string,
      optBullet: string,
      buzzwords: string[],
      pronouns: string[],
    ): { type: string; reason: string } => {
      const srcLower = srcBullet.toLowerCase();
      const optLower = optBullet.toLowerCase();

      // Check if a buzzword was removed
      for (const bw of buzzwords) {
        if (
          srcLower.includes(bw.toLowerCase()) &&
          !optLower.includes(bw.toLowerCase())
        ) {
          return {
            type: 'buzzword',
            reason: `Replaced buzzword "${bw}" with specific, factual language.`,
          };
        }
      }

      // Check if a pronoun was removed
      for (const pronoun of pronouns) {
        if (
          srcLower.includes(pronoun.toLowerCase()) &&
          !optLower.includes(pronoun.toLowerCase())
        ) {
          return {
            type: 'pronoun',
            reason: `Removed personal pronoun "${pronoun}" and restructured sentence.`,
          };
        }
      }

      // Check if action verb was strengthened (first word changed)
      const srcFirstWord = srcBullet.replace(/^[•\-\*]\s*/, '').split(/\s+/)[0];
      const optFirstWord = optBullet.replace(/^[•\-\*]\s*/, '').split(/\s+/)[0];
      if (srcFirstWord.toLowerCase() !== optFirstWord.toLowerCase()) {
        return {
          type: 'action_verb',
          reason: `Strengthened opening with action verb "${optFirstWord}".`,
        };
      }

      // Default: grammar/content improvement
      return {
        type: 'grammar',
        reason: 'Improved clarity and professional tone.',
      };
    };

    // Auto-generate experience improvements
    const srcExperiences = sourceResume.experiences || [];
    const optExperiences = optimizedContent.experiences || [];

    // Fallback for unstructured parsed text
    let parsedTextBullets: string[] = [];
    if (srcExperiences.length === 0 && sourceResume.parsed_text) {
      parsedTextBullets = sourceResume.parsed_text
        .split(/(?:•|\n|\.\s+(?=[A-Z]))/)
        .map((b) => b.replace(/^[•\-\*]\s*/, '').trim())
        .filter((b) => b.length > 15);
    }

    if (srcExperiences.length > 0) {
      for (
        let i = 0;
        i < Math.min(srcExperiences.length, optExperiences.length);
        i++
      ) {
        const srcDesc = (srcExperiences[i]?.description || '').trim();
        const optDesc = (optExperiences[i]?.description || '').trim();
        if (!srcDesc || !optDesc || srcDesc === optDesc) continue;

        const srcBullets = srcDesc
          .split(/(?:•|\n)/)
          .map((b: string) => b.replace(/^[•\-\*]\s*/, '').trim())
          .filter(Boolean);
        const optBullets = optDesc
          .split(/(?:•|\n)/)
          .map((b: string) => b.replace(/^[•\-\*]\s*/, '').trim())
          .filter(Boolean);

        // For each source bullet, find the best matching optimized bullet (by token overlap)
        for (const srcBullet of srcBullets) {
          if (documentedOriginals.has(srcBullet.toLowerCase())) continue;
          const srcTokens = srcBullet.toLowerCase().split(/\s+/);
          let bestMatch = '';
          let bestOverlap = 0;
          for (const optBullet of optBullets) {
            const optTokens = optBullet.toLowerCase().split(/\s+/);
            const overlap =
              srcTokens.filter((t) => optTokens.includes(t)).length /
              Math.max(srcTokens.length, optTokens.length);
            if (overlap > bestOverlap) {
              bestOverlap = overlap;
              bestMatch = optBullet;
            }
          }
          // If there's a partial match (30-90% overlap) it means the bullet was rewritten
          if (
            bestMatch &&
            bestOverlap >= 0.3 &&
            bestOverlap < 0.95 &&
            srcBullet.toLowerCase() !== bestMatch.toLowerCase()
          ) {
            const classification = classifyImprovement(
              srcBullet,
              bestMatch,
              detectedBuzzwords,
              detectedPronouns,
            );
            aiImprovements.push({
              section: 'experiences',
              type: classification.type,
              original: srcBullet,
              improved: bestMatch,
              reason: classification.reason,
            });
            documentedOriginals.add(srcBullet.toLowerCase());
          }
        }
      }
    } else if (parsedTextBullets.length > 0) {
      // For unstructured resumes, match each optimized bullet against the parsed text
      for (const optExp of optExperiences) {
        const optDesc = (optExp.description || '').trim();
        if (!optDesc) continue;
        const optBullets = optDesc
          .split(/(?:•|\n)/)
          .map((b: string) => b.replace(/^[•\-\*]\s*/, '').trim())
          .filter(Boolean);

        for (const optBullet of optBullets) {
          const optTokens = optBullet.toLowerCase().split(/\s+/);
          if (optTokens.length < 3) continue;

          let bestMatch = '';
          let bestOverlap = 0;
          for (const srcBullet of parsedTextBullets) {
            if (documentedOriginals.has(srcBullet.toLowerCase())) continue;
            const srcTokens = srcBullet.toLowerCase().split(/\s+/);
            const overlap =
              srcTokens.filter((t) => optTokens.includes(t)).length /
              Math.max(srcTokens.length, optTokens.length);
            if (overlap > bestOverlap) {
              bestOverlap = overlap;
              bestMatch = srcBullet;
            }
          }

          if (
            bestMatch &&
            bestOverlap >= 0.3 &&
            bestOverlap < 0.95 &&
            bestMatch.toLowerCase() !== optBullet.toLowerCase()
          ) {
            const classification = classifyImprovement(
              bestMatch,
              optBullet,
              detectedBuzzwords,
              detectedPronouns,
            );
            aiImprovements.push({
              section: 'experiences',
              type: classification.type,
              original: bestMatch,
              improved: optBullet,
              reason: classification.reason,
            });
            documentedOriginals.add(bestMatch.toLowerCase());
          }
        }
      }
    }

    // Auto-generate skills improvements (only if actual content changed, not just formatting)
    const srcSkillNames = (sourceResume.profile_skills || [])
      .map((s: any) => ((s.skill?.name || s.name || '') as string).trim())
      .filter(Boolean);
    const optSkillNames = (optimizedContent.skills || [])
      .map((s: any) => (typeof s === 'string' ? s : s.name || '').trim())
      .filter(Boolean);
    const srcSkillSet = new Set(srcSkillNames.map((s) => s.toLowerCase()));
    const optSkillSet = new Set(optSkillNames.map((s) => s.toLowerCase()));
    const addedSkills = optSkillNames.filter(
      (s) => !srcSkillSet.has(s.toLowerCase()),
    );
    const removedSkills = srcSkillNames.filter(
      (s) => !optSkillSet.has(s.toLowerCase()),
    );

    // Only add a skills improvement if there are genuinely new skills added (not just reformatted)
    if (addedSkills.length > 0 && !documentedOriginals.has('skills_section')) {
      const hasExistingSkillsImprovement = aiImprovements.some(
        (imp: any) =>
          ((imp.section || '') as string).toLowerCase() === 'skills',
      );
      if (!hasExistingSkillsImprovement) {
        aiImprovements.push({
          section: 'skills',
          type: 'formatting',
          original:
            srcSkillNames.length > 0
              ? srcSkillNames.join(', ')
              : '(no structured skills)',
          improved: optSkillNames.join(', '),
          reason: `Added ${addedSkills.length} skill(s) extracted from resume content for better ATS keyword matching.`,
        });
      }
    }

    optimizedContent.improvements = aiImprovements;

    // ── ENHANCED FILTERS: Reject formatting-only improvements ──────────────────
    const isBulletFormattingOnly = (
      original: string,
      improved: string,
    ): boolean => {
      // Strip all bullet prefixes (•, -, *, ▪, ▸) and compare
      const stripBullets = (text: string) =>
        text
          .replace(/^[•\-\*▪▸]\s*/gm, '')
          .replace(/\n[•\-\*▪▸]\s*/g, '\n')
          .trim();
      // Strip common section headers that are purely structural additions
      const stripHeaders = (text: string) =>
        text
          .replace(
            /^(Key Achievements|Responsibilities|Key Contributions|Notable Accomplishments|Summary|Highlights|Core Competencies|Key Skills|Experience|Qualifications):?\s*\n?/gim,
            '',
          )
          .trim();
      const strippedOriginal = stripHeaders(stripBullets(original));
      const strippedImproved = stripHeaders(stripBullets(improved));
      // If content is same after stripping bullets and headers, it's formatting-only
      if (strippedOriginal.toLowerCase() === strippedImproved.toLowerCase())
        return true;

      // Also handle paragraph-to-bullet-list: normalize separators and compare content words
      const normalizeToWords = (text: string) =>
        text
          .replace(/[.\n;]+/g, ' ')
          .replace(/\s+/g, ' ')
          .trim()
          .toLowerCase();
      return (
        normalizeToWords(strippedOriginal) ===
        normalizeToWords(strippedImproved)
      );
    };

    const isSkillsRestructuringOnly = (imp: any): boolean => {
      if (((imp.section || '') as string).toLowerCase() !== 'skills')
        return false;
      const original = (imp.original || '').trim();
      const improved = (imp.improved || '').trim();

      const extractSkillNames = (text: string): string[] => {
        try {
          const jsonStr = text.startsWith('{') ? `[${text}]` : text;
          if (text.startsWith('[') || text.startsWith('{')) {
            const parsed = JSON.parse(jsonStr);
            if (Array.isArray(parsed)) {
              return parsed
                .map((s: any) => (s.name || '').trim().toLowerCase())
                .filter(Boolean)
                .sort();
            }
          }
        } catch {}
        return text
          .replace(/^[^:]+:\s*/gm, '') // Remove "Category: " prefixes
          .split(/[,;\n]+/)
          .map((s) => s.trim().toLowerCase())
          .filter((s) => s.length > 1)
          .sort();
      };

      const originalSkills = extractSkillNames(original);
      const improvedSkills = extractSkillNames(improved);

      if (JSON.stringify(originalSkills) === JSON.stringify(improvedSkills))
        return true;

      const originalSet = new Set(originalSkills);
      const newSkills = improvedSkills.filter((s) => !originalSet.has(s));
      return newSkills.length === 0;
    };

    await this.resumeRepository.update(
      { id: newResume.id },
      {
        file_name: fileName, // Clean file name without suffix
        is_manual: false,
        resume_origin: 'ai_generated',
        // Store improvements + source run ID in ats_report field (repurposed as metadata store)
        ats_report: JSON.stringify({
          _type: 'ats_optimizer_meta',
          improvements: (optimizedContent.improvements || []).filter(
            (imp: any) => {
              // Filter out fake/trivial improvements
              if (!imp || !imp.original || !imp.improved) return false;
              const before = (imp.original || '').trim();
              const after = (imp.improved || '').trim();
              // NEW: Filter out bullet-formatting-only improvements
              // if (isBulletFormattingOnly(before, after)) return false;
              // NEW: Filter out skills restructuring-only improvements
              // if (isSkillsRestructuringOnly(imp)) return false;
              // Filter out headline "improvements" where the before is a filename (not a real headline)
              const section = ((imp.section || '') as string).toLowerCase();
              if (
                section === 'headline' &&
                /[_\(\)\d]{3,}|\.pdf|\.docx/i.test(before)
              )
                return false;
              // Filter out skills "improvements" where JSON after resolves to same content as before
              if (
                section === 'skills' &&
                (after.startsWith('[') || after.startsWith('{'))
              ) {
                try {
                  const jsonStr = after.startsWith('{') ? `[${after}]` : after;
                  const parsed = JSON.parse(jsonStr);
                  if (Array.isArray(parsed)) {
                    const names = parsed
                      .map((s: any) => (s.name || '').trim().toLowerCase())
                      .sort();
                    const beforeNames = before
                      .replace(/^[^:]+:\s*/, '')
                      .split(',')
                      .map((s: string) => s.trim().toLowerCase())
                      .sort();
                    if (JSON.stringify(names) === JSON.stringify(beforeNames))
                      return false;
                  }
                } catch {
                  /* not JSON, continue */
                }
              }
              // Exact same text
              if (before.toLowerCase() === after.toLowerCase()) return false;
              // Normalize whitespace and compare — filter out "removed spaces" type changes
              const normalizedBefore = before
                .replace(/\s+/g, ' ')
                .replace(/[^\w\s]/g, '')
                .toLowerCase();
              const normalizedAfter = after
                .replace(/\s+/g, ' ')
                .replace(/[^\w\s]/g, '')
                .toLowerCase();
              if (normalizedBefore === normalizedAfter) return false;
              // Additional check: normalize by also collapsing word boundaries around removed punctuation
              // This catches "Frontend:React" vs "Frontend: React" (only spacing around punctuation changed)
              const tokensBefore = before
                .replace(/[^\w]+/g, ' ')
                .trim()
                .toLowerCase()
                .split(/\s+/)
                .sort();
              const tokensAfter = after
                .replace(/[^\w]+/g, ' ')
                .trim()
                .toLowerCase()
                .split(/\s+/)
                .sort();
              if (JSON.stringify(tokensBefore) === JSON.stringify(tokensAfter))
                return false;
              // Filter out changes that only remove version numbers or parenthetical details
              // (these are not meaningful ATS improvements)
              const beforeWords = normalizedBefore.split(' ').filter(Boolean);
              const afterWords = normalizedAfter.split(' ').filter(Boolean);
              const wordDiff = Math.abs(beforeWords.length - afterWords.length);
              // If the only change is removing 1-2 words from a long sentence, it's trivial
              if (beforeWords.length > 10 && wordDiff <= 2) {
                const commonWords = afterWords.filter((w) =>
                  beforeWords.includes(w),
                );
                if (
                  commonWords.length /
                    Math.max(beforeWords.length, afterWords.length) >
                  0.9
                )
                  return false;
              }
              return true;
            },
          ),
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
  // Score estimation helpers
  // ──────────────────────────────────────────────────────────────────────────────

  /**
   * Calculate score band based on ATS score.
   */
  private calculateScoreBand(score: number): string {
    if (score >= 0 && score <= 39) return 'poor';
    if (score >= 40 && score <= 59) return 'average';
    if (score >= 60 && score <= 79) return 'good';
    if (score >= 80 && score <= 100) return 'excellent';
    return 'unknown';
  }

  /**
   * Estimate the ATS score improvement based on what the AI actually changed.
   * This does NOT run another scan — it applies incremental point gains to each
   * category based on the types of improvements documented in the improvements[].
   *
   * Scoring caps are respected (cannot exceed the max for any category).
   */
  private estimateAfterScore(atsReport: any, improvements: any[]): number {
    const catScores = { ...(atsReport?.category_scores || {}) };
    const maxScores: Record<string, number> = {
      resume_structure: 20,
      formatting_compatibility: 15,
      content_quality: 15,
      grammar_spelling: 10,
      work_experience: 15,
      achievements_metrics: 10,
      skills_section: 5,
      readability: 5,
      action_verbs: 3,
      buzzwords: 2,
    };

    // Count improvement types
    const typeCounts: Record<string, number> = {};
    for (const imp of improvements) {
      const t = (imp.type || 'grammar').toLowerCase();
      typeCounts[t] = (typeCounts[t] || 0) + 1;
    }

    const clamp = (val: number, max: number) =>
      Math.min(max, Math.max(0, Math.round(val)));

    // Buzzword removal: each buzzword removed = +0.5 on buzzwords score (max 2)
    if (typeCounts['buzzword']) {
      const gain = Math.min(typeCounts['buzzword'] * 0.5, 2);
      catScores.buzzwords = clamp(
        (catScores.buzzwords || 0) + gain,
        maxScores.buzzwords,
      );
      // Also improves content_quality slightly
      catScores.content_quality = clamp(
        (catScores.content_quality || 0) +
          Math.min(typeCounts['buzzword'] * 0.3, 2),
        maxScores.content_quality,
      );
    }

    // Pronoun removal: improves content_quality (+0.4 each, up to +3)
    if (typeCounts['pronoun']) {
      const gain = Math.min(typeCounts['pronoun'] * 0.4, 3);
      catScores.content_quality = clamp(
        (catScores.content_quality || 0) + gain,
        maxScores.content_quality,
      );
    }

    // Action verb improvements: each = +0.3 on action_verbs, +0.2 on work_experience
    if (typeCounts['action_verb']) {
      const verbGain = Math.min(typeCounts['action_verb'] * 0.3, 3);
      catScores.action_verbs = clamp(
        (catScores.action_verbs || 0) + verbGain,
        maxScores.action_verbs,
      );
      const expGain = Math.min(typeCounts['action_verb'] * 0.2, 2);
      catScores.work_experience = clamp(
        (catScores.work_experience || 0) + expGain,
        maxScores.work_experience,
      );
    }

    // Grammar fixes: improves grammar_spelling (+0.5 each, up to the max)
    if (typeCounts['grammar']) {
      const gain = Math.min(typeCounts['grammar'] * 0.5, 4);
      catScores.grammar_spelling = clamp(
        (catScores.grammar_spelling || 0) + gain,
        maxScores.grammar_spelling,
      );
      catScores.content_quality = clamp(
        (catScores.content_quality || 0) +
          Math.min(typeCounts['grammar'] * 0.2, 2),
        maxScores.content_quality,
      );
    }

    // Summary added/improved: +2 on content_quality, +2 on resume_structure
    if (typeCounts['summary']) {
      catScores.content_quality = clamp(
        (catScores.content_quality || 0) + 2,
        maxScores.content_quality,
      );
      catScores.resume_structure = clamp(
        (catScores.resume_structure || 0) + 2,
        maxScores.resume_structure,
      );
    }

    // Skills added: +1 on skills_section
    if (typeCounts['formatting'] || typeCounts['skills']) {
      catScores.skills_section = clamp(
        (catScores.skills_section || 0) + 1,
        maxScores.skills_section,
      );
    }

    // Structure improvement: +1 on formatting_compatibility
    if (typeCounts['structure']) {
      catScores.formatting_compatibility = clamp(
        (catScores.formatting_compatibility || 0) + 1,
        maxScores.formatting_compatibility,
      );
    }

    // Recompute total
    let total = 0;
    for (const key of Object.keys(maxScores)) {
      total += clamp(Number(catScores[key] ?? 0), maxScores[key]);
    }

    // Must-have section bonus: if summary was added, ensure it's credited
    const mustHave = atsReport?.must_have_sections || {};
    if (!mustHave.professional_summary && typeCounts['summary']) {
      total = Math.min(total + 3, 100);
    }

    return Math.min(100, Math.max(0, Math.round(total)));
  }

  /**
   * Build a synthetic ATS report for the optimized resume.
   * Copies the original report structure but applies the estimated improvements
   * to category scores and marks fixed issues as resolved.
   */
  private buildEstimatedAtsReport(
    originalReport: any,
    improvements: any[],
    estimatedScore: number,
  ): any {
    const original = originalReport || {};
    const catScores = { ...(original.category_scores || {}) };
    const maxScores: Record<string, number> = {
      resume_structure: 20,
      formatting_compatibility: 15,
      content_quality: 15,
      grammar_spelling: 10,
      work_experience: 15,
      achievements_metrics: 10,
      skills_section: 5,
      readability: 5,
      action_verbs: 3,
      buzzwords: 2,
    };

    // Re-apply the same scoring logic to get updated category scores
    const typeCounts: Record<string, number> = {};
    for (const imp of improvements) {
      const t = (imp.type || 'grammar').toLowerCase();
      typeCounts[t] = (typeCounts[t] || 0) + 1;
    }

    const clamp = (val: number, max: number) =>
      Math.min(max, Math.max(0, Math.round(val)));
    if (typeCounts['buzzword']) {
      catScores.buzzwords = clamp(
        (catScores.buzzwords || 0) + Math.min(typeCounts['buzzword'] * 0.5, 2),
        maxScores.buzzwords,
      );
      catScores.content_quality = clamp(
        (catScores.content_quality || 0) +
          Math.min(typeCounts['buzzword'] * 0.3, 2),
        maxScores.content_quality,
      );
    }
    if (typeCounts['pronoun'])
      catScores.content_quality = clamp(
        (catScores.content_quality || 0) +
          Math.min(typeCounts['pronoun'] * 0.4, 3),
        maxScores.content_quality,
      );
    if (typeCounts['action_verb']) {
      catScores.action_verbs = clamp(
        (catScores.action_verbs || 0) +
          Math.min(typeCounts['action_verb'] * 0.3, 3),
        maxScores.action_verbs,
      );
      catScores.work_experience = clamp(
        (catScores.work_experience || 0) +
          Math.min(typeCounts['action_verb'] * 0.2, 2),
        maxScores.work_experience,
      );
    }
    if (typeCounts['grammar']) {
      catScores.grammar_spelling = clamp(
        (catScores.grammar_spelling || 0) +
          Math.min(typeCounts['grammar'] * 0.5, 4),
        maxScores.grammar_spelling,
      );
      catScores.content_quality = clamp(
        (catScores.content_quality || 0) +
          Math.min(typeCounts['grammar'] * 0.2, 2),
        maxScores.content_quality,
      );
    }
    if (typeCounts['summary']) {
      catScores.content_quality = clamp(
        (catScores.content_quality || 0) + 2,
        maxScores.content_quality,
      );
      catScores.resume_structure = clamp(
        (catScores.resume_structure || 0) + 2,
        maxScores.resume_structure,
      );
    }
    if (typeCounts['formatting'] || typeCounts['skills'])
      catScores.skills_section = clamp(
        (catScores.skills_section || 0) + 1,
        maxScores.skills_section,
      );
    if (typeCounts['structure'])
      catScores.formatting_compatibility = clamp(
        (catScores.formatting_compatibility || 0) + 1,
        maxScores.formatting_compatibility,
      );

    // Build the estimated report - preserve original structure, update scores
    const gr = original.grammar_readability || {};
    // Remove fixed issues from the grammar report
    const resolvedBuzzwords = new Set(
      improvements
        .filter((i) => i.type === 'buzzword')
        .map((i) => (i.original || '').toLowerCase()),
    );
    const resolvedPronouns = new Set(
      improvements
        .filter((i) => i.type === 'pronoun')
        .map((i) => (i.original || '').toLowerCase()),
    );

    return {
      ...original,
      overall_score: estimatedScore,
      category_scores: catScores,
      _estimated: true,
      _improvements_applied: improvements.length,
      grammar_readability: {
        ...gr,
        spelling_issues: (gr.spelling_issues || []).filter(
          (i: any) => !resolvedBuzzwords.has((i.label || '').toLowerCase()),
        ),
        grammar_issues: (gr.grammar_issues || []).filter(
          (i: any) => !resolvedPronouns.has((i.label || '').toLowerCase()),
        ),
        passive_voice: gr.passive_voice || [],
        bullet_point_issues: gr.bullet_point_issues || [],
        readability_issues: gr.readability_issues || [],
      },
      buzzwords: {
        ...original.buzzwords,
        detected: (original.buzzwords?.detected || []).filter(
          (bw: string) =>
            !improvements.some(
              (i) =>
                i.type === 'buzzword' &&
                (i.original || '').toLowerCase().includes(bw.toLowerCase()),
            ),
        ),
      },
      personal_pronouns: {
        ...original.personal_pronouns,
        detected: (original.personal_pronouns?.detected || []).filter(
          (p: string) =>
            !improvements.some(
              (i) =>
                i.type === 'pronoun' &&
                (i.original || '').toLowerCase().includes(p.toLowerCase()),
            ),
        ),
      },
      must_have_sections: {
        ...original.must_have_sections,
        professional_summary:
          original.must_have_sections?.professional_summary ||
          typeCounts['summary'] > 0,
      },
    };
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
      const idRegex =
        /id="(summary|experiences?|educations?|skills|projects|certifications|publications)"/gi;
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

  /**
   * Extract a job title from the first few lines of parsed_text (resume header).
   * The job title typically appears on the 2nd or 3rd line after the name.
   * Returns the extracted title regardless of template support — it is stored
   * on the resume entity and used for the PDF filename.
   */
  private extractJobTitleFromParsedText(
    parsedText: string,
    _templateHtml: string,
  ): string {
    // Always attempt to extract the job title from parsed text.
    // The headline is stored on the resume entity regardless of whether
    // the template renders it — it's also used for the PDF filename.

    const lines = parsedText
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    // Check lines 1 to 8 (skip line 0 which is usually the name, give more leeway for contact info)
    for (let i = 1; i <= Math.min(8, lines.length - 1); i++) {
      const line = lines[i];

      // If line contains pipes or bullets, check each segment individually
      if (line.includes('|') || line.includes('•')) {
        const segments = line
          .split(/[|•]+/)
          .map((s) => s.trim())
          .filter(Boolean);
        for (const segment of segments) {
          // Skip segments that look like contact info
          if (
            segment.includes('@') ||
            /\d{3}[-.\s]?\d{3}[-.\s]?\d{4}/.test(segment) ||
            /https?:\/\//.test(segment) ||
            /linkedin\.com/i.test(segment) ||
            /github\.com/i.test(segment) ||
            /\d{5}/.test(segment) // ZIP code
          ) {
            continue;
          }
          const wordCount = segment.split(/\s+/).length;
          if (wordCount >= 1 && wordCount <= 4) {
            const lowerSeg = segment.toLowerCase();
            const isLikelySectionHeading = [
              'summary',
              'experience',
              'education',
              'skills',
              'projects',
              'certifications',
              'publications',
              'profile',
              'objective',
              'work history',
              'employment',
              'technical skills',
            ].some((h) => lowerSeg === h || lowerSeg.startsWith(h + ':'));
            if (!isLikelySectionHeading) {
              return segment;
            }
          }
        }
        continue;
      }

      // Skip lines that look like contact info (email, phone, url, address)
      if (
        line.includes('@') ||
        /\d{3}[-.\s]?\d{3}[-.\s]?\d{4}/.test(line) ||
        /https?:\/\//.test(line) ||
        /linkedin\.com/i.test(line) ||
        /github\.com/i.test(line) ||
        // Skip skill-category label lines — they contain a colon and look like "Framework: Django"
        /:\s*\S/.test(line) ||
        line.split(/\s+/).length > 5 // Too long to be a title (role titles are 1-4 words)
      ) {
        continue;
      }
      // A job title is typically 1-4 words of title-case or all-caps words
      const wordCount = line.split(/\s+/).length;
      if (wordCount >= 1 && wordCount <= 4) {
        // Check it looks like a role title (not a section heading or skill list)
        const lowerLine = line.toLowerCase();
        const isLikelySectionHeading = [
          'summary',
          'experience',
          'education',
          'skills',
          'projects',
          'certifications',
          'publications',
          'profile',
          'objective',
          'work history',
          'employment',
          'technical skills',
          // Skill category keywords that appear near the top of skills-heavy resumes
          'languages',
          'frameworks',
          'framework',
          'database',
          'databases',
          'tools',
          'platforms',
          'technologies',
          'version control',
          'apis',
        ].some(
          (h) =>
            lowerLine === h ||
            lowerLine.startsWith(h + ':') ||
            lowerLine.startsWith(h + ' :'),
        );
        if (!isLikelySectionHeading) {
          return line;
        }
      }
    }
    return '';
  }

  private extractContactInfo(parsedText: string) {
    const info = {
      first_name: '',
      last_name: '',
      email: '',
      phone: '',
      location: '',
      linkedin_url: '',
      github_url: '',
      website_url: '',
    };

    if (!parsedText) return info;

    // Split into lines
    const lines = parsedText
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);

    // Extract name from first line if reasonable
    if (lines.length > 0) {
      const firstLine = lines[0];
      // Name shouldn't be too long, shouldn't contain email, phone, or website patterns
      // Also reject common section headings that might appear first in parsed text
      const sectionHeadings = [
        'summary',
        'experience',
        'education',
        'skills',
        'projects',
        'certifications',
        'publications',
        'profile',
        'objective',
        'contact',
        'work history',
        'employment',
        'technical skills',
        'professional',
      ];
      const firstLineLower = firstLine.toLowerCase();
      const isSectionHeading = sectionHeadings.some(
        (h) => firstLineLower === h || firstLineLower.startsWith(h + ':'),
      );
      if (
        firstLine.length > 2 &&
        firstLine.length < 40 &&
        !firstLine.includes('@') &&
        !/\d{4,}/.test(firstLine) &&
        !/linkedin\.com/i.test(firstLine) &&
        !/github\.com/i.test(firstLine) &&
        !isSectionHeading &&
        // Reject ALL-CAPS single words that are likely headings
        !(
          firstLine === firstLine.toUpperCase() &&
          firstLine.split(/\s+/).length === 1 &&
          firstLine.length < 15
        )
      ) {
        const parts = firstLine.split(/\s+/);
        info.first_name = parts[0] || '';
        info.last_name = parts.slice(1).join(' ') || '';
      }
    }

    // Email
    const emailMatch = parsedText.match(
      /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/,
    );
    if (emailMatch) {
      info.email = emailMatch[0];
    }

    // Phone — support international formats (India +91, UK +44, US +1, etc.)
    const atsPhonePatterns = [
      /(?:\+\d{1,3}[\s.-])?(?:\d{1,4}[\s.-]){1,4}\d{2,4}/,
      /(?:\+?\d{1,3}[-.\s]?)?\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}/,
      /(?:\+\d{1,3}[\s])?\d{4,5}[\s.-]\d{4,5}(?:[\s.-]\d{2,4})?/,
    ];
    for (const phonePat of atsPhonePatterns) {
      const phoneMatch = parsedText.match(phonePat);
      if (phoneMatch) {
        const candidate = phoneMatch[0].trim();
        if ((candidate.match(/\d/g) || []).length >= 7) {
          info.phone = candidate;
          break;
        }
      }
    }

    // LinkedIn — match full URL first
    const linkedinMatch = parsedText.match(
      /(?:https?:\/\/)?(?:www\.)?linkedin\.com\/in\/[a-zA-Z0-9_-]+/i,
    );
    if (linkedinMatch) {
      info.linkedin_url = linkedinMatch[0];
    }

    // LinkedIn fallback — extract plain profile name from "LinkedIn Profile: name" or "LinkedIn: name"
    // (resumes that list the profile name without a full URL)
    if (!info.linkedin_url) {
      const linkedinNameMatch = parsedText.match(
        /(?:linkedin\s*(?:profile|id|url)?\s*[:\-]\s*)([a-zA-Z0-9 .\-_]{3,60}?)(?:\s*[|\n|;,]|$)/i,
      );
      if (linkedinNameMatch) {
        const raw = linkedinNameMatch[1].trim();
        // Convert name like "karumoju swapna" → slug "karumoju-swapna" and build URL
        const slug = raw
          .toLowerCase()
          .replace(/\s+/g, '-')
          .replace(/[^a-z0-9\-]/g, '');
        if (slug.length >= 3) {
          info.linkedin_url = `https://www.linkedin.com/in/${slug}`;
        }
      }
    }

    // GitHub — require word boundary after the username so adjacent city/words aren't absorbed
    const githubMatch = parsedText.match(
      /(?:https?:\/\/)?(?:www\.)?github\.com\/([a-zA-Z0-9_-]+)(?=[\s,;|\n\r"'<>]|$)/i,
    );
    if (githubMatch) {
      // Reconstruct URL from the captured group to be safe
      info.github_url = `https://github.com/${githubMatch[1]}`;
    }

    // Website — ONLY match strings that clearly look like URLs (have http/https or www prefix).
    // Bare words like "FoxHunt.ai" are company/product names and must NOT be treated as URLs.
    // Restrict to the first 20 lines (the header) to avoid extracting company websites from experience bullets.
    const headerTextForWebsite = lines.slice(0, 20).join('\n');
    const websiteMatches =
      headerTextForWebsite.match(
        /(?:https?:\/\/(?:www\.)?|www\.)[a-zA-Z0-9.-]+\.[a-zA-Z]{2,5}(?:\/[^\s"'<>]*)?/gi,
      ) || [];
    const commonEmailDomains = [
      'gmail.com',
      'yahoo.com',
      'outlook.com',
      'hotmail.com',
      'protonmail.com',
      'icloud.com',
      'aol.com',
      'mail.com',
    ];
    for (const match of websiteMatches) {
      const matchLower = match.toLowerCase();
      const isLinkedin = /linkedin\.com/i.test(match);
      const isGithub = /github\.com/i.test(match);
      const isEmailLike =
        /@/.test(match) ||
        (info.email && info.email.toLowerCase().includes(matchLower));
      const isCommonEmailDomain = commonEmailDomains.some((domain) =>
        matchLower.includes(domain),
      );

      if (!isLinkedin && !isGithub && !isEmailLike && !isCommonEmailDomain) {
        info.website_url = match;
        break;
      }
    }

    // Location/Address: Look for common patterns in the first 15 lines only
    const locationLines = lines.slice(0, 15).join('\n');

    // Expanded blocklist: reject any tech, role, or domain words that could
    // appear in a "Word, Word" pattern on the resume header but are NOT locations.
    const invalidWords = [
      'and',
      'with',
      'or',
      'for',
      'based',
      'using',
      'via',
      'the',
      'system',
      'systems',
      'authentication',
      'development',
      'management',
      'experience',
      'education',
      'summary',
      'skills',
      'projects',
      'present',
      'current',
      // Tech / role / domain phrases
      'integration',
      'engineering',
      'prompt',
      'llm',
      'ml',
      'ai',
      'api',
      'backend',
      'frontend',
      'fullstack',
      'full-stack',
      'data',
      'cloud',
      'devops',
      'machine',
      'learning',
      'intelligence',
      'platform',
      'solutions',
      'technologies',
      'software',
      'product',
      'design',
      'language',
      'model',
      'analytics',
      'automation',
      'infrastructure',
      'security',
      'network',
      'research',
      'analysis',
      'architecture',
      'framework',
      'database',
      'natural',
      'processing',
      'computer',
      'vision',
      'robotics',
      'blockchain',
      // Common resume section words that can appear before a comma
      'objective',
      'profile',
      'career',
      'professional',
      'technical',
      // DevOps / container / cloud tech tools that are NOT city names
      'docker',
      'kubernetes',
      'kubectl',
      'jenkins',
      'terraform',
      'ansible',
      'nginx',
      'apache',
      'redis',
      'kafka',
      'rabbitmq',
      'elasticsearch',
      'postgresql',
      'mongodb',
      'mysql',
      'sqlite',
      'graphql',
      'typescript',
      'javascript',
      'python',
      'golang',
      'nodejs',
      'react',
      'angular',
      'vue',
      'spring',
      'django',
      'fastapi',
      'express',
      'microservices',
      'serverless',
      'agile',
      'scrum',
      'kanban',
      'jira',
      'confluence',
      'github',
      'gitlab',
      'bitbucket',
      'cicd',
      'helm',
      'prometheus',
      'grafana',
      'datadog',
      'aws',
      'azure',
      'gcp',
      'linux',
      'unix',
      'windows',
      'macos',
      // Virtualization / storage / hardware tech that looks like "City, State" patterns
      'vmware',
      'vsphere',
      'nutanix',
      'ahv',
      'hyper-v',
      'hyperv',
      'esxi',
      'veeam',
      'rubrik',
      'cisco',
      'dell',
      'hpe',
      'netapp',
      'nimble',
      'poweredge',
      'proliant',
      'vxrail',
      'san',
      'nas',
      'iscsi',
      'nvme',
      'vmotion',
      'vcenter',
      'hadoop',
      'spark',
      'flink',
      'tableau',
    ];

    const isInvalidLocationWord = (text: string): boolean => {
      const lower = text.toLowerCase();
      return invalidWords.some((word) => lower.includes(word));
    };

    // Pattern 1: "City, State" or "City, Country" (comma-separated)
    const locationRegex =
      /\b([A-Z][a-zA-Z\s.]{1,29}),\s*([A-Z][a-zA-Z\s.]{1,19})\b/g;
    let locMatch;
    while ((locMatch = locationRegex.exec(locationLines)) !== null) {
      const city = locMatch[1].trim();
      const stateOrCountry = locMatch[2].trim();
      const hasInvalidWord =
        isInvalidLocationWord(city) || isInvalidLocationWord(stateOrCountry);

      // Reject if the city part is all-uppercase abbreviation(s) with no lowercase chars
      const cityWords = city.trim().split(/\s+/);
      const cityFirstWord = cityWords[0] || '';
      const firstWordIsAbbreviation =
        cityFirstWord === cityFirstWord.toUpperCase() &&
        cityFirstWord.length <= 4 &&
        /^[A-Z]+$/.test(cityFirstWord);

      if (
        city.length > 2 &&
        city.length < 30 &&
        stateOrCountry.length >= 2 &&
        stateOrCountry.length < 30 &&
        !hasInvalidWord &&
        !firstWordIsAbbreviation
      ) {
        info.location = `${city}, ${stateOrCountry}`;
        break;
      }
    }

    // Pattern 2: If no comma-separated location found, try pipe/bullet separated (e.g., "email | City, ST" or "City ST")
    if (!info.location) {
      // Try "City, ST ZIP" or "City ST ZIP" or "City ST" patterns (US-style with 2-letter state code)
      const usLocationRegex =
        /\b([A-Z][a-zA-Z\s.]{1,25}),?\s+([A-Z]{2})(?:\s+\d{5}(?:-\d{4})?)?\b/g;
      let usMatch;
      while ((usMatch = usLocationRegex.exec(locationLines)) !== null) {
        const city = usMatch[1].trim();
        const state = usMatch[2].trim();
        if (
          city.length > 2 &&
          !isInvalidLocationWord(city) &&
          /^[A-Z]{2}$/.test(state)
        ) {
          // Validate it's a real US state abbreviation
          const usStates = [
            'AL',
            'AK',
            'AZ',
            'AR',
            'CA',
            'CO',
            'CT',
            'DE',
            'FL',
            'GA',
            'HI',
            'ID',
            'IL',
            'IN',
            'IA',
            'KS',
            'KY',
            'LA',
            'ME',
            'MD',
            'MA',
            'MI',
            'MN',
            'MS',
            'MO',
            'MT',
            'NE',
            'NV',
            'NH',
            'NJ',
            'NM',
            'NY',
            'NC',
            'ND',
            'OH',
            'OK',
            'OR',
            'PA',
            'RI',
            'SC',
            'SD',
            'TN',
            'TX',
            'UT',
            'VT',
            'VA',
            'WA',
            'WV',
            'WI',
            'WY',
            'DC',
          ];
          if (usStates.includes(state)) {
            info.location = `${city}, ${state}`;
            break;
          }
        }
      }
    }

    // Pattern 3: If still no location, look for standalone well-known city/country names in header lines
    if (!info.location) {
      const headerLines = lines.slice(0, 8);
      for (const line of headerLines) {
        // Skip lines that are clearly names, emails, phones, URLs, or section headers
        if (
          line.includes('@') ||
          /\d{4,}/.test(line) ||
          /linkedin\.com|github\.com|http/i.test(line) ||
          /^(EXPERIENCE|EDUCATION|SKILLS|SUMMARY|OBJECTIVE|PROJECTS|CERTIFICATIONS)/i.test(
            line,
          )
        ) {
          continue;
        }
        // Look for pipe/bullet separated segments that might contain location
        const segments = line
          .split(/[|•·▪■]+/)
          .map((s) => s.trim())
          .filter(Boolean);
        for (const segment of segments) {
          // Match "City, State/Country" within a segment
          const segLocMatch = segment.match(
            /^([A-Z][a-zA-Z\s.]{1,25}),\s*([A-Z][a-zA-Z\s.]{1,19})$/,
          );
          if (
            segLocMatch &&
            !isInvalidLocationWord(segLocMatch[1]) &&
            !isInvalidLocationWord(segLocMatch[2])
          ) {
            info.location = segment.trim();
            break;
          }
          // Match "City, ST" (2-letter state) within a segment
          const segUsMatch = segment.match(
            /^([A-Z][a-zA-Z\s.]{1,25}),?\s+([A-Z]{2})(?:\s+\d{5})?$/,
          );
          if (segUsMatch && !isInvalidLocationWord(segUsMatch[1])) {
            info.location = segment.trim();
            break;
          }
        }
        if (info.location) break;
      }
    }

    // Pattern 4: Search for known city names directly in text (same as job match flow)
    if (!info.location) {
      const knownCities = [
        'new york',
        'los angeles',
        'chicago',
        'houston',
        'phoenix',
        'philadelphia',
        'san antonio',
        'san diego',
        'dallas',
        'san jose',
        'austin',
        'san francisco',
        'seattle',
        'denver',
        'boston',
        'nashville',
        'portland',
        'atlanta',
        'miami',
        'charlotte',
        'raleigh',
        'detroit',
        'pittsburgh',
        'cincinnati',
        'columbus',
        'indianapolis',
        'minneapolis',
        'jacksonville',
        'baltimore',
        'salt lake city',
        'sacramento',
        'london',
        'toronto',
        'vancouver',
        'sydney',
        'melbourne',
        'mumbai',
        'bangalore',
        'bengaluru',
        'hyderabad',
        'chennai',
        'pune',
        'delhi',
        'new delhi',
        'kolkata',
        'noida',
        'gurgaon',
        'gurugram',
        'singapore',
        'hong kong',
        'tokyo',
        'berlin',
        'paris',
        'dublin',
        'amsterdam',
        'zurich',
        'stockholm',
        'tel aviv',
        'remote',
      ];
      const textLower = parsedText.slice(0, 2000).toLowerCase();
      for (const city of knownCities) {
        const idx = textLower.indexOf(city);
        if (idx >= 0) {
          // Make sure it's not inside a URL or email
          const before = idx > 0 ? textLower[idx - 1] : ' ';
          if (before === '/' || before === '@' || before === '.') continue;
          const formatted =
            city === 'new york'
              ? 'New York'
              : city === 'bengaluru'
                ? 'Bengaluru'
                : city.replace(/\b\w/g, (c) => c.toUpperCase());
          info.location = formatted;
          break;
        }
      }
    }

    return info;
  }

  private validateField(
    aiValue: string,
    originalValue: string,
    label: string,
    parsedText: string,
  ): string {
    const val = (aiValue || '').trim();
    const orig = (originalValue || '').trim();
    if (orig) return orig; // Prefer original structured/extracted value
    if (!val) return '';

    if (parsedText) {
      const cleanVal = val
        .toLowerCase()
        .replace(/https?:\/\/(www\.)?/, '')
        .replace(/\s+/g, '');
      const cleanText = parsedText.toLowerCase().replace(/\s+/g, '');
      if (cleanText.includes(cleanVal)) {
        return val;
      }

      if (
        label === 'email' &&
        parsedText.toLowerCase().includes(val.toLowerCase())
      ) {
        return val;
      }
      if (
        label === 'phone' &&
        parsedText.replace(/[^\d]/g, '').includes(val.replace(/[^\d]/g, ''))
      ) {
        return val;
      }
      if (label === 'name') {
        const words = val.toLowerCase().split(/\s+/);
        if (words.every((w) => w.length <= 2 || cleanText.includes(w))) {
          return val;
        }
      }
      // For address/location, check if individual words (city name, state) appear in parsed text
      // Locations often have commas, pipes, or formatting differences between AI output and source
      if (label === 'address') {
        const locationWords = val
          .toLowerCase()
          .replace(/[,|•·\-–—]/g, ' ')
          .split(/\s+/)
          .filter((w) => w.length > 1);
        if (
          locationWords.length > 0 &&
          locationWords.every((w) => cleanText.includes(w))
        ) {
          return val;
        }
      }
    }

    return ''; // Reject hallucinated/fake value
  }
}

