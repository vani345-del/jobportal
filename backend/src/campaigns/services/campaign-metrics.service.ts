/**
 * Campaign Metrics Service
 *
 * Handles metrics calculation and webhook event processing for campaigns:
 * - Process SendGrid webhook events (delivered, bounce, dropped, open, click, spamreport)
 * - Calculate individual campaign metrics
 * - Calculate dashboard metrics for monthly aggregates
 *
 * Open/click deduplication uses the Bull queue's Redis client via an in-memory
 * Set as a lightweight fallback (Redis SETNX is used when the queue client is available).
 *
 * @requirements 8.2, 8.3, 8.4, 18.1, 18.2, 18.3, 18.4, 18.5, 18.6
 */

import { Injectable, Logger, Optional } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource } from 'typeorm';
import { InjectQueue } from '@nestjs/bull';
import type { Queue } from 'bull';
import { Campaign, CampaignStatus } from '../entities';
import { CampaignMetrics, DashboardMetrics } from '../interfaces';
import { CAMPAIGN_QUEUE_NAME } from '../constants/campaign.constants';

/**
 * SendGrid webhook event types
 */
export type SendGridEventType =
  | 'delivered'
  | 'bounce'
  | 'dropped'
  | 'open'
  | 'click'
  | 'spamreport';

/**
 * SendGrid webhook event payload
 *
 * Note on `custom_args`: in SendGrid's Event Webhook, the values you set
 * via `customArgs` on the outgoing send are flattened directly onto each
 * event object — they are NOT nested under a `custom_args` key. We keep
 * the optional `custom_args` field for backwards-compatibility with old
 * tests/replays, and accept the flattened shape via the index signature.
 */
export interface SendGridWebhookEvent {
  event: SendGridEventType;
  email: string;
  timestamp: number;
  sg_message_id?: string;
  reason?: string;
  type?: string; // bounce type: invalid, full, blocked
  category?: string[];
  /** Flattened custom args (this is what SendGrid actually sends). */
  campaign_id?: string;
  user_id?: string;
  recipient_id?: string;
  /** Legacy nested form, kept for tests and manual replays. */
  custom_args?: {
    campaign_id?: string;
    user_id?: string;
    recipient_id?: string;
  };
  // Allow any additional flattened keys (idempotency_key, custom_tag, etc.)
  [key: string]: unknown;
}

/**
 * CampaignMetricsService
 *
 * Provides metrics calculation and webhook event processing for the campaign system.
 * All per-recipient tracking has been removed — only aggregate counts on the
 * campaigns table are updated.
 */
@Injectable()
export class CampaignMetricsService {
  private readonly logger = new Logger(CampaignMetricsService.name);

  /**
   * In-memory deduplication sets for opens and clicks.
   * Key: `campaign:{id}:opens:{email}` or `campaign:{id}:clicks:{email}`
   * Used as fallback when Redis is unavailable.
   */
  private readonly dedupSets = new Set<string>();

  constructor(
    @InjectRepository(Campaign)
    private readonly campaignRepo: Repository<Campaign>,
    @Optional()
    @InjectQueue(CAMPAIGN_QUEUE_NAME)
    private readonly campaignQueue: Queue | undefined,
    private readonly dataSource: DataSource,
  ) {}

  // ============================================================================
  // Webhook Event Processing
  // ============================================================================

