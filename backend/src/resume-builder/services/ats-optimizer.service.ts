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

    // ── 3. Fetch template HTML ────────────────────────────────────────────────
    const templateHtml = await this.fetchTemplateHtml(dto.template_id);
    const templateSections = this.detectTemplateSections(templateHtml);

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

    // ── 5. Call AI ────────────────────────────────────────────────────────────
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
      templateSections,
    });

    // ── 6. Skill fallback — preserve source skills if AI dropped them ─────────
    {
      const srcSkillNames = (sourceResume.profile_skills || [])
        .map((ps: any) => ((ps.skill?.name || ps.name || '') as string).trim())
        .filter(Boolean);

      const aiSkillNames = (optimizedContent.skills || []).map((s: any) =>
        (typeof s === 'string' ? s : s.name || '').trim(),
      );

      if (aiSkillNames.length === 0 && srcSkillNames.length > 0) {
        this.logger.warn(
          `[ATS-OPT] AI dropped skills — restoring ${srcSkillNames.length} from source`,
        );
        optimizedContent.skills = srcSkillNames.map((name: string) => ({
          name,
          category: 'Skills',
        }));
      }
    }

    // ── 7. Compute template section order ─────────────────────────────────────
    const userSections = this.detectUserSections(sourceResume, parsedText);
    const effectiveSectionOrder = this.computeOptimizedSectionOrder(
      templateSections,
      userSections,
    );

    // ── 8. Create new resume row ───────────────────────────────────────────────
    const newResume = await this.createOptimizedResume(
      userId,
      dto.template_id,
      optimizedContent,
      sourceResume,
      effectiveSectionOrder,
      atsRun.id,
    );

    this.logger.log(
      `[ATS-OPT] Created optimized resume ${newResume.id} for user ${userId}`,
    );

    return {
      resume: newResume,
      templateSections: effectiveSectionOrder,
      beforeScore,
    };
  }

  // ──────────────────────────────────────────────────────────────────────────────
  // AI call
  // ──────────────────────────────────────────────────────────────────────────────

  private async callAtsAI(payload: {
    atsReport: any;
    resumeContent: any;
    templateSections: string[];
  }): Promise<any> {
    const { atsReport, resumeContent, templateSections } = payload;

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

    const systemPrompt = `You are an expert ATS resume optimizer. Your ONLY job is to fix real ATS issues detected in this resume.

=== ABSOLUTE RULES (NEVER VIOLATE) ===
1. NEVER invent fake experience, companies, education, degrees, dates, or metrics
2. NEVER add contact details not already present (phone, email, LinkedIn, address)
3. NEVER add achievements or numbers not in the original resume
4. NEVER create fake URLs or credentials
5. ONLY work with content that exists in the original resume
6. DO NOT introduce new buzzwords or vague claims (e.g., "hardworking", "motivated", "dynamic")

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

=== TEMPLATE SECTIONS ===
Render sections in this order: ${templateSections.join(', ')}

=== OUTPUT FORMAT ===
Return ONLY valid JSON (no markdown, no explanation). Use this exact structure:

{
  "headline": "string — ATS-friendly professional headline",
  "about": "string — professional summary (max 4 sentences, no personal pronouns, action-verb focus). Generate from existing content only. Empty string if no experience to base it on.",
  "experiences": [
    {
      "role": "exact role from source",
      "company": "exact company from source",
      "start_date": "exact from source",
      "end_date": "exact from source or null",
      "is_current": boolean,
      "description": "rewritten bullets using action verbs, removing passive voice and pronouns. Keep factual accuracy. Separate bullets with newline."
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
      "description": "improved description using action verbs, factual only",
      "start_date": "exact from source",
      "end_date": "exact from source"
    }
  ],
  "certifications": [
    {
      "name": "exact from source",
      "issuer": "exact from source",
      "issue_date": "exact from source"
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

The "improvements" array is CRITICAL — it powers the review page. Document every meaningful change.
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
        max_tokens: 6000,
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
    effectiveSectionOrder: string[],
    atsRunId: number,
  ): Promise<Resume> {
    const buildFileName = () => {
      const src: any = {
        first_name:
          optimizedContent.personal_info?.first_name ||
          (sourceResume.user as any)?.first_name ||
          '',
        last_name:
          optimizedContent.personal_info?.last_name ||
          (sourceResume.user as any)?.last_name ||
          '',
        headline: optimizedContent.headline || sourceResume.headline || '',
        resume_origin: 'ai_generated',
      };
      const base = buildDefaultResumeFileName(src);
      return `${base} — ATS Optimized`;
    };

    const updateResumeDto: any = {
      template_id: templateId,
      headline: optimizedContent.headline || sourceResume.headline || '',
      about: optimizedContent.about || '',
      // Personal info: ALWAYS carry through from source (never override contact from AI)
      first_name:
        sourceResume.first_name || (sourceResume.user as any)?.first_name || '',
      last_name:
        sourceResume.last_name || (sourceResume.user as any)?.last_name || '',
      email: sourceResume.email || (sourceResume.user as any)?.email || '',
      mobile_no:
        sourceResume.mobile_no ||
        (sourceResume.user as any)?.contact_number ||
        '',
      city: sourceResume.city || (sourceResume.user as any)?.city || '',
      linkedin_url:
        sourceResume.linkedin_url ||
        (sourceResume.user as any)?.linkedin_url ||
        '',
      website_url:
        sourceResume.website_url ||
        (sourceResume.user as any)?.website_url ||
        '',
      github_url:
        sourceResume.github_url || (sourceResume.user as any)?.github_url || '',
      section_order: effectiveSectionOrder.join(','),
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
    const newResume = await this.resumeBuilderService.createResume(userId, {
      template_id: templateId,
    });

    // Update with all optimized content
    await this.resumeBuilderService.updateResume(
      userId,
      newResume.id,
      updateResumeDto,
    );

    // Set the file_name and origin after creation
    await this.resumeRepository.update(
      { id: newResume.id },
      {
        file_name: buildFileName(),
        is_manual: false,
        resume_origin: 'ai_generated',
        // Store improvements + source run ID in ats_report field (repurposed as metadata store)
        ats_report: JSON.stringify({
          _type: 'ats_optimizer_meta',
          improvements: optimizedContent.improvements || [],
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

  private detectTemplateSections(templateHtml: string): string[] {
    const sectionMap: Record<string, string> = {
      'data-section="summary"': 'summary',
      'data-section="about"': 'summary',
      'id="summary"': 'summary',
      'data-section="experiences"': 'experiences',
      'data-section="experience"': 'experiences',
      'id="experience"': 'experiences',
      'data-section="educations"': 'educations',
      'data-section="education"': 'educations',
      'id="education"': 'educations',
      'data-section="skills"': 'skills',
      'id="skills"': 'skills',
      'data-section="projects"': 'projects',
      'id="projects"': 'projects',
      'data-section="certifications"': 'certifications',
      'id="certifications"': 'certifications',
      'data-section="publications"': 'publications',
      'id="publications"': 'publications',
    };

    const detected: string[] = [];
    const seen = new Set<string>();

    for (const [marker, section] of Object.entries(sectionMap)) {
      if (!seen.has(section) && templateHtml.includes(marker)) {
        seen.add(section);
        detected.push(section);
      }
    }

    if (detected.length === 0) {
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

    return detected;
  }

  private detectUserSections(resume: Resume, parsedText: string): string[] {
    const sections: string[] = [];
    if (resume.headline || resume.about || parsedText) sections.push('summary');
    if ((resume.experiences?.length || 0) > 0) sections.push('experiences');
    if ((resume.educations?.length || 0) > 0) sections.push('educations');
    if ((resume.profile_skills?.length || 0) > 0) sections.push('skills');
    if ((resume.projects?.length || 0) > 0) sections.push('projects');
    if ((resume.certifications?.length || 0) > 0)
      sections.push('certifications');
    if ((resume.publications?.length || 0) > 0) sections.push('publications');
    return sections;
  }

  private computeOptimizedSectionOrder(
    templateSections: string[],
    userSections: string[],
  ): string[] {
    const order = [...templateSections];
    const inTemplate = new Set(templateSections);

    for (const section of userSections) {
      if (section !== 'summary' && !inTemplate.has(section)) {
        order.push(section);
      }
    }

    return order;
  }
}
