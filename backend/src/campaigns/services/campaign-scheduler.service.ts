import { Injectable, Logger, OnModuleInit, Optional } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bull';
import type { Queue } from 'bull';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { EventEmitter2, OnEvent } from '@nestjs/event-emitter';
import { Cron, CronExpression } from '@nestjs/schedule';
import { Campaign, CampaignStatus, CampaignStatusNumeric } from '../entities';
import {
  CAMPAIGN_QUEUE_NAME,
  CAMPAIGN_JOB_NAME,
  CAMPAIGN_SCHEDULER_JOB_NAME,
} from '../constants/campaign.constants';

/**
 * Event payload for campaign scheduling
 */
interface CampaignScheduleEvent {
  campaignId: number;
  scheduledAt: Date;
}

/**
 * Event payload for campaign launch
 */
interface CampaignLaunchEvent {
  campaignId: number;
}

/**
 * Event payload for campaign cancellation
 */
interface CampaignCancelEvent {
  campaignId: number;
}

/**
 * CampaignSchedulerService
 *
 * Manages campaign scheduling and execution timing:
 * - Schedules campaigns for future execution using BullMQ delayed jobs
 * - Polls for due campaigns and triggers execution
 * - Recovers interrupted campaigns on server restart
 * - Listens to campaign events for scheduling operations
 *
 * @requirements 6.5, 6.6, 6.7, 17.5, 17.6
 */
@Injectable()
export class CampaignSchedulerService implements OnModuleInit {
  private readonly logger = new Logger(CampaignSchedulerService.name);

  /**
   * Job ID prefix for campaign scheduled jobs
   * Used to identify and manage campaign-specific jobs in the queue
   */
  private readonly JOB_ID_PREFIX = 'campaign-';

  constructor(
    @Optional()
    @InjectQueue(CAMPAIGN_QUEUE_NAME)
    private readonly campaignQueue: Queue | undefined,
    @InjectRepository(Campaign)
    private readonly campaignRepo: Repository<Campaign>,
    private readonly eventEmitter: EventEmitter2,
  ) {}

  // ============================================================================
  // Lifecycle Hooks
  // ============================================================================

  /**
   * Initialize the scheduler on module startup
   *
   * - Recovers any campaigns that were in_progress when the server restarted
   * - Logs startup information
   *
   * @requirements 17.5, 17.6
   */
  async onModuleInit(): Promise<void> {
    this.logger.log('CampaignSchedulerService initializing...');

    try {
      // Recover any interrupted campaigns
      await this.recoverInterruptedCampaigns();

      // Re-schedule any scheduled campaigns that might have been missed
      await this.rescheduleExistingCampaigns();

      this.logger.log('CampaignSchedulerService initialized successfully');
    } catch (error) {
      const err = error as Error;
      this.logger.error(
        `Failed to initialize CampaignSchedulerService: ${err.message}`,
        err.stack,
      );
    }
  }

  // ============================================================================
  // Event Listeners
  // ============================================================================

  /**
   * Handle campaign.schedule event
   *
   * Schedules a campaign for future execution by adding a delayed job to the queue.
   *
   * @param payload - Event payload containing campaignId and scheduledAt
   *
   * @requirements 6.5
   */
  @OnEvent('campaign.schedule')
  async handleCampaignSchedule(payload: CampaignScheduleEvent): Promise<void> {
    this.logger.log(
      `Received campaign.schedule event for campaign ${payload.campaignId}`,
    );

    try {
      await this.scheduleExecution(
        payload.campaignId,
        new Date(payload.scheduledAt),
      );
    } catch (error) {
      const err = error as Error;
      this.logger.error(
        `Failed to schedule campaign ${payload.campaignId}: ${err.message}`,
        err.stack,
      );
    }
  }

  /**
   * Handle campaign.cancel_schedule event
   *
   * Cancels a scheduled campaign by removing its job from the queue.
   *
   * @param payload - Event payload containing campaignId
   *
   * @requirements 6.6, 6.7
   */
  @OnEvent('campaign.cancel_schedule')
  async handleCampaignCancelSchedule(
    payload: CampaignCancelEvent,
  ): Promise<void> {
    this.logger.log(
      `Received campaign.cancel_schedule event for campaign ${payload.campaignId}`,
    );

    try {
      await this.cancelScheduledExecution(payload.campaignId);
    } catch (error) {
      const err = error as Error;
      this.logger.error(
        `Failed to cancel scheduled campaign ${payload.campaignId}: ${err.message}`,
        err.stack,
      );
    }
  }

