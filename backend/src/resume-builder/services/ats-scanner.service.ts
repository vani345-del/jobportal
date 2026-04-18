import { Injectable, Logger, InternalServerErrorException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import OpenAI from 'openai';

import { Resume } from '../../profile/entities/resume.entity';
import { ResumeBuilderService } from './resume-builder.service';
import { AtsAnalyzeDto } from '../dto/ats-analyze.dto';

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
    async analyzeResume(userId: number, resumeId: number): Promise<{ resume: Resume; report: AtsAnalysisResult; }> {
        this.logger.log(`Starting ATS analysis for resume ${resumeId} (user ${userId})`);

        const resume = await this.resumeBuilderService.getResumeById(userId, resumeId);

        // Build a plain-text representation of the resume for analysis.
        const resumeText = this.buildResumeText(resume);

        const report = await this.callOpenAI(resumeText);

        // Persist ATS metadata explicitly without triggering the @UpdateDateColumn 
        // on the resume entity, so it doesn't bump the "Last edited" timestamp.
        const atsScore = report.overall_score;
        const atsReportStr = JSON.stringify(report);
        const atsScannedOn = new Date();

        await this.resumeRepository.update(resume.id, {
            ats_score: atsScore,
            ats_report: atsReportStr,
            ats_last_scanned_on: atsScannedOn,
        });

        // Patch the returned object for the frontend so it immediately has the data
        resume.ats_score = atsScore;
        resume.ats_report = atsReportStr;
        resume.ats_last_scanned_on = atsScannedOn;

        this.logger.log(`ATS analysis stored for resume ${resume.id} with score ${atsScore}`);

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
            // Clean up excessive whitespace just in case it's an old un-sanitized resume
            const cleanText = resume.parsed_text.replace(/[ \t]+/g, ' ').replace(/[\r\n]+/g, '\n').trim();
            parts.push(cleanText.slice(0, 6000));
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

    private async callOpenAI(resumeText: string): Promise<AtsAnalysisResult> {
        try {
            this.logger.log('Calling OpenAI for General ATS analysis');

            const systemPrompt = `You are an expert ATS (Applicant Tracking System) resume evaluator.
You NEVER rewrite or edit the resume. You only ANALYZE it.

A candidate has provided their resume. Your goal is to generate an overall "Resume Index Score" between 0 and 100.
The score MUST be calculated EXACTLY based on these 10 categories and weights:
1. Resume Structure -> 20% (Contains Contact Info, Summary, Skills, Work Experience, Education)
2. Formatting & ATS Compatibility -> 15% (No tables, standard headings, clear hierarchy)
3. Content Quality -> 15% (Concise, professional tone, no long paragraphs)
4. Grammar & Spelling -> 10% (No typos, good grammar, proper punctuation)
5. Work Experience Quality -> 15% (Job title, company, dates, bullet points)
6. Achievements & Metrics -> 10% (Quantifiable results, numbers, percentages)
7. Skills Section -> 5% (Dedicated section with technical/soft skills)
8. Readability -> 5% (Scannable in 6-8 seconds)
9. Action Verbs -> 3% (Bullet points start with strong action verbs)
10. Buzzword Detection -> 2% (Avoid vague buzzwords like "hardworking", "team player")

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

            if (this.model.includes('gpt-5-nano') || this.model.includes('o1') || this.model.includes('o3')) {
                apiParams.max_completion_tokens = 16000;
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
                this.logger.warn(`AI Empty Response Raw Payload: ${JSON.stringify(completion, null, 2)}`);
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
