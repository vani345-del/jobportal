import {
  Injectable,
  Logger,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import OpenAI from 'openai';

import { Resume } from '../../profile/entities/resume.entity';
import { AtsRun } from '../../profile/entities/ats-run.entity';
import { ResumeBuilderService } from './resume-builder.service';
import { AtsAnalyzeDto } from '../dto/ats-analyze.dto';
import { EmailNotificationService } from '../../email/email-notification.service';
import { EmailCustomTags } from '../../email/email-custom-tags';

interface AtsCategoryScores {
  resume_structure: number; // 20%
  formatting_compatibility: number; // 15%
  content_quality: number; // 15%
  grammar_spelling: number; // 10%
  work_experience: number; // 15%
  achievements_metrics: number; // 10%
  skills_section: number; // 5%
  readability: number; // 5%
  action_verbs: number; // 3%
  buzzwords: number; // 2%
}

interface AtsIssue {
  label: string;
  explanation: string;
  suggestion: string;
  severity: 'low' | 'medium' | 'high';
}

export interface AtsAnalysisResult {
  overall_score: number;
  issues_count: number;
  summary: string;
  category_scores: AtsCategoryScores;
  must_have_sections: {
    contact_details: boolean;
    professional_summary: boolean;
    education: boolean;
    skills: boolean;
    work_experience: boolean;
  };
  grammar_readability: {
    spelling_issues: AtsIssue[];
    grammar_issues: AtsIssue[];
    passive_voice: AtsIssue[];
    bullet_point_issues: AtsIssue[];
    readability_issues: AtsIssue[];
  };
  recruiter_check: {
    phone_present: boolean;
    email_present: boolean;
    linkedin_present: boolean;
    address_present: boolean;
    headline_present: boolean;
    notes: string[];
  };
  important_content: {
    headline_feedback: string;
    summary_feedback: string;
    experience_feedback: string;
  };
  buzzwords: {
    detected: string[];
    explanation: string;
  };
  personal_pronouns: {
    detected: string[];
    explanation: string;
  };
  best_practices: {
    experience_order_ok: boolean;
    keyword_balance: string;
    ats_readability: string;
  };
}

@Injectable()
export class AtsScannerService {
  private readonly logger = new Logger(AtsScannerService.name);
  private readonly openai: OpenAI;
  private readonly model: string;

  constructor(
    private readonly resumeBuilderService: ResumeBuilderService,
    private readonly configService: ConfigService,
    @InjectRepository(Resume)
    private readonly resumeRepository: Repository<Resume>,
    @InjectRepository(AtsRun)
    private readonly atsRunRepository: Repository<AtsRun>,
    private readonly emailNotificationService: EmailNotificationService,
  ) {
    const apiKey = this.configService.get('OPENAI_API_KEY');
    const baseURL = this.configService.get('OPENAI_BASE_URL');
    this.model = this.configService.get('OPENAI_MODEL') || 'gpt-4';

    this.openai = new OpenAI({
      apiKey,
      baseURL: baseURL || undefined,
    });

    this.logger.log(`ATS Scanner configured with model: ${this.model}`);
  }

  /**
   * Analyze a resume for ATS compatibility and job match.
   * Does NOT modify the resume content – it only stores analysis metadata
   * in the cp.ats_runs table (PRIMARY storage).
   *
   * Note: Resume table ATS columns (ats_score, ats_report, ats_last_scanned_on)
   * are NOT written to. They can be safely deleted after verification.
   */
  async analyzeResume(
    userId: number,
    resumeId: number,
  ): Promise<{ resume: Resume; report: AtsAnalysisResult; atsRun: AtsRun }> {
    this.logger.log(
      `Starting ATS analysis for resume ${resumeId} (user ${userId})`,
    );

    const resume = await this.resumeBuilderService.getResumeById(
      userId,
      resumeId,
    );

    // Build a plain-text representation of the resume for analysis.
    const resumeText = this.buildResumeText(resume);

    this.logger.log(
      `[ATS] Resume ${resumeId} text built — ${resumeText.length} chars | ` +
        `skills=${resume.profile_skills?.length ?? 0} exp=${resume.experiences?.length ?? 0} ` +
        `edu=${resume.educations?.length ?? 0} parsed_text=${resume.parsed_text?.length ?? 0}`,
    );
    this.logger.debug(
      `[ATS] Resume text snippet (first 500): ${resumeText.slice(0, 500).replace(/\n/g, ' ')}`,
    );

    const report = await this.callOpenAI(resumeText);

    this.logger.log(
      `[ATS] Final scores — overall=${report.overall_score} ` +
        `structure=${report.category_scores.resume_structure}/20 ` +
        `formatting=${report.category_scores.formatting_compatibility}/15 ` +
        `content=${report.category_scores.content_quality}/15 ` +
        `grammar=${report.category_scores.grammar_spelling}/10 ` +
        `exp=${report.category_scores.work_experience}/15 ` +
        `achievements=${report.category_scores.achievements_metrics}/10 ` +
        `skills=${report.category_scores.skills_section}/5 ` +
        `readability=${report.category_scores.readability}/5 ` +
        `verbs=${report.category_scores.action_verbs}/3 ` +
        `buzzwords=${report.category_scores.buzzwords}/2`,
    );
    this.logger.log(
      `[ATS] must_have_sections: ${JSON.stringify(report.must_have_sections)} | issues=${report.issues_count}`,
    );

    // Store ATS results ONLY in cp.ats_runs table (no writes to resume table)
    const atsRun = this.atsRunRepository.create({
      user_id: userId,
      resume_id: resumeId,
      snapshot_version: resume.version,
      score: report.overall_score,
      score_band: this.calculateScoreBand(report.overall_score),
      result_json: report,
      source: 'builder',
    });

    await this.atsRunRepository.save(atsRun);

    // Populate resume object IN-MEMORY for API response (no DB write)
    resume.ats_score = report.overall_score;
    resume.ats_report = JSON.stringify(report);
    resume.ats_last_scanned_on = atsRun.created_on;

    this.logger.log(
      `ATS analysis stored in ats_runs table for resume ${resume.id} with score ${report.overall_score}`,
    );

    await this.emailNotificationService.sendToUserByTag({
      userId,
      customTag: EmailCustomTags.STUDENT_ATS_READY,
      role: 'STUDENT',
      variables: {
        ats_score: report.overall_score,
        resume_headline: resume.headline || '',
      },
      eventName: 'ats_ready',
      entityId: `${resume.id}`,
      featureFlagKey: 'EMAIL_FEATURE_RESUME_TOOLS_ENABLED',
    });

    return { resume, report, atsRun };
  }

  /**
   * List all resumes for a user that have ATS analysis data.
   * Reads from cp.ats_runs table (PRIMARY storage).
   */
  async getUserAtsSummaries(
    userId: number,
  ): Promise<Array<{ resume: Resume; report: AtsAnalysisResult }>> {
    const atsRuns = await this.atsRunRepository.find({
      where: { user_id: userId },
      relations: ['resume'],
      select: {
        id: true,
        user_id: true,
        resume_id: true,
        score: true,
        created_on: true,
        resume: {
          id: true,
          user_id: true,
          first_name: true,
          last_name: true,
          mobile_no: true,
          email: true,
          linkedin_url: true,
          github_url: true,
          website_url: true,
          city: true,
          state: true,
          country: true,
          headline: true,
          completeness_percent: true,
          is_default: true,
          template_id: true,
          file_name: true,
          pdf_path: true,
          is_manual: true,
          resume_origin: true,
          status: true,
          created_on: true,
          updated_on: true,
        },
      },
      order: { created_on: 'DESC' },
    });

    const results: Array<{ resume: Resume; report: AtsAnalysisResult }> = [];
    const seenResumeIds = new Set<number>();

    for (const atsRun of atsRuns) {
      // Handle deleted resumes (resume_id is NULL)
      if (!atsRun.resume) {
        this.logger.warn(
          `AtsRun ${atsRun.id} has no associated resume (deleted)`,
        );
        continue;
      }

      const resumeId = Number(atsRun.resume.id);
      if (seenResumeIds.has(resumeId)) {
        continue;
      }
      seenResumeIds.add(resumeId);

      // Populate resume object with ATS data from atsRun
      atsRun.resume.ats_score = atsRun.score;
      atsRun.resume.ats_report = JSON.stringify({
        overall_score: atsRun.score,
      });
      atsRun.resume.ats_last_scanned_on = atsRun.created_on;

      results.push({
        resume: atsRun.resume,
        report: { overall_score: atsRun.score } as AtsAnalysisResult,
      });
    }

    return results;
  }

  /**
   * Get a single ATS report for a resume, ensuring it belongs to the user.
   * Reads from cp.ats_runs table (PRIMARY storage).
   */
  async getReportForResume(
    userId: number,
    resumeId: number,
  ): Promise<{ resume: Resume; report: AtsAnalysisResult }> {
    // Lightweight query — only fetch the 5 fields needed by the controller response.
    // The old getResumeById loaded all relations (experiences, educations, skills, etc.)
    // which caused 15s+ query times and consistent timeout errors on the report page.
    const resume = await this.resumeRepository.findOne({
      where: { id: resumeId, user_id: userId },
      select: {
        id: true,
        user_id: true,
        file_name: true,
        headline: true,
        ats_last_scanned_on: true,
        updated_on: true,
      },
    });

    if (!resume) {
      throw new NotFoundException('Resume not found.');
    }

    const latestAtsRun = await this.atsRunRepository.findOne({
      where: { resume_id: resumeId, user_id: userId },
      order: { created_on: 'DESC' },
    });

    if (!latestAtsRun) {
      throw new InternalServerErrorException(
        'No ATS report found for this resume. Please run a scan first.',
      );
    }

    // Populate resume object with ATS data from atsRun
    resume.ats_score = latestAtsRun.score;
    resume.ats_report = JSON.stringify(latestAtsRun.result_json);
    resume.ats_last_scanned_on = latestAtsRun.created_on;

    return { resume, report: latestAtsRun.result_json };
  }

  async getReportForResumeRun(
    userId: number,
    resumeId: number,
    runId: number,
  ): Promise<{ resume: Resume; report: AtsAnalysisResult; atsRun: AtsRun }> {
    // Lightweight query — same as getReportForResume: only fetch fields used by controller.
    const resume = await this.resumeRepository.findOne({
      where: { id: resumeId, user_id: userId },
      select: {
        id: true,
        user_id: true,
        file_name: true,
        headline: true,
        ats_last_scanned_on: true,
        updated_on: true,
      },
    });

    if (!resume) {
      throw new NotFoundException('Resume not found.');
    }

    const atsRun = await this.atsRunRepository.findOne({
      where: { id: runId, resume_id: resumeId, user_id: userId },
    });

    if (!atsRun) {
      throw new NotFoundException('ATS report not found for this resume.');
    }

    resume.ats_score = atsRun.score;
    resume.ats_report = JSON.stringify(atsRun.result_json);
    resume.ats_last_scanned_on = atsRun.created_on;

    return { resume, report: atsRun.result_json, atsRun };
  }

  async getHistoryForResume(
    userId: number,
    resumeId: number,
  ): Promise<AtsRun[]> {
    await this.resumeBuilderService.getResumeById(userId, resumeId);

    return this.atsRunRepository.find({
      where: { user_id: userId, resume_id: resumeId },
      order: { created_on: 'DESC' },
    });
  }

  private buildResumeText(resume: Resume): string {
    const parseSkillsCategoryOrder = (
      value?: string | null,
    ): Array<{ cat: string; skills: string[] }> => {
      if (!value) return [];
      let parsed: any;
      try {
        parsed = JSON.parse(value);
      } catch {
        return [];
      }
      if (!Array.isArray(parsed)) return [];
      return parsed
        .map((item) => {
          if (!item || typeof item !== 'object') return null;
          const catRaw = typeof item.cat === 'string' ? item.cat.trim() : '';
          const cat = catRaw || 'Skills';
          const skills = Array.isArray(item.skills)
            ? item.skills.map((s: any) => String(s).trim()).filter(Boolean)
            : [];
          if (skills.length === 0) return null;
          return { cat, skills };
        })
        .filter(Boolean) as Array<{ cat: string; skills: string[] }>;
    };

    // Normalize garbled/unicode bullet characters to plain dash for ATS text
    const sanitizeDesc = (d: string): string =>
      d
        .replace(/â€¢\s*/g, '- ')
        .replace(/•\s*/g, '- ')
        .trim();

    const fallbackSkills = parseSkillsCategoryOrder(
      (resume as any).skills_category_order,
    );
    const fallbackSkillCount = fallbackSkills.reduce(
      (sum, group) => sum + group.skills.length,
      0,
    );

    // Determine whether structured sections hold meaningful content.
    // We check actual array lengths — NOT resume_origin — so every resume type
    // (user_builder, user_upload, ai_generated) is handled the same way.
    const hasStructuredContent =
      (resume.experiences && resume.experiences.length > 0) ||
      (resume.profile_skills && resume.profile_skills.length > 0) ||
      fallbackSkillCount > 0 ||
      (resume.educations && resume.educations.length > 0) ||
      (resume.projects && resume.projects.length > 0) ||
      (resume.certifications && resume.certifications.length > 0) ||
      (resume.publications && resume.publications.length > 0);

    const hasParsedText = Boolean(
      resume.parsed_text && resume.parsed_text.trim().length > 100,
    );

    this.logger.log(
      `[ATS buildResumeText] Resume ${resume.id} (${resume.resume_origin}) — ` +
        `hasStructured=${hasStructuredContent} ` +
        `skills=${resume.profile_skills?.length ?? 0} ` +
        `fallback_skills=${fallbackSkillCount} ` +
        `exp=${resume.experiences?.length ?? 0} ` +
        `edu=${resume.educations?.length ?? 0} ` +
        `projects=${resume.projects?.length ?? 0} ` +
        `certs=${resume.certifications?.length ?? 0} ` +
        `parsed_text_len=${resume.parsed_text?.length ?? 0}`,
    );

    const parts: string[] = [];

    // ── Contact Info ─────────────────────────────────────────────────────────
    const contactParts: string[] = [];
    const user = (resume as any).user || {};
    const firstName = resume.first_name || user.first_name || '';
    const lastName = resume.last_name || user.last_name || '';
    const phone = resume.mobile_no || user.contact_number || user.phone || '';
    const email = resume.email || user.email || '';
    const linkedin = resume.linkedin_url || user.linkedin_url || '';
    const github = resume.github_url || user.github_url || '';
    const website = resume.website_url || user.website_url || '';
    const address = resume.city || user.location || user.address || '';

    if (firstName || lastName)
      contactParts.push(
        `Name: ${[firstName, lastName].filter(Boolean).join(' ').trim()}`,
      );
    if (phone) contactParts.push(`Phone: ${phone}`);
    if (email) contactParts.push(`Email: ${email}`);
    if (linkedin) contactParts.push(`LinkedIn: ${linkedin}`);
    if (github) contactParts.push(`GitHub: ${github}`);
    if (website) contactParts.push(`Website: ${website}`);
    if (address) contactParts.push(`Address: ${address}`);
    if (contactParts.length > 0) {
      parts.push('Contact Info:');
      parts.push(contactParts.join(' | '));
    }

    if (resume.headline) parts.push(`Headline: ${resume.headline}`);
    if (resume.about) parts.push(`Summary: ${resume.about}`);

    if (hasStructuredContent) {
      // ── Structured sections ───────────────────────────────────────────────
      if (resume.experiences && resume.experiences.length > 0) {
        parts.push('Experience:');
        for (const exp of resume.experiences) {
          const role =
            (exp as any).job_role?.name || (exp as any).job_title || '';
          const company = (exp as any).company_name || '';
          const startDate = (exp as any).start_date || '';
          const endDate =
            (exp as any).end_date || (exp as any).is_current ? 'Present' : '';
          const dateRange = [startDate, endDate].filter(Boolean).join(' - ');
          const header = [`- ${role} at ${company}`.trim(), dateRange]
            .filter(Boolean)
            .join(' | ');
          parts.push(header);
          if (exp.description) parts.push(`  ${sanitizeDesc(exp.description)}`);
        }
      }

      if (resume.educations && resume.educations.length > 0) {
        parts.push('Education:');
        for (const edu of resume.educations) {
          const degree = edu.degree || '';
          const field =
            (edu as any).field_of_study?.name ||
            (edu as any).field_of_study ||
            '';
          const school = edu.school_name || '';
          const line = [degree, field].filter(Boolean).join(' in ');
          parts.push(`- ${line} at ${school}`.trim());
          if ((edu as any).description)
            parts.push(`  ${sanitizeDesc((edu as any).description)}`);
        }
      }

      if (resume.profile_skills && resume.profile_skills.length > 0) {
        const byCategory = new Map<string, string[]>();
        for (const ps of resume.profile_skills) {
          const name = ps.skill?.name;
          if (!name) continue;
          const cat = (ps as any).resume_category || 'Technical Skills';
          if (!byCategory.has(cat)) byCategory.set(cat, []);
          byCategory.get(cat)!.push(name);
        }
        if (byCategory.size > 1) {
          parts.push('Skills:');
          for (const [cat, skillNames] of byCategory) {
            parts.push(`  ${cat}: ${skillNames.join(', ')}`);
          }
        } else {
          const allSkills = [...byCategory.values()].flat();
          if (allSkills.length > 0)
            parts.push(`Skills: ${allSkills.join(', ')}`);
        }
      } else if (fallbackSkills.length > 0) {
        if (fallbackSkills.length > 1) {
          parts.push('Skills:');
          for (const group of fallbackSkills) {
            parts.push(`  ${group.cat}: ${group.skills.join(', ')}`);
          }
        } else {
          const group = fallbackSkills[0];
          parts.push(`Skills: ${group.skills.join(', ')}`);
        }
      }

      if (resume.projects && resume.projects.length > 0) {
        parts.push('Projects:');
        for (const proj of resume.projects) {
          const title = (proj as any).title || (proj as any).name || '';
          const desc = (proj as any).description
            ? sanitizeDesc((proj as any).description)
            : '';
          if (title) parts.push(`- ${title}`.trim());
          if (desc) parts.push(`  ${desc}`);
        }
      }

      if (resume.certifications && resume.certifications.length > 0) {
        parts.push('Certifications:');
        for (const cert of resume.certifications) {
          const name = (cert as any).name || '';
          const issuer = (cert as any).issuer || '';
          const line = [name, issuer].filter(Boolean).join(' - ');
          if (line) parts.push(`- ${line}`.trim());
        }
      }

      if (resume.publications && resume.publications.length > 0) {
        parts.push('Publications:');
        for (const pub of resume.publications) {
          const title = (pub as any).title || '';
          const publisher =
            (pub as any).publisher || (pub as any).journal || '';
          const line = [title, publisher].filter(Boolean).join(' - ');
          if (line) parts.push(`- ${line}`.trim());
        }
      }

      // If the resume ALSO has a parsed_text (e.g. uploaded then edited in builder),
      // append it as supplementary so no content is lost.
      if (hasParsedText) {
        const structuredSoFar = parts.join('\n');
        const cleanParsed = sanitizeDesc(
          resume.parsed_text
            .replace(/[ \t]+/g, ' ')
            .replace(/[\r\n]+/g, '\n')
            .trim(),
        );
        // Only append if parsed_text adds significant extra content
        if (cleanParsed.length > structuredSoFar.length * 0.5) {
          parts.push('--- Uploaded Resume Content (supplementary) ---');
          parts.push(cleanParsed.slice(0, 8000));
          this.logger.log(
            `[ATS buildResumeText] Appended parsed_text (${cleanParsed.length} chars) as supplementary`,
          );
        }
      }
    } else if (hasParsedText) {
      // No structured content at all — PDF-only resume, use parsed_text directly
      this.logger.log(
        `[ATS buildResumeText] No structured content — falling back to parsed_text`,
      );
      const cleanText = sanitizeDesc(
        resume.parsed_text
          .replace(/[ \t]+/g, ' ')
          .replace(/[\r\n]+/g, '\n')
          .trim(),
      );
      parts.push('Parsed Resume Text:');
      parts.push(cleanText.slice(0, 10000));
    } else {
      this.logger.warn(
        `[ATS buildResumeText] Resume ${resume.id} has no structured content AND no parsed_text`,
      );
    }

    return parts.join('\n');
  }

  /**
   * Calculate score band based on ATS score.
   * @param score - ATS score (0-100)
   * @returns Score band: 'poor', 'average', 'good', or 'excellent'
   */
  private calculateScoreBand(score: number): string {
    if (score >= 0 && score <= 39) return 'poor';
    if (score >= 40 && score <= 59) return 'average';
    if (score >= 60 && score <= 79) return 'good';
    if (score >= 80 && score <= 100) return 'excellent';
    return 'unknown';
  }

  private clampScore(value: number, min = 0, max = 100): number {
    if (!Number.isFinite(value)) return min;
    return Math.min(max, Math.max(min, Math.round(value)));
  }

  private countIssues(issues?: AtsIssue[]): number {
    if (!issues || issues.length === 0) return 0;
    return issues.filter(
      (issue) => issue?.severity === 'high' || issue?.severity === 'medium',
    ).length;
  }

  private normalizeAtsReport(report: AtsAnalysisResult): AtsAnalysisResult {
    const maxScores: Record<keyof AtsCategoryScores, number> = {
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

    const normalized: AtsAnalysisResult = {
      ...report,
      category_scores: { ...report.category_scores },
    };

    let total = 0;
    (Object.keys(maxScores) as Array<keyof AtsCategoryScores>).forEach(
      (key) => {
        const raw = Number(report.category_scores?.[key] ?? 0);
        const clamped = Math.min(maxScores[key], Math.max(0, Math.round(raw)));
        normalized.category_scores[key] = clamped;
        total += clamped;
      },
    );

    normalized.overall_score = this.clampScore(total, 0, 100);

    const grammar = report.grammar_readability || {
      spelling_issues: [],
      grammar_issues: [],
      passive_voice: [],
      bullet_point_issues: [],
      readability_issues: [],
    };

    normalized.issues_count =
      this.countIssues(grammar.spelling_issues) +
      this.countIssues(grammar.grammar_issues) +
      this.countIssues(grammar.passive_voice) +
      this.countIssues(grammar.bullet_point_issues) +
      this.countIssues(grammar.readability_issues);

    if (normalized.must_have_sections) {
      const missingSection = Object.values(normalized.must_have_sections).some(
        (value) => value === false,
      );
      if (missingSection) {
        normalized.overall_score = Math.min(normalized.overall_score, 75);
      }
    }

    return normalized;
  }

  private async callOpenAI(resumeText: string): Promise<AtsAnalysisResult> {
    try {
      this.logger.log(
        `[ATS] Calling OpenAI — resume text ${resumeText.length} chars`,
      );
      this.logger.debug(
        `[ATS] Full resume text sent to AI:\n${resumeText.slice(0, 800)}`,
      );

      const systemPrompt = `You are a STRICT ATS (Applicant Tracking System) resume evaluator. You NEVER rewrite the resume. You ONLY analyze it honestly.

IMPORTANT: Your scores MUST reflect reality. A weak resume MUST score low. Do not give high scores out of politeness.

Generate an overall "Resume Index Score" 0–100, calculated EXACTLY from these 10 categories:
1. Resume Structure      → max 20
2. Formatting/ATS Compat → max 15
3. Content Quality       → max 15
4. Grammar & Spelling    → max 10
5. Work Experience       → max 15
6. Achievements/Metrics  → max 10
7. Skills Section        → max 5
8. Readability           → max 5
9. Action Verbs          → max 3
10. Buzzword Detection   → max 2
Total = 100

=== STRICT SCORING THRESHOLDS ===

resume_structure (0–20):
- Each of the 5 sections present (contact, summary, skills, experience, education) = 4 points each → max 20
- A section counts as present ONLY if it has actual content (not just a heading)
- Missing any section = lose 4 points

formatting_compatibility (0–15):
- 15 = clean text, no tables/columns, standard section headings, good whitespace
- 10–12 = mostly clean but minor formatting issues
- 5–9 = some columns, special characters, or non-standard formatting
- 0–4 = heavy tables, graphics-heavy, or completely unreadable structure

content_quality (0–15):
- 13–15 = concise bullets, professional tone, no fluff, no personal pronouns
- 9–12 = mostly good but has some vague statements or minor tone issues
- 5–8 = several generic or fluffy statements, overlong paragraphs
- 0–4 = wall of text, very generic, uses I/me/my, or unprofessional tone

grammar_spelling (0–10):
- 9–10 = no spelling/grammar issues
- 6–8 = 1–3 minor issues
- 3–5 = 4–6 issues
- 0–2 = 7+ issues or very poor grammar

work_experience (0–15):
- Count actual bullet points in experience/roles. Count roles with dates.
- 13–15 = 2+ roles, each with company, dates, AND 5+ bullets using action verbs
- 9–12 = 2+ roles but fewer bullets (3–4 per role) or missing dates on some
- 5–8 = 1 role only, or roles missing dates, or fewer than 3 bullets per role
- 0–4 = experience mentioned but no bullet points, or only 1–2 bullet lines total
- NO experience section at all → 0

achievements_metrics (0–10): COUNT actual numbers/metrics in the resume text.
- Metrics = any bullet/line containing: a percentage (50%, 3x), a dollar amount ($1M), a quantity with units (100 users, 5 engineers, 2 weeks), or a clear improvement number
- Do NOT count years (2024, 2025) or GPA/CGPA as achievements metrics
- 0 metrics found → 0–2
- 1–2 metrics found → 3–4
- 3–4 metrics found → 5–6
- 5–7 metrics found → 7–8
- 8+ metrics found → 9–10

skills_section (0–5): COUNT the number of distinct skills listed in the Skills section.
- 0 skills → 0
- 1–4 skills → 1
- 5–9 skills → 2–3
- 10–14 skills with no categories → 3–4
- 15+ skills with multiple named categories (e.g. Frontend, Backend, Tools) → 5
- Soft skills count ONLY if explicitly listed (Leadership, Communication, etc.)

readability (0–5):
- 5 = easy to scan: short bullets, clear section headers, good spacing
- 3–4 = mostly scannable
- 1–2 = some dense paragraphs or wall-of-text sections
- 0 = completely unreadable

action_verbs (0–3): See rules below.
buzzwords (0–2): See rules below.

MUST-HAVE SECTIONS DETECTION:
- professional_summary: TRUE if "Summary:" label exists OR a 2+ sentence paragraph describes professional background
- contact_details: TRUE if name, email, or phone present
- education: TRUE if any education/degree present
- skills: TRUE if any skills listed anywhere
- work_experience: TRUE if any work experience present
NEVER mark a section false if content is present.

ACTION VERB SCORING (action_verbs):
- Count bullet lines starting with "- [word]" where the first word is a past/present action verb
- Action verbs include: Developed, Built, Designed, Implemented, Created, Engineered, Led, Managed, Optimized, Enhanced, Improved, Streamlined, Refactored, Analyzed, Delivered, Launched, Deployed, Collaborated, Architected, Scaled, Established, Spearheaded, Drove, Executed, Maintained, Automated, Integrated, Migrated, Configured, Reduced, Increased, Generated, Achieved, Exceeded, Produced, Conducted, Provided, Supported, Resolved, Identified, Defined, Planned, Organized, Contributed, Transformed
- 80%+ of bullet lines have action verbs → 3; 60–80% → 2; 40–60% → 1; <40% → 0

BUZZWORD DETECTION (buzzwords):
- ONLY flag words LITERALLY present: passionate, impactful, results-driven, hardworking, team player, self-starter, dynamic, motivated, dedicated, synergy, proactive, detail-oriented, go-getter, enthusiastic, eager
- Score 2 if none found, 1 if 1–2 found, 0 if 3+ found

READABILITY ISSUES: Do NOT flag bullet length. Only flag: dense paragraphs 5+ sentences, no section headers, wall-of-text.

CRITICAL DETECTION RULES — follow these EXACTLY:

MUST-HAVE SECTIONS DETECTION:
- professional_summary: Set to TRUE if the resume text contains "Summary:" label OR any paragraph of 2+ sentences describing the candidate's professional background, even if not labeled. Do NOT set to false just because the summary is short or placed at the top.
- contact_details: Set to TRUE if name, email, or phone is present anywhere.
- education: Set to TRUE if any education/degree section is present.
- skills: Set to TRUE if any skills are listed anywhere.
- work_experience: Set to TRUE if any work experience section is present.
NEVER mark a section false if the corresponding content is present in the resume text.

ACTION VERB SCORING (action_verbs category):
- A bullet point that begins with "- [word]" counts as using an action verb if that first word is a past-tense or present-tense action verb.
- The following words are definitively action verbs: Developed, Built, Designed, Implemented, Created, Engineered, Led, Managed, Directed, Coordinated, Supervised, Mentored, Optimized, Enhanced, Improved, Streamlined, Refactored, Analyzed, Evaluated, Researched, Delivered, Launched, Deployed, Collaborated, Partnered, Facilitated, Architected, Scaled, Established, Spearheaded, Drove, Executed, Maintained, Automated, Integrated, Migrated, Configured, Monitored, Reduced, Increased, Generated, Achieved, Exceeded, Produced, Conducted, Provided, Supported, Assisted, Trained, Resolved, Diagnosed, Identified, Defined, Planned, Organized, Prioritized, Contributed, Leveraged (used as past tense verb), Utilized, Enabled, Ensured, Oversaw, Reviewed, Improved, Transformed.
- Score action_verbs=3 if 80%+ of bullet lines start with an action verb. Score 2 if 60-80%. Score 1 if 40-60%. Score 0 if fewer than 40%.

BUZZWORD DETECTION (buzzwords category):
- ONLY flag words that are LITERALLY present in the resume text from this exact list: passionate, impactful, results-driven, hardworking, team player, self-starter, dynamic, motivated, dedicated, synergy, leverage (noun use), proactive, detail-oriented, go-getter, enthusiastic, eager.
- Words like "effective", "results-focused", "independent", "versatile", "experienced", "solid expertise", "focused on" are NOT buzzwords.
- If none of the banned words appear literally in the text, set detected=[] and assign buzzwords score=2.
- Score buzzwords=2 if no banned words found. Score 1 if 1-2 found. Score 0 if 3+ found.

READABILITY ISSUES (readability_issues array):
- Do NOT flag bullet point LENGTH as a readability issue. Bullet length is not a readability problem.
- Do NOT flag issues like "Long bullet points" or "lengthy bullets" or "bullet points are lengthy".
- Only flag true readability issues: dense paragraphs with 5+ sentences, missing whitespace, no section headers, wall-of-text formatting.
- If no true readability issues exist, return readability_issues=[].

Return ONLY valid JSON (no markdown, no code fences) with this exact structure and field names:
{
  "overall_score": 0-100,
  "issues_count": number (count ONLY high and medium severity AtsIssue items across ALL grammar_readability arrays combined),
  "summary": "2-3 sentence honest assessment of the resume's strengths and most critical weaknesses, referencing the actual content",
  "category_scores": {
    "resume_structure": 0-20,
    "formatting_compatibility": 0-15,
    "content_quality": 0-15,
    "grammar_spelling": 0-10,
    "work_experience": 0-15,
    "achievements_metrics": 0-10,
    "skills_section": 0-5,
    "readability": 0-5,
    "action_verbs": 0-3,
    "buzzwords": 0-2
  },
  "must_have_sections": {
    "contact_details": true,
    "professional_summary": true,
    "education": true,
    "skills": true,
    "work_experience": true
  },
  "grammar_readability": {
    "spelling_issues": AtsIssue[],
    "grammar_issues": AtsIssue[],
    "passive_voice": AtsIssue[],
    "bullet_point_issues": AtsIssue[],
    "readability_issues": AtsIssue[]
  },
  "recruiter_check": {
    "phone_present": true,
    "email_present": true,
    "linkedin_present": true (set to true ONLY if a LinkedIn URL is visibly present in the resume text),
    "address_present": true,
    "headline_present": true,
    "notes": ["string"]
  },
  "important_content": {
    "headline_feedback": "string",
    "summary_feedback": "string",
    "experience_feedback": "string"
  },
  "buzzwords": {
    "detected": ["string"],
    "explanation": "string"
  },
  "personal_pronouns": {
    "detected": ["string"],
    "explanation": "string"
  },
  "best_practices": {
    "experience_order_ok": true,
    "keyword_balance": "string",
    "ats_readability": "string"
  }
}

Where AtsIssue is:
{
  "label": "short title",
  "explanation": "what is wrong",
  "suggestion": "how to fix",
  "severity": "low" | "medium" | "high"
}

Critical rules:
- Do NOT invent experiences or education that are not in the resume.
- Focus strictly on general recruiter readiness and formatting.
- Be objective with math: ensure category_scores add up accurately to the overall_score.
- NEVER assign an overall_score above 75 if ANY must_have_sections field is false.
- The 'summary' must be specific and honest — do not give generic praise like "great resume" without specific evidence.`;

      const userPrompt = `RESUME TEXT:\n${resumeText}`;

      const apiParams: any = {
        model: this.model,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
      };

      // Use max_completion_tokens (supported by all current OpenAI models)
      // Reasoning models (o1, o3, o4-mini, etc.) and the GPT-5 family
      // (gpt-5, gpt-5-mini, gpt-5-nano, ...) only support temperature=1 (default).
      const modelLower = (this.model || '').toLowerCase();
      const isFixedTemperatureModel =
        /^o\d/i.test(this.model) || modelLower.startsWith('gpt-5');
      if (!isFixedTemperatureModel) {
        apiParams.temperature = 0;
      }
      apiParams.max_completion_tokens = 3000;

      const completion = await Promise.race([
        this.openai.chat.completions.create(apiParams),
        new Promise<never>((_, reject) =>
          setTimeout(
            () => reject(new Error('AI generation timeout (90s)')),
            90000,
          ),
        ),
      ]);

      let responseText = completion.choices[0]?.message?.content?.trim();
      if (!responseText) {
        this.logger.warn(
          `AI Empty Response Raw Payload: ${JSON.stringify(completion, null, 2)}`,
        );
        throw new Error('AI returned empty response');
      }

      this.logger.debug(
        `[ATS] Raw AI response (first 800): ${responseText.slice(0, 800)}`,
      );

      responseText = responseText
        .replace(/^```(?:json)?\s*/i, '')
        .replace(/\s*```$/i, '');

      let parsed: AtsAnalysisResult;
      try {
        parsed = JSON.parse(responseText);
      } catch (err) {
        this.logger.error(
          `Failed to parse ATS JSON response: ${responseText.substring(0, 200)}`,
        );
        throw new Error('AI returned invalid JSON for ATS analysis');
      }

      if (typeof parsed.overall_score !== 'number') {
        throw new Error('AI ATS response missing overall_score');
      }

      this.logger.log(
        `[ATS] AI raw scores — overall=${parsed.overall_score} ` +
          `structure=${parsed.category_scores?.resume_structure} ` +
          `exp=${parsed.category_scores?.work_experience} ` +
          `achievements=${parsed.category_scores?.achievements_metrics} ` +
          `skills=${parsed.category_scores?.skills_section}`,
      );

      const normalized = this.normalizeAtsReport(parsed);
      return this.postProcessAtsReport(normalized, resumeText);
    } catch (error) {
      this.logger.error(`ATS analysis failed: ${error.message}`);
      throw new InternalServerErrorException(
        'AI service failed to analyze resume for ATS',
      );
    }
  }

  /**
   * Deterministic post-processing of ATS report to fix known AI false positives.
   *
   * The AI prompt already instructs the model to avoid these errors, but AI output
   * is non-deterministic. This layer enforces correctness with rules that can be
   * verified directly against the resume text, making results reproducible.
   */
  private postProcessAtsReport(
    report: AtsAnalysisResult,
    resumeText: string,
  ): AtsAnalysisResult {
    const lowerText = resumeText.toLowerCase();

    // 1. Deterministically verify professional summary presence.
    // The buildResumeText method adds "Summary: ..." when resume.about is set,
    // so its presence in the text is a guaranteed signal.
    if (
      resumeText.includes('Summary:') ||
      lowerText.includes('professional summary') ||
      lowerText.includes('career summary')
    ) {
      if (report.must_have_sections) {
        report.must_have_sections.professional_summary = true;
      }
      // Ensure structure score isn't penalised for a present summary
      if (
        report.category_scores &&
        report.category_scores.resume_structure < 16
      ) {
        // Only nudge if the AI gave a low score due to false summary-missing assumption
        const inferredPenalty = !report.must_have_sections?.professional_summary
          ? 4
          : 0;
        if (inferredPenalty > 0) {
          report.category_scores.resume_structure = Math.min(
            20,
            report.category_scores.resume_structure + inferredPenalty,
          );
        }
      }
    }

    // 2. Remove bullet-length readability issues — the AI optimizer already
    // enforces ≤25 words per bullet. These are always false positives.
    if (report.grammar_readability?.readability_issues) {
      report.grammar_readability.readability_issues =
        report.grammar_readability.readability_issues.filter((issue) => {
          const label = (issue?.label || '').toLowerCase();
          const explanation = (issue?.explanation || '').toLowerCase();
          const isBulletLengthIssue =
            (label.includes('bullet') &&
              (label.includes('long') ||
                label.includes('length') ||
                label.includes('lengt'))) ||
            (explanation.includes('bullet') &&
              (explanation.includes('lengthy') ||
                explanation.includes('too long') ||
                explanation.includes('hinder'))) ||
            label === 'long bullet points' ||
            label === 'long bullets';
          return !isBulletLengthIssue;
        });
    }

    // 3. Deterministically re-validate buzzwords — only flag words that are
    // LITERALLY present in the resume text from the banned list.
    const BANNED_BUZZWORDS = [
      'passionate',
      'impactful',
      'results-driven',
      'hardworking',
      'team player',
      'self-starter',
      'dynamic',
      'motivated',
      'dedicated',
      'synergy',
      'proactive',
      'detail-oriented',
      'go-getter',
      'enthusiastic',
      'eager',
      'leverage',
    ];
    const foundBuzzwords = BANNED_BUZZWORDS.filter((bw) =>
      lowerText.includes(bw),
    );

    if (report.buzzwords) {
      report.buzzwords.detected = foundBuzzwords;
      if (foundBuzzwords.length === 0) {
        report.buzzwords.explanation =
          'No banned buzzwords detected. Excellent use of specific, measurable language.';
      }
    }
    // Overwrite the AI's buzzword score with the deterministic result
    if (report.category_scores) {
      if (foundBuzzwords.length === 0) {
        report.category_scores.buzzwords = 2;
      } else if (foundBuzzwords.length <= 2) {
        report.category_scores.buzzwords = 1;
      } else {
        report.category_scores.buzzwords = 0;
      }
    }

    // 4. Deterministically score achievements_metrics by counting real numbers/metrics.
    // This prevents the AI from giving 9/10 to a resume with zero quantified results.
    {
      const METRIC_PATTERN =
        /\b(\d+(?:\.\d+)?\s*(?:%|percent|x|k\b|m\b|b\b|\+|million|billion|thousand|users|clients|engineers|employees|developers|hours|days|weeks|months|years|features|tickets|prs|repos|services|microservices|endpoints|queries|requests|ms\b|seconds|minutes))|\$\s*\d[\d,]*(?:\.\d+)?\s*(?:k|m|b)?\b/gi;
      // Exclude bare 4-digit years and single/double-digit page numbers
      const YEAR_PATTERN = /^(?:19|20)\d{2}$|^\d{1,2}$/;
      const rawMatches = resumeText.match(METRIC_PATTERN) || [];
      const realMetrics = rawMatches.filter(
        (m) => !YEAR_PATTERN.test(m.trim()),
      );

      let achievementsScore: number;
      if (realMetrics.length === 0) achievementsScore = 1;
      else if (realMetrics.length <= 2) achievementsScore = 3;
      else if (realMetrics.length <= 4) achievementsScore = 5;
      else if (realMetrics.length <= 7) achievementsScore = 7;
      else achievementsScore = 9;

      this.logger.log(
        `[ATS] Deterministic achievements check: found ${realMetrics.length} metric(s) [${realMetrics.slice(0, 6).join(', ')}] → score=${achievementsScore}/10 (AI had ${report.category_scores.achievements_metrics}/10)`,
      );
      report.category_scores.achievements_metrics = achievementsScore;
    }

    // 4b. Deterministically score skills_section by counting skills in the resume text.
    {
      // Look for a Skills: line (structured) or comma-separated list near a "Skills" heading
      const skillsMatch = resumeText.match(
        /Skills?:([^\n]+(?:\n {2}[^\n]+)*)/i,
      );
      let skillCount = 0;
      let hasCategories = false;

      if (skillsMatch) {
        const skillsBlock = skillsMatch[0];
        // Count skills — split by comma or semicolon or pipe
        skillCount = skillsBlock
          .split(/[,;|]|\n {2}/)
          .map((s) => s.replace(/^Skills?:\s*/i, '').trim())
          .filter((s) => s.length > 1 && s.length < 60).length;
        // Check for named categories (lines like "  Frontend: React, ...")
        hasCategories = /^\s+[A-Za-z &]+:\s+/m.test(skillsBlock);
      }

      let skillsScore: number;
      if (skillCount === 0) skillsScore = 0;
      else if (skillCount <= 4) skillsScore = 1;
      else if (skillCount <= 9) skillsScore = 2;
      else if (skillCount <= 14) skillsScore = hasCategories ? 4 : 3;
      else skillsScore = hasCategories ? 5 : 4;

      this.logger.log(
        `[ATS] Deterministic skills check: ${skillCount} skills found, hasCategories=${hasCategories} → score=${skillsScore}/5 (AI had ${report.category_scores.skills_section}/5)`,
      );
      report.category_scores.skills_section = skillsScore;
    }

    // 4c. Deterministically cap work_experience based on bullet count.
    {
      const bulletLines = resumeText
        .split('\n')
        .filter((l) => l.trim().startsWith('- ') && l.trim().length > 4);
      const expSectionMatch = resumeText.match(
        /Experience:[\s\S]*?(?=\n[A-Z][a-z]+:|$)/i,
      );
      const expBullets = expSectionMatch
        ? (expSectionMatch[0].match(/^\s*- /gm) || []).length
        : bulletLines.length;

      const hasExpSection = /Experience:/i.test(resumeText);
      let expCap: number;
      if (!hasExpSection) expCap = 0;
      else if (expBullets === 0) expCap = 4;
      else if (expBullets <= 3) expCap = 8;
      else if (expBullets <= 7) expCap = 11;
      else expCap = 15;

      if (report.category_scores.work_experience > expCap) {
        this.logger.log(
          `[ATS] Capping work_experience from ${report.category_scores.work_experience} to ${expCap} (found ${expBullets} experience bullets)`,
        );
        report.category_scores.work_experience = expCap;
      } else {
        this.logger.log(
          `[ATS] work_experience score ${report.category_scores.work_experience}/15 ok (${expBullets} bullets, cap=${expCap})`,
        );
      }
    }

    // 4d. Deterministically score action verbs from bullet lines in the resume text.
    // The sanitizeDesc method converts bullet chars to "- ", so all bullet lines
    // appear as lines starting with "- " in the ATS text.
    const ACTION_VERBS = new Set([
      'developed',
      'built',
      'designed',
      'implemented',
      'created',
      'engineered',
      'led',
      'managed',
      'directed',
      'coordinated',
      'supervised',
      'mentored',
      'optimized',
      'enhanced',
      'improved',
      'streamlined',
      'refactored',
      'analyzed',
      'evaluated',
      'researched',
      'assessed',
      'diagnosed',
      'delivered',
      'launched',
      'deployed',
      'released',
      'shipped',
      'executed',
      'collaborated',
      'partnered',
      'facilitated',
      'contributed',
      'supported',
      'architected',
      'scaled',
      'established',
      'spearheaded',
      'drove',
      'maintained',
      'automated',
      'integrated',
      'migrated',
      'configured',
      'monitored',
      'reduced',
      'increased',
      'generated',
      'achieved',
      'exceeded',
      'produced',
      'conducted',
      'provided',
      'assisted',
      'trained',
      'resolved',
      'identified',
      'defined',
      'planned',
      'organized',
      'prioritized',
      'transformed',
      'oversaw',
      'reviewed',
      'enabled',
      'ensured',
      'onboarded',
      'troubleshot',
      'measured',
      'tracked',
      'owned',
      'built',
      'coded',
      'programmed',
      'tested',
      'validated',
      'verified',
      'prototyped',
      'iterated',
      'shipped',
      'documented',
      'presented',
      'negotiated',
      'influenced',
      'advised',
      'guided',
      'recruited',
      'hired',
      'evaluated',
      'screened',
      'communicated',
      'reported',
      'updated',
      'revamped',
      'rearchitected',
      'rewrote',
      'fixed',
      'patched',
      'expanded',
      'grew',
      'maximized',
      'amplified',
      'extended',
    ]);

    const bulletLines = resumeText
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => {
        if (!l.startsWith('- ') || l.length <= 3) return false;
        const wordCount = l.split(/\s+/).length;
        // Exclude experience/education header lines like "- Senior Engineer at Google"
        // and "- Bachelor of Science at MIT" — they start with "- " but first word is
        // a role/degree, not an action verb, and always contain " at ".
        if (wordCount <= 8 && l.toLowerCase().includes(' at ')) return false;
        // Exclude short project/cert title lines (no verb, ≤ 4 words total)
        if (wordCount <= 4) return false;
        return true;
      });

    if (bulletLines.length >= 3) {
      const linesWithVerbs = bulletLines.filter((line) => {
        const firstWord = line
          .replace(/^-\s*/, '')
          .split(' ')[0]
          .toLowerCase()
          .replace(/[^a-z]/g, '');
        return ACTION_VERBS.has(firstWord);
      });
      const verbRate = linesWithVerbs.length / bulletLines.length;

      if (report.category_scores) {
        if (verbRate >= 0.8) {
          report.category_scores.action_verbs = 3;
        } else if (verbRate >= 0.6) {
          report.category_scores.action_verbs = 2;
        } else if (verbRate >= 0.4) {
          report.category_scores.action_verbs = 1;
        } else {
          report.category_scores.action_verbs = 0;
        }
        this.logger.log(
          `Action verb check: ${linesWithVerbs.length}/${bulletLines.length} bullets have action verbs (${Math.round(verbRate * 100)}%) → score=${report.category_scores.action_verbs}/3`,
        );
      }
    }

    // 5. Recalculate overall score from the corrected category scores.
    if (report.category_scores) {
      const total = Object.values(report.category_scores).reduce(
        (sum: number, v) => sum + (Number(v) || 0),
        0,
      );
      report.overall_score = this.clampScore(total, 0, 100);
    }

    // 6. Re-apply the must_have_sections cap (max 75 if any section missing).
    if (
      report.must_have_sections &&
      Object.values(report.must_have_sections).some((v) => v === false)
    ) {
      report.overall_score = Math.min(report.overall_score, 75);
    }

    // 7. Recount issues after removing false positives.
    const grammar = report.grammar_readability;
    if (grammar) {
      report.issues_count =
        this.countIssues(grammar.spelling_issues) +
        this.countIssues(grammar.grammar_issues) +
        this.countIssues(grammar.passive_voice) +
        this.countIssues(grammar.bullet_point_issues) +
        this.countIssues(grammar.readability_issues);
    }

    return report;
  }
}
