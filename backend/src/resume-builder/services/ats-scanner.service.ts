import {
  Injectable,
  Logger,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import OpenAI, { toFile } from 'openai';

import { Resume } from '../../profile/entities/resume.entity';
import { AtsRun } from '../../profile/entities/ats-run.entity';
import { ResumeBuilderService } from './resume-builder.service';
import { AtsAnalyzeDto } from '../dto/ats-analyze.dto';
import { EmailNotificationService } from '../../email/email-notification.service';
import { EmailCustomTags } from '../../email/email-custom-tags';
import { OpenAIAssistantService } from './openai-assistant.service';

export interface AtsIssue {
  title: string;
  category: string;
  severity: 'low' | 'medium' | 'high';
  impact_score: number;
  description: string;
  recommendation: string;
}

export interface AtsAnalysisResult {
  overall_score: number;
  overall_score_calculation: string;
  issues_count: number;
  ats_readiness: {
    level: string;
    description: string;
  };
  ats_parseability: {
    score: number;
    confidence: number;
    sections_detected: string[];
    risks: string[];
    summary: string;
  };
  potential_score: {
    current: number;
    possible: number;
    improvement_points: number;
  };
  top_improvements: Array<{
    title: string;
    current_issue: string;
    expected_gain: number;
    priority: string;
  }>;
  score_breakdown: {
    resume_structure: any;
    ats_compatibility: any;
    content_quality: any;
    grammar_spelling: any;
    work_experience: any;
    achievements_metrics: any;
    skills_section: any;
    readability: any;
    action_verbs: any;
    buzzwords: any;
  };
  resume_strengths: Array<{ title: string; description: string }>;
  must_have_sections: { score: number; max: number; items: string[] };
  recruiter_check: { score: number; max: number; items: string[] };
  achievements_analysis: any;
  action_verbs_analysis: any;
  buzzwords_analysis: any;
  issues: AtsIssue[];
  executive_summary: { headline: string; summary: string };
}



@Injectable()
export class AtsScannerService {
  private readonly logger = new Logger(AtsScannerService.name);
  private readonly openai: OpenAI;
  private readonly model: string;

  constructor(
    private readonly resumeBuilderService: ResumeBuilderService,
    private readonly configService: ConfigService,
    private readonly openaiAssistantService: OpenAIAssistantService,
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

    const report = await this.callOpenAI(resumeText, resume);

    this.logger.log(
      `[ATS] Final scores — overall=${report.overall_score} ` +
        `structure=${report.score_breakdown?.resume_structure?.score}/20 ` +
        `formatting=${report.score_breakdown?.ats_compatibility?.score}/15 ` +
        `content=${report.score_breakdown?.content_quality?.score}/15 ` +
        `grammar=${report.score_breakdown?.grammar_spelling?.score}/10 ` +
        `exp=${report.score_breakdown?.work_experience?.score}/15 ` +
        `achievements=${report.score_breakdown?.achievements_metrics?.score}/10 ` +
        `skills=${report.score_breakdown?.skills_section?.score}/5 ` +
        `readability=${report.score_breakdown?.readability?.score}/5 ` +
        `verbs=${report.score_breakdown?.action_verbs?.score}/3 ` +
        `buzzwords=${report.score_breakdown?.buzzwords?.score}/2`,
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

  private async callOpenAI(resumeText: string, resume: Resume): Promise<AtsAnalysisResult> {
    try {
      this.logger.log(`[ATS] Calling OpenAI Assistants API — resume text ${resumeText.length} chars`);
      
      const promptText = `You are CareerPanda ATS Engine.

Check the images and pdf of this resume. Analyze the uploaded resume PDF directly.
If no image or PDF is attached, analyze the text provided below.

Evaluate both:
* Resume content quality
* ATS compatibility
* Resume structure
* Recruiter readiness
* ATS parseability

IMPORTANT:
This is NOT a job matching system.
Do NOT calculate:
* Job Match Score
* Resume Match Score
* Keyword Match Against Job Description
* Role Fit Score

The resume is analyzed independently.

Return ONLY valid JSON.
The JSON must be designed to power a modern ATS dashboard.

Return this exact structure:
{
"overall_score": 0,
"overall_score_calculation": "",
"ats_readiness": {
"level": "Poor | Fair | Good | Strong | Excellent",
"description": ""
},

"ats_parseability": {
"score": 0,
"confidence": 0,
"sections_detected": [],
"risks": [],
"summary": ""
},

"potential_score": {
"current": 0,
"possible": 0,
"improvement_points": 0
},

"top_improvements": [
{
"title": "",
"current_issue": "",
"expected_gain": 0,
"priority": "high"
}
],

"score_breakdown": {
"resume_structure": {
"score": 0,
"max": 20,
"status": "",
"summary": ""
},

"ats_compatibility": {
  "score": 0,
  "max": 15,
  "status": "",
  "summary": ""
},

"content_quality": {
  "score": 0,
  "max": 15,
  "status": "",
  "summary": ""
},

"grammar_spelling": {
  "score": 0,
  "max": 10,
  "status": "",
  "summary": ""
},

"work_experience": {
  "score": 0,
  "max": 15,
  "status": "",
  "summary": ""
},

"achievements_metrics": {
  "score": 0,
  "max": 10,
  "status": "",
  "summary": ""
},

"skills_section": {
  "score": 0,
  "max": 5,
  "status": "",
  "summary": ""
},

"readability": {
  "score": 0,
  "max": 5,
  "status": "",
  "summary": ""
},

"action_verbs": {
  "score": 0,
  "max": 3,
  "status": "",
  "summary": ""
},

"buzzwords": {
  "score": 0,
  "max": 2,
  "status": "",
  "summary": ""
}
},

"resume_strengths": [
{
"title": "",
"description": ""
}
],

"must_have_sections": {
"score": 0,
"max": 20,
"items": []
},

"recruiter_check": {
"score": 0,
"max": 10,
"items": []
},

"achievements_analysis": {
"metrics_detected": 0,
"recommended_minimum": 5,
"examples": [
{
"current": "",
"improved": ""
}
]
},

"action_verbs_analysis": {
"weak_verbs": [
{
"phrase": "",
"replacements": []
}
]
},

"buzzwords_analysis": {
"detected": [],
"recommended_replacements": [
{
"buzzword": "",
"replacement": ""
}
]
},

"issues": [
{
"title": "",
"category": "",
"severity": "low | medium | high",
"impact_score": 0,
"description": "",
"recommendation": ""
}
],

"executive_summary": {
"headline": "",
"summary": ""
}
}

SCORING RULES:

1. overall_score must equal the sum of all category scores. Show your math in the overall_score_calculation field (e.g. "score1 + score2 + ... = total").
2. potential_score.possible must be realistic.
3. top_improvements must be sorted by score impact.
4. recommendations must be actionable and specific.
5. ats_parseability.confidence must reflect how reliably an ATS can extract the resume.
6. strengths must contain actual positives found in the resume.
7. Never invent resume content.
8. Return JSON only.

RESUME TEXT FOR FALLBACK/REFERENCE:
${resumeText}`;

      let parsed: AtsAnalysisResult;
      try {
        parsed = await this.openaiAssistantService.runAssistantTask(
          'Visual ATS Tester',
          'You are an AI assistant that analyzes documents. Please answer the user\'s questions about the document structure and layout based on what you can detect.',
          promptText,
          resume.pdf_path,
          0,
        );
      } catch (err) {
        this.logger.error(`Failed to parse ATS JSON response: ${err}`);
        throw new Error('AI returned invalid JSON for ATS analysis');
      }



      if (typeof parsed.overall_score !== 'number') {
        throw new Error('AI ATS response missing overall_score');
      }
      
      parsed.issues_count = Array.isArray(parsed.issues) ? parsed.issues.length : 0;

      return parsed;
    } catch (error: any) {
      this.logger.error(`ATS analysis failed: ${error.message}`);
      throw new InternalServerErrorException('AI service failed to analyze resume for ATS');
    }
  }

}
