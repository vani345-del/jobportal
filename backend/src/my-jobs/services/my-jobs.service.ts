import {
    Injectable,
    Logger,
    NotFoundException,
    UnprocessableEntityException,
    ConflictException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, IsNull } from 'typeorm';
import { Job } from '../entities/job.entity';
import { RawJob } from '../../schedulingjobs/jobs/entities/raw-job.entity';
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
    ) { }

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

        return await queryBuilder.getMany();
    }

    /**
     * Get summary counts for user's tracked jobs
     */
    async getSummary(userId: number): Promise<JobSummaryDto> {
        const [totalTracked, applicationsSubmitted, interviewStage] =
            await Promise.all([
                this.jobRepository.count({ where: { userId } }),
                this.jobRepository.count({ where: { userId, applied: true } }),
                this.jobRepository.count({ where: { userId, interviewed: true } }),
            ]);

        return {
            totalTracked,
            applicationsSubmitted,
            interviewStage,
        };
    }

    /**
     * Create a new job tracking entry (save a job)
     */
    async createTracking(userId: number, jobId: number): Promise<Job> {
        // Check if user already has this job tracked
        const existing = await this.jobRepository.findOne({
            where: { id: jobId, userId },
        });

        if (existing) {
            throw new ConflictException({
                success: false,
                statusCode: 409,
                message: 'Job is already being tracked',
            });
        }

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

        // Create a new Job entry (cp.jobs) by copying data from RawJob
        const newJob = this.jobRepository.create({
            apiJobId: originalJob.api_job_id,
            userId: userId,
            jobLink: originalJob.job_link,
            companyName: originalJob.company?.company_name || originalJob.role || 'Unknown Company',
            companyId: originalJob.company?.id,
            ourCompanyId: originalJob.our_company_id,
            jobTitle: originalJob.job_title,
            jobDescription: originalJob.job_description,
            easyApply: originalJob.easy_apply,
            jobApplyGrad: originalJob.job_apply_grad,
            jobBenefits: originalJob.job_benefits,
            jobDomain: originalJob.job_domain,
            jobSubDomain: originalJob.job_sub_domain,
            educationQualification: originalJob.education_qualification,
            experienceYears: originalJob.experience_years,
            industryId: originalJob.industry_id ? Number(originalJob.industry_id) : null,
            postDate: originalJob.post_date,
            lastDate: originalJob.last_date,
            role: originalJob.role,
            jobLevel: originalJob.job_level,
            city: originalJob.city,
            state: originalJob.state,
            country: originalJob.country,
            salaryMax: originalJob.salary_max ? Number(originalJob.salary_max) : null,
            salaryMin: originalJob.salary_min ? Number(originalJob.salary_min) : null,
            salaryType: originalJob.salary_type,
            securityClearance: originalJob.security_clearance,
            shiftSchedule: originalJob.shift_schedule,
            sponsorship: originalJob.sponsorship,
            requirements: originalJob.requirements,
            responsibilities: originalJob.responsibilities,
            skills: originalJob.skills,
            travelRequirement: originalJob.travel_requirement,
            jobMode: originalJob.job_work_mode,
            companyLogoUrl: originalJob.company?.logo_url,
            status: originalJob.status,
            technical: originalJob.technical,
            jobCategoryId: originalJob.job_category_id,
            salaryCurrency: originalJob.salary_currency,
            workAuthorization: originalJob.work_authorization,
            saved: true,
            savedDate: new Date(),
            applied: false,
            interviewed: false,
            offered: false,
            rejected: false,
            viewed: false,
            updatedOn: new Date(),
        });

        return await this.jobRepository.save(newJob);
    }

    /**
     * Delete job tracking entry (unsave)
     */
    async deleteTracking(userId: number, jobId: number): Promise<void> {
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

        // Delete the user's copy of the job
        await this.jobRepository.remove(job);
    }

    /**
     * Get a single job by ID
     */
    async getJobById(userId: number, jobId: number): Promise<Job> {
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

        return job;
    }
}
