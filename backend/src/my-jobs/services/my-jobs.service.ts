import {
    Injectable,
    Logger,
    NotFoundException,
    UnprocessableEntityException,
    ConflictException,
    BadRequestException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource } from 'typeorm';
import { Job } from '../entities/job.entity';
import { RawJob } from '../../schedulingjobs/jobs/entities/raw-job.entity';
import { Resume } from '../../profile/entities/resume.entity';
import { CoverLetter } from '../../cover-letters/entities/cover-letter.entity';
import { JobStatus } from '../dto/update-job-status.dto';
import { TabFilter } from '../dto/job-filters.dto';
import { JobSummaryDto } from '../dto/job-summary.dto';
import { SubscriptionsService } from '../../subscriptions/subscriptions.service';

@Injectable()
export class MyJobsService {
    private readonly logger = new Logger(MyJobsService.name);

    constructor(
        @InjectRepository(Job)
        private jobRepository: Repository<Job>,
        @InjectRepository(RawJob)
        private rawJobRepository: Repository<RawJob>,
        @InjectRepository(Resume)
        private resumeRepository: Repository<Resume>,
        @InjectRepository(CoverLetter)
        private coverLetterRepository: Repository<CoverLetter>,
        private dataSource: DataSource,
        private subscriptionsService: SubscriptionsService,
    ) { }

    private normalizeCompanyName(name?: string | null): string {
        return String(name || '').trim().toLowerCase();
    }

    private async getCompanyLogoMapByIds(ids: number[]): Promise<Map<number, string>> {
        const cleanedIds = Array.from(new Set(ids.filter((id) => Number.isFinite(id) && id > 0)));
        if (cleanedIds.length === 0) return new Map();

        const rows = await this.dataSource.query(
            `
                SELECT id, logo_url
                FROM api.companies
                WHERE id = ANY($1)
                  AND logo_url IS NOT NULL
                  AND TRIM(logo_url) <> ''
            `,
            [cleanedIds],
        );

        const map = new Map<number, string>();
        for (const row of rows) {
            const id = Number(row.id);
            if (id > 0 && row.logo_url && !map.has(id)) {
                map.set(id, String(row.logo_url));
            }
        }
        return map;
    }

    private async getCompanyLogoMapByNames(names: string[]): Promise<Map<string, string>> {
        const cleaned = Array.from(
            new Set(names.map((n) => this.normalizeCompanyName(n)).filter((n) => n.length > 0)),
        );
        if (cleaned.length === 0) return new Map();

        const rows = await this.dataSource.query(
            `
                SELECT company_name, logo_url
                FROM api.companies
                WHERE company_name IS NOT NULL
                  AND logo_url IS NOT NULL
                  AND TRIM(logo_url) <> ''
                  AND LOWER(company_name) = ANY($1)
            `,
            [cleaned],
        );

        const map = new Map<string, string>();
        for (const row of rows) {
            const key = this.normalizeCompanyName(row.company_name);
            if (key && row.logo_url && !map.has(key)) {
                map.set(key, String(row.logo_url));
            }
        }
        return map;
    }

    private async enrichMissingCompanyLogos(jobs: Job[]): Promise<void> {
        if (!jobs?.length) return;

        const missingIds: number[] = [];
        const missingNames: string[] = [];

        for (const job of jobs) {
            const hasLogo = !!job.companyLogoUrl;
            if (hasLogo) continue;
            if (job.companyId) missingIds.push(Number(job.companyId));
            if (job.companyName) missingNames.push(job.companyName);
        }

        if (missingIds.length === 0 && missingNames.length === 0) return;

        const byId = await this.getCompanyLogoMapByIds(missingIds);
        const byName = await this.getCompanyLogoMapByNames(missingNames);

        for (const job of jobs) {
            if (job.companyLogoUrl) continue;
            const id = Number(job.companyId || 0);
            const nameKey = this.normalizeCompanyName(job.companyName);
            const logo = (id > 0 ? byId.get(id) : undefined) || (nameKey ? byName.get(nameKey) : undefined);
            if (logo) {
                job.companyLogoUrl = logo;
            }
        }
    }

