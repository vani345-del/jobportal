import {
    Injectable,
    Logger,
    NotFoundException,
    UnprocessableEntityException,
    ConflictException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource } from 'typeorm';
import { Job } from '../entities/job.entity';
import { RawJob } from '../../schedulingjobs/jobs/entities/raw-job.entity';
import { Resume } from '../../profile/entities/resume.entity';
import { JobStatus } from '../dto/update-job-status.dto';
import { TabFilter } from '../dto/job-filters.dto';
import { JobSummaryDto } from '../dto/job-summary.dto';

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
        private dataSource: DataSource,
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
                    saved: false, // Transition from saved to applied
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
                return { rejected: true };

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

        // Validate lifecycle rules
        this.validateStatusTransition(job, status);

        // Apply status changes
        const updates = this.buildStatusUpdates(job, status);
        Object.assign(job, updates);
        job.updatedOn = new Date();

        // Save and return
        return await this.jobRepository.save(job);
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
                queryBuilder.andWhere('job.saved = :saved', { saved: true });
                break;

            case TabFilter.APPLIED:
                queryBuilder
                    .andWhere('job.applied = :applied', { applied: true })
                    .andWhere('job.interviewed = :interviewed', { interviewed: false })
                    .andWhere('job.rejected = :rejected', { rejected: false });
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
        return jobs;
    }

    /**
     * Get summary counts for user's tracked jobs
     */
    async getSummary(userId: number): Promise<JobSummaryDto> {
        const [totalTracked, applicationsSubmitted, interviewStage, viewedCount, resumeCount] =
            await Promise.all([
                this.jobRepository.count({ where: { userId } }),
                this.jobRepository.count({ where: { userId, applied: true } }),
                this.jobRepository.count({ where: { userId, interviewed: true } }),
                this.jobRepository.count({ where: { userId, viewed: true } }),
                this.resumeRepository.count({ where: { user_id: userId } }),
            ]);

        return {
            totalTracked,
            applicationsSubmitted,
            interviewStage,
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
    async createTracking(userId: number, jobId: number): Promise<Job> {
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
        let existing: Job | null = null;
        if (originalJob.api_job_id) {
            existing = await this.jobRepository.findOne({
                where: { apiJobId: originalJob.api_job_id, userId },
            });
        } else if (originalJob.job_link) {
            existing = await this.jobRepository.findOne({
                where: { jobLink: originalJob.job_link, userId },
            });
        }

        if (existing) {
            throw new ConflictException({
                success: false,
                statusCode: 409,
                message: 'Job is already being tracked',
            });
        }

        // Create a new Job entry (cp.jobs) by copying data from RawJob with truncation for safety
        const newJob = this.jobRepository.create({
            apiJobId: originalJob.api_job_id ? String(originalJob.api_job_id).substring(0, 100) : undefined,
            userId: userId,
            jobLink: originalJob.job_link,
            companyName: (originalJob.company?.company_name || originalJob.role || 'Unknown Company').substring(0, 200),
            companyId: originalJob.company?.id,
            ourCompanyId: originalJob.our_company_id,
            jobTitle: (originalJob.job_title || 'Untitled Job').substring(0, 200),
            jobDescription: originalJob.job_description ?? undefined,
            easyApply: originalJob.easy_apply ?? undefined,
            jobApplyGrad: originalJob.job_apply_grad ? String(originalJob.job_apply_grad).substring(0, 50) : undefined,
            jobBenefits: originalJob.job_benefits ?? undefined,
            jobDomain: originalJob.job_domain ? String(originalJob.job_domain).substring(0, 100) : undefined,
            jobSubDomain: originalJob.job_sub_domain ? String(originalJob.job_sub_domain).substring(0, 100) : undefined,
            educationQualification: originalJob.education_qualification ?? undefined,
            experienceYears: originalJob.experience_years ?? undefined,
            industryId: originalJob.industry_id ? Number(originalJob.industry_id) : undefined,
            postDate: originalJob.post_date ?? undefined,
            lastDate: originalJob.last_date ?? undefined,
            role: originalJob.role ? String(originalJob.role).substring(0, 100) : undefined,
            jobLevel: originalJob.job_level ? String(originalJob.job_level).substring(0, 50) : undefined,
            city: originalJob.city ? String(originalJob.city).substring(0, 50) : undefined,
            state: originalJob.state ? String(originalJob.state).substring(0, 50) : undefined,
            country: originalJob.country ? String(originalJob.country).substring(0, 50) : undefined,
            salaryMax: originalJob.salary_max ? Number(originalJob.salary_max) : undefined,
            salaryMin: originalJob.salary_min ? Number(originalJob.salary_min) : undefined,
            salaryType: originalJob.salary_type ? String(originalJob.salary_type).substring(0, 20) : undefined,
            securityClearance: originalJob.security_clearance ?? undefined,
            shiftSchedule: originalJob.shift_schedule ?? undefined,
            sponsorship: originalJob.sponsorship ?? undefined,
            requirements: originalJob.requirements ?? undefined,
            responsibilities: originalJob.responsibilities ?? undefined,
            skills: originalJob.skills ?? undefined,
            travelRequirement: originalJob.travel_requirement ? String(originalJob.travel_requirement).substring(0, 50) : undefined,
            jobMode: originalJob.job_work_mode ? String(originalJob.job_work_mode).substring(0, 50) : undefined,
            companyLogoUrl: originalJob.company?.logo_url ?? undefined,
            status: originalJob.status ?? undefined,
            technical: originalJob.technical ?? undefined,
            jobCategoryId: originalJob.job_category_id ?? undefined,
            salaryCurrency: originalJob.salary_currency ? String(originalJob.salary_currency).substring(0, 10) : undefined,
            workAuthorization: originalJob.work_authorization ? String(originalJob.work_authorization).substring(0, 100) : undefined,
            saved: true,
            savedDate: new Date(),
            applied: false,
            interviewed: false,
            offered: false,
            rejected: false,
            viewed: false,
            updatedOn: new Date(),
        } as Partial<Job>);

        return await this.jobRepository.save(newJob);
    }

    /**
     * Delete job tracking entry (unsave)
     */
    async deleteTracking(userId: number, jobId: number): Promise<void> {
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

        // Delete the user's copy of the job
        await this.jobRepository.remove(job);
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
