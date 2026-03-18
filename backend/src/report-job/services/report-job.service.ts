import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ReportJob } from '../entities/report-job.entity';

@Injectable()
export class ReportJobService {
    constructor(
        @InjectRepository(ReportJob)
        private readonly reportJobRepository: Repository<ReportJob>,
    ) {}

    async reportJob(userId: number, jobId: number, reportReason?: string): Promise<ReportJob> {
        const report = this.reportJobRepository.create({
            userId,
            jobId,
            reportReason: reportReason ?? null,
        });
        return this.reportJobRepository.save(report);
    }
}