    private async findExistingTrackingForRawJob(userId: number, rawJob: RawJob): Promise<Job | null> {
        if (rawJob.api_job_id) {
            const byApiId = await this.jobRepository.findOne({
                where: { apiJobId: rawJob.api_job_id, userId },
            });
            if (byApiId) return byApiId;
        }

        if (rawJob.job_link) {
            const byLink = await this.jobRepository.findOne({
                where: { jobLink: rawJob.job_link, userId },
            });
            if (byLink) return byLink;
        }

        return null;
    }

    private buildTrackedJobFromRaw(userId: number, rawJob: RawJob, markSaved: boolean, agentId?: number): Partial<Job> {
        return {
            apiJobId: rawJob.api_job_id ? String(rawJob.api_job_id).substring(0, 100) : undefined,
            userId,
            actedByAgentId: agentId ?? null,
            jobLink: rawJob.job_link,
            companyName: (rawJob.company?.company_name || rawJob.role || 'Unknown Company').substring(0, 200),
            companyId: rawJob.company?.id,
            ourCompanyId: rawJob.our_company_id,
            jobTitle: (rawJob.job_title || 'Untitled Job').substring(0, 200),
            jobDescription: rawJob.job_description ?? undefined,
            easyApply: rawJob.easy_apply ?? undefined,
            jobApplyGrad: rawJob.job_apply_grad ? String(rawJob.job_apply_grad).substring(0, 50) : undefined,
            jobBenefits: rawJob.job_benefits ?? undefined,
            jobDomain: rawJob.job_domain ? String(rawJob.job_domain).substring(0, 100) : undefined,
            jobSubDomain: rawJob.job_sub_domain ? String(rawJob.job_sub_domain).substring(0, 100) : undefined,
            educationQualification: rawJob.education_qualification ?? undefined,
            experienceYears: rawJob.experience_years ?? undefined,
            industryId: rawJob.industry_id ? Number(rawJob.industry_id) : undefined,
            postDate: rawJob.post_date ?? undefined,
            lastDate: rawJob.last_date ?? undefined,
            role: rawJob.role ? String(rawJob.role).substring(0, 100) : undefined,
            jobLevel: rawJob.job_level ? String(rawJob.job_level).substring(0, 50) : undefined,
            city: rawJob.city ? String(rawJob.city).substring(0, 50) : undefined,
            state: rawJob.state ? String(rawJob.state).substring(0, 50) : undefined,
            country: rawJob.country ? String(rawJob.country).substring(0, 50) : undefined,
            salaryMax: rawJob.salary_max ? Number(rawJob.salary_max) : undefined,
            salaryMin: rawJob.salary_min ? Number(rawJob.salary_min) : undefined,
            salaryType: rawJob.salary_type ? String(rawJob.salary_type).substring(0, 20) : undefined,
            securityClearance: rawJob.security_clearance ?? undefined,
            shiftSchedule: rawJob.shift_schedule ?? undefined,
            sponsorship: rawJob.sponsorship ?? undefined,
            requirements: rawJob.requirements ?? undefined,
            responsibilities: rawJob.responsibilities ?? undefined,
            skills: rawJob.skills ?? undefined,
            travelRequirement: rawJob.travel_requirement ? String(rawJob.travel_requirement).substring(0, 50) : undefined,
            jobMode: rawJob.job_work_mode ? String(rawJob.job_work_mode).substring(0, 50) : undefined,
            companyLogoUrl: rawJob.company?.logo_url ?? undefined,
            status: rawJob.status ?? undefined,
            technical: rawJob.technical ?? undefined,
            jobCategoryId: rawJob.job_category_id ?? undefined,
            salaryCurrency: rawJob.salary_currency ? String(rawJob.salary_currency).substring(0, 10) : undefined,
            workAuthorization: rawJob.work_authorization ? String(rawJob.work_authorization).substring(0, 100) : undefined,
            saved: markSaved,
            savedDate: markSaved ? new Date() : null,
            applied: false,
            interviewed: false,
            offered: false,
            rejected: false,
            viewed: false,
            updatedOn: new Date(),
        };
    }

