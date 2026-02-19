import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bull';
import type { Queue } from 'bull';
import { Cron, CronExpression } from '@nestjs/schedule';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class SchedulerService implements OnModuleInit {
  private readonly logger = new Logger(SchedulerService.name);
  private isEnabled: boolean;

  constructor(
    @InjectQueue('job-fetch-queue') private jobFetchQueue: Queue,
    private configService: ConfigService,
  ) {
    this.isEnabled =
      this.configService.get('JOB_FETCH_ENABLED', 'true') === 'true';
  }

  async onModuleInit() {
    // Clean up any stuck jobs on startup
    await this.cleanupStuckJobs();

    if (this.isEnabled) {
      this.logger.log('Job fetch scheduler is ENABLED');
      // Schedule an immediate job fetch on startup (optional)
      const runOnStartup =
        this.configService.get('JOB_FETCH_RUN_ON_STARTUP', 'false') === 'true';
      if (runOnStartup) {
        this.logger.log('Running initial job fetch on startup...');
        await this.scheduleJobFetch('startup');
      }
    } else {
      this.logger.warn(
        'Job fetch scheduler is DISABLED. Set JOB_FETCH_ENABLED=true to enable.',
      );
    }
  }

  /**
   * Scheduled job fetch - runs every 3 hours
   */
  // @Cron('0 */3 * * *') // Every 3 hours at minute 0
  async handleScheduledJobFetch() {
    if (!this.isEnabled) {
      this.logger.debug('Scheduled job fetch skipped - scheduler is disabled');
      return;
    }

    this.logger.log('Running scheduled job fetch (every 3 hours)');
    await this.scheduleJobFetch('scheduled');
  }

  /**
   * Scheduled cleanup - runs daily at 2 AM
   */
  // @Cron('0 2 * * *') // Daily at 2 AM
  async handleScheduledCleanup() {
    if (!this.isEnabled) {
      return;
    }

    this.logger.log('Running scheduled job cleanup (daily at 2 AM)');

    await this.jobFetchQueue.add(
      'cleanup-old-jobs',
      { daysOld: 90 },
      {
        attempts: 3,
        backoff: {
          type: 'exponential',
          delay: 5000,
        },
      },
    );
  }

  /**
   * Schedule a job fetch task
   */
  async scheduleJobFetch(source: string = 'manual'): Promise<void> {
    const searchQueries = this.configService
      .get(
        'JOB_SEARCH_QUERIES',
        'software engineer,data scientist,product manager,frontend developer,backend developer',
      )
      .split(',')
      .map((q) => q.trim());

    const locations = this.configService
      .get(
        'JOB_SEARCH_LOCATIONS',
        'United States,Remote,San Francisco,New York,Austin',
      )
      .split(',')
      .map((l) => l.trim());

    const maxResults = parseInt(
      this.configService.get('JOB_FETCH_BATCH_SIZE', '100'),
      10,
    );

    const job = await this.jobFetchQueue.add(
      'fetch-jobs',
      {
        searchQueries,
        locations,
        maxResults,
        source,
      },
      {
        attempts: 3,
        backoff: {
          type: 'exponential',
          delay: 5000,
        },
        removeOnComplete: false, // Keep completed jobs for history
        removeOnFail: false, // Keep failed jobs for debugging
      },
    );

    this.logger.log(`Job fetch task scheduled with ID: ${job.id}`);
  }

  /**
   * Get the status of the job fetch queue
   */
  async getQueueStatus(): Promise<{
    waiting: number;
    active: number;
    completed: number;
    failed: number;
    delayed: number;
    isPaused: boolean;
  }> {
    const [waiting, active, completed, failed, delayed] = await Promise.all([
      this.jobFetchQueue.getWaitingCount(),
      this.jobFetchQueue.getActiveCount(),
      this.jobFetchQueue.getCompletedCount(),
      this.jobFetchQueue.getFailedCount(),
      this.jobFetchQueue.getDelayedCount(),
    ]);

    const isPaused = await this.jobFetchQueue.isPaused();

    return {
      waiting,
      active,
      completed,
      failed,
      delayed,
      isPaused,
    };
  }

  /**
   * Get recent job fetch history
   */
  async getJobHistory(limit: number = 10): Promise<any[]> {
    const jobs = await this.jobFetchQueue.getJobs(
      ['completed', 'failed'],
      0,
      limit - 1,
    );

    return jobs.map((job) => ({
      id: job.id,
      name: job.name,
      data: job.data,
      status: job.finishedOn ? 'completed' : 'failed',
      createdAt: new Date(job.timestamp),
      completedAt: job.finishedOn ? new Date(job.finishedOn) : null,
      failedReason: job.failedReason,
      result: job.returnvalue,
    }));
  }

  /**
   * Clean up stuck or stale jobs
   */
  private async cleanupStuckJobs(): Promise<void> {
    try {
      // Clean jobs older than 7 days
      const jobs = await this.jobFetchQueue.getJobs(['completed', 'failed']);
      const sevenDaysAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;

      let cleanedCount = 0;
      for (const job of jobs) {
        if (job.timestamp < sevenDaysAgo) {
          await job.remove();
          cleanedCount++;
        }
      }

      if (cleanedCount > 0) {
        this.logger.log(`Cleaned up ${cleanedCount} old jobs from queue`);
      }

      // Clean stuck active jobs (active for more than 1 hour)
      const activeJobs = await this.jobFetchQueue.getActive();
      const oneHourAgo = Date.now() - 60 * 60 * 1000;

      for (const job of activeJobs) {
        if (job.timestamp < oneHourAgo) {
          await job.moveToFailed({ message: 'Job stuck for more than 1 hour' });
          this.logger.warn(`Moved stuck job ${job.id} to failed queue`);
        }
      }
    } catch (error) {
      this.logger.error('Error cleaning up stuck jobs:', error);
    }
  }

  /**
   * Pause the job fetch queue
   */
  async pauseQueue(): Promise<void> {
    await this.jobFetchQueue.pause();
    this.logger.log('Job fetch queue paused');
  }

  /**
   * Resume the job fetch queue
   */
  async resumeQueue(): Promise<void> {
    await this.jobFetchQueue.resume();
    this.logger.log('Job fetch queue resumed');
  }

  /**
   * Clear all jobs from the queue
   */
  async clearQueue(): Promise<void> {
    await this.jobFetchQueue.empty();
    this.logger.log('Job fetch queue cleared');
  }
}
