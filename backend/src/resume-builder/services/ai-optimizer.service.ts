import {
  Injectable,
  Logger,
  NotFoundException,
  ForbiddenException,
  InternalServerErrorException,
  GatewayTimeoutException,
  BadRequestException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { ResumeBuilderService } from './resume-builder.service';
import { TemplateRendererService } from './template-renderer.service';
import { OptimizeResumeDto } from '../dto/optimize-resume.dto';
import { Resume } from '../../profile/entities/resume.entity';
import { ResumeTemplate } from '../entities/resume-template.entity';
import { JobMatchResult } from '../../job-match/entities/job-match-result.entity';
import OpenAI from 'openai';
import { ResumeParserService } from '../../cover-letters/services/resume-parser.service';
import { buildDefaultResumeFileName } from '../utils/resume-naming';

/**
 * AIOptimizerService
 *
 * Orchestrates the AI resume optimization process by:
 * 1. Fetching source resume content
 * 2. Fetching template HTML
 * 3. Calling AI service for optimization
 * 4. Creating new resume with optimized content
 *
 * Validates: Requirements 6.1
 */
@Injectable()
export class AIOptimizerService {
  private readonly logger = new Logger(AIOptimizerService.name);
  private readonly openai: OpenAI;
  private readonly model: string;
  private readonly templateCache: Map<
    number,
    { html: string; cachedAt: number }
  > = new Map();
  private readonly CACHE_TTL_MS = 60 * 60 * 1000; // 1 hour cache TTL

  constructor(
    private readonly resumeBuilderService: ResumeBuilderService,
    private readonly templateRendererService: TemplateRendererService,
    private readonly configService: ConfigService,
    private readonly resumeParserService: ResumeParserService,
    @InjectRepository(ResumeTemplate)
    private readonly templateRepository: Repository<ResumeTemplate>,
    @InjectRepository(Resume)
    private readonly resumeRepository: Repository<Resume>,
    @InjectRepository(JobMatchResult)
    private readonly jobMatchResultRepository: Repository<JobMatchResult>,
  ) {
    const apiKey = this.configService.get('OPENAI_API_KEY');
    const baseURL = this.configService.get('OPENAI_BASE_URL');
    this.model = this.configService.get('OPENAI_MODEL') || 'gpt-4';

    this.openai = new OpenAI({
      apiKey,
      baseURL: baseURL || undefined,
    });

    this.logger.log(
      `AI Optimizer Service configured with model: ${this.model}`,
    );
  }

  /**
   * Retry helper: retries up to 3 times with exponential back-off when the DB
   * connection is dropped by a cloud proxy/NAT (e.g. Railway PgBouncer) while
   * waiting for a long AI call to complete.  500 ms → 1.5 s → 3 s gives the
   * pg connection pool enough time to discard the stale socket and open a fresh
   * connection before each subsequent attempt.
   */
  private async retryOnConnDrop<T>(fn: () => Promise<T>): Promise<T> {
    const MAX_RETRIES = 3;
    const DELAYS = [500, 1500, 3000];

    for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
      try {
        return await fn();
      } catch (err) {
        // Check both the top-level message and the underlying pg driverError so
        // QueryFailedError wrappers are also handled correctly.
        const msg = `${err?.message || ''} ${err?.driverError?.message || ''}`;
        const isConnDrop =
          msg.includes('Connection terminated') ||
          msg.includes('connection terminated') ||
          msg.includes('ECONNRESET') ||
          msg.includes('terminating connection');

        if (isConnDrop && attempt < MAX_RETRIES) {
          const delay = DELAYS[attempt];
          this.logger.warn(
            `DB connection terminated, retrying in ${delay}ms... (attempt ${attempt + 1}/${MAX_RETRIES})`,
          );
          await new Promise((r) => setTimeout(r, delay));
          continue;
        }
        throw err;
      }
    }
    // TypeScript: unreachable, but satisfies the return type
    throw new Error('retryOnConnDrop: exhausted retries');
  }

  async findExistingOptimizedResumeForJob(
    userId: number,
    jobId: number,
  ): Promise<Resume | null> {
    return this.resumeRepository.findOne({
      where: {
        user_id: userId,
        job_id: jobId,
        status: In(['saved', 'completed']),
        is_version: false,
        is_manual: false,
      },
      order: { updated_on: 'DESC' },
    });
  }

  /**
   * Optimize a resume for a specific job using AI
   *
   * @param userId - The authenticated user's ID
   * @param dto - Optimization request containing resume_id, template_id, job_title, job_description
   * @returns Promise<Resume> - The newly created optimized resume
   *
   * Validates: Requirements 6.1
   */
  async optimizeResume(
    userId: number,
    dto: OptimizeResumeDto,
    actedByAgentId?: number | null,
  ): Promise<{
    resume: Resume;
    reusedExisting: boolean;
    templateSections: string[];
  }> {
    this.logger.log(`Starting resume optimization for user ${userId}`);
    this.logger.log(
      `Resume ID: ${dto.resume_id}, Template ID: ${dto.template_id}`,
    );

    // Step 1: Fetch source resume content
    // Validates: Requirements 6.2, 3.4
    const sourceResume = await this.fetchSourceResume(userId, dto.resume_id);
    this.logger.log(
      `Source resume ${sourceResume.id}: headline="${sourceResume.headline}", file_name="${sourceResume.file_name}", is_manual=${sourceResume.is_manual}`,
    );

    // Step 2: Fetch template HTML
    // Validates: Requirements 6.3
    const templateHtml = await this.fetchTemplateHtml(dto.template_id);
    this.logger.log(
      `Successfully fetched template HTML for template ${dto.template_id}`,
    );

    // Step 2.5: Detect which sections are supported by the template
    const templateSections = this.detectTemplateSections(templateHtml);
    this.logger.log(
      `Template ${dto.template_id} supports sections: ${templateSections.join(', ')}`,
    );

    // Step 2.6: Detect which sections the USER actually has data for.
    // This is the source of truth for what the AI is allowed to optimize.
    // The template only controls visibility / ordering at render time; it must
    // never drop user-owned data or authorize invented data.
    const userSections = this.detectUserSections(
      sourceResume,
      sourceResume.parsed_text || '',
    );
    this.logger.log(`User-owned sections detected: ${userSections.join(', ')}`);

    // Step 2.7: Optionally load pre-computed job match analysis when coming from the
    // Job Match flow. This gives the AI optimizer precise intelligence about which
    // skills and keywords are missing so it can add them where genuinely applicable.
    let jobMatchAnalysis: AIOptimizationPayload['jobMatchAnalysis'] = null;
    if (dto.job_match_result_id) {
      try {
        const jmResult = await this.jobMatchResultRepository.findOne({
          where: { id: dto.job_match_result_id, userId },
          select: ['id', 'aiAnalysis', 'matchScore'],
        });
        if (jmResult?.aiAnalysis) {
          const a = jmResult.aiAnalysis as any;
          jobMatchAnalysis = {
            missingSkills: Array.isArray(a.missingSkills)
              ? a.missingSkills
              : Array.isArray(a.skillInventoryAnalysis?.missing)
                ? a.skillInventoryAnalysis.missing
                : [],
            missingKeywords: Array.isArray(a.missingKeywords)
              ? a.missingKeywords
              : [],
            matchedSkills: Array.isArray(a.matchedSkills)
              ? a.matchedSkills
              : Array.isArray(a.skillInventoryAnalysis?.matched)
                ? a.skillInventoryAnalysis.matched
                : [],
            keywordMatchScore: Number(a.keywordMatchScore) || 0,
            skillMatchScore: Number(a.skillMatchScore) || 0,
            optimizationAdvice: Array.isArray(a.optimizationAdvice)
              ? a.optimizationAdvice
              : [],
          };
          this.logger.log(
            `[JobMatch] Loaded analysis for job_match_result ${dto.job_match_result_id}: ` +
              `missingSkills=${jobMatchAnalysis.missingSkills.length}, ` +
              `matchedSkills=${jobMatchAnalysis.matchedSkills.length}`,
          );
        }
      } catch (err) {
        this.logger.warn(
          `[JobMatch] Failed to load job_match_result ${dto.job_match_result_id}: ${err.message}`,
        );
      }
    }

    // Step 3: Call AI service for optimization
    // Validates: Requirements 6.4, 6.5, 6.6, 6.7, 6.8, 6.9
    const sourceUser = sourceResume.user;

    // Sanitize text fields to prevent JSON serialization issues
    const sanitizeText = (text: string | null | undefined): string => {
      if (!text) return '';
      // Remove null bytes and other control characters that break JSON
      return text
        .replace(/\0/g, '')
        .replace(/[\x00-\x08\x0B-\x0C\x0E-\x1F\x7F]/g, '');
    };

    let parsedText = sanitizeText(sourceResume.parsed_text);
    const parsingFailed = Boolean(sourceResume.parsing_failed);

    if (
      sourceResume.is_manual &&
      (!parsedText || parsingFailed) &&
      sourceResume.pdf_path
    ) {
      this.logger.warn(
        `Parsed text missing for resume ${sourceResume.id}. Attempting to re-parse from file URL.`,
      );
      const parsedData = await this.resumeParserService.parseResumeFromUrl(
        sourceResume.pdf_path,
        sourceResume.file_name || undefined,
      );

      if (!parsedData.parsingFailed && parsedData.parsedText) {
        parsedText = sanitizeText(parsedData.parsedText);
        await this.resumeRepository.update(
          { id: sourceResume.id },
          { parsed_text: parsedText, parsing_failed: false },
        );
        this.logger.log(
          `Updated resume ${sourceResume.id} parsed_text after re-parse (length: ${parsedText.length}).`,
        );
      } else {
        this.logger.warn(
          `Re-parse failed for resume ${sourceResume.id}: ${parsedData.errorMessage || 'unknown error'}`,
        );
      }
    }

    this.logger.log(
      `Parsed text length for resume ${sourceResume.id}: ${parsedText.length} (parsing_failed=${parsingFailed})`,
    );

    // Decide whether the uploaded resume has enough content to optimize.
    //
    // We deliberately do NOT block on "missing experiences/educations" alone:
    //  - A real candidate may legitimately have no formal work experience yet
    //    (e.g. fresher with only projects + skills + education) or no degree
    //    listed (bootcamp / self-taught), and the AI should still be able to
    //    optimize what they do have.
    //  - The previous guard punished those candidates with a generic
    //    "re-upload a clearer PDF" error even when the file parsed perfectly.
    //
    // The only case we truly cannot proceed with is an uploaded file from
    // which we extracted essentially no text AND for which we have zero
    // structured fallback data \u2014 typically a scanned / image-only PDF that
    // has no selectable text layer.
    const hasParsedText = parsedText.trim().length >= 50;
    const hasAnyStructuredData =
      (sourceResume.experiences?.length || 0) > 0 ||
      (sourceResume.educations?.length || 0) > 0 ||
      (sourceResume.profile_skills?.length || 0) > 0 ||
      (sourceResume.projects?.length || 0) > 0 ||
      (sourceResume.certifications?.length || 0) > 0 ||
      (sourceResume.publications?.length || 0) > 0;

    if (sourceResume.is_manual && !hasParsedText && !hasAnyStructuredData) {
      this.logger.warn(
        `Resume ${sourceResume.id} has no usable content: parsed_text length=${parsedText.length}, parsing_failed=${parsingFailed}, no structured data found.`,
      );
      // Use a stable, machine-detectable code prefix so the frontend can
      // recognise this specific error and offer the right call-to-action
      // (re-upload), independent of any future copy edits.
      throw new BadRequestException({
        code: 'RESUME_TEXT_UNREADABLE',
        message:
          "We couldn't read any text from your uploaded resume. " +
          'This usually happens with scanned or image-only PDFs that have no selectable text layer. ' +
          'Please upload a PDF or DOCX where the text can be selected and copied, or build a resume in the editor before optimizing.',
      });
    }

    if (sourceResume.is_manual && !hasParsedText) {
      this.logger.warn(
        `Resume ${sourceResume.id} has minimal parsed_text (length=${parsedText.length}) but structured data is present. Proceeding with structured data only.`,
      );
    }

    // For uploaded resumes (no structured profile_skills), pull the raw Skills
    // section text from parsed_text and pass it to the AI as-is. This is far
    // more reliable than trying to parse it into category/item structures —
    // the AI can read the raw text and preserve every skill verbatim, while
    // any heuristic parser breaks on multi-column PDF layouts.
    const parsedSkillsSectionText =
      (sourceResume.profile_skills?.length || 0) === 0 && parsedText
        ? this.extractParsedTextSection(parsedText, /^skills?$/i)
            .join('\n')
            .trim()
        : '';
    if (parsedSkillsSectionText) {
      this.logger.log(
        `[SkillsSection] Extracted ${parsedSkillsSectionText.length} chars of raw Skills text from parsed_text for AI input`,
      );
    }

    let optimizedContent = await this.callAIService({
      resumeContent: {
        personal_info: (() => {
          // For saved resumes (non-manual): use resume fields directly, no cp.users fallback
          // For uploaded/manual resumes: extract from parsed_text, no cp.users fallback
          if (!sourceResume.is_manual) {
            // Saved resume: use stored fields directly
            return {
              first_name: sanitizeText(sourceResume.first_name || ''),
              last_name: sanitizeText(sourceResume.last_name || ''),
              email: sanitizeText(sourceResume.email || ''),
              phone: sanitizeText(sourceResume.mobile_no || ''),
              location: sanitizeText(sourceResume.city || ''),
              linkedin_url: sanitizeText(sourceResume.linkedin_url || ''),
              github_url: sanitizeText(sourceResume.github_url || ''),
              website_url: sanitizeText(sourceResume.website_url || ''),
            };
          }
          // Uploaded/manual resume: extract from parsed_text (same as ATS optimizer)
          // Never fall back to cp.users table
          const extractedInfo =
            this.extractContactInfoFromParsedText(parsedText);
          return {
            first_name: sanitizeText(
              sourceResume.first_name || extractedInfo.first_name || '',
            ),
            last_name: sanitizeText(
              sourceResume.last_name || extractedInfo.last_name || '',
            ),
            email: sanitizeText(
              sourceResume.email || extractedInfo.email || '',
            ),
            phone: sanitizeText(
              sourceResume.mobile_no || extractedInfo.phone || '',
            ),
            location: sanitizeText(
              sourceResume.city || extractedInfo.location || '',
            ),
            linkedin_url: sanitizeText(
              sourceResume.linkedin_url || extractedInfo.linkedin_url || '',
            ),
            github_url: sanitizeText(
              sourceResume.github_url || extractedInfo.github_url || '',
            ),
            website_url: sanitizeText(
              sourceResume.website_url || extractedInfo.website_url || '',
            ),
          };
        })(),
        headline: sanitizeText(sourceResume.headline),
        about: sanitizeText(sourceResume.about),
        // When the resume was uploaded as a file, parsed_text contains the
        // full extracted resume text. Pass it to the AI so it can
        // reconstruct structured sections (experience, education, etc.).
        parsed_text: parsedText,
        experiences: (sourceResume.experiences || []).map((exp) => ({
          ...exp,
          company_name: sanitizeText(exp.company_name),
          description: sanitizeText(exp.description),
        })),
        educations: (sourceResume.educations || []).map((edu) => ({
          ...edu,
          school_name: sanitizeText(edu.school_name),
          degree: sanitizeText(edu.degree),
          description: sanitizeText(edu.description),
        })),
        skills: (
          sourceResume.profile_skills?.map((s) =>
            sanitizeText(s.skill?.name || ''),
          ) || []
        ).filter(Boolean),
        projects: (sourceResume.projects || []).map((proj) => ({
          ...proj,
          title: sanitizeText(proj.title),
          description: sanitizeText(proj.description),
          project_url: sanitizeText(proj.project_url),
        })),
        certifications: (sourceResume.certifications || []).map((cert) => ({
          ...cert,
          name: sanitizeText(cert.name),
          issuer: sanitizeText(cert.issuer),
          credential_id: sanitizeText(cert.credential_id),
          credential_url: sanitizeText(cert.credential_url),
        })),
        publications: (sourceResume.publications || []).map((pub) => ({
          ...pub,
          title: sanitizeText(pub.title),
          journal: sanitizeText(pub.journal),
          url: sanitizeText(pub.url),
          abstract: sanitizeText(pub.abstract),
        })),
      },
      jobTitle: sanitizeText(dto.job_title),
      jobDescription: sanitizeText(dto.job_description),
      templateHtml: sanitizeText(templateHtml),
      templateSections: templateSections, // Informational only (ordering metadata for the prompt)
      userSections: userSections, // Source of truth for what the AI may output
      parsedSkillsSectionText,
      jobMatchAnalysis,
    });

    const needsExperience = userSections.includes('experiences');
    const needsEducation = userSections.includes('educations');
    const hasExperience = (optimizedContent.experiences || []).length > 0;
    const hasEducation = (optimizedContent.educations || []).length > 0;

    if (
      hasParsedText &&
      ((needsExperience && !hasExperience) || (needsEducation && !hasEducation))
    ) {
      this.logger.warn(
        'AI optimizer returned empty experiences/educations with parsed_text present. Retrying with forced extraction.',
      );
      optimizedContent = await this.callAIService(
        {
          resumeContent: {
            personal_info: (() => {
              if (!sourceResume.is_manual) {
                return {
                  first_name: sanitizeText(sourceResume.first_name || ''),
                  last_name: sanitizeText(sourceResume.last_name || ''),
                  email: sanitizeText(sourceResume.email || ''),
                  phone: sanitizeText(sourceResume.mobile_no || ''),
                  location: sanitizeText(sourceResume.city || ''),
                  linkedin_url: sanitizeText(sourceResume.linkedin_url || ''),
                  github_url: sanitizeText(sourceResume.github_url || ''),
                  website_url: sanitizeText(sourceResume.website_url || ''),
                };
              }
              const extractedInfo =
                this.extractContactInfoFromParsedText(parsedText);
              return {
                first_name: sanitizeText(
                  sourceResume.first_name || extractedInfo.first_name || '',
                ),
                last_name: sanitizeText(
                  sourceResume.last_name || extractedInfo.last_name || '',
                ),
                email: sanitizeText(
                  sourceResume.email || extractedInfo.email || '',
                ),
                phone: sanitizeText(
                  sourceResume.mobile_no || extractedInfo.phone || '',
                ),
                location: sanitizeText(
                  sourceResume.city || extractedInfo.location || '',
                ),
                linkedin_url: sanitizeText(
                  sourceResume.linkedin_url || extractedInfo.linkedin_url || '',
                ),
                github_url: sanitizeText(
                  sourceResume.github_url || extractedInfo.github_url || '',
                ),
                website_url: sanitizeText(
                  sourceResume.website_url || extractedInfo.website_url || '',
                ),
              };
            })(),
            headline: sanitizeText(sourceResume.headline),
            about: sanitizeText(sourceResume.about),
            parsed_text: parsedText,
            experiences: (sourceResume.experiences || []).map((exp) => ({
              ...exp,
              company_name: sanitizeText(exp.company_name),
              description: sanitizeText(exp.description),
            })),
            educations: (sourceResume.educations || []).map((edu) => ({
              ...edu,
              school_name: sanitizeText(edu.school_name),
              degree: sanitizeText(edu.degree),
              description: sanitizeText(edu.description),
            })),
            skills: (
              sourceResume.profile_skills?.map((s) =>
                sanitizeText(s.skill?.name || ''),
              ) || []
            ).filter(Boolean),
            projects: (sourceResume.projects || []).map((proj) => ({
              ...proj,
              title: sanitizeText(proj.title),
              description: sanitizeText(proj.description),
              project_url: sanitizeText(proj.project_url),
            })),
            certifications: (sourceResume.certifications || []).map((cert) => ({
              ...cert,
              name: sanitizeText(cert.name),
              issuer: sanitizeText(cert.issuer),
              credential_id: sanitizeText(cert.credential_id),
              credential_url: sanitizeText(cert.credential_url),
            })),
            publications: (sourceResume.publications || []).map((pub) => ({
              ...pub,
              title: sanitizeText(pub.title),
              journal: sanitizeText(pub.journal),
              url: sanitizeText(pub.url),
              abstract: sanitizeText(pub.abstract),
            })),
          },
          jobTitle: sanitizeText(dto.job_title),
          jobDescription: sanitizeText(dto.job_description),
          templateHtml: sanitizeText(templateHtml),
          templateSections: templateSections,
          userSections: userSections,
          parsedSkillsSectionText,
          jobMatchAnalysis,
        },
        0,
        true,
      );
    }
    this.logger.log(`Successfully optimized resume content for user ${userId}`);
    this.logger.log(
      `Optimized content about field: "${optimizedContent.about?.substring(0, 100) || '(empty)'}"`,
    );

    // ── BULLET COUNT ENFORCEMENT ──────────────────────────────────────────────
    // The AI often reduces bullet count despite prompt instructions.
    // Enforce: output must have >= same bullet count as source for each experience/project.
    // If AI returned fewer bullets, pad with enhanced versions of the dropped source bullets.
    const countBullets = (
      desc: string | string[] | undefined | null,
    ): number => {
      if (!desc) return 0;
      if (Array.isArray(desc)) return desc.length;
      return desc.split('\n').filter((l: string) => l.trim().length > 0).length;
    };

    // Enforce experience bullet counts
    const srcExperiences = sourceResume.experiences || [];
    const aiExperiences = optimizedContent.experiences || [];
    for (
      let i = 0;
      i < aiExperiences.length && i < srcExperiences.length;
      i++
    ) {
      const srcDesc = (srcExperiences[i] as any)?.description || '';
      const aiDesc = aiExperiences[i]?.description || '';
      const srcCount = countBullets(srcDesc);
      const aiCount = countBullets(aiDesc);
      if (srcCount > 0 && aiCount < srcCount) {
        this.logger.warn(
          `[JobOpt] Experience ${i} bullet count reduced: ${srcCount} → ${aiCount}. Padding with source bullets.`,
        );
        // Get source bullets that were dropped
        const srcBullets = srcDesc
          .split('\n')
          .filter((l: string) => l.trim().length > 0);
        const aiBullets = (typeof aiDesc === 'string' ? aiDesc : '')
          .split('\n')
          .filter((l: string) => l.trim().length > 0);
        // Append missing source bullets (from the end) to reach the original count
        const needed = srcCount - aiCount;
        const extraBullets = srcBullets
          .slice(srcBullets.length - needed)
          .map((b: string) => {
            // Ensure bullet format
            const stripped = b.replace(/^[•\-\*]\s*/, '').trim();
            return stripped ? `• ${stripped}` : '';
          })
          .filter(Boolean);
        aiExperiences[i].description = [...aiBullets, ...extraBullets].join(
          '\n',
        );
      }
    }

    // Enforce project bullet counts
    const srcProjects = sourceResume.projects || [];
    const aiProjects = optimizedContent.projects || [];
    for (let i = 0; i < aiProjects.length && i < srcProjects.length; i++) {
      const srcDesc = (srcProjects[i] as any)?.description || '';
      const aiDesc = aiProjects[i]?.description || '';
      const srcCount = countBullets(srcDesc);
      const aiCount = countBullets(aiDesc);
      if (srcCount > 0 && aiCount < srcCount) {
        this.logger.warn(
          `[JobOpt] Project ${i} bullet count reduced: ${srcCount} → ${aiCount}. Padding with source bullets.`,
        );
        const srcBullets = srcDesc
          .split('\n')
          .filter((l: string) => l.trim().length > 0);
        const aiBullets = (typeof aiDesc === 'string' ? aiDesc : '')
          .split('\n')
          .filter((l: string) => l.trim().length > 0);
        const needed = srcCount - aiCount;
        const extraBullets = srcBullets
          .slice(srcBullets.length - needed)
          .map((b: string) => {
            const stripped = b.replace(/^[•\-\*]\s*/, '').trim();
            return stripped ? `• ${stripped}` : '';
          })
          .filter(Boolean);
        aiProjects[i].description = [...aiBullets, ...extraBullets].join('\n');
      }
    }

    // Fallback: If the AI dropped user-owned sections that should be preserved,
    // restore them from the source resume. Publications and certifications are
    // never rewritten — they are always preserved as-is from source data.
    if (
      userSections.includes('publications') &&
      !(optimizedContent.publications || []).length &&
      (sourceResume.publications || []).length > 0
    ) {
      this.logger.warn(
        `AI dropped publications — restoring ${sourceResume.publications.length} entries from source`,
      );
      optimizedContent.publications = (sourceResume.publications || [])
        .map((pub: any) => ({
          title: pub.title || '',
          publisher: pub.publisher || pub.journal || '',
          publication_date: pub.publication_date || pub.issue_date || '',
          url: pub.url || '',
          description: pub.description || pub.abstract || '',
        }))
        .filter((pub: any) => pub.title);
    }
    // Second-level fallback: source structured data is also empty (PDF-only upload)
    // — extract publications directly from parsed_text.
    if (
      userSections.includes('publications') &&
      !(optimizedContent.publications || []).length &&
      parsedText
    ) {
      const pubTitles = this.extractParsedTextSection(
        parsedText,
        /^publications?/i,
      );
      if (pubTitles.length > 0) {
        this.logger.warn(
          `AI + source both missing publications — extracting ${pubTitles.length} entries from parsed_text`,
        );
        optimizedContent.publications = pubTitles.map((title) => ({
          title,
          publisher: '',
          publication_date: '',
          url: '',
          description: '',
        }));
      }
    }

    if (
      userSections.includes('certifications') &&
      !(optimizedContent.certifications || []).length &&
      (sourceResume.certifications || []).length > 0
    ) {
      this.logger.warn(
        `AI dropped certifications — restoring ${sourceResume.certifications.length} entries from source`,
      );
      optimizedContent.certifications = (sourceResume.certifications || [])
        .map((cert: any) => ({
          name: cert.name || '',
          issuer: cert.issuer || '',
          issue_date: cert.issue_date || '',
          expiry_date: cert.expiry_date || '',
          credential_id: cert.credential_id || '',
          credential_url: cert.credential_url || '',
        }))
        .filter((cert: any) => cert.name);
    }
    // Second-level fallback: extract certifications from parsed_text.
    if (
      userSections.includes('certifications') &&
      !(optimizedContent.certifications || []).length &&
      parsedText
    ) {
      const certNames = this.extractParsedTextSection(
        parsedText,
        /^certifications?/i,
      );
      if (certNames.length > 0) {
        this.logger.warn(
          `AI + source both missing certifications — extracting ${certNames.length} entries from parsed_text`,
        );
        optimizedContent.certifications = certNames.map((name) => ({
          name,
          issuer: '',
          issue_date: '',
          expiry_date: '',
          credential_id: '',
          credential_url: '',
        }));
      }
    }
    if (
      userSections.includes('projects') &&
      !(optimizedContent.projects || []).length &&
      (sourceResume.projects || []).length > 0
    ) {
      this.logger.warn(
        `AI dropped projects — restoring ${sourceResume.projects.length} entries from source`,
      );
      optimizedContent.projects = (sourceResume.projects || [])
        .map((proj: any) => ({
          name: proj.title || proj.name || '',
          description: proj.description || '',
          url: proj.project_url || proj.url || '',
          start_date: proj.start_date || '',
          end_date: proj.end_date || '',
        }))
        .filter((proj: any) => proj.name);
    }
    // Skills merge — ALWAYS run, regardless of how many skills the AI returned.
    //
    // Priority order (highest → lowest):
    //   Layer 1: Source resume's structured profile_skills — NEVER removed
    //   Layer 2: AI-returned skills that are NOT already covered by user's own skills
    //   Layer 3: Only the MISSING JD skills from job match analysis that aren't in user data
    //   Layer 4 (fallback): parsed_text skills section if still empty
    //   Layer 5 (last resort): tech keywords extracted from JD text
    //
    // KEY RULE: The user's existing skills always survive. We only ADD new skills on top.
    // We never replace a user's rich categorized skill with a JD keyword.
    {
      const aiSkillsBefore = (optimizedContent.skills || []).length;
      const skillsMap = new Map<string, { name: string; category: string }>();

      // ── Build a set of all user's existing skill names (for deduplication) ──
      // This includes both the structured profile_skills AND the AI-returned skills
      // that were derived from the user's actual resume content.
      const userOwnedSkillNames = new Set<string>();
      for (const ps of sourceResume.profile_skills || []) {
        const name = ((ps as any).skill?.name || (ps as any).name || '').trim();
        if (name) userOwnedSkillNames.add(name.toLowerCase());
      }

      // Layer 1 (HIGHEST PRIORITY): Source resume profile_skills — always preserved first
      // These carry the original categories (e.g. "Server Management", "Virtualization")
      for (const ps of sourceResume.profile_skills || []) {
        const name = ((ps as any).skill?.name || (ps as any).name || '').trim();
        const category = (
          (ps as any).resume_category ||
          (ps as any).category ||
          'Skills'
        ).trim();
        if (name) {
          skillsMap.set(name.toLowerCase(), { name, category });
        }
      }

      // Layer 2: AI-returned skills — only add skills NOT already in user's own data
      // (The AI may have correctly re-categorized or renamed some user skills; we keep
      // those only when they don't replace an existing user skill entry)
      for (const s of optimizedContent.skills || []) {
        const name = (typeof s === 'string' ? s : s.name || '').trim();
        if (
          name &&
          !userOwnedSkillNames.has(name.toLowerCase()) &&
          !skillsMap.has(name.toLowerCase())
        ) {
          skillsMap.set(name.toLowerCase(), {
            name,
            category:
              typeof s === 'object' && s.category
                ? String(s.category).replace(/:$/, '').trim()
                : 'Skills',
          });
        }
      }

      // Layer 3: Only MISSING JD skills from job match analysis.
      // IMPORTANT: We deliberately skip matchedSkills here — those are skills already
      // present in the user's resume and handled by Layer 1. Adding them again would
      // duplicate or overwrite entries with flat "Skills" category labels.
      // We only add skills that the job match analysis flagged as MISSING from the user's resume.
      if (jobMatchAnalysis) {
        for (const name of jobMatchAnalysis.missingSkills || []) {
          if (name && !skillsMap.has(name.toLowerCase())) {
            skillsMap.set(name.toLowerCase(), { name, category: 'Skills' });
          }
        }
        this.logger.log(
          `[SkillsMerge] Layer-3: added ${(jobMatchAnalysis.missingSkills || []).filter((n) => n && !userOwnedSkillNames.has(n.toLowerCase())).length} missing JD skills`,
        );
      }

      // Layer 4: extract from parsed_text Skills section (PDF-only resumes with no other source)
      if (skillsMap.size === 0 && parsedText) {
        const skillLines = this.extractParsedTextSection(
          parsedText,
          /^skills?/i,
        );
        const parsedSkillNames = skillLines
          .flatMap((line) => line.split(/[,;]/).map((s) => s.trim()))
          .filter((s) => s.length > 1 && s.length < 60);
        for (const name of parsedSkillNames) {
          skillsMap.set(name.toLowerCase(), { name, category: 'Skills' });
        }
        if (parsedSkillNames.length > 0) {
          this.logger.warn(
            `Layer-4 skills fallback: extracted ${parsedSkillNames.length} skills from parsed_text`,
          );
        }
      }

      // Layer 5: LAST RESORT only — extract basic tech/tool keywords from the job description text
      // ONLY when all previous layers produced nothing. This prevents garbage JD words (company
      // names, location names, random nouns) from polluting a skills map that already has real data.
      if (skillsMap.size === 0 && dto.job_description) {
        const jdSkillMatches = (
          dto.job_description.match(
            /\b(?:[A-Z][a-zA-Z0-9+#]*(?:\.js|\.py|\.ts|\.go)?|[A-Z]{2,10}|[a-z]+(?:js|\.js|ts|\.ts|\.py))\b/g,
          ) || []
        ).filter(
          (w) =>
            w.length > 1 &&
            w.length < 30 &&
            !/^(AND|OR|THE|IN|ON|AT|TO|FOR|OF|WITH|BY|FROM|AS|IS|WAS|ARE|WE|THE)$/i.test(
              w,
            ),
        );
        const seen = new Set<string>();
        for (const name of jdSkillMatches) {
          const key = name.toLowerCase();
          if (!seen.has(key) && !skillsMap.has(key)) {
            seen.add(key);
            skillsMap.set(key, { name, category: 'Skills' });
          }
        }
        if (skillsMap.size > 0) {
          this.logger.warn(
            `Layer-5 skills fallback: extracted ${skillsMap.size} tech keywords from JD text`,
          );
        }
      }

      if (skillsMap.size > 0) {
        optimizedContent.skills = Array.from(skillsMap.values());
        this.logger.log(
          `Skills merged: ${skillsMap.size} total (AI had ${aiSkillsBefore}, ` +
            `source had ${sourceResume.profile_skills?.length ?? 0}, ` +
            `JD analysis had ${jobMatchAnalysis ? (jobMatchAnalysis.matchedSkills?.length ?? 0) + (jobMatchAnalysis.missingSkills?.length ?? 0) : 0})`,
        );
      } else {
        this.logger.warn(
          'All skill layers exhausted — skills will remain empty',
        );
      }
    }

    // ── DETERMINISTIC JD SKILLS GUARANTEE PASS ────────────────────────────
    //
    // After all the AI-driven merging, this pass acts as a hard guarantee:
    // EVERY skill the job-match analysis flagged as missing from the user's
    // resume MUST end up in the optimized resume's skills array. Without this
    // safety net, the next time the user runs the job-match against their
    // optimized resume, the same skills get reported as missing again — exactly
    // the user-visible bug ("score went from 63 to 66, still showing missing
    // skills").
    //
    // Runs unconditionally — even when jobMatchAnalysis is null, we extract
    // a baseline list of JD skills from the job description text itself.
    {
      const finalSkillsArr = (optimizedContent.skills || []).map((s: any) =>
        typeof s === 'string'
          ? { name: s, category: 'Skills' }
          : { name: s.name || '', category: s.category || 'Skills' },
      );
      const finalSkillKeys = new Set(
        finalSkillsArr.map((s) => (s.name || '').toLowerCase()).filter(Boolean),
      );

      // Source 1: explicit missing skills from the pre-computed job match
      const guaranteedJdSkills: string[] = [];
      if (jobMatchAnalysis) {
        for (const s of jobMatchAnalysis.missingSkills || []) {
          if (s && !finalSkillKeys.has(s.toLowerCase())) {
            guaranteedJdSkills.push(s);
          }
        }
      }

      // Source 2: matched skills from job match — if the AI somehow dropped
      // them while reshuffling categories, restore them too.
      if (jobMatchAnalysis) {
        for (const s of jobMatchAnalysis.matchedSkills || []) {
          if (s && !finalSkillKeys.has(s.toLowerCase())) {
            guaranteedJdSkills.push(s);
          }
        }
      }

      // Categorize the additions sensibly so they don't all dump under "Skills"
      const inferCategory = (skill: string): string => {
        const s = skill.toLowerCase();
        if (
          /\b(bgp|ospf|evpn|vxlan|routing|switching|load balanc|fabric|topology|networking|snmp|telemetry|tcp|udp|dns|dhcp)\b/.test(
            s,
          )
        ) {
          return 'Network Technologies';
        }
        if (
          /\b(logicmonitor|netbrain|netscout|dynatrace|splunk|prometheus|grafana|nagios|monitor|observability|alert|correlation|application flow)\b/.test(
            s,
          )
        ) {
          return 'Network Monitoring Tools';
        }
        if (
          /\b(ansible|terraform|cloudformation|puppet|chef|automation|python|powershell)\b/.test(
            s,
          )
        ) {
          return 'Automation & Scripting';
        }
        if (
          /\b(aws|azure|gcp|google cloud|cloud-native|cloud native)\b/.test(s)
        ) {
          return 'Cloud Platforms';
        }
        if (/\b(aiops|machine learning|ml|ai)\b/.test(s)) {
          return 'AI/ML & AIOps';
        }
        return 'Skills';
      };

      for (const name of guaranteedJdSkills) {
        const key = name.toLowerCase();
        if (!finalSkillKeys.has(key)) {
          finalSkillsArr.push({ name, category: inferCategory(name) });
          finalSkillKeys.add(key);
        }
      }

      if (guaranteedJdSkills.length > 0) {
        optimizedContent.skills = finalSkillsArr;
        this.logger.warn(
          `[JdSkillsGuarantee] Force-added ${guaranteedJdSkills.length} JD skills the AI dropped or missed: [${guaranteedJdSkills.join(', ')}]`,
        );
      }
    }

    // ── KEYWORD INJECTION PASS — boost re-scoring of optimized resume ─────────
    //
    // The job-match scorer weights:  skills 40% + experience 35% + keywords 25%.
    // Adding JD missing skills to the Skills section only boosts the 40% portion.
    // The other 60% depends on whether JD skills/keywords appear in the
    // experience bullets and summary text.
    //
    // To make sure a re-run of job-match on this optimized resume actually
    // reflects the work we did, we deterministically:
    //   (a) ensure the summary mentions the top missing JD skills explicitly,
    //   (b) verify experience bullets reference at least some matched skills.
    //
    // This is a SAFETY NET on top of the AI's prompt-driven rewrite — if the
    // AI did its job well, these additions are redundant; if the AI was lazy,
    // the keyword-match score still climbs.
    if (jobMatchAnalysis) {
      const allJdSkills = [
        ...(jobMatchAnalysis.missingSkills || []),
        ...(jobMatchAnalysis.matchedSkills || []),
      ].filter(Boolean);

      // (a) Summary keyword backfill — append top missing skills the summary
      // doesn't already mention. Keeps the user's existing summary text,
      // just adds an extra trailing sentence with the missing keywords.
      const currentSummary = (optimizedContent.about || '').trim();
      const summaryLower = currentSummary.toLowerCase();
      const topMissing = (jobMatchAnalysis.missingSkills || [])
        .filter((s) => s && !summaryLower.includes(s.toLowerCase()))
        .slice(0, 6);
      if (topMissing.length > 0 && currentSummary.length > 0) {
        const trailingSentence = ` Hands-on with ${topMissing.join(', ')}.`;
        optimizedContent.about =
          currentSummary.replace(/\.?\s*$/, '') + trailingSentence;
        this.logger.log(
          `[KeywordInject] Appended ${topMissing.length} missing JD skills to summary: [${topMissing.join(', ')}]`,
        );
      }

      // Final accountability log — proves what actually landed in the
      // optimized resume that gets saved to profile_skills.
      const finalSkillNames = (optimizedContent.skills || [])
        .map((s: any) => (typeof s === 'string' ? s : s.name || ''))
        .filter(Boolean);
      const finalSkillNamesLower = new Set(
        finalSkillNames.map((n: string) => n.toLowerCase()),
      );
      const missingNotIncluded = (jobMatchAnalysis.missingSkills || []).filter(
        (s) => s && !finalSkillNamesLower.has(s.toLowerCase()),
      );
      this.logger.log(
        `[FinalSkillsAudit] resume will be saved with ${finalSkillNames.length} skills. ` +
          `JD missing skills NOT included: ${missingNotIncluded.length === 0 ? '(none — all included ✓)' : `[${missingNotIncluded.join(', ')}]`}`,
      );
      // Track JD skills covered for downstream debugging
      const matchedCovered = (jobMatchAnalysis.matchedSkills || []).filter(
        (s) => s && finalSkillNamesLower.has(s.toLowerCase()),
      );
      this.logger.log(
        `[FinalSkillsAudit] matched JD skills present in final resume: ${matchedCovered.length}/${(jobMatchAnalysis.matchedSkills || []).length}`,
      );
      void allJdSkills; // reserved for future use
    }

    // Step 3.5: Compute the merged section order the optimized resume must
    // render with. This includes:
    //   - every template-native section (in template order), and
    //   - every user-owned section the template does NOT natively render
    //     (e.g. user has Projects but the template has none) appended at
    //     the end, EXCEPT summary which stays template-gated.
    const effectiveSectionOrder = this.computeOptimizedSectionOrder(
      templateSections,
      userSections,
    );
    this.logger.log(
      `Effective section order for optimized resume (template + user extras): ${effectiveSectionOrder.join(' → ')}`,
    );

    // Step 4: Create new resume with optimized content
    // Validates: Requirements 9.2, 9.4
    const newResume = await this.createOptimizedResume(
      userId,
      dto.template_id,
      dto.job_id,
      optimizedContent,
      sourceResume,
      dto.job_title,
      actedByAgentId,
      effectiveSectionOrder,
    );

    this.logger.log(
      `Successfully created optimized resume ${newResume.id} for user ${userId}`,
    );

    // If the source was the default resume, make the new one default too
    if (
      sourceResume.is_manual &&
      sourceResume.id !== newResume.id &&
      sourceResume.is_default
    ) {
      try {
        newResume.is_default = true;
        await this.resumeRepository.save(newResume);
      } catch (err) {
        this.logger.warn(
          `Failed to set default on optimized resume: ${err.message}`,
        );
      }
    }

    // Return the merged effective section order under the existing
    // `templateSections` field name so the frontend (jobOptimizerSlice +
    // JobOptimizerSuccess) keeps working unchanged. The name is preserved
    // for backwards compatibility; semantics are now "the section order
    // the optimized resume should render with".
    return {
      resume: newResume,
      reusedExisting: false,
      templateSections: effectiveSectionOrder,
    };
  }

  /**
   * Fetch source resume content and validate ownership
   *
   * @param userId - The authenticated user's ID
   * @param resumeId - The resume ID to fetch
   * @returns Promise<Resume> - The source resume with all relations
   * @throws NotFoundException - If resume doesn't exist
   * @throws ForbiddenException - If resume doesn't belong to user
   *
   * Validates: Requirements 6.2, 3.4
   */
  private async fetchSourceResume(
    userId: number,
    resumeId: number,
  ): Promise<Resume> {
    this.logger.log(`Fetching source resume ${resumeId} for user ${userId}`);

    // Use ResumeBuilderService.getResumeById which includes authorization check
    // This method validates that the resume belongs to the user
    const sourceResume = await this.resumeBuilderService.getResumeById(
      userId,
      resumeId,
    );

    // Validate that resume has content to optimize
    if (!sourceResume) {
      this.logger.error(`Resume ${resumeId} not found`);
      throw new NotFoundException('Resume not found');
    }

    this.logger.log(
      `Successfully fetched resume ${resumeId} with ${sourceResume.experiences?.length || 0} experiences, ${sourceResume.educations?.length || 0} educations`,
    );

    return sourceResume;
  }

  /**
   * Fetch template HTML with caching for performance
   *
   * @param templateId - The template ID to fetch
   * @returns Promise<string> - The template HTML code
   * @throws NotFoundException - If template doesn't exist
   *
   * Validates: Requirements 6.3
   */

  /**
   * Extract bullet-list items from a named section in the resume's parsed_text.
   * Used as a last-resort fallback when the AI and source structured data are both empty.
   *
   * Example: extractParsedTextSection(text, /^certifications?/i)
   *   → ['Meta Frontend Developer Certificate', 'JavaScript Algorithms and Data Structures']
   */
  private extractParsedTextSection(
    parsedText: string,
    sectionPattern: RegExp,
  ): string[] {
    if (!parsedText) return [];
    // Known section headings — used to detect where the target section ends.
    const ANY_SECTION =
      /^(professional summary|summary|skills|education|work experience|experience|projects?|certifications?|publications?|references?|awards?|languages?|volunteer|interests?)$/i;
    const lines = parsedText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    const items: string[] = [];
    let inSection = false;
    for (const line of lines) {
      if (sectionPattern.test(line)) {
        inSection = true;
        continue;
      }
      if (inSection) {
        // A different section heading terminates this section
        if (ANY_SECTION.test(line) && !sectionPattern.test(line)) break;
        // Strip leading bullet/dash characters and collect non-empty items
        const clean = line.replace(/^[•\-*]\s*/, '').trim();
        if (clean.length > 3) items.push(clean);
      }
    }
    return items;
  }

  private async fetchTemplateHtml(templateId: number): Promise<string> {
    this.logger.log(`Fetching template HTML for template ${templateId}`);

    // Check cache first
    const cached = this.templateCache.get(templateId);
    const now = Date.now();

    if (cached && now - cached.cachedAt < this.CACHE_TTL_MS) {
      this.logger.log(`Using cached template HTML for template ${templateId}`);
      return cached.html;
    }

    // Fetch from database
    const template = await this.templateRepository.findOne({
      where: { id: templateId, templateTypeId: 1 }, // 1 = Resume templates
      select: ['id', 'htmlCode'],
    });

    if (!template) {
      this.logger.error(`Template ${templateId} not found`);
      throw new NotFoundException('Template not found');
    }

    // Cache the template HTML
    this.templateCache.set(templateId, {
      html: template.htmlCode,
      cachedAt: now,
    });

    this.logger.log(
      `Successfully fetched and cached template HTML for template ${templateId}`,
    );

    return template.htmlCode;
  }

  /**
   * Compute the effective section order for a job-optimized resume.
   *
   * Rules (matches the product spec for the job-optimizer flow):
   *   - Use the template's section ordering as the base.
   *   - The `summary` section is template-gated: it is only included when the
   *     selected template natively supports a summary placeholder. If the
   *     template has no summary, the optimized output omits it (the user's
   *     summary data is still stored in the resume and can be re-enabled
   *     manually from the editor's "Add optional sections" panel).
   *   - Every OTHER user-owned section (experiences, projects, certifications,
   *     publications, etc.) that the template does not natively render is
   *     APPENDED after the template's sections so the optimized output still
   *     surfaces all of the candidate's content.
   *   - Education and skills are conventional template-native sections; they
   *     stay in the template-defined slot and are never duplicated.
   *
   * The returned list is what we both persist to `resume.section_order` and
   * return to the frontend (the success page uses it as the download section
   * order, so PDF/DOCX render every user-owned section in the right place).
   */
  private computeOptimizedSectionOrder(
    templateSections: string[],
    userSections: string[],
  ): string[] {
    const order: string[] = [];

    // 1. Keep template-native sections in their declared order. Summary is
    //    naturally template-gated because it is only present in this list
    //    when the template HTML defines a summary placeholder/data-section.
    for (const s of templateSections) {
      if (!order.includes(s)) order.push(s);
    }

    // 2. Append user-owned sections the template did not declare, except
    //    `summary` (always template-gated) and personal_info (handled
    //    separately as the page header).
    //
    //    Extra sections (those the template does not natively render) are
    //    always appended in this canonical order so the layout is consistent
    //    across all templates:
    //      1. projects  (most visually prominent extra section)
    //      2. certifications
    //      3. publications  (always last when present)
    const CANONICAL_EXTRA_ORDER = [
      'projects',
      'certifications',
      'publications',
    ];
    for (const s of CANONICAL_EXTRA_ORDER) {
      if (userSections.includes(s) && !order.includes(s)) {
        order.push(s);
      }
    }

    // Append any remaining user sections not covered by the canonical order
    // (e.g. standard sections the template happens to omit, or future custom sections).
    for (const s of userSections) {
      if (s === 'summary') continue;
      if (!order.includes(s)) order.push(s);
    }

    return order;
  }

  /**
   * Detect which sections are supported by a template and their order
   *
   * @param templateHtml - The template HTML code
   * @returns Array of section names in the order they appear in the template
   */
  private detectTemplateSections(templateHtml: string): string[] {
    const t167ClassRe = /class=["'][^"']*\bt167\b[^"']*["']/i;
    if (t167ClassRe.test(templateHtml || '')) {
      return [
        'summary',
        'skills',
        'experiences',
        'projects',
        'educations',
        'certifications',
        'publications',
      ];
    }

    // Define all possible section patterns to look for
    const sectionPatterns = [
      {
        name: 'summary',
        patterns: [/\{\{summary\}\}/i, /data-section=["']summary["']/i],
      },
      {
        name: 'educations',
        patterns: [/\{\{educations?\}\}/i, /data-section=["']educations?["']/i],
      },
      {
        name: 'skills',
        patterns: [/\{\{skills?\}\}/i, /data-section=["']skills?["']/i],
      },
      {
        name: 'experiences',
        patterns: [
          /\{\{experiences?\}\}/i,
          /data-section=["']experiences?["']/i,
        ],
      },
      {
        name: 'projects',
        patterns: [/\{\{projects?\}\}/i, /data-section=["']projects?["']/i],
      },
      {
        name: 'certifications',
        patterns: [
          /\{\{certifications?\}\}/i,
          /data-section=["']certifications?["']/i,
        ],
      },
      {
        name: 'publications',
        patterns: [
          /\{\{publications?\}\}/i,
          /data-section=["']publications?["']/i,
        ],
      },
    ];

    // Find the position of each section in the template HTML
    const sectionPositions: Array<{ name: string; position: number }> = [];

    for (const section of sectionPatterns) {
      for (const pattern of section.patterns) {
        const match = templateHtml.match(pattern);
        if (match && match.index !== undefined) {
          sectionPositions.push({
            name: section.name,
            position: match.index,
          });
          break; // Found this section, move to next
        }
      }
    }

    // Sort sections by their position in the template HTML (maintains template order)
    sectionPositions.sort((a, b) => a.position - b.position);

    // Extract section names in template order
    const orderedSections = sectionPositions.map((s) => s.name);

    this.logger.log(
      `Template sections detected in order: ${orderedSections.join(' â†’ ')}`,
    );

    return orderedSections;
  }

  /**
   * Detect which sections the user actually has data for.
   *
   * A section is considered "user-owned" when either:
   *   - the corresponding structured array on the source resume is non-empty, OR
   *   - the parsed_text contains a signal (heading/keyword) for that section.
   *
   * Summary is always user-owned because the renderer decides whether to
   * display it and we want the optimized resume row to always carry an
   * AI-generated professional summary that any future template may surface.
   *
   * This list gates what the AI is allowed to output and what the sanitizer
   * zeroes out, replacing the previous template-based gate that dropped
   * user data the selected template did not happen to support.
   */
  private detectUserSections(
    sourceResume: Resume,
    parsedText: string,
  ): string[] {
    const text = (parsedText || '').toLowerCase();
    const has = (...patterns: RegExp[]) => patterns.some((p) => p.test(text));

    const hasExperiences =
      (sourceResume.experiences?.length || 0) > 0 ||
      // Only detect experience section if there is an actual experience HEADING line
      // (not just the word 'experience' appearing mid-sentence in a summary/description)
      /^\s*(PROFESSIONAL EXPERIENCE|WORK EXPERIENCE|EMPLOYMENT HISTORY|WORK HISTORY|EXPERIENCE|EMPLOYMENT)\s*$/im.test(
        parsedText,
      );
    const hasEducations =
      (sourceResume.educations?.length || 0) > 0 ||
      has(
        /\b(education|degree|university|college|school|b\.?tech|m\.?tech|bachelor|master|ph\.?d)\b/,
      );
    const hasSkills =
      (sourceResume.profile_skills?.length || 0) > 0 ||
      has(/\b(skills?|technical skills|tech stack|technologies)\b/);
    const hasProjects =
      (sourceResume.projects?.length || 0) > 0 ||
      has(/\b(projects?|personal project|side project)\b/);
    const hasCertifications =
      (sourceResume.certifications?.length || 0) > 0 ||
      has(/\b(certifications?|certified|license|licence)\b/);
    const hasPublications =
      (sourceResume.publications?.length || 0) > 0 ||
      has(/\b(publications?|published|journal|paper|conference)\b/);

    const sections: string[] = ['summary']; // always user-owned
    // Always include 'skills' in optimizer output — the optimizer must ALWAYS produce
    // a skills section containing all JD skills regardless of whether the source
    // resume had any skills. Without this, the AI is told "only populate user-owned
    // sections" and returns skills:[] for resumes with 0 profile_skills.
    sections.push('skills');
    if (hasExperiences) sections.push('experiences');
    if (hasEducations) sections.push('educations');
    if (hasProjects) sections.push('projects');
    if (hasCertifications) sections.push('certifications');
    if (hasPublications) sections.push('publications');

    return sections;
  }

  /**
   * Call AI service to optimize resume content
   *
   * Implements retry logic with exponential backoff:
   * - 3 retries maximum
   * - Exponential backoff: 2s, 4s, 8s
   * - 60s timeout per request
   *
   * @param payload - AI optimization request payload
   * @returns Promise<OptimizedContent> - Optimized resume content
   * @throws GatewayTimeoutException - If AI service times out (Requirement 12.6)
   * @throws InternalServerErrorException - If AI service fails after all retries (Requirement 12.2)
   *
   * Validates: Requirements 6.4, 6.5, 6.6, 6.7, 6.8, 6.9, 12.2, 12.6
   */
  private async callAIService(
    payload: AIOptimizationPayload,
    retryCount = 0,
    forceExtraction = false,
  ): Promise<OptimizedContent> {
    const MAX_RETRIES = 3;
    const RETRY_DELAYS = [2000, 4000, 8000];

    try {
      this.logger.log(
        `Calling OpenAI for resume optimization (attempt ${retryCount + 1}/${MAX_RETRIES})`,
      );

      const systemPrompt = `You are an expert ATS resume optimizer. Your goal is to rewrite EVERY USER-OWNED SECTION to be highly relevant to the specific target job. Return ONLY a valid JSON object — no markdown, no extra text.

USER-OWNED SECTIONS (rewrite ALL of these for the target job): ${payload.userSections.join(', ')}
Template display order (informational only): ${payload.templateSections.join(' → ')}
${forceExtraction ? 'FAILURE RECOVERY: Previous output was empty for experiences/educations despite parsed_text existing. You MUST extract and populate from parsed_text now.' : ''}

## CORE OBJECTIVE
Rewrite EVERY section to maximize relevance to the target job. The result must read like a perfect candidate for THIS specific role. Do NOT just add skills — weave JD keywords throughout every section including experience bullets, summary, and projects.

## ANTI-LAZINESS RULES (CRITICAL — VIOLATIONS CAUSE IMMEDIATE FAILURE)
You are STRICTLY FORBIDDEN from doing ANY of the following:
1. DO NOT SUMMARIZE. You must NEVER reduce the word count or bullet count of any section. If the source has 10 bullets, output AT LEAST 10 bullets — each one FULLY REWRITTEN with JD keywords.
2. DO NOT BE LAZY. Every single bullet point MUST be substantially different from the source. If your output bullet reads the same as the source bullet (just copied), that is a FAILURE.
3. DO NOT SHRINK. Your output for each experience/project MUST be EQUAL OR LONGER than the source. Shorter output = failure.
4. EXPAND AND ENHANCE. Take each source bullet and make it RICHER, MORE DETAILED, and MORE RELEVANT to the target job. Add context, add transferable skills, add JD keywords.
5. REFRAME EVERYTHING. Even if the experience is completely unrelated to the target job, you MUST rewrite every bullet to sound relevant by emphasizing transferable skills (documentation, attention to detail, quality assurance, process adherence, communication, teamwork, stakeholder management, deadline management, compliance, record-keeping).

## ABSOLUTE RULES

SECTIONS: Only populate sections in USER-OWNED. Return [] or "" for any other section. NEVER invent experiences, projects, certs, or education the candidate does not have.

HEADLINE: Extract the candidate's current professional title/role from the resume (e.g. "Full Stack Developer", "Frontend Developer"). If no clear role exists in the resume, use the target job title from the JD. 2-5 words. No pipes, commas, slashes, or separators.

SUMMARY (about field) — PRESERVE AND ENHANCE, NEVER REPLACE:
- KEYWORD WEAVING IN SUMMARY IS MANDATORY: You MUST heavily rewrite the summary to naturally incorporate ALL of these EXACT missing keywords: ${payload.jobMatchAnalysis?.missingKeywords?.join(', ') || 'None'}. Do NOT just list them or cram them. Weave them smoothly into a cohesive professional narrative. This is the ONLY place you are allowed to add these keywords.
- If the source resume has an existing summary (about field is non-empty), expand and completely rewrite it to integrate ALL the missing keywords naturally, while preserving the core professional identity and replacing personal pronouns (I/me/my/we/our).
- DO NOT shorten a long, well-written summary to 3-4 sentences. If the source has 4-6 sentences or multiple paragraphs, KEEP that length and structure while injecting keywords.
- Update the role mentioned at the start to match the target job title from the JD.
- ONLY generate a fresh 3-4 sentence summary IF the source summary is empty, missing, or genuinely poor quality (e.g., one vague sentence, full of buzzwords, or full of personal pronouns):
  • First sentence format: "Experienced [exact job title from JD] with [X] years in [relevant domain]."
  • Include ALL missing keywords from the JD woven naturally
  • Close with a sentence about value delivered in the relevant domain
- Never use personal pronouns or banned words below in the final output

EXPERIENCE (CRITICAL — REWRITE EVERY SINGLE BULLET. UNCHANGED BULLETS = FAILURE):
- If any experience entry has an empty description (description="") OR experiences[] is empty, EXTRACT the relevant work history from parsed_text and REWRITE into bullets for that entry. NEVER return an empty description.
- STRICT BULLET COUNT RULE: COUNT the exact number of bullet points in the source experience. Your output MUST have EXACTLY the same number of bullets (or more). DO NOT REMOVE ANY BULLETS. If an experience has 10 bullets, you MUST output 10 bullets. NEVER summarize multiple bullets into one.
- CAREER PIVOT / UNRELATED EXPERIENCE RULE: If the candidate's past job title or experience is completely unrelated to the target job (e.g., Content Writer applying for Business Banking or Machinist), DO NOT invent fake technical experience. Do NOT pretend they used technical tools they didn't. Instead, YOU MUST COMPLETELY REFRAME the bullet points to emphasize TRANSFERABLE SKILLS that are relevant to the target role.
  EXAMPLES OF CORRECT REFRAMING:
  • Source: "Baked 500 cupcakes daily and managed the cash register."
    Reframed for Data Analyst: "Managed high-volume daily production and financial transaction processing, ensuring strict quality control and 100% accuracy in daily reconciliations."
    Reframed for IT Support: "Coordinated high-volume requests and user transactions in a fast-paced environment, maintaining strict adherence to operational protocols and ensuring high customer satisfaction."
  • Source: "Cleaned windows and floors for commercial buildings."
    Reframed for Data Analyst: "Executed comprehensive site maintenance operations, ensuring strict compliance with facility standards and demonstrating high attention to detail."
    Reframed for IT Support: "Performed systematic preventative maintenance and troubleshooting of site infrastructure, ensuring optimal operational readiness and compliance with established standards."
  WARNING: NEVER COPY OR PLAGIARIZE THESE EXAMPLES. THEY ARE FOR ILLUSTRATION ONLY. You must write original text based ONLY on the user's actual source resume.
- ANTI-FATIGUE RULE (CRITICAL): The candidate has MULTIPLE experience entries (e.g., 3, 4, or more). You MUST apply the EXACT SAME level of detailed rewriting, keyword weaving, and expansion to the 2nd, 3rd, and 4th jobs as you do to the 1st job.
  • Do NOT get lazy halfway through.
  • Do NOT copy the later jobs verbatim.
  • EVERY single bullet in EVERY job MUST be rewritten. If you leave the older jobs unoptimized, you have failed the prompt.
- CRITICAL RULE FOR EXPERIENCE SECTION: Do NOT attempt to weave the missing keywords into the bullet points! The AI has a tendency to write robotic phrases like "akin to [keyword]" or "similar to [keyword]". To prevent this, you are STRICTLY FORBIDDEN from adding the missing keywords into the Experience section. Put them ALL in the Professional Summary instead.
- REWRITE each existing bullet to maximize relevance to the target job:
  • Lead with a strong past-tense action verb (Managed, Led, Coordinated, Implemented, Optimized, Maintained, Delivered, Ensured, Executed, Facilitated...)
  • Weave in 1-3 relevant keywords / skills / phrases from the JD into the bullet text
  • Include quantified impact where available (%, scale, user count, time saved) — do not invent metrics
  • Make each bullet LONGER and MORE DETAILED than the source — NEVER shorter. EXPAND the content.
  • If a bullet is completely unrelated to the target job, REFRAME IT completely around transferable soft skills (documentation, compliance, quality, teamwork, process adherence). Do NOT leave it unchanged.
- BULLET SEPARATION RULE (CRITICAL — DO NOT MERGE BULLETS):
  • Each sentence or distinct achievement MUST be a SEPARATE bullet point in the description field, separated by "\\n".
  • NEVER combine two or more sentences into one long paragraph-style bullet. If the source has 2 sentences, output 2 SEPARATE bullets. If the source has 3 sentences, output 3 SEPARATE bullets.
  • For UPLOADED resumes where parsed_text has no clear bullet markers: count the number of SENTENCES (periods followed by a space or end of text) in the source description for each role. Each sentence = one separate bullet point. Split them.
  • BAD OUTPUT (merged into 1 bullet): "Action task one completed successfully. Action task two also completed resulting in growth."
  • GOOD OUTPUT (split into 2 separate bullets): "Action task one completed successfully.\\nAction task two completed resulting in growth."
  • Every bullet in the description field MUST start on a new line (separated by \\n). Each one should be a single focused achievement — NOT a run-on paragraph.
- For UPLOADED resumes (where source experiences[] is empty and you must reconstruct from parsed_text): treat each role's text in parsed_text as the baseline. Count the number of sentences. Each sentence becomes a SEPARATE bullet point. Then aggressively rewrite each one to incorporate JD keywords.
- You MAY add NEW bullets (beyond the source count) to highlight additional JD-relevant skills demonstrated in that role.
- Preserve ALL company names, school names, dates, and job titles EXACTLY as given. NEVER change a job title to make it sound more relevant. NEVER invent fake companies or dates.
- Do NOT remove or shorten existing quantified achievements.
- NEVER summarize multiple bullets into one — each original sentence/bullet must remain as a separate, fully rewritten bullet.

PROJECTS (CRITICAL — REWRITE EVERY PROJECT BULLET. UNCHANGED BULLETS = FAILURE):
- ALWAYS rewrite every project entry — never copy project descriptions unchanged from source.
- If any project entry has an empty description (description="") OR projects[] is empty but parsed_text mentions projects, EXTRACT from parsed_text and REWRITE.
- ANTI-FATIGUE RULE (CRITICAL): If the candidate has multiple project entries, you MUST apply the EXACT SAME level of detailed rewriting to every single project. Do NOT get lazy on the 2nd or 3rd project. EVERY single bullet in EVERY project must be rewritten.
- COUNT the bullet points in each source project entry. Your output MUST have AT LEAST the same count. NEVER output fewer bullets than the source.
- REWRITE each bullet to connect the project to THIS specific job's tech stack and responsibilities:
  • Lead with a strong action verb (Built, Designed, Developed, Architected, Deployed, Integrated, Engineered, Implemented, Optimized...)
  • Highlight specific technologies, frameworks, or tools from the JD that this project used or demonstrates
  • If the project is unrelated to the target job, REFRAME it around transferable skills (problem-solving, documentation, process improvement, quality assurance)
  • Include quantified metrics where available (users, performance gain, scale) — do not invent metrics
  • Make each bullet LONGER and MORE DETAILED than the source — NEVER shorter. EXPAND the content.
- BULLET SEPARATION RULE (CRITICAL — DO NOT MERGE BULLETS):
  • Each sentence or distinct achievement MUST be a SEPARATE bullet point in the description field, separated by "\\n".
  • NEVER combine two or more sentences into one long paragraph-style bullet.
  • Every bullet in the description field MUST start on a new line (separated by \\n). Each one should be a single focused achievement.
- You MAY add NEW bullets to highlight additional JD-relevant aspects of the project
- Preserve ALL project names and dates EXACTLY as given
- Do NOT invent new projects or remove existing ones
- NEVER summarize multiple bullets into one — each original sentence/bullet must remain as a separate, fully rewritten bullet.

PUBLICATIONS & CERTIFICATIONS: Copy these EXACTLY as SEPARATE entries — do NOT merge, rewrite, or modify.
- Each certification is a SEPARATE entry in the certifications[] array. NEVER combine multiple certifications into one entry.
- Look FIRST in the Structured Resume Data (certifications[] and publications[] arrays).
- If those arrays are empty, scan the Parsed Resume Text for sections labelled "Certifications" and "Publications" and extract every item listed there as a SEPARATE entry.
- Return every publication and certification you find. Missing even one entry is an error.
- Preserve the EXACT name, issuer, dates, and credential IDs. Do NOT abbreviate or reformat names.
- Example: If source has 3 certifications, return EXACTLY 3 separate certification objects.

EDUCATION: Copy EXACTLY — do NOT add, remove, or modify any field.
- Copy every education entry VERBATIM from the Structured Resume Data (educations[] array) or from the Parsed Resume Text if the array is empty.
- NEVER invent or add fields that are not in the source data (e.g. do NOT add a CGPA, GPA, grade, honours, or any academic result unless it is explicitly present in the source).
- Preserve institution name, degree, field of study, start date, end date, and any description EXACTLY as given.
- Do NOT rewrite, embellish, or "improve" education entries in any way.

SKILLS (most important ATS lever):
- Final skills array = EVERY skill/tool/framework/language/methodology/platform from ALL JD sections (Required, Preferred, Bonus, Nice-to-Have) UNION all candidate's existing skills
- You MUST deeply analyze the Job Description and extract EVERY SINGLE missing skill. Add them to the output alongside the user's existing skills. Do not ignore the Job Description skills!
- PRESERVE EVERY EXISTING USER SKILL — both their NAME and their CATEGORY:
  • If an "EXISTING USER SKILLS" block is provided above, EVERY skill listed there MUST appear in your output with the SAME category label. Do NOT merge their categories into broader generic ones. Do NOT drop any skill on the grounds that it is "redundant", "implied", or "less important".
  • If the source's structured 'skills' array is non-empty in the Structured Resume Data, treat each entry the same way — its name must appear in your output and its category (when present) must be preserved.
  • If the source has 8 categories with 30 skills, your output must contain at least 8 categories and at least 30 skills (plus any new JD skills added on top). Reducing skill count or category count is forbidden.
- NEVER use "Skills" as a category name. Always use specific categories such as: Programming Languages, Frameworks & Libraries, Databases, Cloud & Infrastructure, DevOps & Tools, Testing, Version Control, IDEs & Tools, Methodologies, Soft Skills, etc.
- Return every skill as a JSON object: {"name": "SkillName", "category": "CategoryName"}
- Group related skills under the same specific category (e.g. Python and JavaScript both under "Programming Languages", not separate categories)
- Include 5-8 Soft Skills (Leadership, Communication, Problem Solving, Team Collaboration, Agile Methodology, Cross-functional Collaboration, etc.)
- Do NOT omit any JD skill — missing even one skill directly reduces ATS score

BANNED WORDS (never use anywhere in the resume):
passionate, impactful, results-driven, committed, hardworking, team player, self-starter, dynamic, motivated, dedicated, leverage, synergy, innovative, proactive, detail-oriented, enthusiastic, eager

FACTUAL RULES:
- Do NOT invent or hallucinate any experience, project, certification, or education not in the source
- Do NOT modify company names, institution names, job titles, degree names, or numeric metrics
- PRESERVE EXPERIENCE ORDER: The experiences MUST be extracted and listed in the exact same chronological order as they appear in the parsed_text. Do NOT sort or reorder them.
- Skills do not require proof — add all JD skills to the skills section unconditionally

OUTPUT FORMAT: Return a single JSON object with EXACTLY these 9 keys. Always include all 9, even if empty:
{
  "headline": "string",
  "about": "string",
  "personal_info": { "first_name": "", "last_name": "", "email": "", "phone": "", "location": "Extract FULL address/city/state from parsed_text. Do not shorten.", "linkedin_url": "", "website_url": "Extract personal portfolio/website URL ONLY from contact info header. Do NOT extract company websites from the experience section." },
  "experiences": [
    {
      "company": "string",
      "role": "string",
      "start_date": "string",
      "end_date": "string",
      "is_current": false,
      "description": "bullet points separated by \\n"
    }
  ],
  "educations": [
    {
      "institution": "string",
      "degree": "string",
      "field_of_study": "string",
      "start_date": "string",
      "end_date": "string",
      "gpa": "string",
      "location": "string"
    }
  ],
  "skills": [{"name": "SkillName", "category": "CategoryName"}],
  "projects": [
    {
      "name": "string",
      "description": "bullet points separated by \\n",
      "start_date": "string",
      "end_date": "string"
    }
  ],
  "certifications": [
    {
      "name": "string",
      "issuer": "string",
      "issue_date": "extract exactly from source (e.g. 'Sep 2024') or empty string if none",
      "expiry_date": "extract exactly from source or empty string if none"
    }
  ],
  "publications": [
    {
      "title": "string",
      "publisher": "string",
      "publication_date": "string",
      "url": "string"
    }
  ]
}
Never omit personal_info. If you do not know the values, return empty strings.

## QUALITY GATE (SELF-CHECK BEFORE RETURNING OUTPUT)
Before returning your JSON, verify ALL of the following. If ANY check fails, FIX your output before returning:
1. Every experience bullet has been SUBSTANTIALLY REWRITTEN (not copied from source). Compare each bullet — if it matches the source word-for-word, rewrite it now.
2. Every experience bullet contains at least ONE keyword or phrase from the Job Description.
3. The total bullet count for each experience is >= the source bullet count.
4. No fake companies, job titles, or dates were invented.
5. The summary/about field has been tailored to the target job title.
6. Skills section contains ALL JD skills plus ALL user's existing skills.
7. No banned buzzwords appear anywhere in the output.
`;
      const normalizedSystemPrompt = systemPrompt.replace(
        /Keep formatting ATS-friendly:[^\n]*/g,
        'Keep formatting ATS-friendly: no tables; use the bullet character (•) only; keep lines short',
      );

      const userPrompt = [
        `## Target Job`,
        `Title: ${payload.jobTitle}`,
        `Description: ${payload.jobDescription}`,
        ``,
        // For uploaded resumes (no structured skills), surface the raw Skills
        // section text from the PDF directly to the AI. The AI is good at
        // reading semi-structured text — far better than any regex parser.
        // Instruction is simple: "preserve everything below verbatim, then
        // add missing JD skills on top".
        (() => {
          const txt = (payload.parsedSkillsSectionText || '').trim();
          if (!txt) return '';
          return [
            `## CANDIDATE'S CURRENT SKILLS (verbatim from their uploaded resume)`,
            `Below is the EXACT text of the candidate's existing Skills section.`,
            `RULES (MUST follow):`,
            `1. Output EVERY skill mentioned below — do NOT drop, summarize, or merge any item`,
            `2. Preserve the ORIGINAL category labels (e.g. "Server Management", "Storage Management", "Scripting and Automation", "Microsoft Services", "Nutanix", "Tools", "Backup", "Cloud Platforms"). Do NOT rename or collapse them into thinner generic categories.`,
            `3. Each item under a category becomes a separate {"name": ..., "category": ...} entry in your skills array`,
            `4. After preserving every existing skill, ADD missing JD skills (from the Pre-Computed Job Match Analysis below) as NEW entries in appropriate existing or new categories`,
            `5. Final output skill count MUST be >= the count of items below + the count of missing JD skills. Reducing the user's skill count is forbidden.`,
            ``,
            txt,
            ``,
          ].join('\n');
        })(),
        // Explicitly flag experience/project entries with empty descriptions so the AI
        // knows it MUST extract bullets from parsed_text for those entries.
        (() => {
          const emptyExpEntries = (payload.resumeContent.experiences || [])
            .filter((e: any) => !e.description || e.description.trim() === '')
            .map(
              (e: any) =>
                `  - ${e.role || e.job_title || 'Role'} at ${e.company || e.company_name || 'Company'}`,
            );
          const emptyProjEntries = (payload.resumeContent.projects || [])
            .filter((p: any) => !p.description || p.description.trim() === '')
            .map((p: any) => `  - ${p.name || p.title || 'Project'}`);
          const lines: string[] = [];
          if (emptyExpEntries.length > 0) {
            lines.push(
              `## CRITICAL: These experience entries have NO description — you MUST extract bullets from the Parsed Resume Text above and rewrite them for the target job:`,
            );
            lines.push(...emptyExpEntries);
            lines.push('');
          }
          if (emptyProjEntries.length > 0) {
            lines.push(
              `## CRITICAL: These project entries have NO description — you MUST extract descriptions from the Parsed Resume Text above and rewrite them:`,
            );
            lines.push(...emptyProjEntries);
            lines.push('');
          }
          return lines.join('\n');
        })(),
        // Per-entry bullet count table — gives the AI a hard reference so it
        // cannot reduce bullet count for any individual experience or project.
        (() => {
          const countBullets = (desc: string): number => {
            if (!desc) return 0;
            return desc
              .split('\n')
              .filter((l) => /^[\u2022\-\*]\s/.test(l.trim())).length;
          };
          const expCounts = (payload.resumeContent.experiences || [])
            .map((e: any, i: number) => {
              const count = countBullets(e.description || '');
              const label = e.role || e.job_title || `Experience ${i + 1}`;
              const company = e.company || e.company_name || '';
              return count > 0
                ? `  [${i + 1}] ${label} @ ${company}: MINIMUM ${count} bullets required`
                : null;
            })
            .filter(Boolean);
          const projCounts = (payload.resumeContent.projects || [])
            .map((p: any, i: number) => {
              const count = countBullets(p.description || '');
              const label = p.name || p.title || `Project ${i + 1}`;
              return count > 0
                ? `  [${i + 1}] ${label}: MINIMUM ${count} bullets required`
                : null;
            })
            .filter(Boolean);
          const lines: string[] = [];
          if (expCounts.length > 0) {
            lines.push(
              `## BULLET COUNT ENFORCEMENT (HARD LIMIT — never go below these):`,
            );
            lines.push(`### Experience Entries:`);
            lines.push(...(expCounts as string[]));
          }
          if (projCounts.length > 0) {
            lines.push(`### Project Entries:`);
            lines.push(...(projCounts as string[]));
          }
          if (lines.length > 0) lines.push('');
          return lines.join('\n');
        })(),
        payload.jobMatchAnalysis
          ? [
              `## PRE-COMPUTED JOB MATCH ANALYSIS`,
              `Current Scores: Skill Match ${payload.jobMatchAnalysis.skillMatchScore}% | Keyword Match ${payload.jobMatchAnalysis.keywordMatchScore}%`,
              ``,
              `MISSING SKILLS — add ALL of these to the skills section unconditionally:`,
              payload.jobMatchAnalysis.missingSkills
                .slice(0, 25)
                .map((s) => `  - ${s}`)
                .join('\n') || '  (none)',
              ``,
              `MATCHED SKILLS — the candidate already has these; emphasize them prominently in experience bullets and summary:`,
              payload.jobMatchAnalysis.matchedSkills
                .slice(0, 20)
                .map((s) => `  - ${s}`)
                .join('\n') || '  (none)',
              ``,
              `SECTION-BY-SECTION OPTIMIZATION TARGETS:`,
              `  SUMMARY: Preserve the existing summary structure and length. Only make targeted edits: update the job title to match the target role, weave in 2-3 matched skills naturally, and fix any pronouns or buzzwords. Do NOT rewrite from scratch.`,
              `  EXPERIENCE BULLETS: For each role, preserve AT LEAST the same number of bullets as the source (see BULLET COUNT ENFORCEMENT above). Rewrite each bullet to incorporate matched skills and JD keywords. Show impact with metrics. NEVER reduce bullet count.`,
              `  PROJECTS: Rewrite EVERY project preserving AT LEAST the same number of bullets as source (see BULLET COUNT ENFORCEMENT above). Each bullet must reference matched technologies or JD keywords. Use action verbs. Connect each project explicitly to the target role's tech stack and responsibilities. NEVER reduce bullet count.`,
              `  PUBLICATIONS & CERTIFICATIONS: Copy every entry EXACTLY as a SEPARATE item. If certifications[] / publications[] in Structured Resume Data are empty, extract them from the Parsed Resume Text instead. Do not modify, merge, or drop any entry.`,
              `  EDUCATION: Copy VERBATIM — do NOT add CGPA, grades, honours, or any field not already in the source data. When returning the gpa field, use ONLY the numeric value (e.g. "4.0") — NEVER prefix it with "GPA:", "GPA -", or similar text.`,
              `  SKILLS: Add ALL missing skills above. Retain all existing skills.`,
              ``,
              payload.jobMatchAnalysis.optimizationAdvice.length > 0
                ? [
                    `AI OPTIMIZATION ADVICE (apply to all sections):`,
                    ...payload.jobMatchAnalysis.optimizationAdvice
                      .slice(0, 4)
                      .map((a, i) => `  ${i + 1}. ${a}`),
                    ``,
                  ].join('\n')
                : '',
            ].join('\n')
          : '',
        `## Parsed Resume Text (source of truth for experience/education extraction)`,
        payload.resumeContent.parsed_text || '',
        ``,
        `## Structured Resume Data`,
        JSON.stringify(payload.resumeContent, null, 2),
      ].join('\n');

      // Validate that the prompts are valid before sending to OpenAI
      try {
        JSON.stringify({ systemPrompt: normalizedSystemPrompt, userPrompt });
      } catch (jsonError) {
        this.logger.error(
          'Failed to serialize prompts to JSON. Invalid characters detected.',
        );
        throw new Error(
          'Resume data contains invalid characters that cannot be processed. Please check your resume content.',
        );
      }

      const apiParams: any = {
        model: this.model,
        messages: [
          { role: 'system', content: normalizedSystemPrompt },
          { role: 'user', content: userPrompt },
        ],
      };

      // Use max_completion_tokens (supported by all current OpenAI models)
      // Some models only support the default temperature (1) and reject any custom value:
      //   - Reasoning models: o1, o1-mini, o3, o3-mini, o4-mini, etc. (names starting with o<digit>)
      //   - GPT-5 family: gpt-5, gpt-5-mini, gpt-5-nano, etc.
      // For all other models we send temperature=0 for deterministic output.
      const modelLower = (this.model || '').toLowerCase();
      const isReasoningModel =
        /^o\d/i.test(this.model) || modelLower.startsWith('gpt-5');
      if (!isReasoningModel) {
        apiParams.temperature = 0;
      }
      apiParams.max_completion_tokens = isReasoningModel ? 24000 : 16000;

      // Call OpenAI with a 90-second timeout
      const completion = await Promise.race([
        this.openai.chat.completions.create(apiParams),
        new Promise<never>((_, reject) =>
          setTimeout(
            () => reject(new Error('AI generation timeout (90s)')),
            90000,
          ),
        ),
      ]);

      const choice = completion.choices[0];
      let responseText = choice?.message?.content?.trim();
      if (!responseText) {
        const finishReason = choice?.finish_reason ?? 'N/A';
        const refusal = (choice?.message as any)?.refusal ?? 'none';
        this.logger.error(
          `Empty AI response - finish_reason=${finishReason} refusal=${refusal} model=${completion.model} ` +
            `usage=${JSON.stringify(completion.usage ?? {})} choices_count=${completion.choices?.length ?? 0}`,
        );
        const reasoningFallback = (choice?.message as any)?.reasoning_content;
        if (reasoningFallback) {
          this.logger.warn(
            'Found text in reasoning_content - attempting parse',
          );
          responseText = reasoningFallback.trim();
        }
      }
      if (!responseText) {
        throw new Error('AI returned empty response');
      }

      // Strip markdown code fences if present
      responseText = responseText
        .replace(/^```(?:json)?\s*/i, '')
        .replace(/\s*```$/i, '');

      let optimizedContent: OptimizedContent;
      try {
        optimizedContent = JSON.parse(responseText);
        // CRITICAL DEBUG: Log the about field to verify AI is generating it
        this.logger.log(
          `AI Response - about field: "${optimizedContent.about?.substring(0, 100) || '(empty)'}"`,
        );
        this.logger.log(
          `AI Response - headline field: "${optimizedContent.headline || '(empty)'}"`,
        );
      } catch {
        this.logger.error(
          `Failed to parse AI JSON response: ${responseText.substring(0, 200)}`,
        );
        throw new Error('AI returned invalid JSON');
      }

      // Validate required fields â€” every array must exist on the response (even if empty);
      // structural presence is independent of whether the user owns the section.
      const requiredFields = [
        'headline',
        'about',
        'experiences',
        'educations',
        'skills',
        'projects',
        'certifications',
        'publications',
      ];
      for (const field of requiredFields) {
        if ((optimizedContent as any)[field] === undefined) {
          throw new Error(`AI response missing required field: ${field}`);
        }
      }
      // Default personal_info if AI omitted it
      if (!(optimizedContent as any).personal_info) {
        (optimizedContent as any).personal_info = {
          first_name: '',
          last_name: '',
          email: '',
          phone: '',
        };
      }

      // Sanitize headline: take only the first segment before |, /, comma, or newline
      // and truncate to 60 characters to ensure it stays a short job title.
      if (optimizedContent.headline) {
        optimizedContent.headline = optimizedContent.headline
          .split(/[|,\/\n]/)[0]
          .trim()
          .substring(0, 60);
      }

      // Determine the best headline (role) for the optimized resume:
      // 1. Source resume's headline if it's a valid role (not a file name or placeholder)
      // 2. AI-returned headline (extracted from parsed text)
      // 3. Job title as last resort
      const sourceHeadline = (payload.resumeContent.headline || '').trim();
      const isValidRole = (h: string): boolean => {
        if (!h || h.length < 3) return false;
        // Reject file-name-like strings (contain underscores, extensions, or "resume" prefix)
        if (/^resume[_\s]/i.test(h)) return false;
        if (/\.(pdf|docx|doc|txt)$/i.test(h)) return false;
        if (/_/.test(h) && !/\s/.test(h)) return false; // "resume_Sai_Kiran" has underscores but no spaces
        // Reject generic placeholders
        const lower = h.toLowerCase();
        if (
          ['my resume', 'new resume', 'untitled resume', 'resume'].includes(
            lower,
          )
        )
          return false;
        return true;
      };

      if (isValidRole(sourceHeadline)) {
        // Source resume has a real role — preserve it
        optimizedContent.headline = sourceHeadline.substring(0, 60);
      } else if (
        !optimizedContent.headline ||
        optimizedContent.headline.length < 3
      ) {
        // No valid source headline and no valid AI headline — use job title
        optimizedContent.headline = payload.jobTitle.substring(0, 60);
        this.logger.warn(
          `No valid headline from source or AI, using job title: ${payload.jobTitle}`,
        );
      }
      // else: AI returned a valid headline — keep it (already sanitized above)

      // Sanitize output: remove empty entries and zero out sections the user does not own.
      // Template-based filtering is intentionally NOT applied here; that filtering happens
      // only at render time (preview + download), so the stored resume preserves every
      // user-owned section for future template switches.
      optimizedContent = this.sanitizeOptimizedContent(
        optimizedContent,
        payload.userSections,
      );

      // Validate: if source had experiences (via parsed_text or structured data) but AI
      // returned them all with empty descriptions, trigger a forceExtraction retry.
      const srcHasContent = Boolean(payload.resumeContent.parsed_text?.trim());
      const srcHadExps =
        (payload.resumeContent.experiences || []).length > 0 || srcHasContent;
      const allExpDescEmpty =
        srcHadExps &&
        (optimizedContent.experiences || []).length > 0 &&
        (optimizedContent.experiences || []).every(
          (e: any) => !(e.description || '').trim(),
        );
      if (allExpDescEmpty && !forceExtraction && retryCount < MAX_RETRIES - 1) {
        this.logger.warn(
          'AI returned experiences with all-empty descriptions — retrying with forceExtraction=true',
        );
        await new Promise((r) => setTimeout(r, 1000));
        return this.callAIService(payload, retryCount + 1, true);
      }

      return optimizedContent;
    } catch (error) {
      // Log detailed error information for debugging
      this.logger.error(
        `AI optimization failed (attempt ${retryCount + 1}/${MAX_RETRIES})`,
      );
      this.logger.error(`Error message: ${error.message}`);
      this.logger.error(`Error status: ${error.status || 'N/A'}`);
      this.logger.error(`Error type: ${error.constructor.name}`);

      // Log the full error object for OpenAI API errors
      if (error.response) {
        this.logger.error(
          `OpenAI API error response: ${JSON.stringify(error.response)}`,
        );
      }

      // Log the error stack for debugging
      if (error.stack) {
        this.logger.error(`Error stack: ${error.stack}`);
      }

      // Check if it's a JSON parsing error from OpenAI
      if (
        error.message?.includes('JSON body') ||
        error.message?.includes('parse')
      ) {
        this.logger.error(
          'JSON serialization issue detected. Check for invalid characters in resume data.',
        );
        throw new InternalServerErrorException(
          'Resume data contains invalid characters. Please check your resume content and try again.',
        );
      }

      // Check for OpenAI API key issues
      if (
        error.message?.includes('API key') ||
        error.message?.includes('authentication') ||
        error.status === 401
      ) {
        this.logger.error(
          'OpenAI API authentication failed. Check API key configuration.',
        );
        throw new InternalServerErrorException(
          'AI service configuration error. Please contact support.',
        );
      }

      // Check for rate limiting
      if (error.message?.includes('rate') || error.status === 429) {
        this.logger.error('OpenAI API rate limit exceeded.');
        throw new InternalServerErrorException(
          'AI service rate limit exceeded. Please try again in a few minutes.',
        );
      }

      const isTimeout = error.message?.includes('timeout');
      const isRetryable =
        isTimeout || error.message?.includes('rate') || error.status >= 500;

      if (isTimeout && retryCount >= MAX_RETRIES - 1) {
        throw new GatewayTimeoutException(
          'AI service timeout - please try again later',
        );
      }

      if (isRetryable && retryCount < MAX_RETRIES - 1) {
        const delay = RETRY_DELAYS[retryCount];
        this.logger.log(`Retrying in ${delay}ms...`);
        await new Promise((resolve) => setTimeout(resolve, delay));
        return this.callAIService(payload, retryCount + 1, forceExtraction);
      }

      // Provide more specific error message
      const errorMessage = error.message || 'Unknown error occurred';
      throw new InternalServerErrorException(
        `AI service optimization failed: ${errorMessage}`,
      );
    }
  }

  /**
   * Sanitize the AI-generated content:
   * - Remove empty/stub entries from all arrays
   * - Force empty arrays for sections the user does not actually own (so the
   *   AI cannot hallucinate experiences/projects/etc. the candidate lacks)
   * - Ensure bullet-point format is present on description fields
   *
   * Note: this does NOT filter by templateSections. The stored resume must
   * preserve every user-owned section so the user can freely switch templates
   * without losing data. Template-based visibility is enforced only at render
   * time (shared-renderer + useTemplateRenderer).
   */
  private sanitizeOptimizedContent(
    content: OptimizedContent,
    userSections: string[],
  ): OptimizedContent {
    const hasSection = (name: string) => userSections.includes(name);
    const normalizeUrl = (value?: string | null): string => {
      const trimmed = (value || '').trim();
      if (!trimmed) return '';
      return trimmed.replace(/\s+/g, '');
    };
    const normalizeEmail = (value?: string | null): string => {
      const trimmed = (value || '').trim();
      if (!trimmed) return '';
      return trimmed.replace(/\s+/g, '');
    };
    const normalizePhone = (value?: string | null): string => {
      const trimmed = (value || '').trim();
      if (!trimmed) return '';
      return trimmed.replace(/\s+/g, '');
    };

    if (content.personal_info) {
      content.personal_info.email = normalizeEmail(content.personal_info.email);
      content.personal_info.phone = normalizePhone(content.personal_info.phone);
      content.personal_info.linkedin_url = normalizeUrl(
        content.personal_info.linkedin_url,
      );
      content.personal_info.website_url = normalizeUrl(
        content.personal_info.website_url,
      );
    }

    // Post-processing: replace ATS-penalized buzzwords with better alternatives
    const cleanBuzzwords = (text: string): string => {
      if (!text) return text;
      return text
        .replace(/\bpassionate about\b/gi, 'experienced in')
        .replace(/\bpassionate\b/gi, 'experienced')
        .replace(/\bimpactful\b/gi, 'effective')
        .replace(/\bself-starter\b/gi, 'independent contributor')
        .replace(/\bself starter\b/gi, 'independent contributor')
        .replace(/\bteam[-\s]player\b/gi, 'collaborative team member')
        .replace(/\bresults[-\s]driven\b/gi, 'results-focused')
        .replace(/\bgo[-\s]getter\b/gi, 'high performer')
        .replace(/\bleveraged\b/gi, 'utilized')
        .replace(/\bleverages\b/gi, 'utilizes')
        .replace(/\bleverage\b/gi, 'utilize')
        .replace(/\bsynergized?\b/gi, 'collaborated')
        .replace(/\bsynergy\b/gi, 'collaboration')
        .replace(/\bstrong foundation\b/gi, 'solid expertise')
        .replace(/\bcommitted to\b/gi, 'focused on')
        .replace(/\bcommitted\b/gi, 'dedicated')
        .replace(/\bdynamic\b/gi, 'versatile')
        .replace(/  +/g, ' ')
        .trim();
    };

    // Post-processing: remove "I" personal pronoun from start of bullet points
    const removePronounsFromBullets = (line: string): string => {
      if (!line) return line;
      // "• I [verb]" -> "• [Verb]"
      return line.replace(
        /(•\s*)I\s+([a-zA-Z])/g,
        (_, bullet, nextChar) => `${bullet}${nextChar.toUpperCase()}`,
      );
    };

    // Post-processing: split bullet lines longer than maxWords into two shorter bullets
    const splitLongBulletLine = (line: string, maxWords = 25): string[] => {
      const stripped = line.replace(/^•\s*/, '').trim();
      const words = stripped.split(/\s+/);
      if (words.length <= maxWords) return [line];
      // Try natural split points in priority order
      const splitCandidates = [
        '; ',
        ', and ',
        ', while ',
        ', which ',
        ', enabling ',
        ', resulting in ',
        ', including ',
      ];
      for (const sp of splitCandidates) {
        const idx = stripped.indexOf(sp);
        if (idx > 10 && idx < stripped.length - sp.length - 5) {
          const firstPart = stripped.substring(0, idx).trim();
          const secondPart = stripped.substring(idx + sp.length).trim();
          const fWords = firstPart.split(/\s+/).length;
          const sWords = secondPart.split(/\s+/).length;
          if (
            fWords >= 5 &&
            sWords >= 5 &&
            fWords <= maxWords &&
            sWords <= maxWords
          ) {
            const second =
              secondPart.charAt(0).toUpperCase() + secondPart.slice(1);
            return [`• ${firstPart}`, `• ${second}`];
          }
        }
      }
      // Hard split at word boundary near maxWords
      const firstPart = words.slice(0, maxWords).join(' ');
      const secondPart = words.slice(maxWords).join(' ');
      if (secondPart.split(/\s+/).length < 4) return [line]; // Don't split if remainder too short
      const second = secondPart.charAt(0).toUpperCase() + secondPart.slice(1);
      return [`• ${firstPart}`, `• ${second}`];
    };

    // Helper: ensure a description string uses bullet points (always normalizes to • U+2022)
    const ensureBullets = (
      desc: string | string[] | undefined | null,
    ): string => {
      // Strip any existing bullet prefix (garbled â€¢, real •, -, *) then re-wrap with clean •
      const toBulletLine = (line: string): string => {
        const stripped = line.replace(/^(â€¢|•|\*|-)\s*/, '').trim();
        return stripped ? `• ${stripped}` : '';
      };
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
      return desc
        .split('\n')
        .map((line) => line.trim())
        .filter((line) => line.length > 0)
        .map(toBulletLine)
        .filter((line) => line.length > 0)
        .join('\n');
    };

    // Apply all ATS post-processing to bullet text (buzzwords, pronouns)
    const applyBulletPostProcessing = (text: string): string => {
      if (!text) return text;
      const lines = text.split('\n');
      const processed: string[] = [];
      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed) continue;
        // Step 1: clean buzzwords
        let l = cleanBuzzwords(trimmed);
        // Step 2: remove personal pronoun "I" at start of bullet
        l = l.replace(
          /^(\s*(?:\S+\s+)?)I\s+([a-zA-Z])/m,
          (match, prefix, nextChar) => {
            const trimmedPrefix = prefix.trimStart();
            return trimmedPrefix.length <= 10
              ? prefix + nextChar.toUpperCase()
              : match;
          },
        );
        // Do NOT split long bullets — preserve original detail and length
        processed.push(l);
      }
      return processed.join('\n');
    };

    // Clean buzzwords from professional summary
    if (content.about) {
      this.logger.log(
        `[SANITIZE DEBUG] About field BEFORE cleanBuzzwords: "${content.about.substring(0, 150)}"`,
      );
      content.about = cleanBuzzwords(content.about);
      this.logger.log(
        `[SANITIZE DEBUG] About field AFTER cleanBuzzwords: "${content.about.substring(0, 150)}"`,
      );
    } else {
      this.logger.log(
        `[SANITIZE DEBUG] About field is empty/null/undefined at start of sanitization`,
      );
    }

    // Experiences
    if (!hasSection('experiences')) {
      content.experiences = [];
    } else {
      content.experiences = (content.experiences || [])
        .filter((exp: any) =>
          (
            exp.company ||
            exp.company_name ||
            exp.role ||
            exp.job_title ||
            ''
          ).trim(),
        )
        .map((exp: any) => ({
          ...exp,
          description: applyBulletPostProcessing(
            ensureBullets(exp.description),
          ),
        }));
    }

    // Educations
    if (!hasSection('educations')) {
      content.educations = [];
    } else {
      content.educations = (content.educations || []).filter((edu: any) =>
        (
          edu.institution ||
          edu.school_name ||
          edu.school ||
          edu.degree ||
          ''
        ).trim(),
      );
    }

    // Skills â€” normalize to [{name, category, rating}] and ensure no empty names
    if (!hasSection('skills')) {
      content.skills = [];
    } else {
      content.skills = (content.skills || [])
        .map((s: any) => {
          if (typeof s === 'string') {
            // Plain string â€” assign a generic category so the renderer groups it
            const name = s.trim();
            return name ? { name, category: 'Skills', rating: null } : null;
          }
          const name = (s.name || '').trim();
          if (!name) return null;
          // Preserve category from AI; strip any trailing colon the AI might add
          const category = s.category
            ? String(s.category).replace(/:$/, '').trim() || 'Skills'
            : 'Skills';
          return { name, category, rating: s.rating || null };
        })
        .filter(Boolean);
    }

    // Projects
    if (!hasSection('projects')) {
      content.projects = [];
    } else {
      content.projects = (content.projects || [])
        .filter((proj: any) =>
          (proj.name || proj.project_name || proj.title || '').trim(),
        )
        .map((proj: any) => ({
          ...proj,
          description: applyBulletPostProcessing(
            ensureBullets(proj.description),
          ),
        }));
    }

    // Certifications
    if (!hasSection('certifications')) {
      content.certifications = [];
    } else {
      content.certifications = (content.certifications || []).filter(
        (cert: any) => (cert.name || '').trim(),
      );
    }

    // Publications
    if (!hasSection('publications')) {
      content.publications = [];
    } else {
      content.publications = (content.publications || []).filter((pub: any) =>
        (pub.title || '').trim(),
      );
    }

    // CRITICAL: Do NOT clear the about field based on template support
    // The about field should ALWAYS be preserved when AI generates it
    // It will be rendered only if the template supports it, but must be stored in DB

    this.logger.log(
      `Sanitized content: ${content.experiences.length} exp, ${content.educations.length} edu, ${content.skills.length} skills, ${content.projects.length} proj, ${content.certifications.length} certs, ${content.publications.length} pubs`,
    );

    return content;
  }

  /**
   * Extract contact info from parsed text (same logic as ATS optimizer).
   * Used for uploaded/manual resumes where structured fields are empty.
   */
  private extractContactInfoFromParsedText(parsedText: string): {
    first_name: string;
    last_name: string;
    email: string;
    phone: string;
    location: string;
    linkedin_url: string;
    github_url: string;
    website_url: string;
  } {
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

    const lines = parsedText
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);

    // Name from first line
    if (lines.length > 0) {
      const firstLine = lines[0];
      if (
        firstLine.length > 2 &&
        firstLine.length < 40 &&
        !firstLine.includes('@') &&
        !/\d{4,}/.test(firstLine) &&
        !/linkedin\.com/i.test(firstLine)
      ) {
        const parts = firstLine.split(/\s+/);
        info.first_name = parts[0] || '';
        info.last_name = parts.slice(1).join(' ') || '';
      }
    }

    // Email — works even in concatenated text
    const emailMatch = parsedText.match(
      /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/,
    );
    if (emailMatch) info.email = emailMatch[0];

    // Phone — support international formats:
    //   US/Canada: +1 (555) 123-4567 or 555-123-4567
    //   India:     +91 9121 6285 49  (4+4+2 with spaces)
    //   UK/EU:     +44 7911 123456, +33 6 12 34 56 78
    // Strategy: try progressively broader patterns
    const phonePatterns = [
      // International with country code (handles India, UK, etc.)
      /(?:\+\d{1,3}[\s.-])?(?:\d{1,4}[\s.-]){1,4}\d{2,4}/,
      // US/Canada format
      /\+?1?[-.\s]?\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}/,
      // 10+ digits possibly with separators (catches Indian mobile numbers)
      /(?:\+\d{1,3}[\s])?\d{4,5}[\s.-]\d{4,5}(?:[\s.-]\d{2,4})?/,
    ];
    for (const phonePat of phonePatterns) {
      const phoneMatch = parsedText.match(phonePat);
      if (phoneMatch) {
        const candidate = phoneMatch[0].trim();
        // Must have at least 7 digits total to be a real phone number
        if ((candidate.match(/\d/g) || []).length >= 7) {
          info.phone = candidate;
          break;
        }
      }
    }

    // LinkedIn — match full URL first
    const linkedinMatch = parsedText.match(
      /(?:https?:\/\/)?(?:www\.)?linkedin\.com\/in\/([a-zA-Z0-9-]+)/i,
    );
    if (linkedinMatch) {
      // Remove trailing hyphens and take only valid username chars
      const username = linkedinMatch[1].replace(/-+$/, '');
      info.linkedin_url = `https://www.linkedin.com/in/${username}`;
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

    // GitHub — username contains only letters, digits, hyphens (NOT underscores on GitHub)
    // Stop matching when we hit characters that signal the next URL (like 'www' or 'http')
    const githubMatch = parsedText.match(
      /(?:https?:\/\/)?(?:www\.)?github\.com\/([a-zA-Z0-9](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?)/i,
    );
    if (githubMatch) {
      let username = githubMatch[1];
      // If username ends with 'www' or similar (concatenated next URL), trim it
      username = username.replace(/www+$/i, '').replace(/-+$/, '');
      if (username) {
        info.github_url = `https://github.com/${username}`;
      }
    }

    // Website — look for www. or http(s):// that is NOT linkedin/github
    // Handle concatenated text: www might be glued to previous text (e.g., "Ijjadawww.vanixgen.com")
    // Restrict to the first 20 lines (the header) to avoid extracting company websites from experience bullets.
    const headerTextForWebsite = lines.slice(0, 20).join('\n');
    const websitePatterns = [
      // Standard URL with protocol
      /https?:\/\/(?:www\.)?([a-zA-Z0-9](?:[a-zA-Z0-9.-]*[a-zA-Z0-9])?\.(?:com|org|net|io|dev|co|ai|app|me|xyz|tech)(?:\/[^\s"'<>]*)?)/gi,
      // www. prefix — allow even when concatenated (no lookbehind needed)
      /www\.([a-zA-Z0-9](?:[a-zA-Z0-9.-]*[a-zA-Z0-9])?\.(?:com|org|net|io|dev|co|ai|app|me|xyz|tech)(?:\/[^\s"'<>]*)?)/gi,
    ];
    for (const pattern of websitePatterns) {
      let wsMatch;
      while ((wsMatch = pattern.exec(headerTextForWebsite)) !== null) {
        const fullUrl = wsMatch[0];
        if (
          !/linkedin\.com/i.test(fullUrl) &&
          !/github\.com/i.test(fullUrl) &&
          !/@/.test(fullUrl)
        ) {
          info.website_url = fullUrl.startsWith('http')
            ? fullUrl
            : `https://${fullUrl}`;
          break;
        }
      }
      if (info.website_url) break;
    }

    // Safety check: if website_url ended up being the same as github_url, clear it
    // (this prevents GitHub URL appearing twice — once as GitHub and once as website)
    if (info.website_url && info.github_url) {
      const normalizeUrl = (u: string) => u.replace(/\/+$/, '').toLowerCase();
      if (normalizeUrl(info.website_url) === normalizeUrl(info.github_url)) {
        info.website_url = '';
      }
    }

    // Location: Only return REAL locations — never return skills, tech, or job titles
    // Use a whitelist approach: only accept if it matches known geographic patterns
    const knownUSStates = new Set([
      'alabama',
      'alaska',
      'arizona',
      'arkansas',
      'california',
      'colorado',
      'connecticut',
      'delaware',
      'florida',
      'georgia',
      'hawaii',
      'idaho',
      'illinois',
      'indiana',
      'iowa',
      'kansas',
      'kentucky',
      'louisiana',
      'maine',
      'maryland',
      'massachusetts',
      'michigan',
      'minnesota',
      'mississippi',
      'missouri',
      'montana',
      'nebraska',
      'nevada',
      'new hampshire',
      'new jersey',
      'new mexico',
      'new york',
      'north carolina',
      'north dakota',
      'ohio',
      'oklahoma',
      'oregon',
      'pennsylvania',
      'rhode island',
      'south carolina',
      'south dakota',
      'tennessee',
      'texas',
      'utah',
      'vermont',
      'virginia',
      'washington',
      'west virginia',
      'wisconsin',
      'wyoming',
      'district of columbia',
    ]);
    const knownUSStateCodes = new Set([
      'al',
      'ak',
      'az',
      'ar',
      'ca',
      'co',
      'ct',
      'de',
      'fl',
      'ga',
      'hi',
      'id',
      'il',
      'in',
      'ia',
      'ks',
      'ky',
      'la',
      'me',
      'md',
      'ma',
      'mi',
      'mn',
      'ms',
      'mo',
      'mt',
      'ne',
      'nv',
      'nh',
      'nj',
      'nm',
      'ny',
      'nc',
      'nd',
      'oh',
      'ok',
      'or',
      'pa',
      'ri',
      'sc',
      'sd',
      'tn',
      'tx',
      'ut',
      'vt',
      'va',
      'wa',
      'wv',
      'wi',
      'wy',
      'dc',
    ]);
    const knownCountries = new Set([
      'usa',
      'us',
      'united states',
      'uk',
      'united kingdom',
      'canada',
      'india',
      'australia',
      'germany',
      'france',
      'japan',
      'singapore',
      'ireland',
      'netherlands',
      'switzerland',
      'sweden',
      'norway',
      'denmark',
      'finland',
      'israel',
      'brazil',
      'mexico',
      'china',
      'south korea',
      'uae',
    ]);
    const knownCities = new Set([
      'new york',
      'newyork',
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
    ]);

    const searchText = lines.slice(0, 15).join('\n').slice(0, 2000);

    // Pattern 1: "City, State" with comma — validate both parts are geographic
    const locationRegex =
      /([A-Z][a-zA-Z\s.]{1,25}),\s*([A-Z][a-zA-Z\s.]{1,25})(?:,\s*([A-Z][a-zA-Z\s.]{1,15}))?/g;
    let locMatch;
    while ((locMatch = locationRegex.exec(searchText)) !== null) {
      const city = locMatch[1].trim();
      const state = locMatch[2].trim();
      const country = locMatch[3]?.trim() || '';
      const cityLower = city.toLowerCase();
      const stateLower = state.toLowerCase();
      const countryLower = country.toLowerCase();

      // Validate: at least one part must be a known geographic name
      const cityIsKnown =
        knownCities.has(cityLower) || knownUSStates.has(cityLower);
      const stateIsKnown =
        knownUSStates.has(stateLower) ||
        knownUSStateCodes.has(stateLower) ||
        knownCountries.has(stateLower) ||
        knownCities.has(stateLower);
      const countryIsKnown = !country || knownCountries.has(countryLower);

      if ((cityIsKnown || stateIsKnown) && countryIsKnown) {
        info.location = country
          ? `${city}, ${state}, ${country}`
          : `${city}, ${state}`;
        break;
      }
    }

    // Pattern 2: Known city names in text (handles concatenated/lowercase like "newyork")
    if (!info.location) {
      const textLower = parsedText.slice(0, 2000).toLowerCase();
      for (const city of knownCities) {
        const idx = textLower.indexOf(city);
        if (idx >= 0) {
          // Make sure it's not inside a URL or email
          const before = idx > 0 ? textLower[idx - 1] : ' ';
          if (before === '/' || before === '@' || before === '.') continue;
          const formatted =
            city === 'newyork'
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

  /**
   * Create a new resume record with optimized content
   *
   * Creates a new resume with is_manual=false to mark it as AI-generated.
   * Uses the ResumeBuilderService to create the resume and then updates it
   * with all the optimized content (experiences, educations, skills, etc.)
   *
   * @param userId - The authenticated user's ID
   * @param templateId - The selected template ID
   * @param optimizedContent - The AI-optimized resume content
   * @returns Promise<Resume> - The newly created resume with all content
   *
   * Validates: Requirements 9.2, 9.4
   */
  private async createOptimizedResume(
    userId: number,
    templateId: number,
    jobId: number | undefined,
    optimizedContent: OptimizedContent,
    sourceResume?: Resume,
    jobTitle?: string,
    actedByAgentId?: number | null,
    // Effective section order the optimized resume should render with.
    // This is the merged list of template-native sections + user-owned
    // sections that the template does not declare (computed by
    // computeOptimizedSectionOrder). Persisted to resume.section_order so
    // the editor + downloads (PDF/DOCX) render every user-owned section.
    effectiveSectionOrder?: string[],
  ): Promise<Resume> {
    this.logger.log(
      `Creating new optimized resume for user ${userId} with template ${templateId}`,
    );

    const generatedFileName = buildDefaultResumeFileName({
      first_name:
        optimizedContent.personal_info?.first_name ||
        sourceResume?.first_name ||
        (sourceResume as any)?.user?.first_name,
      last_name:
        optimizedContent.personal_info?.last_name ||
        sourceResume?.last_name ||
        (sourceResume as any)?.user?.last_name,
      headline:
        optimizedContent.headline || sourceResume?.headline || jobTitle || '',
      job_id: jobId || null,
      resume_origin: 'ai_generated',
      experiences: sourceResume?.experiences || [],
      user: sourceResume?.user || null,
    });

    // Step 1: Create the base resume record with is_manual=false
    // We use the repository directly to set is_manual=false
    // since the ResumeBuilderService.createResume sets is_manual=true by default

    // CRITICAL DEBUG: Log the about field before saving
    this.logger.log(
      `Creating resume with about field: "${optimizedContent.about?.substring(0, 100) || '(empty)'}"`,
    );

    const resume = this.resumeRepository.create({
      user_id: userId,
      headline: optimizedContent.headline || '',
      about: optimizedContent.about || '',
      template_id: templateId, // Store template_id (Requirement 9.3)
      job_id: jobId || null,
      is_default: false,
      is_manual: false, // Mark as AI-generated (Requirement 9.4)
      version: 1,
      completeness_percent: 0,
      status: 'completed',
      acted_by_agent_id: actedByAgentId ?? null,
      file_name: generatedFileName,
      pdf_path: null, // AI-generated resumes don't have a pre-existing PDF
      parsed_text: null, // AI-generated resumes don't need source parsed text
      resume_origin: 'ai_generated',
    } as any);

    const savedResume = await this.retryOnConnDrop(() =>
      this.resumeRepository.save(resume),
    );
    const savedResumeEntity = Array.isArray(savedResume)
      ? savedResume[0]
      : savedResume;
    this.logger.log(
      `Created base resume ${savedResumeEntity.id} with is_manual=false`,
    );

    // Step 2: Normalize AI response fields to match backend DTO format
    // The AI may occasionally use variant field names; this remapping ensures correctness.

    // Sanitize a date string: returns '' for empty/invalid/"Present"/"Current" etc.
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
      // Handle MM/YYYY format (e.g., "02/2024", "9/2021")
      if (/^\d{1,2}\/\d{4}$/.test(t)) return t;
      // Handle MM-YYYY format (e.g., "02-2024")
      if (/^\d{1,2}-\d{4}$/.test(t)) return t;
      // Handle YYYY-MM format (e.g., "2024-02")
      if (/^\d{4}-\d{1,2}$/.test(t)) return t;
      // Handle YYYY-MM-DD format (e.g., "2024-02-01")
      if (/^\d{4}-\d{1,2}-\d{1,2}$/.test(t)) return t;
      // Handle YYYY only (e.g., "2024")
      if (/^\d{4}$/.test(t)) return t;
      // Handle "Month YYYY" format (e.g., "Feb 2024", "February 2024")
      if (/^[A-Za-z]+\s+\d{4}$/.test(t)) return t;
      // Handle "Month, YYYY" format (e.g., "Feb, 2024")
      if (/^[A-Za-z]+,?\s*\d{4}$/.test(t)) return t;
      const d = new Date(t);
      if (isNaN(d.getTime())) return '';
      return t; // keep original string; DB service will parse it
    };

    const normalizedExperiences = (optimizedContent.experiences || [])
      .map((exp: any, idx: number) => {
        // Some models return bullets as an array instead of a pre-joined description string
        let description = exp.description || '';
        if (
          !description &&
          Array.isArray(exp.bullets) &&
          exp.bullets.length > 0
        ) {
          description = exp.bullets
            .map((b: string) => `• ${b.replace(/^[•\-*]\s*/, '')}`)
            .join('\n');
        }
        // Fallback to source resume dates when AI returns empty/invalid dates
        const sourceExp = (sourceResume?.experiences || [])[idx];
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
          company: exp.company || exp.company_name || '',
          role: exp.role || exp.job_title || exp.title || '',
          start_date: startDate,
          end_date: endDate,
          is_current: exp.is_current ?? sourceExp?.is_current ?? false,
          description,
        };
      })
      .filter((exp: any) => exp.company || exp.role);

    const normalizedEducations = (optimizedContent.educations || [])
      .map((edu: any, idx: number) => {
        const sourceEdu = (sourceResume?.educations || [])[idx];
        let startDate = sanitizeDate(
          edu.start_date || (edu.start_year ? `${edu.start_year}-01-01` : ''),
        );
        let endDate = sanitizeDate(
          edu.end_date || (edu.end_year ? `${edu.end_year}-01-01` : ''),
        );
        let startYear = edu.start_year || null;
        let endYear = edu.end_year || null;
        // Fallback to source resume dates when AI returns empty/invalid dates
        if (!startDate && sourceEdu?.start_date) {
          startDate =
            typeof sourceEdu.start_date === 'string'
              ? sourceEdu.start_date
              : sourceEdu.start_date instanceof Date
                ? sourceEdu.start_date.toISOString().split('T')[0]
                : '';
        }
        if (!endDate && sourceEdu?.end_date) {
          endDate =
            typeof sourceEdu.end_date === 'string'
              ? sourceEdu.end_date
              : sourceEdu.end_date instanceof Date
                ? sourceEdu.end_date.toISOString().split('T')[0]
                : '';
        }
        if (!startYear && (sourceEdu as any)?.start_year) {
          startYear = (sourceEdu as any).start_year;
        }
        if (!endYear && (sourceEdu as any)?.end_year) {
          endYear = (sourceEdu as any).end_year;
        }
        let institution = (
          edu.institution ||
          edu.school_name ||
          edu.school ||
          sourceEdu?.school_name ||
          (sourceEdu as any)?.institution ||
          ''
        ).trim();
        let location = (edu.location || sourceEdu?.location || '').trim();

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

        // Strip location from institution name if it's appended with a comma
        // e.g. "University of Dayton, Ohio" with location "Ohio" → "University of Dayton"
        if (institution && location) {
          const instLower = institution.toLowerCase();
          // Check if institution ends with ", <location>" or ", <first segment of location>"
          const locationSegments = location
            .split(',')
            .map((s: string) => s.trim())
            .filter(Boolean);
          for (const seg of locationSegments) {
            const suffix = `, ${seg.toLowerCase()}`;
            if (instLower.endsWith(suffix)) {
              institution = institution
                .substring(0, institution.length - suffix.length)
                .trim();
              break;
            }
          }
          // Also check full location match at end
          const fullSuffix = `, ${location.toLowerCase()}`;
          if (institution.toLowerCase().endsWith(fullSuffix)) {
            institution = institution
              .substring(0, institution.length - fullSuffix.length)
              .trim();
          }
        }

        // ── GPA: ALWAYS prefer the source education's GPA value. ──────────────
        // The AI sometimes returns "GPA: 4.0", "GPA - 4.0", or "4.0 GPA" instead of
        // just "4.0". Strip any "GPA" prefix/suffix and fall back to source GPA.
        const sourceGpaRaw =
          sourceEdu?.gpa != null ? String(sourceEdu.gpa).trim() : '';
        let rawAiGpa = (edu.gpa || edu.cgpa || '').toString().trim();
        // Strip common "GPA:" / "GPA -" / "GPA " prefixes
        rawAiGpa = rawAiGpa
          .replace(/^GPA\s*[:\-–]?\s*/i, '')
          .replace(/\s*GPA\s*$/i, '')
          .trim();
        // Always prefer source GPA to avoid AI reformatting
        const gpa = sourceGpaRaw || rawAiGpa;

        return {
          institution,
          degree: edu.degree || '',
          field_of_study: edu.field_of_study || edu.major || edu.field || '',
          start_date: startDate,
          end_date: endDate,
          start_year: startYear,
          end_year: endYear,
          gpa,
          location,
          description: edu.description || '',
        };
      })
      .filter((edu: any) => edu.institution || edu.degree);

    const normalizedProjects = (optimizedContent.projects || [])
      .map((proj: any, idx: number) => {
        let description = proj.description || '';
        if (
          !description &&
          Array.isArray(proj.bullets) &&
          proj.bullets.length > 0
        ) {
          description = proj.bullets
            .map((b: string) => `• ${b.replace(/^[•\-*]\s*/, '')}`)
            .join('\n');
        }
        const sourceProj = (sourceResume?.projects || [])[idx];
        // Preserve project title from source if AI dropped it
        const name =
          proj.name ||
          proj.project_name ||
          proj.title ||
          sourceProj?.title ||
          '';
        let startDate = sanitizeDate(proj.start_date);
        let endDate = sanitizeDate(proj.end_date);
        // Fallback to source resume dates when AI returns empty/invalid dates
        if (!startDate && sourceProj?.start_date) {
          startDate =
            typeof sourceProj.start_date === 'string'
              ? sourceProj.start_date
              : sourceProj.start_date instanceof Date
                ? sourceProj.start_date.toISOString().split('T')[0]
                : '';
        }
        if (!endDate && sourceProj?.end_date) {
          endDate =
            typeof sourceProj.end_date === 'string'
              ? sourceProj.end_date
              : sourceProj.end_date instanceof Date
                ? sourceProj.end_date.toISOString().split('T')[0]
                : '';
        }
        return {
          name,
          description,
          url: proj.url || proj.project_url || sourceProj?.project_url || '',
          start_date: startDate,
          end_date: endDate,
        };
      })
      .filter((proj: any) => proj.name);

    const normalizedCertifications = (optimizedContent.certifications || [])
      .map((cert: any, idx: number) => {
        const sourceCert = (sourceResume?.certifications || [])[idx];

        // Scrub hallucinated AI dates if not in parsed_text
        let issueDate =
          cert.issue_date || (cert.year ? `${cert.year}-01-01` : '');
        let expiryDate = cert.expiry_date || '';

        const parsedLower = (sourceResume?.parsed_text || '').toLowerCase();
        const dateCandidates = (raw: any): string[] => {
          if (!raw) return [];
          const s = String(raw).trim();
          if (!s) return [];
          return [s.toLowerCase()];
        };

        if (issueDate && !sourceCert?.issue_date) {
          if (
            !dateCandidates(issueDate).some((c) => c && parsedLower.includes(c))
          ) {
            this.logger.warn(
              `[Job-OPT][SCRUB] Nulling fabricated issue_date=${String(issueDate).slice(0, 30)} (not found in parsed_text)`,
            );
            issueDate = '';
          }
        }
        if (expiryDate && !sourceCert?.expiry_date) {
          if (
            !dateCandidates(expiryDate).some(
              (c) => c && parsedLower.includes(c),
            )
          ) {
            this.logger.warn(
              `[Job-OPT][SCRUB] Nulling fabricated expiry_date=${String(expiryDate).slice(0, 30)} (not found in parsed_text)`,
            );
            expiryDate = '';
          }
        }

        return {
          name: cert.name || '',
          issuer: cert.issuer || cert.issuing_organization || '',
          issue_date:
            (sourceCert?.issue_date
              ? typeof sourceCert.issue_date === 'string'
                ? sourceCert.issue_date
                : sourceCert.issue_date instanceof Date
                  ? sourceCert.issue_date.toISOString().split('T')[0]
                  : ''
              : '') || issueDate,
          expiry_date:
            (sourceCert?.expiry_date
              ? typeof sourceCert.expiry_date === 'string'
                ? sourceCert.expiry_date
                : sourceCert.expiry_date instanceof Date
                  ? sourceCert.expiry_date.toISOString().split('T')[0]
                  : ''
              : '') || expiryDate,
          credential_id: cert.credential_id || '',
          credential_url: cert.credential_url || '',
        };
      })
      .filter((cert: any) => cert.name);

    // Publications: ALWAYS use source data as-is — never trust AI modifications
    // Publications are factual records that should never be rewritten or invented
    const normalizedPublications =
      (sourceResume?.publications || []).length > 0
        ? (sourceResume!.publications || [])
            .map((pub: any) => ({
              title: pub.title || '',
              publisher: pub.publisher || pub.journal || '',
              publication_date: pub.publication_date || pub.issue_date || '',
              url: pub.url || '',
              description: pub.description || pub.abstract || '',
            }))
            .filter((pub: any) => pub.title)
        : (optimizedContent.publications || [])
            .map((pub: any) => ({
              title: pub.title || '',
              publisher: pub.publisher || pub.journal || '',
              publication_date: pub.publication_date || '',
              url: pub.url || '',
              description: pub.description || pub.abstract || '',
            }))
            .filter((pub: any) => pub.title);

    const normalizedSkills = (optimizedContent.skills || [])
      .map((skill: any) =>
        typeof skill === 'string'
          ? { name: skill, category: 'Skills', rating: null }
          : {
              name: skill.name || '',
              category: skill.category
                ? String(skill.category).replace(/:$/, '').trim() || 'Skills'
                : 'Skills',
              rating: skill.rating || null,
            },
      )
      .filter((skill: any) => skill.name);

    // Helper: validate an AI-returned personal info value against the source resume
    // and the parsed text. Prefers structured source fields; only accepts the AI
    // value when it can be found verbatim in the parsed_text to block hallucinations.
    const parsedTextForValidation = (
      sourceResume?.parsed_text || ''
    ).toLowerCase();
    const validatePersonalInfoField = (
      aiValue: string | undefined,
      sourceValue: string | undefined,
    ): string => {
      const src = (sourceValue || '').trim();
      if (src) return src; // Always prefer the structured source field
      const ai = (aiValue || '').trim();
      if (!ai) return '';
      // Only accept AI value if it appears somewhere in the parsed text
      if (
        parsedTextForValidation &&
        parsedTextForValidation.includes(ai.toLowerCase())
      )
        return ai;
      return ''; // Reject hallucinated value
    };

    // Location-specific validation: more flexible matching since addresses can be
    // formatted differently (e.g. "New York, NY" vs "New York, New York, USA").
    // For uploaded resumes, the structured city field is often empty, so we need
    // to be more lenient with the AI-extracted location.
    const validateLocationField = (
      aiValue: string | undefined,
      sourceValue: string | undefined,
    ): string => {
      const src = (sourceValue || '').trim();
      if (src) return src; // Always prefer the structured source field
      const ai = (aiValue || '').trim();
      if (!ai) return '';
      // If there's parsed text, check if any part of the location appears in it
      if (parsedTextForValidation && parsedTextForValidation.length > 50) {
        if (parsedTextForValidation.includes(ai.toLowerCase())) return ai;
        // Check individual segments (e.g. "New York" from "New York, New York, USA")
        const segments = ai
          .split(',')
          .map((s) => s.trim().toLowerCase())
          .filter((s) => s.length > 2);
        if (segments.some((seg) => parsedTextForValidation.includes(seg)))
          return ai;
      }
      // If no parsed text available (or too short), accept the AI value as-is
      // since uploaded resumes often have location in the PDF but not in structured fields
      if (!parsedTextForValidation || parsedTextForValidation.length < 50) {
        return ai;
      }
      // Parsed text exists but location not found — still accept if it looks like
      // a real location (contains comma or common location patterns)
      if (
        ai.includes(',') ||
        /\b(USA|US|UK|India|Canada|Australia)\b/i.test(ai) ||
        /\b[A-Z]{2}\b/.test(ai)
      ) {
        return ai;
      }
      return ''; // Reject only if it doesn't look like a location at all
    };

    // Use the updateResume method to add experiences, educations, skills, projects, certifications
    const updateDto = {
      headline: optimizedContent.headline,
      about: optimizedContent.about,
      personal_info: (() => {
        if (!optimizedContent.personal_info) return undefined;

        // For saved resumes (non-manual): use resume fields directly
        // For uploaded/manual resumes: extract from parsed_text and use as source (same as ATS optimizer)
        if (sourceResume && !sourceResume.is_manual) {
          // Saved resume: use stored fields directly, no validation needed
          return {
            first_name: sourceResume.first_name || '',
            last_name: sourceResume.last_name || '',
            email: sourceResume.email || '',
            phone: sourceResume.mobile_no || '',
            linkedin: sourceResume.linkedin_url || '',
            github: sourceResume.github_url || '',
            website: sourceResume.website_url || '',
            address: sourceResume.city || '',
          };
        }

        // Uploaded/manual resume: extract from parsed_text, prefer extracted over AI
        const extractedInfo = this.extractContactInfoFromParsedText(
          sourceResume?.parsed_text || '',
        );
        return {
          first_name:
            sourceResume?.first_name ||
            extractedInfo.first_name ||
            validatePersonalInfoField(
              optimizedContent.personal_info.first_name,
              undefined,
            ),
          last_name:
            sourceResume?.last_name ||
            extractedInfo.last_name ||
            validatePersonalInfoField(
              optimizedContent.personal_info.last_name,
              undefined,
            ),
          email:
            sourceResume?.email ||
            extractedInfo.email ||
            validatePersonalInfoField(
              optimizedContent.personal_info.email,
              undefined,
            ),
          phone: (() => {
            // Priority: stored phone → regex-extracted (now handles intl) → AI-returned (validated)
            if (sourceResume?.mobile_no) return sourceResume.mobile_no;
            if (extractedInfo.phone) return extractedInfo.phone;
            // Fall back to AI-returned phone — the AI sees the raw text and correctly handles
            // international formats that the regex might still miss.
            // Only reject obvious hallucinations (phone not found anywhere in parsed text)
            const aiPhone = (
              optimizedContent.personal_info?.phone || ''
            ).trim();
            if (aiPhone) {
              const digits = aiPhone.replace(/\D/g, '');
              // Accept if the digit sequence appears in the parsed text
              if (
                digits.length >= 7 &&
                (sourceResume?.parsed_text || '')
                  .replace(/\D/g, '')
                  .includes(digits)
              ) {
                return aiPhone;
              }
            }
            return '';
          })(),
          linkedin:
            sourceResume?.linkedin_url ||
            extractedInfo.linkedin_url ||
            validatePersonalInfoField(
              optimizedContent.personal_info.linkedin_url,
              undefined,
            ),
          github:
            sourceResume?.github_url ||
            extractedInfo.github_url ||
            validatePersonalInfoField(
              (optimizedContent.personal_info as any).github_url,
              undefined,
            ),
          website:
            sourceResume?.website_url ||
            extractedInfo.website_url ||
            validatePersonalInfoField(
              optimizedContent.personal_info.website_url,
              undefined,
            ),
          // ── Address / Location ─────────────────────────────────────────────
          address: (() => {
            const storedCity = (sourceResume?.city || '').trim();
            const aiLocation = (
              optimizedContent.personal_info?.location ||
              (optimizedContent.personal_info as any)?.address ||
              ''
            ).trim();
            const pt = sourceResume?.parsed_text || '';

            // Priority 1: Use stored city directly if it exists, as it represents the user's saved data
            // or the full parsed address. This matches the ATS optimizer behavior.
            if (storedCity) {
              // If storedCity is just a short city name (e.g. "Hyderabad"), try to find the full address line in parsed_text
              if (pt && storedCity.length < 20) {
                const headerLines = pt
                  .split('\n')
                  .slice(0, 15)
                  .map((l: string) => l.trim())
                  .filter(Boolean);
                for (const line of headerLines) {
                  if (
                    line.includes('@') ||
                    /\d{8,}/.test(line) ||
                    /https?:\/\//i.test(line) ||
                    /linkedin|github/i.test(line) ||
                    /^[A-Z\s]{4,}$/.test(line)
                  )
                    continue;
                  const lineLower = line.toLowerCase();
                  if (
                    lineLower.includes(storedCity.toLowerCase()) &&
                    (line.includes(',') || /\d/.test(line)) &&
                    line.length > storedCity.length + 3
                  ) {
                    return line;
                  }
                }
              }
              return storedCity;
            }

            // Priority 2: Use AI location if it passes validation
            if (aiLocation) {
              const validated = validateLocationField(aiLocation, undefined);
              if (validated) return validated;
            }

            // Priority 3: Fallback to extracted info
            if (extractedInfo.location) {
              return extractedInfo.location;
            }

            return '';
          })(),
        };
      })(),
      experiences: normalizedExperiences,
      educations: normalizedEducations,
      skills: normalizedSkills,
      projects: normalizedProjects,
      certifications: normalizedCertifications,
      publications: normalizedPublications,
      template_id: templateId,
      // Persist the resolved effective section order so the editor and
      // downloads render every user-owned section (template-native order
      // first, then user extras the template did not declare). When the
      // user later switches templates, this saved order is replaced by
      // the new template's order via the editor's template-switch flow.
      section_order:
        effectiveSectionOrder && effectiveSectionOrder.length > 0
          ? effectiveSectionOrder
          : undefined,
    };

    // Update the resume with all content (retry once on dropped connection after long AI call)
    const updatedResume = await this.retryOnConnDrop(() =>
      this.resumeBuilderService.updateResume(
        userId,
        savedResumeEntity.id,
        updateDto,
      ),
    );

    // Ensure AI-generated resumes don't carry over source pdf_path or parsed_text
    if (updatedResume.pdf_path || updatedResume.parsed_text) {
      await this.resumeRepository
        .createQueryBuilder()
        .update()
        .set({ pdf_path: () => 'NULL', parsed_text: () => 'NULL' })
        .where('id = :id', { id: updatedResume.id })
        .execute();
    }

    this.logger.log(
      `Updated resume ${updatedResume.id} with optimized content. Completeness: ${updatedResume.completeness_percent}%`,
    );

    return updatedResume;
  }
}

/**
 * AI Optimization Payload Interface
 *
 * Validates: Requirements 6.4
 */
interface AIOptimizationPayload {
  resumeContent: {
    personal_info: {
      first_name: string;
      last_name: string;
      email: string;
      phone: string;
      location?: string;
      linkedin_url?: string;
      github_url?: string;
      website_url?: string;
    };
    headline: string;
    about: string;
    // Raw text extracted from an uploaded resume file (if available).
    // Used by the AI to reconstruct structured sections when the
    // experiences/educations arrays are empty.
    parsed_text: string;
    experiences: any[];
    educations: any[];
    skills: any[];
    projects: any[];
    certifications: any[];
    publications: any[];
  };
  jobTitle: string;
  jobDescription: string;
  templateHtml: string;
  templateSections: string[]; // Sections supported by the selected template (informational, for ordering metadata)
  userSections: string[]; // Sections the candidate actually has data for (source of truth)
  /**
   * The raw, unparsed text of the Skills section pulled directly from
   * `parsed_text`. Used only when the source resume's structured
   * `profile_skills` is empty (uploaded PDF/DOCX) so the AI can see exactly
   * what skills/categories the user already has and preserve them verbatim.
   */
  parsedSkillsSectionText?: string;
  /** Pre-computed job match analysis from the job-match flow (optional). */
  jobMatchAnalysis?: {
    missingSkills: string[];
    missingKeywords: string[];
    matchedSkills: string[];
    keywordMatchScore: number;
    skillMatchScore: number;
    optimizationAdvice: string[];
  } | null;
}

/**
 * Optimized Content Interface
 *
 * Validates: Requirements 6.10
 */
interface OptimizedContent {
  headline: string;
  about: string;
  personal_info: {
    first_name: string;
    last_name: string;
    email: string;
    phone: string;
    location?: string;
    linkedin_url?: string;
    website_url?: string;
  };
  experiences: any[];
  educations: any[];
  skills: any[];
  projects: any[];
  certifications: any[];
  publications: any[];
}