    /**
     * Validate status transition according to lifecycle rules
     */
    private validateStatusTransition(job: Job, newStatus: JobStatus): void {
        switch (newStatus) {
            case JobStatus.INTERVIEWED:
                if (!job.applied) {
                    throw new UnprocessableEntityException({
                        success: false,
                        statusCode: 422,
                        message: 'Cannot mark job as interviewed without applying first',
                        error: 'LIFECYCLE_VIOLATION',
                        details: {
                            currentStatus: {
                                applied: job.applied,
                                interviewed: job.interviewed,
                            },
                            requiredStatus: {
                                applied: true,
                            },
                        },
                    });
                }
                break;

            case JobStatus.OFFERED:
                if (!job.interviewed || !job.applied) {
                    throw new UnprocessableEntityException({
                        success: false,
                        statusCode: 422,
                        message: 'Cannot mark job as offered without interview stage',
                        error: 'LIFECYCLE_VIOLATION',
                        details: {
                            currentStatus: {
                                applied: job.applied,
                                interviewed: job.interviewed,
                            },
                            requiredStatus: {
                                applied: true,
                                interviewed: true,
                            },
                        },
                    });
                }
                if (job.rejected) {
                    throw new UnprocessableEntityException({
                        success: false,
                        statusCode: 422,
                        message: 'Cannot mark rejected job as offered',
                        error: 'LIFECYCLE_VIOLATION',
                    });
                }
                break;

            case JobStatus.REJECTED:
                if (job.offered) {
                    throw new UnprocessableEntityException({
                        success: false,
                        statusCode: 422,
                        message: 'Cannot reject an offered job',
                        error: 'MUTUAL_EXCLUSION_VIOLATION',
                    });
                }
                break;
        }
    }

    /**
     * Build status updates with cascading changes
     */
    private buildStatusUpdates(job: Job, status: JobStatus): Partial<Job> {
        const now = new Date();

        switch (status) {
            case JobStatus.SAVED:
                return { saved: true, savedDate: now };

            case JobStatus.APPLIED:
                return {
                    applied: true,
                    appliedDate: now,
                };

            case JobStatus.INTERVIEWED:
                return {
                    interviewed: true,
                    applied: true, // Ensure prerequisite
                    appliedDate: job.appliedDate || now,
                };

            case JobStatus.OFFERED:
                return {
                    offered: true,
                    interviewed: true, // Ensure prerequisites
                    applied: true,
                    appliedDate: job.appliedDate || now,
                };

            case JobStatus.REJECTED:
                return {
                    rejected: true,
                    interviewed: true,
                    applied: true,
                    appliedDate: job.appliedDate || now,
                };

            default:
                throw new UnprocessableEntityException('Invalid status');
        }
    }

    /**
     * Update job status with lifecycle validation
     */
    async updateStatus(
        userId: number,
        jobId: number,
        status: JobStatus,
        agentId?: number,
    ): Promise<Job> {
        // Fetch existing job
        const job = await this.jobRepository.findOne({
            where: { id: jobId, userId },
        });

        if (!job) {
            throw new NotFoundException({
                success: false,
                statusCode: 404,
                message: 'Job tracking entry not found',
            });
        }

        const wasApplied = job.applied === true;

        // SUBSCRIPTION CHECK: If changing to 'applied' status and job wasn't already applied
        if (status === JobStatus.APPLIED && !wasApplied) {
            const canApply = await this.subscriptionsService.canPerformAction(
                userId,
                'apply'
            );

            if (!canApply.allowed) {
                throw new BadRequestException(canApply.message || 'Job application limit reached');
            }
        }

        // Validate lifecycle rules
        this.validateStatusTransition(job, status);

        // Apply status changes
        const updates = this.buildStatusUpdates(job, status);
        Object.assign(job, updates);
        if (agentId && !job.actedByAgentId) {
            job.actedByAgentId = agentId;
        }
        job.updatedOn = new Date();

        // Save the job
        const savedJob = await this.jobRepository.save(job);

        // CONSUME LIMIT: If status changed to 'applied' and job wasn't already applied
        if (status === JobStatus.APPLIED && !wasApplied) {
            const consumeResult = await this.subscriptionsService.consumeLimit(
                userId,
                'apply'
            );

            if (!consumeResult.success) {
                this.logger.error(`Failed to consume job application limit for user ${userId}: ${consumeResult.message}`);
                // Note: Job status was already updated, so we don't throw error here
                // This is logged for monitoring purposes
            }
        }

        return savedJob;
    }

