/**
 * Campaign Processor Service
 *
 * Handles the actual processing of email campaigns including:
 * - Main processing loop with batch processing
 * - Individual recipient email sending
 * - Error handling with retry logic
 * - Pause/Resume/Cancel handlers
 * - Circuit breaker and rate limiter integration
 *
 * @requirements 7.1, 7.2, 7.3, 7.4, 8.1, 8.5, 8.6, 9.1, 9.2, 9.3, 9.4, 9.5, 9.6, 9.7, 9.8,
 *               10.1, 10.2, 11.2, 11.4, 11.6, 11.7
 */

import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource } from 'typeorm';
import { EventEmitter2, OnEvent } from '@nestjs/event-emitter';
import { Campaign, CampaignStatus } from '../entities';
import { normalizeLocationFilter } from '../entities';
import { CircuitBreaker, RateLimiter } from '../utils';
import { BatchResult, RecipientResult } from '../interfaces';
import { EmailQueueService } from '../../email/email-queue.service';
import {
  DEFAULT_BATCH_SIZE,
  RATE_LIMIT_PAUSE_DURATION,
  CAMPAIGN_EVENTS,
  CAMPAIGN_TEMPLATE_ROLE,
  CAMPAIGN_CUSTOM_TAG,
  SENDGRID_CUSTOM_ARGS,
} from '../constants/campaign.constants';
import {
  CampaignAudienceService,
  RecipientInfo,
} from './campaign-audience.service';

/**
 * Maximum number of retries for 5xx errors
 */
const MAX_RETRIES = 3;

/**
 * Base delay for exponential backoff (in milliseconds)
 */
const BASE_BACKOFF_DELAY = 1000;

/**
 * CampaignProcessorService
 *
 * Processes email campaigns by sending emails to recipients in batches.
 * Implements circuit breaker pattern and rate limiting to handle failures gracefully.
 */
@Injectable()
export class CampaignProcessorService {
  private readonly logger = new Logger(CampaignProcessorService.name);

  /**
   * Map of campaign IDs to their processing state
   * Used to track pause/cancel requests
   */
  private readonly processingState = new Map<
    number,
    { paused: boolean; cancelled: boolean }
  >();

  /**
   * Per-campaign resume attempt counter (in-memory only).
   *
   * Incremented before every `campaign.resume` invocation so the
   * idempotency keys we generate for a resumed run differ from the keys
   * used on the original launch. This prevents `EmailQueueService` from
   * silently dropping resumed sends as "duplicates" (RC4 in the
   * campaign-bulk-email-stuck-in-progress spec).
   *
   * Not persisted: a fresh process starts from 0, which is correct
   * because the offset cursor (`campaigns.sent_count`) ensures we only
   * re-send to recipients past the cursor.
   */
  private readonly resumeAttempt = new Map<number, number>();

  /**
   * Circuit breaker instance for tracking failure rates
   */
  private readonly circuitBreaker: CircuitBreaker;

  /**
   * Rate limiter instance for controlling email send rate
   */
  private readonly rateLimiter: RateLimiter;

  constructor(
    @InjectRepository(Campaign)
    private readonly campaignRepo: Repository<Campaign>,
    private readonly emailQueueService: EmailQueueService,
    private readonly audienceService: CampaignAudienceService,
    private readonly eventEmitter: EventEmitter2,
    private readonly dataSource: DataSource,
  ) {
    this.circuitBreaker = new CircuitBreaker();
    this.rateLimiter = new RateLimiter();
  }

  // ============================================================================
  // Main Processing Loop
  // ============================================================================

