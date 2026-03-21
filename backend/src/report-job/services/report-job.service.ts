import {
    BadRequestException,
    Injectable,
    Logger,
    NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ReportJob } from '../entities/report-job.entity';
import { RawJob } from '../../schedulingjobs/jobs/entities/raw-job.entity';
import { Job } from '../../my-jobs/entities/job.entity';

@Injectable()
export class ReportJobService {
    private readonly logger = new Logger(ReportJobService.name);

    constructor(
        @InjectRepository(ReportJob)
        private readonly reportJobRepository: Repository<ReportJob>,
        @InjectRepository(RawJob)
        private readonly rawJobRepository: Repository<RawJob>,
        @InjectRepository(Job)
        private readonly trackedJobRepository: Repository<Job>,
    ) {}

    private isForeignKeyViolation(error: any): boolean {
        return error?.code === '23503'; // Postgres foreign_key_violation
    }

    private async resolveReportableRawJobId(jobId: number): Promise<number> {
        // Fast path: incoming id already points to api.raw_jobs.
        const rawJob = await this.rawJobRepository.findOne({
            where: { id: jobId },
            select: ['id'],
        });
        if (rawJob) {
            return rawJob.id;
        }

        // Fallback: incoming id may be cp.jobs tracking id from My Jobs flow.
        const trackedJob = await this.trackedJobRepository.findOne({
            where: { id: jobId },
            select: ['id', 'apiJobId', 'jobLink'],
        });

        if (trackedJob?.apiJobId) {
            const byApiId = await this.rawJobRepository.findOne({
                where: { api_job_id: trackedJob.apiJobId },
                select: ['id'],
            });
            if (byApiId) {
                return byApiId.id;
            }
        }

        if (trackedJob?.jobLink) {
            const byLink = await this.rawJobRepository.findOne({
                where: { job_link: trackedJob.jobLink },
                select: ['id'],
            });
            if (byLink) {
                return byLink.id;
            }
        }

        throw new NotFoundException('Job not found for reporting');
    }

    async reportJob(userId: number, jobId: number, reportReason?: string): Promise<ReportJob> {
        const numericJobId = Number(jobId);
        if (!Number.isFinite(numericJobId) || numericJobId <= 0) {
            throw new BadRequestException('Invalid job id');
        }

        let resolvedJobId: number | null = null;
        try {
            resolvedJobId = await this.resolveReportableRawJobId(numericJobId);
        } catch {
            resolvedJobId = null;
        }

        // Try both ids to support environments where FK may point differently.
        const candidateJobIds = Array.from(
            new Set([resolvedJobId, numericJobId].filter((id): id is number => !!id)),
        );

        let lastError: any = null;

        for (const candidateJobId of candidateJobIds) {
            try {
                const report = this.reportJobRepository.create({
                    userId,
                    jobId: candidateJobId,
                    reportReason: reportReason ?? null,
                });
                return await this.reportJobRepository.save(report);
            } catch (error: any) {
                lastError = error;
                if (this.isForeignKeyViolation(error)) {
                    this.logger.warn(
                        `Report insert FK violation for candidate job id ${candidateJobId}; trying next candidate if available.`,
                    );
                    continue;
                }
                throw error;
            }
        }

        if (lastError && this.isForeignKeyViolation(lastError)) {
            const constraint = String(lastError?.constraint || '');
            if (constraint.includes('report_job_user_id_fkey')) {
                throw new NotFoundException(
                    'Authenticated user record does not exist in cp.users',
                );
            }
            throw new BadRequestException(
                'Unable to report this job due to invalid job mapping in current environment',
            );
        }

        throw new NotFoundException('Job not found for reporting');
    }
}
