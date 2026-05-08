import { Injectable, Logger, InternalServerErrorException, NotFoundException } from '@nestjs/common';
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
    async analyzeResume(userId: number, resumeId: number): Promise<{ resume: Resume; report: AtsAnalysisResult; atsRun: AtsRun; }> {
        this.logger.log(`Starting ATS analysis for resume ${resumeId} (user ${userId})`);

        const resume = await this.resumeBuilderService.getResumeById(userId, resumeId);

        // Build a plain-text representation of the resume for analysis.
        const resumeText = this.buildResumeText(resume);

        const report = await this.callOpenAI(resumeText);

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

        this.logger.log(`ATS analysis stored in ats_runs table for resume ${resume.id} with score ${report.overall_score}`);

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
    async getUserAtsSummaries(userId: number): Promise<Array<{ resume: Resume; report: AtsAnalysisResult }>> {
        const atsRuns = await this.atsRunRepository.find({
            where: { user_id: userId },
            relations: ['resume'],
            order: { created_on: 'DESC' },
        });

        const results: Array<{ resume: Resume; report: AtsAnalysisResult }> = [];
        const seenResumeIds = new Set<number>();

        for (const atsRun of atsRuns) {
            // Handle deleted resumes (resume_id is NULL)
            if (!atsRun.resume) {
                this.logger.warn(`AtsRun ${atsRun.id} has no associated resume (deleted)`);
                continue;
            }

            const resumeId = Number(atsRun.resume.id);
            if (seenResumeIds.has(resumeId)) {
                continue;
            }
            seenResumeIds.add(resumeId);

            // Populate resume object with ATS data from atsRun
            atsRun.resume.ats_score = atsRun.score;
            atsRun.resume.ats_report = JSON.stringify(atsRun.result_json);
            atsRun.resume.ats_last_scanned_on = atsRun.created_on;

            results.push({ 
                resume: atsRun.resume, 
                report: atsRun.result_json 
            });
        }

        return results;
    }

    /**
     * Get a single ATS report for a resume, ensuring it belongs to the user.
     * Reads from cp.ats_runs table (PRIMARY storage).
     */
    async getReportForResume(userId: number, resumeId: number): Promise<{ resume: Resume; report: AtsAnalysisResult }> {
        const resume = await this.resumeBuilderService.getResumeById(userId, resumeId);

        const latestAtsRun = await this.atsRunRepository.findOne({
            where: { resume_id: resumeId, user_id: userId },
            order: { created_on: 'DESC' },
        });

        if (!latestAtsRun) {
            throw new InternalServerErrorException('No ATS report found for this resume. Please run a scan first.');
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
        const resume = await this.resumeBuilderService.getResumeById(userId, resumeId);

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

    async getHistoryForResume(userId: number, resumeId: number): Promise<AtsRun[]> {
        await this.resumeBuilderService.getResumeById(userId, resumeId);

        return this.atsRunRepository.find({
            where: { user_id: userId, resume_id: resumeId },
            order: { created_on: 'DESC' },
        });
    }

    private buildResumeText(resume: Resume): string {
        const parts: string[] = [];

        if (resume.headline) parts.push(`Headline: ${resume.headline}`);
        if (resume.about) parts.push(`Summary: ${resume.about}`);

        // Include contact details (per-resume overrides take precedence)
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

        if (firstName || lastName) contactParts.push(`Name: ${[firstName, lastName].filter(Boolean).join(' ').trim()}`);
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

        const shouldUseParsedText = Boolean(resume.parsed_text) && (resume.is_manual || resume.resume_origin === 'user_upload');

        // Normalize garbled/unicode bullet characters to plain dash for ATS text
        const sanitizeDesc = (d: string): string =>
            d.replace(/â€¢\s*/g, '- ').replace(/•\s*/g, '- ').trim();

        if (shouldUseParsedText) {
            // For uploaded resumes, parsed_text already contains a flattened version.
            parts.push('Parsed Resume Text:');
            // Clean up excessive whitespace and garbled bullet chars
            const cleanText = sanitizeDesc(
                resume.parsed_text.replace(/[ \t]+/g, ' ').replace(/[\r\n]+/g, '\n').trim()
            );
            parts.push(cleanText.slice(0, 6000));
        } else {
            if (resume.experiences && resume.experiences.length > 0) {
                parts.push('Experience:');
                for (const exp of resume.experiences) {
                    const role = (exp as any).job_role?.name || (exp as any).job_title || '';
                    const company = (exp as any).company_name || '';
                    const desc = exp.description ? sanitizeDesc(exp.description) : '';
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
                // Group skills by category for better ATS readability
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
                    if (allSkills.length > 0) parts.push(`Skills: ${allSkills.join(', ')}`);
                }
            }

            if (resume.projects && resume.projects.length > 0) {
                parts.push('Projects:');
                for (const proj of resume.projects) {
                    const title = (proj as any).title || (proj as any).name || '';
                    const desc = (proj as any).description ? sanitizeDesc((proj as any).description) : '';
                    if (title) {
                        parts.push(`- ${title}`.trim());
                    }
                    if (desc) {
                        parts.push(`  ${desc}`);
                    }
                }
            }

            if (resume.certifications && resume.certifications.length > 0) {
                parts.push('Certifications:');
                for (const cert of resume.certifications) {
                    const name = (cert as any).name || '';
                    const issuer = (cert as any).issuer || '';
                    const line = [name, issuer].filter(Boolean).join(' - ');
                    if (line) {
                        parts.push(`- ${line}`.trim());
                    }
                }
            }

            if (resume.publications && resume.publications.length > 0) {
                parts.push('Publications:');
                for (const pub of resume.publications) {
                    const title = (pub as any).title || '';
                    const publisher = (pub as any).publisher || (pub as any).journal || '';
                    const line = [title, publisher].filter(Boolean).join(' - ');
                    if (line) {
                        parts.push(`- ${line}`.trim());
                    }
                }
            }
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
        return issues.filter((issue) => issue?.severity === 'high' || issue?.severity === 'medium').length;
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
        (Object.keys(maxScores) as Array<keyof AtsCategoryScores>).forEach((key) => {
            const raw = Number(report.category_scores?.[key] ?? 0);
            const clamped = Math.min(maxScores[key], Math.max(0, Math.round(raw)));
            normalized.category_scores[key] = clamped;
            total += clamped;
        });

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
            const missingSection = Object.values(normalized.must_have_sections).some((value) => value === false);
            if (missingSection) {
                normalized.overall_score = Math.min(normalized.overall_score, 75);
            }
        }

        return normalized;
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
7. Skills Section -> 5% (Dedicated section with categorized technical AND soft skills: 5=10+ skills with multiple categories including soft skills; 4=8+ skills with some categories but missing soft skills; 3=5-7 skills listed without categories; 2=few skills; 1=skills section barely present; 0=no skills section)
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

            // Use max_completion_tokens (supported by all current OpenAI models)
            // Reasoning models (o1, o3, o4-mini, etc.) only support temperature=1 (default)
            if (!this.model.match(/^o\d/i)) {
                apiParams.temperature = 0;
            }
            apiParams.max_completion_tokens = 3000;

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

            return this.normalizeAtsReport(parsed);
        } catch (error) {
            this.logger.error(`ATS analysis failed: ${error.message}`);
            throw new InternalServerErrorException('AI service failed to analyze resume for ATS');
        }
    }
}
