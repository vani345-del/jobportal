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
import {
  Campaign,
  CampaignStatus,
  CampaignRecipient,
  RecipientStatus,
  CampaignFailedDelivery,
  FailureCategory,
} from '../entities';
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
    @InjectRepository(CampaignRecipient)
    private readonly recipientRepo: Repository<CampaignRecipient>,
    @InjectRepository(CampaignFailedDelivery)
    private readonly failedDeliveryRepo: Repository<CampaignFailedDelivery>,
    private readonly emailQueueService: EmailQueueService,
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

      let batchNumber = 0;
      let hasMore = true;

      while (hasMore) {
        // Check for pause/cancel requests between batches
        const state = this.processingState.get(campaignId);

        if (state?.cancelled) {
          this.logger.log(`Campaign ${campaignId} cancelled at batch ${batchNumber}`);
          this.processingState.delete(campaignId);
          return;
        }

        if (state?.paused) {
          this.logger.log(`Campaign ${campaignId} paused at batch ${batchNumber}`);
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
          const result = await this.processBatch(campaignId, batchNumber);
          hasMore = result.hasMore;
          batchNumber++;

          this.eventEmitter.emit(CAMPAIGN_EVENTS.batchCompleted, {
            campaignId,
            batchNumber: result.batchNumber,
            processed: result.processed,
            failed: result.failed,
          });
        } catch (batchError) {
          // Log but don't crash - continue with next batch if possible
          this.logger.error(
            `Batch ${batchNumber} failed for campaign ${campaignId}: ${batchError?.message}`,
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
          batchNumber++;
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
   * @param campaignId - ID of the campaign
   * @param batchNumber - Current batch number
   * @param batchSize - Number of recipients per batch (default: 100)
   * @returns Batch processing result
   *
   * @requirements 7.1, 7.2, 7.3, 7.4
   */
  async processBatch(
    campaignId: number,
    batchNumber: number,
    batchSize: number = DEFAULT_BATCH_SIZE,
  ): Promise<BatchResult> {
    // Load recipients for this batch
    const recipients = await this.loadRecipientBatch(
      campaignId,
      batchNumber,
      batchSize,
    );

    let processed = 0;
    let failed = 0;

    for (const recipient of recipients) {
      // Check for pause/cancel between recipients
      const state = this.processingState.get(campaignId);
      if (state?.paused || state?.cancelled) {
        break;
      }

      // Use rate limiter before each email send
      await this.rateLimiter.acquire();

      const result = await this.processRecipient(campaignId, recipient);

      if (result.success) {
        this.circuitBreaker.recordSuccess();
        processed++;
      } else {
        this.circuitBreaker.recordFailure();
        failed++;
      }

      // Check circuit breaker after each send
      if (this.circuitBreaker.isOpen()) {
        this.logger.warn(
          `Circuit breaker opened during batch ${batchNumber} for campaign ${campaignId}`,
        );
        break;
      }
    }

    // Determine if there are more batches
    const hasMore = recipients.length === batchSize;

    return {
      batchNumber,
      processed,
      failed,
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
    recipient: CampaignRecipient,
  ): Promise<RecipientResult> {
    try {
      // Get campaign details for email content
      const campaign = await this.campaignRepo.findOne({
        where: { id: campaignId },
      });

      if (!campaign) {
        return {
          success: false,
          recipientId: recipient.id,
          error: 'Campaign not found',
        };
      }

      // Update recipient status to queued
      await this.updateRecipientStatus(recipient.id, RecipientStatus.QUEUED);

      // Send email via EmailQueueService
      const result = await this.emailQueueService.enqueueTemplatedEmail({
        customTag: CAMPAIGN_CUSTOM_TAG,
        templateRole: CAMPAIGN_TEMPLATE_ROLE,
        recipientEmail: recipient.email,
        targetUserId: recipient.user_id ?? undefined,
        variables: {
          subject: campaign.subject || '',
          body: campaign.body_content || '',
          campaignName: campaign.name,
          [SENDGRID_CUSTOM_ARGS.campaignId]: campaignId,
          [SENDGRID_CUSTOM_ARGS.recipientId]: recipient.id,
          [SENDGRID_CUSTOM_ARGS.userId]: recipient.user_id,
        },
        idempotencyKey: `campaign-${campaignId}-recipient-${recipient.id}`,
      });

      if (result.queued) {
        // Update recipient status to sent
        await this.updateRecipientStatus(
          recipient.id,
          RecipientStatus.SENT,
          result.idempotencyKey,
        );

        // Increment sent count
        await this.incrementCampaignCount(campaignId, 'sent_count');

        return {
          success: true,
          recipientId: recipient.id,
          messageId: result.idempotencyKey,
        };
      } else {
        // Email was not queued (possibly duplicate)
        if (result.duplicate) {
          // Already processed, consider it a success
          return {
            success: true,
            recipientId: recipient.id,
            messageId: result.idempotencyKey,
          };
        }

        // Failed to queue
        await this.updateRecipientStatus(recipient.id, RecipientStatus.FAILED);
        await this.incrementCampaignCount(campaignId, 'failed_count');

        await this.recordFailedDelivery(
          campaignId,
          recipient.email,
          result.reason || 'Failed to queue email',
          FailureCategory.OTHER,
        );

        return {
          success: false,
          recipientId: recipient.id,
          error: result.reason || 'Failed to queue email',
        };
      }
    } catch (error) {
      return this.handleRecipientError(campaignId, recipient, error);
    }
  }

  /**
   * Load a batch of recipients with offset-based pagination
   *
   * @param campaignId - ID of the campaign
   * @param batchNumber - Current batch number
   * @param batchSize - Number of recipients per batch
   * @returns Array of recipients for this batch
   */
  async loadRecipientBatch(
    campaignId: number,
    batchNumber: number,
    batchSize: number,
  ): Promise<CampaignRecipient[]> {
    const offset = batchNumber * batchSize;

    return this.recipientRepo.find({
      where: {
        campaign_id: campaignId,
        status: RecipientStatus.PENDING,
      },
      order: { id: 'ASC' },
      skip: offset,
      take: batchSize,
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
    recipient: CampaignRecipient,
    error: any,
    retryCount: number = 0,
  ): Promise<RecipientResult> {
    const errorCode = this.extractErrorCode(error);
    const errorMessage = error?.message || 'Unknown error';

    this.logger.warn(
      `Error processing recipient ${recipient.id} for campaign ${campaignId}: ${errorMessage}`,
    );

    // Check if it's a rate limit error (429)
    if (errorCode === 429) {
      // Rate limit - pause and retry
      this.logger.warn(
        `Rate limit hit for recipient ${recipient.id}, pausing for ${RATE_LIMIT_PAUSE_DURATION / 1000} seconds`,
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
          `5xx error for recipient ${recipient.id}, retrying in ${delay}ms (attempt ${retryCount + 1}/${MAX_RETRIES})`,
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
        `Max retries exceeded for recipient ${recipient.id}, marking as failed`,
      );
    }

    // 4xx errors (except 429) are permanent failures
    // Also handle max retries exceeded and other errors

    // Update recipient status to failed
    await this.updateRecipientStatus(recipient.id, RecipientStatus.FAILED);

    // Increment failed count
    await this.incrementCampaignCount(campaignId, 'failed_count');

    // Categorize and record the failure
    const category = CampaignFailedDelivery.categorizeError(
      errorCode,
      errorMessage,
    );
    await this.recordFailedDelivery(
      campaignId,
      recipient.email,
      errorMessage,
      category,
      String(errorCode),
      { originalError: error?.message, stack: error?.stack },
    );

    return {
      success: false,
      recipientId: recipient.id,
      error: errorMessage,
    };
  }

  /**
   * Record a failed delivery in the database
   *
   * @param campaignId - ID of the campaign
   * @param recipientEmail - Email address that failed
   * @param failureReason - Reason for the failure
   * @param failureCategory - Category of the failure
   * @param errorCode - Optional error code
   * @param rawError - Optional raw error data
   *
   * @requirements 10.1, 10.2
   */
  async recordFailedDelivery(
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
    this.logger.log(`Received campaign.process event for campaign ${campaignId}`);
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

    this.logger.log(`Resume requested for campaign ${campaignId}`);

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
   * Update recipient status
   */
  private async updateRecipientStatus(
    recipientId: number,
    status: RecipientStatus,
    messageId?: string,
  ): Promise<void> {
    const updateData: {
      status: RecipientStatus;
      queued_at?: Date;
      sent_at?: Date;
      sendgrid_message_id?: string;
    } = { status };

    if (status === RecipientStatus.QUEUED) {
      updateData.queued_at = new Date();
    } else if (status === RecipientStatus.SENT) {
      updateData.sent_at = new Date();
      if (messageId) {
        updateData.sendgrid_message_id = messageId;
      }
    }

    await this.recipientRepo.update(recipientId, updateData);
  }

  /**
   * Increment a campaign count field
   */
  private async incrementCampaignCount(
    campaignId: number,
    field: 'sent_count' | 'delivered_count' | 'failed_count',
  ): Promise<void> {
    await this.campaignRepo
      .createQueryBuilder()
      .update(Campaign)
      .set({ [field]: () => `${field} + 1` })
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
