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

  /**
   * Per-campaign rolling window of failed `queue.add(...)` timestamps.
   * If three or more failures land in a 60-second window for the same
   * campaign we emit `campaign.failed` with reason `queue_unavailable`.
   * In-memory only; reset on process restart.
   */
  private readonly recentLaunchFailures = new Map<number, number[]>();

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
   * Resolve the configured recovery mode for interrupted campaigns.
   *
   * Reads `CAMPAIGN_RECOVERY_MODE` (case-insensitive). Anything other
   * than `pause` or `fail` falls back to `requeue` (the default). This
   * keeps the legacy pause-on-restart behavior available as a one-flag
   * rollback without redeploying.
   */
  private resolveRecoveryMode(): 'requeue' | 'pause' | 'fail' {
    const raw = (process.env.CAMPAIGN_RECOVERY_MODE ?? 'requeue')
      .toString()
      .trim()
      .toLowerCase();
    if (raw === 'pause' || raw === 'fail') {
      return raw;
    }
    return 'requeue';
  }

  /**
   * Recover campaigns that were interrupted by server restart
   *
   * For each campaign found in `IN_PROGRESS`:
   *   - if the last update was more than 24 hours ago → mark FAILED with
   *     reason `recovery_timeout_24h`;
   *   - else, in `pause` mode → preserve legacy behavior and pause it;
   *   - else, in `fail` mode → mark FAILED with reason `recovery_fail_mode`;
   *   - else (`requeue`, default) → log the resume and re-enqueue via
   *     `executeScheduledCampaign`.
   *
   * Uses existing `updated_on` (or `started_at`) — no schema changes.
   *
   * @requirements 3.1, 3.2, 3.3, 3.4, 3.5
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

      const mode = this.resolveRecoveryMode();
      this.logger.warn(
        `Found ${interruptedCampaigns.length} interrupted campaign(s); recovery mode = ${mode}`,
      );

      const STALE_MS = 24 * 60 * 60 * 1000;
      const now = Date.now();

      for (const campaign of interruptedCampaigns) {
        try {
          // Determine staleness using whatever timestamp the entity actually
          // carries. The Campaign entity uses `updated_on` (not `updated_at`)
          // and falls back to `started_at` and finally to "now" so a row
          // with no timestamps is treated as fresh.
          const entityAny = campaign as unknown as {
            updated_at?: Date | null;
            updated_on?: Date | null;
            started_at?: Date | null;
          };
          const referenceTime =
            entityAny.updated_at?.getTime?.() ??
            entityAny.updated_on?.getTime?.() ??
            entityAny.started_at?.getTime?.() ??
            now;
          const isStale = now - referenceTime > STALE_MS;

          if (isStale) {
            campaign.status = CampaignStatusNumeric.FAILED;
            await this.campaignRepo.save(campaign);
            this.logger.warn(
              `Campaign ${campaign.id} stale > 24h, marked FAILED (reason=recovery_timeout_24h)`,
            );
            this.eventEmitter.emit('campaign.failed', {
              campaignId: campaign.id,
              reason: 'recovery_timeout_24h',
            });
            continue;
          }

          if (mode === 'pause') {
            // Legacy behavior — preserved for instant rollback via env var.
            campaign.status = CampaignStatusNumeric.PAUSED;
            campaign.paused_at = new Date();
            await this.campaignRepo.save(campaign);
            this.logger.log(
              `Campaign ${campaign.id} paused (recovery mode = pause)`,
            );
            this.eventEmitter.emit('campaign.interrupted', {
              campaignId: campaign.id,
              reason: 'server_restart',
            });
            continue;
          }

          if (mode === 'fail') {
            campaign.status = CampaignStatusNumeric.FAILED;
            await this.campaignRepo.save(campaign);
            this.logger.warn(
              `Campaign ${campaign.id} failed (reason=recovery_fail_mode)`,
            );
            this.eventEmitter.emit('campaign.failed', {
              campaignId: campaign.id,
              reason: 'recovery_fail_mode',
            });
            continue;
          }

          // Default: requeue and resume processing.
          this.logger.log(
            `Recovering campaign ${campaign.id} from sent_count ${campaign.sent_count ?? 0}`,
          );
          await this.executeScheduledCampaign(campaign.id);
        } catch (error) {
          const err = error as Error;
          this.logger.error(
            `Failed to recover interrupted campaign ${campaign.id}: ${err.message}`,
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

    // Add job to processing queue. Wrap in try/catch so a Redis outage
    // doesn't leave the campaign in IN_PROGRESS forever (RC1 + Req 2.1).
    try {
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
    } catch (error) {
      const err = error as Error;
      this.logger.error(
        `Failed to enqueue campaign ${campaignId}: ${err.message}`,
        err.stack,
      );
      this.recordLaunchFailure(campaignId);
    }
  }

  /**
   * Record a `queue.add` failure for a campaign. Maintains a rolling
   * 60-second window of failure timestamps; if three or more failures
   * land in that window we emit `campaign.failed` with reason
   * `queue_unavailable` so the campaign is not stuck silently.
   */
  private recordLaunchFailure(campaignId: number): void {
    const now = Date.now();
    const windowMs = 60 * 1000;
    const failures = this.recentLaunchFailures.get(campaignId) ?? [];

    // Prune old entries.
    const recent = failures.filter((ts) => now - ts < windowMs);
    recent.push(now);
    this.recentLaunchFailures.set(campaignId, recent);

    if (recent.length >= 3) {
      this.logger.error(
        `Campaign ${campaignId} hit ${recent.length} queue.add failures in 60s; emitting campaign.failed (queue_unavailable)`,
      );
      this.eventEmitter.emit('campaign.failed', {
        campaignId,
        reason: 'queue_unavailable',
      });
      this.recentLaunchFailures.delete(campaignId);
    }
  }

  /**
   * Watchdog: detects campaigns that have been IN_PROGRESS with no
   * apparent updates for over an hour and logs an ERROR so operators
   * can intervene. Runs every 5 minutes.
   *
   * Uses the existing timestamp column on `campaigns` (the entity uses
   * `updated_on`, falling back to `started_at` if not present). No
   * schema changes.
   *
   * @requirements 5.5
   */
  @Cron(CronExpression.EVERY_5_MINUTES)
  async detectStuckCampaigns(): Promise<void> {
    const cutoff = new Date(Date.now() - 60 * 60 * 1000);
    try {
      // Probe the metadata to find the column used for "last update".
      const metadata = this.campaignRepo.metadata;
      const hasUpdatedAt = metadata.columns.some(
        (c) => c.propertyName === 'updated_at',
      );
      const hasUpdatedOn = metadata.columns.some(
        (c) => c.propertyName === 'updated_on',
      );
      const hasStartedAt = metadata.columns.some(
        (c) => c.propertyName === 'started_at',
      );

      const timestampColumn = hasUpdatedAt
        ? 'updated_at'
        : hasUpdatedOn
          ? 'updated_on'
          : hasStartedAt
            ? 'started_at'
            : null;

      const qb = this.campaignRepo
        .createQueryBuilder('c')
        .where('c.status = :s', { s: CampaignStatusNumeric.IN_PROGRESS });

      if (timestampColumn) {
        qb.andWhere(`c.${timestampColumn} < :cutoff`, { cutoff });
      }

      const stuck = await qb.getMany();

      if (stuck.length === 0) {
        return;
      }

      for (const c of stuck) {
        const ref = (c as unknown as Record<string, Date | null | undefined>)[
          timestampColumn ?? ''
        ];
        const refStr =
          ref &&
          typeof ref === 'object' &&
          typeof ref.toISOString === 'function'
            ? ref.toISOString()
            : 'unknown';
        this.logger.error(
          `STUCK CAMPAIGN ${c.id}: IN_PROGRESS with no updates since ${refStr} (sent=${c.sent_count ?? 0})`,
        );
      }
    } catch (err) {
      this.logger.error(
        `detectStuckCampaigns failed: ${(err as Error).message}`,
      );
    }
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