  /**
   * Update campaign metrics from a SendGrid webhook event
   *
   * Handles the following events:
   * - delivered: Increment delivered_count
   * - bounce/dropped: Increment failed_count
   * - open: Increment opened_count (deduplicated per email)
   * - click: Increment clicked_count (deduplicated per email)
   * - spamreport: Increment failed_count
   *
   * @param event - SendGrid webhook event
   * @returns True if the event was processed successfully
   *
   * @requirements 12.1, 12.2, 12.3, 12.4, 12.5, 12.6, 12.7
   */
  async updateMetricsFromWebhook(
    event: SendGridWebhookEvent,
  ): Promise<boolean> {
    try {
      // Extract campaign ID from custom args
      const campaignId = this.extractCampaignId(event);
      if (!campaignId) {
        this.logger.debug(
          `Webhook event ${event.event} has no campaign_id, skipping`,
        );
        return false;
      }

      // Verify campaign exists
      const campaign = await this.campaignRepo.findOne({
        where: { id: campaignId },
      });

      if (!campaign) {
        this.logger.warn(
          `Campaign ${campaignId} not found for webhook event ${event.event}`,
        );
        return false;
      }

      // Process event based on type — aggregate counts only, no per-recipient writes
      switch (event.event) {
        case 'delivered':
          await this.handleDeliveredEvent(campaignId);
          break;

        case 'bounce':
        case 'dropped':
          await this.handleFailureEvent(campaignId, event);
          break;

        case 'open':
          await this.handleOpenEvent(campaignId, event.email);
          break;

        case 'click':
          await this.handleClickEvent(campaignId, event.email);
          break;

        case 'spamreport':
          await this.handleSpamReportEvent(campaignId);
          break;

        default:
          this.logger.debug(`Unhandled webhook event type: ${event.event}`);
          return false;
      }

      return true;
    } catch (error) {
      this.logger.error(
        `Error processing webhook event: ${error?.message}`,
        error?.stack,
      );
      return false;
    }
  }

  /**
   * Handle delivered event - increment delivered_count
   */
  private async handleDeliveredEvent(campaignId: number): Promise<void> {
    await this.incrementCampaignCount(campaignId, 'delivered_count');
    this.logger.log(`[METRICS] delivered_count++ for campaign ${campaignId}`);
  }

  /**
   * Handle bounce/dropped event - increment failed_count
   */
  private async handleFailureEvent(
    campaignId: number,
    event: SendGridWebhookEvent,
  ): Promise<void> {
    await this.incrementCampaignCount(campaignId, 'failed_count');
    this.logger.debug(
      `Failure event (${event.event}) processed for campaign ${campaignId}`,
    );
  }

  /**
   * Handle open event - increment opened_count with deduplication
   * Uses Redis SETNX via the Bull queue client when available,
   * falls back to an in-memory Set.
   */
  private async handleOpenEvent(
    campaignId: number,
    email: string,
  ): Promise<void> {
    const dedupKey = `campaign:${campaignId}:opens:${email}`;
    const isNew = await this.deduplicate(dedupKey);
    if (!isNew) {
      this.logger.debug(
        `Duplicate open event for ${email} in campaign ${campaignId}, skipping`,
      );
      return;
    }

    await this.incrementCampaignCount(campaignId, 'opened_count');
    this.logger.debug(`Open event processed for campaign ${campaignId}`);
  }

  /**
   * Handle click event - increment clicked_count with deduplication
   */
  private async handleClickEvent(
    campaignId: number,
    email: string,
  ): Promise<void> {
    const dedupKey = `campaign:${campaignId}:clicks:${email}`;
    const isNew = await this.deduplicate(dedupKey);
    if (!isNew) {
      this.logger.debug(
        `Duplicate click event for ${email} in campaign ${campaignId}, skipping`,
      );
      return;
    }

    await this.incrementCampaignCount(campaignId, 'clicked_count');
    this.logger.debug(`Click event processed for campaign ${campaignId}`);
  }

  /**
   * Handle spam report event - increment failed_count
   */
  private async handleSpamReportEvent(campaignId: number): Promise<void> {
    await this.incrementCampaignCount(campaignId, 'failed_count');
    this.logger.debug(`Spam report processed for campaign ${campaignId}`);
  }

  // ============================================================================
  // Campaign Metrics Calculation
  // ============================================================================