    /**
     * Get jobs with optional tab filtering
     */
    async getJobs(userId: number, tab?: TabFilter): Promise<Job[]> {
        const queryBuilder = this.jobRepository
            .createQueryBuilder('job')
            .where('job.userId = :userId', { userId });

        // Apply tab filters
        switch (tab) {
            case TabFilter.SAVED:
                queryBuilder
                    .andWhere('job.saved = :saved', { saved: true });
                break;

            case TabFilter.APPLIED:
                queryBuilder
                    .andWhere('job.applied = :applied', { applied: true });
                break;

            case TabFilter.INTERVIEWED:
                queryBuilder
                    .andWhere('job.interviewed = :interviewed', { interviewed: true })
                    .andWhere('job.offered = :offered', { offered: false })
                    .andWhere('job.rejected = :rejected', { rejected: false });
                break;

            case TabFilter.OFFERED:
                queryBuilder.andWhere('job.offered = :offered', { offered: true });
                break;

            case TabFilter.REJECTED:
                queryBuilder.andWhere('job.rejected = :rejected', { rejected: true });
                break;

            // 'all' or undefined: no additional filters
        }

        queryBuilder.orderBy('job.updatedOn', 'DESC');

        const jobs = await queryBuilder.getMany();
        await this.enrichMissingCompanyLogos(jobs);

        // Enrich with optimized resume and cover letter IDs
        if (jobs.length > 0) {
            const jobIds = jobs.map(j => j.id);

            // Find optimized resumes linked to these tracked jobs
            // Combined approach: direct job_id match + fallback via api_job_id
            const resumeMap = new Map<number, number>();

            // Primary: direct match by tracked job ID
            const resumes = await this.resumeRepository
                .createQueryBuilder('r')
                .select(['r.job_id', 'r.id'])
                .where('r.job_id IN (:...jobIds)', { jobIds })
                .andWhere('r.is_version = false')
                .andWhere('r.is_manual = false')
                .orderBy('r.updated_on', 'DESC')
                .getMany();

            for (const r of resumes) {
                if (r.job_id && !resumeMap.has(r.job_id)) resumeMap.set(r.job_id, r.id);
            }

            // Fallback: for tracked jobs still missing a resume, search by user_id + api_job_id
            // This handles cases where the resume was created with a different (possibly deleted) tracked job
            const jobsMissingResume = jobs.filter(j => !resumeMap.has(j.id) && j.apiJobId);
            if (jobsMissingResume.length > 0) {
                const userId = jobs[0]?.userId;
                for (const job of jobsMissingResume) {
                    try {
                        const fallbackRows = await this.jobRepository.manager.query(`
                            SELECT r.id AS resume_id
                            FROM cp.resumes r
                            WHERE r.user_id = $1
                              AND r.is_version = false
                              AND r.is_manual = false
                              AND r.job_id IN (
                                  SELECT tj.id FROM cp.jobs tj
                                  WHERE tj.user_id = $1 AND tj.api_job_id = $2
                              )
                            ORDER BY r.updated_on DESC
                            LIMIT 1
                        `, [userId, job.apiJobId]);
                        if (fallbackRows?.[0]?.resume_id) {
                            resumeMap.set(job.id, Number(fallbackRows[0].resume_id));
                        }
                    } catch {
                        // Non-critical
                    }
                }
            }

            // Find cover letters linked to these tracked jobs
            const clMap = new Map<number, number>();

            // Primary: direct match
            const coverLetters = await this.coverLetterRepository
                .createQueryBuilder('cl')
                .select(['cl.jobId', 'cl.id'])
                .where('cl.jobId IN (:...jobIds)', { jobIds })
                .andWhere('cl.status IN (:...statuses)', { statuses: ['draft', 'saved', 'completed', 'downloaded'] })
                .orderBy('cl.updatedOn', 'DESC')
                .getMany();

            for (const cl of coverLetters) {
                if (!clMap.has(cl.jobId)) clMap.set(cl.jobId, cl.id);
            }

            // Fallback: for tracked jobs still missing a cover letter, search by user_id + api_job_id
            const jobsMissingCL = jobs.filter(j => !clMap.has(j.id) && j.apiJobId);
            if (jobsMissingCL.length > 0) {
                const clUserId = jobs[0]?.userId;
                for (const job of jobsMissingCL) {
                    try {
                        const clFallbackRows = await this.jobRepository.manager.query(`
                            SELECT cl.id AS cover_letter_id
                            FROM cp.cover_letters cl
                            WHERE cl.user_id = $1
                              AND cl.status IN ('draft','saved','completed','downloaded')
                              AND cl.job_id IN (
                                  SELECT tj.id FROM cp.jobs tj
                                  WHERE tj.user_id = $1 AND tj.api_job_id = $2
                              )
                            ORDER BY cl.updated_on DESC
                            LIMIT 1
                        `, [clUserId, job.apiJobId]);
                        if (clFallbackRows?.[0]?.cover_letter_id) {
                            clMap.set(job.id, Number(clFallbackRows[0].cover_letter_id));
                        }
                    } catch {
                        // Non-critical
                    }
                }
            }

            // Attach to jobs
            for (const job of jobs) {
                (job as any).optimizedResumeId = resumeMap.get(job.id) || null;
                (job as any).coverLetterId = clMap.get(job.id) || null;
            }
        }

        return jobs;
    }