  /**
   * Handle campaign.launch event
   *
   * Immediately adds a campaign to the processing queue.
   *
   * @param payload - Event payload containing campaignId
   */
  @OnEvent('campaign.launch')
  async handleCampaignLaunch(payload: CampaignLaunchEvent): Promise<void> {
    this.logger.log(
      `Received campaign.launch event for campaign ${payload.campaignId}`,
    );

    try {
      await this.executeScheduledCampaign(payload.campaignId);
    } catch (error) {
      const err = error as Error;
      this.logger.error(
        `Failed to launch campaign ${payload.campaignId}: ${err.message}`,
        err.stack,
      );
    }
  }

  // ============================================================================
  // Scheduling Methods
  // ============================================================================

  /**
   * Schedule a campaign for future execution
   *
   * Adds a delayed job to the Bull queue that will trigger at the scheduled time.
   *
   * @param campaignId - ID of the campaign to schedule
   * @param scheduledAt - When to execute the campaign
   *
   * @requirements 6.5
   */
  async scheduleExecution(
    campaignId: number,
    scheduledAt: Date,
  ): Promise<void> {
    const jobId = this.getJobId(campaignId);
    const delay = scheduledAt.getTime() - Date.now();

    // Don't schedule if the time has already passed
    if (delay <= 0) {
      this.logger.warn(
        `Scheduled time for campaign ${campaignId} has already passed, executing immediately`,
      );
      await this.executeScheduledCampaign(campaignId);
      return;
    }

    // Remove any existing job for this campaign
    await this.removeExistingJob(campaignId);

    // If queue is not available, log warning and rely on cron job
    if (!this.campaignQueue) {
      this.logger.warn(
        `Campaign queue not available, campaign ${campaignId} will be executed by cron job at ${scheduledAt.toISOString()}`,
      );
      return;
    }

    // Add new delayed job
    await this.campaignQueue.add(
      CAMPAIGN_SCHEDULER_JOB_NAME,
      { campaignId },
      {
        jobId,
        delay,
        removeOnComplete: true,
        removeOnFail: false,
      },
    );

    this.logger.log(
      `Campaign ${campaignId} scheduled for execution at ${scheduledAt.toISOString()} (delay: ${delay}ms)`,
    );
  }

  /**
   * Cancel a scheduled campaign execution
   *
   * Removes the delayed job from the queue.
   *
   * @param campaignId - ID of the campaign to cancel
   *
   * @requirements 6.6, 6.7
   */
  async cancelScheduledExecution(campaignId: number): Promise<void> {
    await this.removeExistingJob(campaignId);
    this.logger.log(`Cancelled scheduled execution for campaign ${campaignId}`);
  }

  /**
   * Reschedule a campaign execution
   *
   * Updates the scheduled time by removing the old job and creating a new one.
   *
   * @param campaignId - ID of the campaign to reschedule
   * @param newScheduledAt - New scheduled time
   *
   * @requirements 6.6
   */
  async rescheduleExecution(
    campaignId: number,
    newScheduledAt: Date,
  ): Promise<void> {
    // Remove existing job
    await this.cancelScheduledExecution(campaignId);

    // Schedule with new time
    await this.scheduleExecution(campaignId, newScheduledAt);

    this.logger.log(
      `Campaign ${campaignId} rescheduled for ${newScheduledAt.toISOString()}`,
    );
  }

  // ============================================================================
  // Periodic Checks
  // ============================================================================

