import {
    Injectable,
    Logger,
    NotFoundException,
    BadRequestException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { JobMatchResult } from '../entities/job-match-result.entity';
import { Resume } from '../../profile/entities/resume.entity';
import { Job } from '../../my-jobs/entities/job.entity';
import { CreateJobMatchDto } from '../dto/create-job-match.dto';
import { UpdateJobMatchStatusDto } from '../dto/update-job-match-status.dto';
import { JobMatchAiService } from './job-match-ai.service';
import { EmailNotificationService } from '../../email/email-notification.service';
import { EmailCustomTags } from '../../email/email-custom-tags';

@Injectable()
export class JobMatchService {
    private readonly logger = new Logger(JobMatchService.name);
    private static readonly MIN_SYSTEM_RESUME_COMPLETENESS_FOR_DEFAULT = 90;

    constructor(
        @InjectRepository(JobMatchResult)
        private readonly jobMatchRepo: Repository<JobMatchResult>,
        @InjectRepository(Resume)
        private readonly resumeRepo: Repository<Resume>,
        @InjectRepository(Job)
        private readonly jobRepo: Repository<Job>,
        private readonly jobMatchAiService: JobMatchAiService,
        private readonly emailNotificationService: EmailNotificationService,
    ) {}

    async createAndAnalyze(userId: number, dto: CreateJobMatchDto): Promise<JobMatchResult> {
        // Resolve resume
        let resume: Resume | null = null;
        if (dto.resumeId) {
            resume = await this.resumeRepo.findOne({
                where: { id: dto.resumeId, user_id: userId },
                relations: [
                    'experiences',
                    'experiences.job_role',
                    'educations',
                    'educations.field_of_study',
                    'profile_skills',
                    'profile_skills.skill',
                    'projects',
                ],
            });
            if (!resume) {
                throw new NotFoundException('Resume not found');
            }
        } else {
            // Fall back to default resume
            resume = await this.resumeRepo.findOne({
                where: { user_id: userId, is_default: true },
                relations: [
                    'experiences',
                    'experiences.job_role',
                    'educations',
                    'educations.field_of_study',
                    'profile_skills',
                    'profile_skills.skill',
                    'projects',
                ],
            });
        }

        if (!resume) {
            throw new BadRequestException('No resume found. Please upload or select a resume.');
        }

        // Resolve job data from saved job if applicable
        let savedJob: Job | null = null;
        let jobTitle = dto.jobTitle;
        let jobDescription = dto.jobDescription;

        if (dto.jobId) {
            savedJob = await this.jobRepo.findOne({
                where: { id: dto.jobId, userId },
            });
            if (savedJob) {
                jobTitle = jobTitle || savedJob.jobTitle;
                jobDescription = jobDescription || savedJob.jobDescription || '';
            }
        }

        // Build resume text for AI
        const resumeText = this.buildResumeText(resume);

        // Create initial record
        const record = this.jobMatchRepo.create({
            userId,
            resumeId: resume.id,
            jobId: savedJob?.id || null,
            jobTitle,
            jobDescription,
            jobDescriptionSource: (dto.jobDescriptionSource === 'saved_job' || !!dto.jobId) ? 1 : 0,
            status: 'processing',
            isViewed: false,
            isSaved: false,
            isApplied: false,
            isShared: false,
        });

        const saved = await this.jobMatchRepo.save(record);

        try {
            // Run AI analysis
            const analysis = await this.jobMatchAiService.analyzeJobMatch(
                resumeText,
                jobTitle,
                jobDescription,
            );

            // Update record with results
            saved.matchScore = analysis.overallMatchScore;
            saved.aiAnalysis = analysis as unknown as Record<string, any>;
            saved.status = 'complete';

            // Save with one retry — the DB connection may have dropped during the AI call
            // (Railway / Supabase proxies close idle connections after ~30 s).
            let completed: JobMatchResult;
            try {
                completed = await this.jobMatchRepo.save(saved);
            } catch (saveErr) {
                if ((saveErr.message || '').includes('Connection terminated')) {
                    this.logger.warn(`DB connection dropped after AI call for job match ${saved.id} — retrying save once`);
                    await new Promise(r => setTimeout(r, 500));
                    completed = await this.jobMatchRepo.save(saved);
                } else {
                    throw saveErr;
                }
            }

            await this.emailNotificationService.sendToUserByTag({
                userId,
                customTag: EmailCustomTags.STUDENT_JOB_MATCH_READY,
                role: 'STUDENT',
                variables: {
                    job_title: jobTitle || completed.jobTitle || 'Job Match',
                    match_score: completed.matchScore || 0,
                },
                eventName: 'job_match_ready',
                entityId: `${completed.id}`,
                featureFlagKey: 'EMAIL_FEATURE_JOB_MATCH_ENABLED',
            });

            return completed;
        } catch (error) {
            this.logger.error(`AI analysis failed for job match ${saved.id}: ${error.message}`);
            saved.status = 'failed';
            await this.jobMatchRepo.save(saved);
            throw error;
        }
    }

    async findByUser(userId: number, limit = 20, offset = 0): Promise<{ data: JobMatchResult[]; total: number }> {
        const [data, total] = await this.jobMatchRepo.findAndCount({
            where: { userId },
            order: { createdOn: 'DESC' },
            take: limit,
            skip: offset,
        });
        return { data, total };
    }

    async findOne(id: number, userId: number): Promise<JobMatchResult> {
        const record = await this.jobMatchRepo.findOne({
            where: { id, userId },
        });
        if (!record) {
            throw new NotFoundException('Job match result not found');
        }
        // Mark as viewed
        if (!record.isViewed) {
            record.isViewed = true;
            await this.jobMatchRepo.save(record);
        }
        return record;
    }

    async updateStatus(id: number, userId: number, dto: UpdateJobMatchStatusDto): Promise<JobMatchResult> {
        const record = await this.findOne(id, userId);
        if (dto.isApplied !== undefined) record.isApplied = dto.isApplied;
        if (dto.isSaved !== undefined) record.isSaved = dto.isSaved;
        if (dto.isViewed !== undefined) record.isViewed = dto.isViewed;
        if (dto.isShared !== undefined) record.isShared = dto.isShared;
        return await this.jobMatchRepo.save(record);
    }

    async getSavedJobsForUser(userId: number): Promise<Job[]> {
        return this.jobRepo.find({
            where: { userId, saved: true },
            order: { savedDate: 'DESC' },
            take: 50,
        });
    }

    async applyFromMatch(
        id: number,
        userId: number,
        agentId?: number,
    ): Promise<{ result: JobMatchResult; jobLink: string | null }> {
        const record = await this.jobMatchRepo.findOne({ where: { id, userId } });
        if (!record) throw new NotFoundException('Job match result not found');

        let jobLink: string | null = null;

        if (record.jobId) {
            // Update existing saved job → mark as applied
            const savedJob = await this.jobRepo.findOne({ where: { id: record.jobId, userId } });
            if (savedJob) {
                savedJob.applied = true;
                savedJob.appliedDate = new Date();
                savedJob.saved = false;
                if (agentId && !savedJob.actedByAgentId) {
                    savedJob.actedByAgentId = agentId;
                }
                savedJob.updatedOn = new Date();
                await this.jobRepo.save(savedJob);
                jobLink = savedJob.jobLink || null;
            }
        } else {
            // No saved job — create a new tracker entry
            const newJob = this.jobRepo.create({
                userId,
                jobTitle: record.jobTitle || 'Job Application',
                companyName: 'Unknown',
                jobDescription: record.jobDescription,
                applied: true,
                appliedDate: new Date(),
                actedByAgentId: agentId ?? null,
            });
            await this.jobRepo.save(newJob);
        }

        // Mark as applied in job_match_results
        record.isApplied = true;
        const saved = await this.jobMatchRepo.save(record);
        return { result: saved, jobLink };
    }

    async getResumesForUser(userId: number): Promise<Resume[]> {
        const resumes = await this.resumeRepo.find({
            where: { user_id: userId },
            order: { is_default: 'DESC' },
            take: 50,
        });

        return resumes.filter((resume) => {
            const origin = String((resume as any)?.resume_origin || '').trim().toLowerCase();
            const isSystemGenerated = origin === 'system_placeholder' || origin === 'system_generated';
            if (!isSystemGenerated) {
                return true;
            }

            return Boolean(resume.is_default)
                && Number(resume.completeness_percent || 0) >= JobMatchService.MIN_SYSTEM_RESUME_COMPLETENESS_FOR_DEFAULT;
        });
    }

    private buildResumeText(resume: Resume): string {
        // For AI-generated resumes (parsed_text is null), always use structured fields.
        // For uploaded resumes with rich parsed_text, prefer it ONLY if structured fields are sparse.
        const hasStructuredContent =
            (resume.profile_skills && resume.profile_skills.length > 0) ||
            (resume.experiences && resume.experiences.length > 0) ||
            (resume.educations && resume.educations.length > 0);

        const shouldUseParsedText =
            !hasStructuredContent &&
            resume.parsed_text &&
            resume.parsed_text.trim().length > 150;

        this.logger.log(
            `[buildResumeText] Resume ${resume.id} — ` +
            `hasStructured=${hasStructuredContent} ` +
            `skills=${resume.profile_skills?.length ?? 0} ` +
            `experiences=${resume.experiences?.length ?? 0} ` +
            `educations=${resume.educations?.length ?? 0} ` +
            `projects=${resume.projects?.length ?? 0} ` +
            `parsed_text_len=${resume.parsed_text?.length ?? 0} ` +
            `using_parsed_text=${shouldUseParsedText}`,
        );

        if (shouldUseParsedText) {
            this.logger.debug(
                `[buildResumeText] parsed_text snippet: ${resume.parsed_text.slice(0, 300).replace(/\n/g, ' ')}`,
            );
            return resume.parsed_text;
        }

        // Synthesize text from structured fields.
        // IMPORTANT: Put SKILLS first so they are never truncated by the AI prompt character limit.
        const parts: string[] = [];
        if (resume.headline) parts.push(`HEADLINE: ${resume.headline}`);

        // ---- SKILLS FIRST ----
        if (resume.profile_skills && resume.profile_skills.length > 0) {
            // Group by category for richer matching
            const byCategory = new Map<string, string[]>();
            for (const ps of resume.profile_skills) {
                const name = ps.skill?.name;
                if (!name) continue;
                const cat = (ps as any).resume_category || 'Technical Skills';
                if (!byCategory.has(cat)) byCategory.set(cat, []);
                byCategory.get(cat)!.push(name);
            }
            if (byCategory.size > 1) {
                parts.push('SKILLS:');
                for (const [cat, skillNames] of byCategory) {
                    parts.push(`  ${cat}: ${skillNames.join(', ')}`);
                }
            } else {
                const allSkills = [...byCategory.values()].flat();
                if (allSkills.length > 0) parts.push(`SKILLS: ${allSkills.join(', ')}`);
            }
        }

        if (resume.about) parts.push(`SUMMARY: ${resume.about}`);

        if (resume.experiences && resume.experiences.length > 0) {
            parts.push('WORK EXPERIENCE:');
            resume.experiences.forEach(exp => {
                parts.push(`- ${exp.job_role?.name || 'Role'} at ${exp.company_name}`);
                if (exp.description) parts.push(`  ${exp.description}`);
            });
        }

        if (resume.educations && resume.educations.length > 0) {
            parts.push('EDUCATION:');
            resume.educations.forEach(edu => {
                parts.push(`- ${edu.degree || ''} in ${edu.field_of_study?.name || ''} from ${edu.school_name || ''}`);
                if (edu.description) parts.push(`  ${edu.description}`);
            });
        }

        if (resume.projects && resume.projects.length > 0) {
            parts.push('PROJECTS:');
            resume.projects.forEach(proj => {
                parts.push(`- ${proj.title}`);
                if (proj.description) parts.push(`  ${proj.description}`);
            });
        }

        const builtText = parts.join('\n\n') || 'No resume content available';
        this.logger.debug(
            `[buildResumeText] Structured text snippet (first 400): ${builtText.slice(0, 400).replace(/\n/g, ' ')}`,
        );
        return builtText;
    }
}