  /**
   * Process a campaign by sending emails to all recipients in batches
   *
   * @param campaignId - ID of the campaign to process
   *
   * @requirements 7.1, 7.4, 8.1, 8.5, 8.6, 9.6, 9.8
   */
  async processCampaign(campaignId: number): Promise<void> {
    try {
      const campaign = await this.campaignRepo.findOne({
        where: { id: campaignId },
      });

      if (!campaign) {
        this.logger.error(`Campaign ${campaignId} not found`);
        return;
      }

      // Initialize processing state
      this.processingState.set(campaignId, { paused: false, cancelled: false });

      // Reset circuit breaker for new campaign
      this.circuitBreaker.reset();
      this.rateLimiter.reset();

      // Update status to in_progress
      await this.updateCampaignStatus(campaignId, CampaignStatus.IN_PROGRESS);
      this.eventEmitter.emit(CAMPAIGN_EVENTS.started, { campaignId });

      this.logger.log(`Campaign ${campaignId} started processing`);

      let offset = Number(campaign.sent_count ?? 0);
      let hasMore = true;

      while (hasMore) {
        // Check for pause/cancel requests between batches
        const state = this.processingState.get(campaignId);

        if (state?.cancelled) {
          this.logger.log(
            `Campaign ${campaignId} cancelled at offset ${offset}`,
          );
          this.processingState.delete(campaignId);
          return;
        }

        if (state?.paused) {
          this.logger.log(`Campaign ${campaignId} paused at offset ${offset}`);
          this.processingState.delete(campaignId);
          return;
        }

        // Check circuit breaker state before each batch
        if (this.circuitBreaker.isOpen()) {
          this.logger.error(`Circuit breaker open for campaign ${campaignId}`);
          await this.updateCampaignStatus(campaignId, CampaignStatus.FAILED);
          this.eventEmitter.emit(CAMPAIGN_EVENTS.failed, {
            campaignId,
            reason: 'Circuit breaker triggered - excessive failures',
          });
          this.processingState.delete(campaignId);
          return;
        }

        try {
          const result = await this.processBatch(campaign, offset);
          hasMore = result.hasMore;
          offset += DEFAULT_BATCH_SIZE;

          this.eventEmitter.emit(CAMPAIGN_EVENTS.batchCompleted, {
            campaignId,
            batchNumber: result.batchNumber,
            processed: result.processed,
            failed: result.failed,
          });
        } catch (batchError) {
          // Log but don't crash - continue with next batch if possible
          this.logger.error(
            `Batch at offset ${offset} failed for campaign ${campaignId}: ${batchError?.message}`,
            batchError?.stack,
          );

          // If it's a rate limit error, pause and retry
          if (this.isRateLimitError(batchError)) {
            this.logger.warn(
              `Rate limit hit for campaign ${campaignId}, pausing for ${RATE_LIMIT_PAUSE_DURATION / 1000} seconds`,
            );
            await this.sleep(RATE_LIMIT_PAUSE_DURATION);
            continue; // Retry same batch
          }

          // For other errors, skip to next batch
          offset += DEFAULT_BATCH_SIZE;
        }
      }

      // Campaign completed successfully
      await this.updateCampaignStatus(campaignId, CampaignStatus.COMPLETED);
      await this.updateCampaignCompletedAt(campaignId);
      this.eventEmitter.emit(CAMPAIGN_EVENTS.completed, { campaignId });

      this.logger.log(`Campaign ${campaignId} completed successfully`);
    } catch (error) {
      // Top-level catch - log and mark as failed, but never crash
      this.logger.error(
        `Campaign ${campaignId} failed with unhandled error: ${error?.message}`,
        error?.stack,
      );

      try {
        await this.updateCampaignStatus(campaignId, CampaignStatus.FAILED);
        this.eventEmitter.emit(CAMPAIGN_EVENTS.failed, {
          campaignId,
          reason: error?.message || 'Unknown error',
        });
      } catch (statusError) {
        this.logger.error(
          `Failed to update campaign status: ${statusError?.message}`,
        );
      }
    } finally {
      // Clean up processing state
      this.processingState.delete(campaignId);
    }
  }

  // ============================================================================
  // Batch Processing
  // ============================================================================

  /**
   * Process a batch of recipients
   *
   * @param campaign - The campaign being processed
   * @param offset - Current offset into the audience
   * @param batchSize - Number of recipients per batch (default: 100)
   * @returns Batch processing result
   *
   * @requirements 7.1, 7.2, 7.3, 7.4
   */
  async processBatch(
    campaign: Campaign,
    offset: number,
    batchSize: number = DEFAULT_BATCH_SIZE,
  ): Promise<BatchResult> {
    const campaignId = campaign.id;

    // Load recipients for this batch
    const recipients = await this.loadRecipientBatch(
      campaign,
      offset,
      batchSize,
    );

    let processed = 0;
    let failed = 0;
    let skipped = 0;

    for (const recipient of recipients) {
      // Check for pause/cancel between recipients
      const state = this.processingState.get(campaignId);
      if (state?.paused || state?.cancelled) {
        break;
      }

      // Use rate limiter before each email send
      await this.rateLimiter.acquire();

      const result = await this.processRecipient(campaignId, recipient);

      if (result.skipped) {
        // Skipped (e.g. duplicate idempotency key) — neither processed
        // nor failed. Don't tick the circuit breaker either; this isn't a
        // backend health signal.
        skipped++;
      } else if (result.success) {
        this.circuitBreaker.recordSuccess();
        processed++;
      } else {
        this.circuitBreaker.recordFailure();
        failed++;
      }

      // Check circuit breaker after each send
      if (this.circuitBreaker.isOpen()) {
        this.logger.warn(
          `Circuit breaker opened during batch at offset ${offset} for campaign ${campaignId}`,
        );
        break;
      }
    }

    // Determine if there are more batches
    const hasMore = recipients.length === batchSize;

    const batchNumber = Math.floor(offset / batchSize);
    this.logger.log(
      `Campaign ${campaignId} batch ${batchNumber}: processed=${processed} failed=${failed} skipped=${skipped} hasMore=${hasMore}`,
    );

    return {
      batchNumber,
      processed,
      failed,
      skipped,
      hasMore,
    };
  }

