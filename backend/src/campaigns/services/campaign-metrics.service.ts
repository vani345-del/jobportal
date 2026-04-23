/**
 * Campaign Metrics Service
 *
 * Handles metrics calculation and webhook event processing for campaigns:
 * - Process SendGrid webhook events (delivered, bounce, dropped, open, click, spamreport)
 * - Aggregate failures by category for dashboard display
 * - Calculate individual campaign metrics
 * - Calculate dashboard metrics for monthly aggregates
 *
 * @requirements 8.2, 8.3, 8.4, 10.3, 18.1, 18.2, 18.3, 18.4, 18.5, 18.6
 */

import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource } from 'typeorm';
import {
  Campaign,
  CampaignStatus,
  CampaignRecipient,
  RecipientStatus,
  CampaignFailedDelivery,
  FailureCategory,
} from '../entities';
import { CampaignMetrics, DashboardMetrics } from '../interfaces';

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
 */
export interface SendGridWebhookEvent {
  event: SendGridEventType;
  email: string;
  timestamp: number;
  sg_message_id?: string;
  reason?: string;
  type?: string; // bounce type: invalid, full, blocked
  category?: string[];
  custom_args?: {
    campaign_id?: string;
    user_id?: string;
    recipient_id?: string;
  };
}

/**
 * Failure aggregation result
 */
export interface FailureAggregation {
  category: FailureCategory;
  count: number;
}

/**
 * CampaignMetricsService
 *
 * Provides metrics calculation and webhook event processing for the campaign system.
 */
@Injectable()
export class CampaignMetricsService {
  private readonly logger = new Logger(CampaignMetricsService.name);