  /**
   * Calculate metrics for a specific campaign
   *
   * @param campaignId - Campaign ID
   * @returns Campaign metrics
   *
   * @requirements 8.2, 8.3, 8.4
   */
  async calculateCampaignMetrics(campaignId: number): Promise<CampaignMetrics> {
    const campaign = await this.campaignRepo.findOne({
      where: { id: campaignId },
    });

    if (!campaign) {
      return this.getEmptyMetrics();
    }

    const sentCount = campaign.sent_count || 0;
    const deliveredCount = campaign.delivered_count || 0;
    const failedCount = campaign.failed_count || 0;
    const openedCount = campaign.opened_count || 0;
    const clickedCount = campaign.clicked_count || 0;

    const deliveryRate =
      sentCount > 0
        ? Math.round((deliveredCount / sentCount) * 10000) / 100
        : 0;

    const failureRate =
      sentCount > 0 ? Math.round((failedCount / sentCount) * 10000) / 100 : 0;

    const openRate =
      deliveredCount > 0
        ? Math.round((openedCount / deliveredCount) * 10000) / 100
        : 0;

    const clickRate =
      openedCount > 0
        ? Math.round((clickedCount / openedCount) * 10000) / 100
        : 0;

    return {
      deliveryRate,
      failureRate,
      openRate,
      clickRate,
      sentCount,
      deliveredCount,
      failedCount,
      openedCount,
      clickedCount,
    };
  }

  // ============================================================================
  // Dashboard Metrics Calculation
  // ============================================================================

  /**
   * Calculate aggregated dashboard metrics for the current month
   *
   * @returns Dashboard metrics
   *
   * @requirements 18.1, 18.2, 18.3, 18.4, 18.5, 18.6
   */
  async calculateDashboardMetrics(): Promise<DashboardMetrics> {
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

    const totalCampaigns = await this.campaignRepo.count();
    const activeCampaigns = await this.campaignRepo.count({
      where: { status: CampaignStatus.IN_PROGRESS as unknown as number },
    });

    const result = await this.campaignRepo
      .createQueryBuilder('campaign')
      .select('SUM(campaign.sent_count)', 'totalSent')
      .addSelect('SUM(campaign.delivered_count)', 'totalDelivered')
      .addSelect('SUM(campaign.failed_count)', 'totalFailed')
      .addSelect('SUM(campaign.opened_count)', 'totalOpened')
      .where('campaign.created_on >= :startOfMonth', { startOfMonth })
      .andWhere('campaign.status = :status', {
        status: CampaignStatus.COMPLETED,
      })
      .getRawOne();

    const totalSent = parseInt(result?.totalSent || '0', 10);
    const totalDelivered = parseInt(result?.totalDelivered || '0', 10);
    const totalFailed = parseInt(result?.totalFailed || '0', 10);
    const totalOpened = parseInt(result?.totalOpened || '0', 10);

    const averageDeliveryRate =
      totalSent > 0
        ? Math.round((totalDelivered / totalSent) * 10000) / 100
        : 0;

    const averageOpenRate =
      totalDelivered > 0
        ? Math.round((totalOpened / totalDelivered) * 10000) / 100
        : 0;

    return {
      totalCampaigns,
      activeCampaigns,
      totalSent,
      totalDelivered,
      totalFailed,
      averageDeliveryRate,
      averageOpenRate,
    };
  }

  /**
   * Calculate dashboard metrics for a specific date range
   */
  async calculateDashboardMetricsForRange(
    startDate: Date,
    endDate: Date,
  ): Promise<DashboardMetrics> {
    const totalCampaigns = await this.campaignRepo
      .createQueryBuilder('campaign')
      .where('campaign.created_on >= :startDate', { startDate })
      .andWhere('campaign.created_on <= :endDate', { endDate })
      .getCount();

    const activeCampaigns = await this.campaignRepo
      .createQueryBuilder('campaign')
      .where('campaign.created_on >= :startDate', { startDate })
      .andWhere('campaign.created_on <= :endDate', { endDate })
      .andWhere('campaign.status = :status', {
        status: CampaignStatus.IN_PROGRESS,
      })
      .getCount();

    const result = await this.campaignRepo
      .createQueryBuilder('campaign')
      .select('SUM(campaign.sent_count)', 'totalSent')
      .addSelect('SUM(campaign.delivered_count)', 'totalDelivered')
      .addSelect('SUM(campaign.failed_count)', 'totalFailed')
      .addSelect('SUM(campaign.opened_count)', 'totalOpened')
      .where('campaign.created_on >= :startDate', { startDate })
      .andWhere('campaign.created_on <= :endDate', { endDate })
      .andWhere('campaign.status = :status', {
        status: CampaignStatus.COMPLETED,
      })
      .getRawOne();

    const totalSent = parseInt(result?.totalSent || '0', 10);
    const totalDelivered = parseInt(result?.totalDelivered || '0', 10);
    const totalFailed = parseInt(result?.totalFailed || '0', 10);
    const totalOpened = parseInt(result?.totalOpened || '0', 10);

    const averageDeliveryRate =
      totalSent > 0
        ? Math.round((totalDelivered / totalSent) * 10000) / 100
        : 0;

    const averageOpenRate =
      totalDelivered > 0
        ? Math.round((totalOpened / totalDelivered) * 10000) / 100
        : 0;

    return {
      totalCampaigns,
      activeCampaigns,
      totalSent,
      totalDelivered,
      totalFailed,
      averageDeliveryRate,
      averageOpenRate,
    };
  }