  /**
   * Process a single recipient - send email via EmailQueueService
   *
   * @param campaignId - ID of the campaign
   * @param recipient - Recipient to process
   * @returns Result of processing the recipient
   *
   * @requirements 7.2, 7.3
   */
  async processRecipient(
    campaignId: number,
    recipient: RecipientInfo,
  ): Promise<RecipientResult> {
    try {
      // Get campaign details for email content
      const campaign = await this.campaignRepo.findOne({
        where: { id: campaignId },
      });

      if (!campaign) {
        return {
          success: false,
          recipientId: recipient.userId,
          error: 'Campaign not found',
        };
      }

      // Send email via EmailQueueService
      const result = await this.emailQueueService.enqueueTemplatedEmail({
        customTag: CAMPAIGN_CUSTOM_TAG,
        templateRole: CAMPAIGN_TEMPLATE_ROLE,
        recipientEmail: recipient.email,
        targetUserId: recipient.userId ?? undefined,
        variables: {
          subject: campaign.subject || '',
          body: campaign.body_content || '',
          campaignName: campaign.name,
          [SENDGRID_CUSTOM_ARGS.campaignId]: campaignId,
          [SENDGRID_CUSTOM_ARGS.userId]: recipient.userId,
        },
        idempotencyKey: this.buildIdempotencyKey(campaignId, recipient.userId),
      });

      if (result.queued) {
        // Increment sent count
        await this.incrementCampaignCount(campaignId, 'sent_count');

        return {
          success: true,
          recipientId: recipient.userId,
          messageId: result.idempotencyKey,
        };
      } else {
        // Email was not queued (possibly duplicate)
        if (result.duplicate) {
          // Duplicate idempotency key — the email queue refused to enqueue
          // because it has already seen this key. We treat this as a
          // *skip*, not a success: no email was sent on this attempt, so
          // we MUST NOT bump `sent_count`. The previous behavior silently
          // returned success here, which caused resumed campaigns to
          // appear stuck (RC4 in the spec).
          this.logger.warn(
            `Duplicate idempotency key ${result.idempotencyKey} for campaign ${campaignId} recipient ${recipient.email}; not counted as sent`,
          );
          return {
            success: false,
            skipped: true,
            recipientId: recipient.userId,
            messageId: result.idempotencyKey,
            error: 'duplicate_idempotency_key',
          };
        }

        // Failed to queue
        await this.incrementCampaignCount(campaignId, 'failed_count');

        return {
          success: false,
          recipientId: recipient.userId,
          error: result.reason || 'Failed to queue email',
        };
      }
    } catch (error) {
      return this.handleRecipientError(campaignId, recipient, error);
    }
  }

  /**
   * Build the idempotency key sent to `EmailQueueService` for a recipient.
   *
   * The key includes the per-process `resumeAttempt` counter so a resumed
   * campaign produces a fresh key for each recipient — preventing the
   * email queue from incorrectly reporting them as duplicates when the
   * original launch never actually delivered the message.
   */
  private buildIdempotencyKey(
    campaignId: number,
    userId: number | string | null | undefined,
  ): string {
    const attempt = this.resumeAttempt.get(campaignId) ?? 0;
    return `campaign-${campaignId}-user-${userId ?? 'anon'}-attempt-${attempt}`;
  }

