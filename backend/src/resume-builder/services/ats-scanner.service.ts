import { Injectable, Logger, InternalServerErrorException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import OpenAI from 'openai';

import { Resume } from '../../profile/entities/resume.entity';
import { ResumeBuilderService } from './resume-builder.service';
import { AtsAnalyzeDto } from '../dto/ats-analyze.dto';

interface AtsCategoryScores {
    content_quality: number;
    section_structure: number;
    ats_compatibility: number;
    job_alignment: number;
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
        linkedin_valid: boolean;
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
     * (score + JSON report) on the resume record.
     */
    async analyzeResume(userId: number, dto: AtsAnalyzeDto): Promise<{ resume: Resume; report: AtsAnalysisResult; }> {
        this.logger.log(`Starting ATS analysis for resume ${dto.resume_id} (user ${userId})`);

        const resume = await this.resumeBuilderService.getResumeById(userId, dto.resume_id);

        // Build a plain-text representation of the resume for analysis.
        const resumeText = this.buildResumeText(resume);

        const report = await this.callOpenAI(resumeText, dto.job_title, dto.job_description);

        // Persist ATS metadata on the resume entity (but not altering content).
        resume.ats_score = report.overall_score;
        resume.ats_report = JSON.stringify(report);
        resume.ats_last_scanned_on = new Date();

        await this.resumeRepository.save(resume);

        this.logger.log(`ATS analysis stored for resume ${resume.id} with score ${report.overall_score}`);

        return { resume, report };
    }

    /**
     * List all resumes for a user that have ATS analysis data.
     */
    async getUserAtsSummaries(userId: number): Promise<Array<{ resume: Resume; report: AtsAnalysisResult }>> {
        const resumes = await this.resumeRepository.find({
            where: { user_id: userId },
            order: { updated_on: 'DESC' },
        });

        const results: Array<{ resume: Resume; report: AtsAnalysisResult }> = [];

        for (const resume of resumes) {
            if (resume.ats_score != null && resume.ats_report) {
                try {
                    const report: AtsAnalysisResult = JSON.parse(resume.ats_report);
                    results.push({ resume, report });
                } catch (err) {
                    this.logger.warn(`Failed to parse ats_report for resume ${resume.id}: ${err.message}`);
                }
            }
        }

        return results;
    }

    /**
     * Get a single ATS report for a resume, ensuring it belongs to the user.
     */
    async getReportForResume(userId: number, resumeId: number): Promise<{ resume: Resume; report: AtsAnalysisResult }> {
        const resume = await this.resumeBuilderService.getResumeById(userId, resumeId);

        if (!resume.ats_report) {
            throw new InternalServerErrorException('No ATS report found for this resume. Please run a scan first.');
        }

        let report: AtsAnalysisResult;
        try {
            report = JSON.parse(resume.ats_report);
        } catch (err) {
            this.logger.error(`Failed to parse ats_report for resume ${resume.id}: ${err.message}`);
            throw new InternalServerErrorException('Stored ATS report is corrupted. Please run a new scan.');
        }

        return { resume, report };
    }

    private buildResumeText(resume: Resume): string {
        const parts: string[] = [];

        if (resume.headline) parts.push(`Headline: ${resume.headline}`);
        if (resume.about) parts.push(`Summary: ${resume.about}`);

        if (resume.parsed_text) {
            // For uploaded resumes, parsed_text already contains a flattened version.
            parts.push('Parsed Resume Text:');
            parts.push(resume.parsed_text.slice(0, 6000));
        } else {
            if (resume.experiences && resume.experiences.length > 0) {
                parts.push('Experience:');
                for (const exp of resume.experiences) {
                    const role = (exp as any).job_role?.name || (exp as any).job_title || '';
                    const company = (exp as any).company_name || '';
                    const desc = exp.description || '';
                    parts.push(`- ${role} at ${company}`.trim());
                    if (desc) parts.push(`  ${desc}`);
                }
            }

            if (resume.educations && resume.educations.length > 0) {
                parts.push('Education:');
                for (const edu of resume.educations) {
                    const degree = edu.degree || '';
                    const school = edu.school_name || '';
                    parts.push(`- ${degree} at ${school}`.trim());
                }
            }

            if (resume.profile_skills && resume.profile_skills.length > 0) {
                const skills = resume.profile_skills
                    .map((ps) => ps.skill?.name)
                    .filter(Boolean)
                    .join(', ');
                if (skills) {
                    parts.push(`Skills: ${skills}`);
                }
            }
        }

        return parts.join('\n');
    }

    private async callOpenAI(resumeText: string, jobTitle: string, jobDescription: string): Promise<AtsAnalysisResult> {
        try {
            this.logger.log('Calling OpenAI for ATS analysis');

            const systemPrompt = `You are an expert ATS (Applicant Tracking System) resume evaluator.
You NEVER rewrite or edit the resume. You only ANALYZE it.

Given a resume and a target job description, you must evaluate:
- Overall ATS readiness
- Category scores
- Presence of must-have sections
- Grammar & readability issues
- Recruiter expectations
- Important content quality
- Buzzwords & personal pronouns
- Best-practice alignment

Return ONLY valid JSON (no markdown, no code fences) with this exact structure and field names:
{
  "overall_score": 0-100,
  "issues_count": number,
  "summary": "short overall assessment",
  "category_scores": {
    "content_quality": 0-100,
    "section_structure": 0-100,
    "ats_compatibility": 0-100,
    "job_alignment": 0-100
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
    "linkedin_valid": true,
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
- Focus on analysis and concrete suggestions, not rewriting full sections.
- Be strict but fair: scores should roughly match professional ATS expectations.`;

            const userPrompt = `TARGET JOB TITLE: ${jobTitle}\n\nJOB DESCRIPTION:\n${jobDescription}\n\nRESUME TEXT:\n${resumeText}`;

            const apiParams: any = {
                model: this.model,
                messages: [
                    { role: 'system', content: systemPrompt },
                    { role: 'user', content: userPrompt },
                ],
            };

            if (this.model.includes('gpt-5-nano') || this.model.includes('o1') || this.model.includes('o3')) {
                apiParams.max_completion_tokens = 6000;
            } else {
                apiParams.temperature = 0.2;
                apiParams.max_tokens = 3000;
            }

            const completion = await Promise.race([
                this.openai.chat.completions.create(apiParams),
                new Promise<never>((_, reject) =>
                    setTimeout(() => reject(new Error('AI generation timeout (90s)')), 90000),
                ),
            ]);

            let responseText = completion.choices[0]?.message?.content?.trim();
            if (!responseText) {
                throw new Error('AI returned empty response');
            }

            responseText = responseText.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '');

            let parsed: AtsAnalysisResult;
            try {
                parsed = JSON.parse(responseText);
            } catch (err) {
                this.logger.error(`Failed to parse ATS JSON response: ${responseText.substring(0, 200)}`);
                throw new Error('AI returned invalid JSON for ATS analysis');
            }

            if (typeof parsed.overall_score !== 'number') {
                throw new Error('AI ATS response missing overall_score');
            }

            return parsed;
        } catch (error) {
            this.logger.error(`ATS analysis failed: ${error.message}`);
            throw new InternalServerErrorException('AI service failed to analyze resume for ATS');
        }
    }
}
