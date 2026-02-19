import { Process, Processor } from '@nestjs/bull';
import { Logger } from '@nestjs/common';
import type { Job } from 'bull';
import { JobsService } from '../services/jobs.service';

export interface JobFetchData {
  searchQueries?: string[];
  locations?: string[];
  maxResults?: number;
  source?: string; // 'manual' or 'scheduled'
}

@Processor('job-fetch-queue')
export class JobFetchProcessor {
  private readonly logger = new Logger(JobFetchProcessor.name);

  constructor(private readonly jobsService: JobsService) { }

  @Process('fetch-jobs')
  async handleFetchJobs(job: Job<JobFetchData>) {
    this.logger.log(
      `Starting job fetch process. Job ID: ${job.id}, Source: ${job.data.source}`,
    );

    try {
      const result = await this.jobsService.fetchAndStoreJobs({
        searchQueries: job.data.searchQueries,
        locations: job.data.locations,
        maxResults: job.data.maxResults,
      });

      this.logger.log(
        `Job fetch completed. Total: ${result.totalJobs}, New: ${result.newJobs}, Updated: ${result.updatedJobs}, New Companies: ${result.newCompanies}`,
      );

      if (result.errors.length > 0) {
        this.logger.warn(
          `Job fetch had ${result.errors.length} errors:`,
          result.errors.slice(0, 5),
        );
      }

      return result;
    } catch (error) {
      this.logger.error(`Job fetch failed: ${error.message}`, error.stack);
      throw error; // This will cause the job to be retried based on Bull configuration
    }
  }

  @Process('cleanup-old-jobs')
  async handleCleanupOldJobs(job: Job<{ daysOld: number }>) {
    this.logger.log(
      `Starting cleanup of jobs older than ${job.data.daysOld} days`,
    );

    try {
      const affectedCount = await this.jobsService.cleanupOldJobs(
        job.data.daysOld,
      );
      this.logger.log(
        `Cleanup completed. Marked ${affectedCount} jobs as inactive.`,
      );
      return { affectedCount };
    } catch (error) {
      this.logger.error(`Cleanup failed: ${error.message}`, error.stack);
      throw error;
    }
  }
}