  constructor(
    @InjectRepository(Campaign)
    private readonly campaignRepo: Repository<Campaign>,
    @InjectRepository(CampaignRecipient)
    private readonly recipientRepo: Repository<CampaignRecipient>,
    @InjectRepository(CampaignFailedDelivery)
    private readonly failedDeliveryRepo: Repository<CampaignFailedDelivery>,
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
   * - bounce/dropped: Increment failed_count, create failed delivery log
   * - open: Increment opened_count (deduplicated per recipient)
   * - click: Increment clicked_count (deduplicated per recipient)
   * - spamreport: Create failed delivery log with spam_reported category
   *
   * @param event - SendGrid webhook event
   * @returns True if the event was processed successfully
   *
   * @requirements 12.1, 12.2, 12.3, 12.4, 12.5, 12.6, 12.7
   */
  async updateMetricsFromWebhook(event: SendGridWebhookEvent): Promise<boolean> {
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

      // Find recipient by email and campaign
      const recipient = await this.recipientRepo.findOne({
        where: {
          campaign_id: campaignId,
          email: event.email,
        },
      });

      // Process event based on type
      switch (event.event) {
        case 'delivered':
          await this.handleDeliveredEvent(campaignId, recipient);
          break;

        case 'bounce':
        case 'dropped':
          await this.handleFailureEvent(campaignId, event, recipient);
          break;

        case 'open':
          await this.handleOpenEvent(campaignId, recipient);
          break;

        case 'click':
          await this.handleClickEvent(campaignId, recipient);
          break;

        case 'spamreport':
          await this.handleSpamReportEvent(campaignId, event, recipient);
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
  private async handleDeliveredEvent(
    campaignId: number,
    recipient: CampaignRecipient | null,
  ): Promise<void> {
    // Increment campaign delivered count
    await this.incrementCampaignCount(campaignId, 'delivered_count');

    // Update recipient status if found
    if (recipient) {
      await this.recipientRepo.update(recipient.id, {
        status: RecipientStatus.DELIVERED,
        delivered_at: new Date(),
      });
    }

    this.logger.debug(`Delivered event processed for campaign ${campaignId}`);
  }

  /**
   * Handle bounce/dropped event - increment failed_count and create failure log
   */
  private async handleFailureEvent(
    campaignId: number,
    event: SendGridWebhookEvent,
    recipient: CampaignRecipient | null,
  ): Promise<void> {
    // Increment campaign failed count
    await this.incrementCampaignCount(campaignId, 'failed_count');

    // Update recipient status if found
    if (recipient) {
      const status =
        event.event === 'bounce'
          ? RecipientStatus.BOUNCED
          : RecipientStatus.FAILED;

      await this.recipientRepo.update(recipient.id, { status });
    }

    // Categorize and record the failure
    const category = CampaignFailedDelivery.categorizeWebhookEvent(
      event.event,
      event.type,
      event.reason,
    );

    await this.recordFailedDelivery(
      campaignId,
      event.email,
      event.reason || `${event.event}: ${event.type || 'unknown'}`,
      category,
      event.type,
      { event: event.event, type: event.type, reason: event.reason },
    );

    this.logger.debug(
      `Failure event (${event.event}) processed for campaign ${campaignId}: ${category}`,
    );
  }

  /**
   * Handle open event - increment opened_count with deduplication
   */
  private async handleOpenEvent(
    campaignId: number,
    recipient: CampaignRecipient | null,
  ): Promise<void> {
    // Check for deduplication - only count first open per recipient
    if (recipient && recipient.opened_at) {
      this.logger.debug(
        `Duplicate open event for recipient ${recipient.id}, skipping`,
      );
      return;
    }

    // Increment campaign opened count
    await this.incrementCampaignCount(campaignId, 'opened_count');

    // Update recipient status if found and not already opened
    if (recipient && !recipient.opened_at) {
      await this.recipientRepo.update(recipient.id, {
        status: RecipientStatus.OPENED,
        opened_at: new Date(),
      });
    }

    this.logger.debug(`Open event processed for campaign ${campaignId}`);
  }

  /**
   * Handle click event - increment clicked_count with deduplication
   */
  private async handleClickEvent(
    campaignId: number,
    recipient: CampaignRecipient | null,
  ): Promise<void> {
    // Check for deduplication - only count first click per recipient
    if (recipient && recipient.clicked_at) {
      this.logger.debug(
        `Duplicate click event for recipient ${recipient.id}, skipping`,
      );
      return;
    }

    // Increment campaign clicked count
    await this.incrementCampaignCount(campaignId, 'clicked_count');

    // Update recipient status if found and not already clicked
    if (recipient && !recipient.clicked_at) {
      await this.recipientRepo.update(recipient.id, {
        status: RecipientStatus.CLICKED,
        clicked_at: new Date(),
      });
    }

    this.logger.debug(`Click event processed for campaign ${campaignId}`);
  }

  /**
   * Handle spam report event - create failure log with spam_reported category
   */
  private async handleSpamReportEvent(
    campaignId: number,
    event: SendGridWebhookEvent,
    recipient: CampaignRecipient | null,
  ): Promise<void> {
    // Update recipient status if found
    if (recipient) {
      await this.recipientRepo.update(recipient.id, {
        status: RecipientStatus.FAILED,
      });
    }

    // Record the spam report as a failed delivery
    await this.recordFailedDelivery(
      campaignId,
      event.email,
      'Recipient marked email as spam',
      FailureCategory.SPAM_REPORTED,
      undefined,
      { event: event.event },
    );

    this.logger.debug(`Spam report processed for campaign ${campaignId}`);
  }

  // ============================================================================
  // Failure Aggregation
  // ============================================================================

  /**
   * Aggregate failures by category for a campaign
   *
   * Returns counts of failures grouped by failure category for dashboard display.
   *
   * @param campaignId - Campaign ID
   * @returns Array of failure aggregations by category
   *
   * @requirements 10.3
   */
  async aggregateFailuresByCategory(
    campaignId: number,
  ): Promise<FailureAggregation[]> {
    const result = await this.failedDeliveryRepo
      .createQueryBuilder('failure')
      .select('failure.failure_category', 'category')
      .addSelect('COUNT(*)', 'count')
      .where('failure.campaign_id = :campaignId', { campaignId })
      .groupBy('failure.failure_category')
      .getRawMany();

    return result.map((row) => ({
      category: row.category as FailureCategory,
      count: parseInt(row.count, 10),
    }));
  }

  /**
   * Get failure breakdown as a record for API response
   *
   * @param campaignId - Campaign ID
   * @returns Record mapping failure categories to counts
   */
  async getFailureBreakdown(
    campaignId: number,
  ): Promise<Record<FailureCategory, number>> {
    const aggregations = await this.aggregateFailuresByCategory(campaignId);

    // Initialize all categories with 0
    const breakdown: Record<FailureCategory, number> = {
      [FailureCategory.INVALID_ADDRESS]: 0,
      [FailureCategory.MAILBOX_FULL]: 0,
      [FailureCategory.SERVER_TIMEOUT]: 0,
      [FailureCategory.RATE_LIMITED]: 0,
      [FailureCategory.BOUNCED]: 0,
      [FailureCategory.SPAM_REPORTED]: 0,
      [FailureCategory.OTHER]: 0,
    };

    // Populate with actual counts
    for (const agg of aggregations) {
      breakdown[agg.category] = agg.count;
    }

    return breakdown;
  }

  // ============================================================================
  // Campaign Metrics Calculation
  // ============================================================================

  /**
   * Calculate metrics for a specific campaign
   *
   * Calculates:
   * - deliveryRate = (deliveredCount / sentCount) * 100
   * - failureRate = (failedCount / sentCount) * 100
   * - openRate = (openedCount / deliveredCount) * 100
   * - clickRate = (clickedCount / openedCount) * 100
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

    // Calculate rates with proper handling of division by zero
    // Round to 2 decimal places
    const deliveryRate =
      sentCount > 0
        ? Math.round((deliveredCount / sentCount) * 10000) / 100
        : 0;

    const failureRate =
      sentCount > 0
        ? Math.round((failedCount / sentCount) * 10000) / 100
        : 0;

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
   * Returns:
   * - Total campaigns sent this month
   * - Average delivery rate across all campaigns
   * - Average open rate across all campaigns
   * - Total recipients reached this month
   *
   * Metrics are calculated from completed campaigns only.
   *
   * @returns Dashboard metrics
   *
   * @requirements 18.1, 18.2, 18.3, 18.4, 18.5, 18.6
   */
  async calculateDashboardMetrics(): Promise<DashboardMetrics> {
    // Get date range for current month
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

    // Count total and active campaigns
    const totalCampaigns = await this.campaignRepo.count();
    const activeCampaigns = await this.campaignRepo.count({
      where: { status: CampaignStatus.IN_PROGRESS as unknown as number },
    });

    // Aggregate metrics from completed campaigns this month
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

    // Calculate average rates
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
   *
   * @param startDate - Start of date range
   * @param endDate - End of date range
   * @returns Dashboard metrics for the date range
   */
  async calculateDashboardMetricsForRange(
    startDate: Date,
    endDate: Date,
  ): Promise<DashboardMetrics> {
    // Count total and active campaigns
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

    // Aggregate metrics from completed campaigns in range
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

    // Calculate average rates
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
   * Extract campaign ID from webhook event custom args
   */
  private extractCampaignId(event: SendGridWebhookEvent): number | null {
    const campaignIdStr = event.custom_args?.campaign_id;
    if (!campaignIdStr) {
      return null;
    }

    const campaignId = parseInt(campaignIdStr, 10);
    return isNaN(campaignId) ? null : campaignId;
  }

  /**
   * Increment a campaign count field atomically
   */
  private async incrementCampaignCount(
    campaignId: number,
    field: 'sent_count' | 'delivered_count' | 'failed_count' | 'opened_count' | 'clicked_count',
  ): Promise<void> {
    await this.campaignRepo
      .createQueryBuilder()
      .update(Campaign)
      .set({ [field]: () => `${field} + 1` })
      .where('id = :id', { id: campaignId })
      .execute();
  }

  /**
   * Record a failed delivery in the database
   */
  private async recordFailedDelivery(
    campaignId: number,
    recipientEmail: string,
    failureReason: string,
    failureCategory: FailureCategory,
    errorCode?: string,
    rawError?: Record<string, unknown>,
  ): Promise<void> {
    try {
      const failedDelivery = this.failedDeliveryRepo.create({
        campaign_id: campaignId,
        recipient_email: recipientEmail,
        failure_reason: failureReason,
        failure_category: failureCategory,
        error_code: errorCode || null,
        raw_error: rawError || null,
      });

      await this.failedDeliveryRepo.save(failedDelivery);

      this.logger.debug(
        `Recorded failed delivery for ${recipientEmail} in campaign ${campaignId}: ${failureCategory}`,
      );
    } catch (error) {
      // Log but don't fail the main operation
      this.logger.error(
        `Failed to record failed delivery: ${error?.message}`,
        error?.stack,
      );
    }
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