    /**
     * Get summary counts for user's tracked jobs
     */
    async getSummary(userId: number): Promise<JobSummaryDto> {
        const [totalTracked, savedCount, applicationsSubmitted, interviewStage, offeredCount, viewedCount, resumeCount] =
            await Promise.all([
                this.jobRepository.count({ where: { userId } }),
                this.jobRepository.count({ where: { userId, saved: true } }),
                this.jobRepository.count({ where: { userId, applied: true } }),
                this.jobRepository.count({ where: { userId, interviewed: true, offered: false, rejected: false } }),
                this.jobRepository.count({ where: { userId, offered: true } }),
                this.jobRepository.count({ where: { userId, viewed: true } }),
                this.resumeRepository.count({ where: { user_id: userId } }),
            ]);

        return {
            totalTracked,
            savedCount,
            applicationsSubmitted,
            interviewStage,
            offeredCount,
            hasResume: resumeCount > 0,
            hasViewedJob: viewedCount > 0,
            hasApplied: applicationsSubmitted > 0,
            hasInterviewed: interviewStage > 0,
        };
    }

    /**
     * Mark a job as viewed
     */
    async markViewed(userId: number, jobId: number): Promise<void> {
        const job = await this.jobRepository.findOne({ where: { id: jobId, userId } });
        if (!job) {
            throw new NotFoundException({
                success: false,
                statusCode: 404,
                message: 'Job tracking entry not found',
            });
        }
        job.viewed = true;
        job.lastViewedDate = new Date();
        await this.jobRepository.save(job);
    }