  /**
   * Load a batch of recipients using offset-based pagination via the audience service
   *
   * @param campaign - The campaign being processed
   * @param offset - Number of rows to skip
   * @param batchSize - Number of recipients per batch
   * @returns Array of recipients for this batch
   */
  async loadRecipientBatch(
    campaign: Campaign,
    offset: number,
    batchSize: number,
  ): Promise<RecipientInfo[]> {
    const f = normalizeLocationFilter(campaign.location_filter);
    return this.audienceService.getRecipientsWithPagination({
      targetAudience: campaign.target_audience ?? undefined,
      cities: f.cities,
      states: f.states,
      countries: f.countries,
      locations: f.locations,
      offset,
      limit: batchSize,
    });
  }

  // ============================================================================
  // Error Handling
  // ============================================================================

  /**
   * Handle errors when processing a recipient
   * Implements exponential backoff for 5xx errors and marks 4xx as permanent failures
   *
   * @param campaignId - ID of the campaign
   * @param recipient - Recipient that failed
   * @param error - The error that occurred
   * @param retryCount - Current retry count
   * @returns Result of handling the error
   *
   * @requirements 9.1, 9.2, 9.3, 9.4, 9.7, 10.1, 10.2
   */
  private async handleRecipientError(
    campaignId: number,
    recipient: RecipientInfo,
    error: any,
    retryCount: number = 0,
  ): Promise<RecipientResult> {
    const errorCode = this.extractErrorCode(error);
    const errorMessage = error?.message || 'Unknown error';

    this.logger.warn(
      `Error processing recipient ${recipient.userId} for campaign ${campaignId}: ${errorMessage}`,
    );

    // Check if it's a rate limit error (429)
    if (errorCode === 429) {
      // Rate limit - pause and retry
      this.logger.warn(
        `Rate limit hit for recipient ${recipient.userId}, pausing for ${RATE_LIMIT_PAUSE_DURATION / 1000} seconds`,
      );
      await this.sleep(RATE_LIMIT_PAUSE_DURATION);

      // Retry the recipient
      return this.processRecipient(campaignId, recipient);
    }

    // Check if it's a 5xx error (retryable)
    if (errorCode >= 500 && errorCode < 600) {
      if (retryCount < MAX_RETRIES) {
        // Exponential backoff
        const delay = BASE_BACKOFF_DELAY * Math.pow(2, retryCount);
        this.logger.warn(
          `5xx error for recipient ${recipient.userId}, retrying in ${delay}ms (attempt ${retryCount + 1}/${MAX_RETRIES})`,
        );
        await this.sleep(delay);

        // Retry with incremented count
        return this.handleRecipientError(
          campaignId,
          recipient,
          error,
          retryCount + 1,
        );
      }

      // Max retries exceeded - mark as failed
      this.logger.error(
        `Max retries exceeded for recipient ${recipient.userId}, marking as failed`,
      );
    }

    // 4xx errors (except 429) are permanent failures
    // Also handle max retries exceeded and other errors

    // Increment failed count
    await this.incrementCampaignCount(campaignId, 'failed_count');

    return {
      success: false,
      recipientId: recipient.userId,
      error: errorMessage,
    };
  }

  /**
   * Check if an error is a rate limit error
   */
  private isRateLimitError(error: any): boolean {
    const code = this.extractErrorCode(error);
    if (code === 429) return true;

    const message = String(error?.message || '').toLowerCase();
    return (
      message.includes('rate limit') ||
      message.includes('too many requests') ||
      message.includes('throttl')
    );
  }

  /**
   * Extract HTTP error code from an error object
   */
  private extractErrorCode(error: any): number {
    if (typeof error?.statusCode === 'number') return error.statusCode;
    if (typeof error?.status === 'number') return error.status;
    if (typeof error?.code === 'number') return error.code;
    if (typeof error?.response?.status === 'number')
      return error.response.status;
    if (typeof error?.response?.statusCode === 'number')
      return error.response.statusCode;
    return 0;
  }

  // ============================================================================
  // Pause/Resume/Cancel Handlers
  // ============================================================================

  /**
   * Handle process request - start processing campaign immediately
   * This is used when the Bull queue is not available
   *
   * @param payload - Event payload containing campaignId
   */
  @OnEvent('campaign.process')
  async handleProcess(payload: { campaignId: number }): Promise<void> {
    const { campaignId } = payload;
    this.logger.log(
      `Received campaign.process event for campaign ${campaignId}`,
    );
    await this.processCampaign(campaignId);
  }