  /**
   * Periodically check for scheduled campaigns that are due
   *
   * Runs every minute to catch any campaigns that might have been missed
   * (e.g., if the server was down when a campaign was supposed to execute).
   *
   * @requirements 6.5
   */
  @Cron(CronExpression.EVERY_MINUTE)
  async checkAndExecuteScheduledCampaigns(): Promise<void> {
    try {
      const now = new Date();

      // Find campaigns that are scheduled and due
      // Status is stored as bigint, so we need to check for null or specific values
      // For now, skip this check if no campaigns have string status
      const dueCampaigns = await this.runWithTransientRetry(
        'Scheduled campaign check',
        () =>
          this.campaignRepo
            .createQueryBuilder('campaign')
            .where('campaign.scheduled_at <= :now', { now })
            .andWhere('campaign.scheduled_at IS NOT NULL')
            .getMany(),
      );

      // Filter to only scheduled campaigns
      const scheduledCampaigns = dueCampaigns.filter((c) => {
        const numericStatus =
          typeof c.status === 'string' ? parseInt(c.status, 10) : c.status;
        return numericStatus === CampaignStatusNumeric.SCHEDULED;
      });

      if (scheduledCampaigns.length === 0) {
        return;
      }

      this.logger.log(
        `Found ${scheduledCampaigns.length} due campaign(s) to execute`,
      );

      for (const campaign of scheduledCampaigns) {
        try {
          await this.executeScheduledCampaign(campaign.id);
        } catch (error) {
          const err = error as Error;
          this.logger.error(
            `Failed to execute due campaign ${campaign.id}: ${err.message}`,
            err.stack,
          );
        }
      }
    } catch (error) {
      const err = error as Error;
      this.logger.error(
        `Error checking for scheduled campaigns: ${err.message}`,
        err.stack,
      );
    }
  }

  // ============================================================================
  // Recovery Methods
  // ============================================================================

  /**
   * Recover campaigns that were interrupted by server restart
   *
   * Finds campaigns that were in_progress when the server restarted
   * and marks them as paused so they can be manually resumed.
   *
   * @requirements 17.5, 17.6
   */
  async recoverInterruptedCampaigns(): Promise<void> {
    try {
      // Find all campaigns and filter in memory to handle mixed status types
      const allCampaigns = await this.runWithTransientRetry(
        'Interrupted campaign recovery',
        () => this.campaignRepo.find(),
      );

      const interruptedCampaigns = allCampaigns.filter((c) => {
        const numericStatus =
          typeof c.status === 'string' ? parseInt(c.status, 10) : c.status;
        return numericStatus === CampaignStatusNumeric.IN_PROGRESS;
      });

      if (interruptedCampaigns.length === 0) {
        this.logger.log('No interrupted campaigns found');
        return;
      }

      this.logger.warn(
        `Found ${interruptedCampaigns.length} interrupted campaign(s), marking as paused`,
      );

      // Mark each campaign as paused
      for (const campaign of interruptedCampaigns) {
        try {
          campaign.status = CampaignStatusNumeric.PAUSED;
          campaign.paused_at = new Date();
          await this.campaignRepo.save(campaign);

          this.logger.log(
            `Campaign ${campaign.id} marked as paused due to server restart`,
          );

          // Emit event for any listeners
          this.eventEmitter.emit('campaign.interrupted', {
            campaignId: campaign.id,
            reason: 'server_restart',
          });
        } catch (error) {
          const err = error as Error;
          this.logger.error(
            `Failed to pause interrupted campaign ${campaign.id}: ${err.message}`,
            err.stack,
          );
        }
      }
    } catch (error) {
      const err = error as Error;
      this.logger.error(
        `Error recovering interrupted campaigns: ${err.message}`,
        err.stack,
      );
    }
  }

  // ============================================================================
  // Private Methods
  // ============================================================================