    /**
     * Create a new job tracking entry (save a job)
     */
    async createTracking(userId: number, jobId: number, agentId?: number): Promise<Job> {
        // Find the original job posting in api.raw_jobs
        const originalJob = await this.rawJobRepository.findOne({
            where: { id: jobId },
            relations: ['company'],
        });

        if (!originalJob) {
            throw new NotFoundException({
                success: false,
                statusCode: 404,
                message: 'Job not found',
            });
        }

        // Check if user already has this job tracked based on standard identifiers
        const existing = await this.findExistingTrackingForRawJob(userId, originalJob);

        if (existing) {
            throw new ConflictException({
                success: false,
                statusCode: 409,
                message: 'Job is already being tracked',
            });
        }

        // Create a new Job entry (cp.jobs) by copying data from RawJob
        const newJob = this.jobRepository.create(this.buildTrackedJobFromRaw(userId, originalJob, true, agentId));

        return await this.jobRepository.save(newJob);
    }

    /**
     * Ensure a job has a tracking row in cp.jobs for context flows
     * (cover letters / tailored resume entry points) without applying status updates.
     */
    async ensureTracking(userId: number, jobId: number, agentId?: number): Promise<Job> {
        const originalJob = await this.rawJobRepository.findOne({
            where: { id: jobId },
            relations: ['company'],
        });

        if (!originalJob) {
            throw new NotFoundException({
                success: false,
                statusCode: 404,
                message: 'Job not found',
            });
        }

        const existing = await this.findExistingTrackingForRawJob(userId, originalJob);
        if (existing) {
            return existing;
        }

        const newJob = this.jobRepository.create(this.buildTrackedJobFromRaw(userId, originalJob, false, agentId));

        return await this.jobRepository.save(newJob);
    }

    /**
     * Delete job tracking entry (unsave)
     */
    async deleteTracking(userId: number, jobId: number): Promise<void> {
        const now = new Date();

        // Fast path: treat input as cp.jobs tracking id and update directly.
        const directUpdate = await this.jobRepository
            .createQueryBuilder()
            .update(Job)
            .set({
                saved: false,
                savedDate: null,
                updatedOn: now,
            })
            .where('id = :jobId', { jobId })
            .andWhere('userId = :userId', { userId })
            .execute();

        if (directUpdate.affected && directUpdate.affected > 0) {
            return;
        }

        let job = await this.jobRepository.findOne({
            where: { id: jobId, userId },
        });

        // Fallback for when frontend passes API/RawJob ID
        if (!job) {
            const originalJob = await this.rawJobRepository.findOne({ where: { id: jobId } });
            if (originalJob) {
                if (originalJob.api_job_id) {
                    job = await this.jobRepository.findOne({ where: { apiJobId: originalJob.api_job_id, userId } });
                }
                if (!job && originalJob.job_link) {
                    job = await this.jobRepository.findOne({ where: { jobLink: originalJob.job_link, userId } });
                }
            }
        }

        if (!job) {
            throw new NotFoundException({
                success: false,
                statusCode: 404,
                message: 'Job tracking entry not found',
            });
        }

        // Unsave only. Keep the tracking row and lifecycle history in cp.jobs.
        job.saved = false;
        job.savedDate = null;
        job.updatedOn = now;
        await this.jobRepository.save(job);
    }

    /**
     * Get a single job by ID
     */
    async getJobById(userId: number, jobId: number): Promise<Job> {
        let job = await this.jobRepository.findOne({
            where: { id: jobId, userId },
        });

        // Fallback for when frontend passes API/RawJob ID
        if (!job) {
            const originalJob = await this.rawJobRepository.findOne({ where: { id: jobId } });
            if (originalJob) {
                if (originalJob.api_job_id) {
                    job = await this.jobRepository.findOne({ where: { apiJobId: originalJob.api_job_id, userId } });
                }
                if (!job && originalJob.job_link) {
                    job = await this.jobRepository.findOne({ where: { jobLink: originalJob.job_link, userId } });
                }
            }
        }

        if (!job) {
            throw new NotFoundException({
                success: false,
                statusCode: 404,
                message: 'Job tracking entry not found',
            });
        }

        await this.enrichMissingCompanyLogos([job]);
        return job;
    }
}