  /**
   * Handle pause request - stop after current batch
   *
   * @param campaignId - ID of the campaign to pause
   *
   * @requirements 11.2
   */
  @OnEvent('campaign.pause')
  async handlePause(payload: { campaignId: number }): Promise<void> {
    const { campaignId } = payload;
    const state = this.processingState.get(campaignId);

    if (state) {
      state.paused = true;
      this.logger.log(`Pause requested for campaign ${campaignId}`);
    }

    // Update paused_at timestamp
    await this.campaignRepo.update(campaignId, {
      paused_at: new Date(),
    });

    this.eventEmitter.emit(CAMPAIGN_EVENTS.paused, { campaignId });
  }

  /**
   * Handle resume request - continue from last unprocessed recipient
   *
   * @param campaignId - ID of the campaign to resume
   *
   * @requirements 11.4
   */
  @OnEvent('campaign.resume')
  async handleResume(payload: { campaignId: number }): Promise<void> {
    const { campaignId } = payload;

    // Bump the resume-attempt counter BEFORE processing so every recipient
    // we re-touch on this resume gets a fresh idempotency key. Without
    // this, `EmailQueueService` will return `duplicate: true` for every
    // recipient and no email will actually be sent (RC4 in the spec).
    const nextAttempt = (this.resumeAttempt.get(campaignId) ?? 0) + 1;
    this.resumeAttempt.set(campaignId, nextAttempt);

    this.logger.log(
      `Resume requested for campaign ${campaignId} (attempt ${nextAttempt})`,
    );

    // Clear paused_at timestamp
    await this.campaignRepo.update(campaignId, {
      paused_at: null,
    });

    // Start processing from where we left off
    // The processCampaign method will pick up pending recipients
    await this.processCampaign(campaignId);

    this.eventEmitter.emit(CAMPAIGN_EVENTS.resumed, { campaignId });
  }

  /**
   * Handle cancel request - stop all processing
   *
   * @param campaignId - ID of the campaign to cancel
   *
   * @requirements 11.6, 11.7
   */
  @OnEvent('campaign.cancel')
  async handleCancel(payload: { campaignId: number }): Promise<void> {
    const { campaignId } = payload;
    const state = this.processingState.get(campaignId);

    if (state) {
      state.cancelled = true;
      this.logger.log(`Cancel requested for campaign ${campaignId}`);
    }

    // Update cancelled_at timestamp (cancelled_by is set by CampaignService)
    await this.campaignRepo.update(campaignId, {
      cancelled_at: new Date(),
    });

    this.eventEmitter.emit(CAMPAIGN_EVENTS.cancelled, { campaignId });
  }

  // ============================================================================
  // Helper Methods
  // ============================================================================

  /**
   * Update campaign status
   * Converts CampaignStatus enum to numeric value for bigint column
   */
  private async updateCampaignStatus(
    campaignId: number,
    status: CampaignStatus,
  ): Promise<void> {
    // Convert string status to numeric value for bigint column
    const numericStatus = this.getNumericStatus(status);

    await this.campaignRepo.update(campaignId, {
      status: numericStatus,
    });
  }

  /**
   * Convert CampaignStatus enum to numeric value
   */
  private getNumericStatus(status: CampaignStatus): number {
    switch (status) {
      case CampaignStatus.DRAFT:
        return 1;
      case CampaignStatus.SCHEDULED:
        return 2;
      case CampaignStatus.IN_PROGRESS:
        return 3;
      case CampaignStatus.PAUSED:
        return 4;
      case CampaignStatus.COMPLETED:
        return 5;
      case CampaignStatus.FAILED:
        return 6;
      case CampaignStatus.CANCELLED:
        return 7;
      default:
        return 1; // Default to DRAFT
    }
  }

  /**
   * Update campaign completed_at timestamp
   */
  private async updateCampaignCompletedAt(campaignId: number): Promise<void> {
    await this.campaignRepo.update(campaignId, {
      completed_at: new Date(),
    });
  }

  /**
   * Increment a campaign count field.
   *
   * Also bumps `updated_on` so the watchdog (`detectStuckCampaigns`) can
   * reliably tell when the campaign last made progress. TypeORM's
   * `@UpdateDateColumn` is only honored on `repo.save()`, not on raw
   * `UPDATE` query builders, so we set it explicitly here.
   */
  private async incrementCampaignCount(
    campaignId: number,
    field: 'sent_count' | 'delivered_count' | 'failed_count',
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
   * Sleep for the specified duration
   */
  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}