  /**
   * Execute a scheduled campaign
   *
   * Adds the campaign to the processing queue for immediate execution.
   *
   * @param campaignId - ID of the campaign to execute
   */
  private async executeScheduledCampaign(campaignId: number): Promise<void> {
    // Verify campaign still exists and is in correct state
    const campaign = await this.runWithTransientRetry(
      `Load campaign ${campaignId}`,
      () =>
        this.campaignRepo.findOne({
          where: { id: campaignId },
        }),
    );

    if (!campaign) {
      this.logger.warn(`Campaign ${campaignId} not found, skipping execution`);
      return;
    }

    const status = campaign.status;

    // Convert to number if it's a string (PostgreSQL bigint returns as string)
    const numericStatus =
      typeof status === 'string' ? parseInt(status, 10) : status;

    // Only execute if campaign is scheduled or in_progress (for resume)
    if (
      numericStatus !== CampaignStatusNumeric.SCHEDULED &&
      numericStatus !== CampaignStatusNumeric.IN_PROGRESS
    ) {
      this.logger.warn(
        `Campaign ${campaignId} is in status ${status}, skipping execution`,
      );
      return;
    }

    // If queue is not available, emit event for processor to handle directly
    if (!this.campaignQueue) {
      this.logger.warn(
        `Campaign queue not available, emitting process event for campaign ${campaignId}`,
      );
      this.eventEmitter.emit('campaign.process', { campaignId });
      return;
    }

    // Add job to processing queue
    await this.campaignQueue.add(
      CAMPAIGN_JOB_NAME,
      { campaignId },
      {
        jobId: `${this.JOB_ID_PREFIX}process-${campaignId}-${Date.now()}`,
        removeOnComplete: true,
        removeOnFail: false,
      },
    );

    this.logger.log(`Campaign ${campaignId} added to processing queue`);
  }

  /**
   * Re-schedule existing scheduled campaigns on startup
   *
   * Ensures all scheduled campaigns have jobs in the queue.
   */
  private async rescheduleExistingCampaigns(): Promise<void> {
    try {
      // Find all campaigns and filter in memory to handle mixed status types
      const allCampaigns = await this.runWithTransientRetry(
        'Campaign reschedule scan',
        () => this.campaignRepo.find(),
      );

      const scheduledCampaigns = allCampaigns.filter((c) => {
        const numericStatus =
          typeof c.status === 'string' ? parseInt(c.status, 10) : c.status;
        return numericStatus === CampaignStatusNumeric.SCHEDULED;
      });

      if (scheduledCampaigns.length === 0) {
        return;
      }

      this.logger.log(
        `Re-scheduling ${scheduledCampaigns.length} existing scheduled campaign(s)`,
      );

      for (const campaign of scheduledCampaigns) {
        if (campaign.scheduled_at) {
          try {
            await this.scheduleExecution(campaign.id, campaign.scheduled_at);
          } catch (error) {
            const err = error as Error;
            this.logger.error(
              `Failed to re-schedule campaign ${campaign.id}: ${err.message}`,
              err.stack,
            );
          }
        }
      }
    } catch (error) {
      const err = error as Error;
      this.logger.error(
        `Error re-scheduling existing campaigns: ${err.message}`,
        err.stack,
      );
    }
  }

  /**
   * Remove an existing job for a campaign from the queue
   *
   * @param campaignId - ID of the campaign
   */
  private async removeExistingJob(campaignId: number): Promise<void> {
    if (!this.campaignQueue) {
      return;
    }

    const jobId = this.getJobId(campaignId);

    try {
      const job = await this.campaignQueue.getJob(jobId);
      if (job) {
        await job.remove();
        this.logger.debug(`Removed existing job ${jobId} from queue`);
      }
    } catch (error) {
      // Job might not exist, which is fine
      this.logger.debug(
        `Could not remove job ${jobId}: ${(error as Error).message}`,
      );
    }
  }

  /**
   * Generate a job ID for a campaign
   *
   * @param campaignId - ID of the campaign
   * @returns Job ID string
   */
  private getJobId(campaignId: number): string {
    return `${this.JOB_ID_PREFIX}schedule-${campaignId}`;
  }

  private isTransientDbDisconnectError(error: unknown): boolean {
    const message = String(
      (error as Error | undefined)?.message || '',
    ).toLowerCase();
    return (
      message.includes('connection terminated unexpectedly') ||
      message.includes('connection terminated') ||
      message.includes('econnreset') ||
      message.includes('ecconnreset') ||
      message.includes('server closed the connection unexpectedly')
    );
  }

  private async runWithTransientRetry<T>(
    actionLabel: string,
    operation: () => Promise<T>,
  ): Promise<T> {
    try {
      return await operation();
    } catch (error) {
      if (!this.isTransientDbDisconnectError(error)) {
        throw error;
      }

      this.logger.warn(
        `${actionLabel} failed due to transient DB disconnect. Retrying once.`,
      );
      return await operation();
    }
  }
}