  // ============================================================================
  // Helper Methods
  // ============================================================================

  /**
   * Deduplicate an event using Redis SETNX when available, or in-memory Set as fallback.
   * Returns true if this is a new (non-duplicate) event.
   *
   * @param key - Deduplication key
   * @returns true if new, false if duplicate
   */
  private async deduplicate(key: string): Promise<boolean> {
    // Try Redis via Bull queue client
    if (this.campaignQueue) {
      try {
        const client = await this.campaignQueue.client;
        if (client && client.status === 'ready') {
          const result = await (client as any).setnx(key, '1');
          if (result === 1) {
            // Set TTL of 90 days
            await (client as any).expire(key, 90 * 24 * 3600);
            return true;
          }
          return false;
        }
      } catch (redisError) {
        this.logger.warn(
          `Redis dedup failed for key ${key}, falling back to in-memory: ${redisError?.message}`,
        );
      }
    }

    // Fallback: in-memory Set (resets on restart, but prevents duplicates within a session)
    if (this.dedupSets.has(key)) {
      return false;
    }
    this.dedupSets.add(key);
    return true;
  }

  /**
   * Extract campaign ID from a SendGrid webhook event.
   *
   * SendGrid flattens any `customArgs` you set on the outgoing send
   * directly onto the event object. We check the flattened position
   * first (`event.campaign_id`), then fall back to the legacy nested
   * `event.custom_args.campaign_id` shape so manual replays and old
   * fixtures keep working.
   */
  private extractCampaignId(event: SendGridWebhookEvent): number | null {
    const raw =
      (event as any).campaign_id ??
      event.custom_args?.campaign_id ??
      null;
    if (raw === null || raw === undefined || raw === '') {
      return null;
    }
    const campaignId = parseInt(String(raw), 10);
    return isNaN(campaignId) ? null : campaignId;
  }

  /**
   * Increment a campaign count field atomically.
   *
   * Also bumps `updated_on` so the scheduler watchdog can detect stalled
   * campaigns. TypeORM's `@UpdateDateColumn` is only honored on
   * `repo.save()`, not on raw `UPDATE` query builders.
   */
  private async incrementCampaignCount(
    campaignId: number,
    field:
      | 'sent_count'
      | 'delivered_count'
      | 'failed_count'
      | 'opened_count'
      | 'clicked_count',
  ): Promise<void> {
    await this.campaignRepo
      .createQueryBuilder()
      .update(Campaign)
      .set({
        [field]: () => `${field} + 1`,
        updated_on: () => 'NOW()',
      })
      .where('id = :id', { id: campaignId })
      .execute();
  }

  /**
   * Get empty metrics object
   */
  private getEmptyMetrics(): CampaignMetrics {
    return {
      deliveryRate: 0,
      failureRate: 0,
      openRate: 0,
      clickRate: 0,
      sentCount: 0,
      deliveredCount: 0,
      failedCount: 0,
      openedCount: 0,
      clickedCount: 0,
    };
  }
}
