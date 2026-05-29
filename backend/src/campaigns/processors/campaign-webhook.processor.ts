/**
 * Campaign Webhook Processor
 *
 * Processes SendGrid webhook events for campaign email tracking.
 * This processor is a thin wrapper that:
 * - Receives webhook events from the controller
 * - Validates the event structure
 * - Delegates to CampaignMetricsService.updateMetricsFromWebhook()
 * - Handles batch processing of multiple events (SendGrid sends events in batches)
 * - Processes events asynchronously to return 200 immediately to SendGrid
 *
 * Supported events:
 * - delivered: Increment delivered_count
 * - bounce/dropped: Increment failed_count, create failed delivery log
 * - open: Increment opened_count with deduplication per recipient
 * - click: Increment clicked_count with deduplication per recipient
 * - spamreport: Create failed delivery log with spam_reported category
 *
 * @requirements 12.1, 12.2, 12.3, 12.4, 12.5, 12.6, 12.7
 */

import { Injectable, Logger } from '@nestjs/common';
import {
  CampaignMetricsService,
  SendGridWebhookEvent,
  SendGridEventType,
} from '../services/campaign-metrics.service';

/**
 * Valid SendGrid event types that we process
 */
const VALID_EVENT_TYPES: SendGridEventType[] = [
  'delivered',
  'bounce',
  'dropped',
  'open',
  'click',
  'spamreport',
];

/**
 * Result of processing a batch of webhook events
 */
export interface WebhookProcessingResult {
  /** Total number of events received */
  total: number;
  /** Number of events successfully processed */
  processed: number;
  /** Number of events that failed to process */
  failed: number;
  /** Number of events skipped (invalid or no campaign_id) */
  skipped: number;
}

/**
 * CampaignWebhookProcessor
 *
 * Injectable service that processes SendGrid webhook events for campaigns.
 * Designed to be used by the controller to handle webhook payloads.
 */
@Injectable()
export class CampaignWebhookProcessor {
  private readonly logger = new Logger(CampaignWebhookProcessor.name);

  constructor(
    private readonly campaignMetricsService: CampaignMetricsService,
  ) {}

  /**
   * Process a batch of SendGrid webhook events asynchronously
   *
   * SendGrid sends webhook events in batches as an array of event objects.
   * This method processes each event and delegates to CampaignMetricsService.
   *
   * @param events - Array of SendGrid webhook events
   * @returns Processing result with counts of processed, failed, and skipped events
   *
   * @requirements 12.1, 12.7
   */
  async processWebhookEvents(
    events: SendGridWebhookEvent[],
  ): Promise<WebhookProcessingResult> {
    const result: WebhookProcessingResult = {
      total: events.length,
      processed: 0,
      failed: 0,
      skipped: 0,
    };

    this.logger.log(`Processing ${events.length} webhook events`);

    // Process events asynchronously but don't await all at once
    // to avoid overwhelming the database
    for (const event of events) {
      try {
        // Validate event structure
        if (!this.isValidEvent(event)) {
          this.logger.debug(`Skipping invalid event: ${JSON.stringify(event)}`);
          result.skipped++;
          continue;
        }

        // Check if event has campaign_id in custom_args
        if (!this.hasCampaignId(event)) {
          this.logger.warn(
            `Skipping event without campaign_id: event=${event.event} email=${event.email} flat_campaign_id=${(event as any).campaign_id ?? ''} custom_args=${JSON.stringify(event.custom_args || {})}`,
          );
          result.skipped++;
          continue;
        }

        // Delegate to CampaignMetricsService for actual processing
        const success =
          await this.campaignMetricsService.updateMetricsFromWebhook(event);

        if (success) {
          result.processed++;
        } else {
          result.skipped++;
        }
      } catch (error) {
        this.logger.error(
          `Error processing webhook event: ${error?.message}`,
          error?.stack,
        );
        result.failed++;
      }
    }

    this.logger.log(
      `Webhook processing complete: ${result.processed} processed, ${result.failed} failed, ${result.skipped} skipped`,
    );

    return result;
  }

  /**
   * Process a single webhook event asynchronously
   *
   * Convenience method for processing individual events.
   *
   * @param event - Single SendGrid webhook event
   * @returns True if event was processed successfully
   *
   * @requirements 12.1
   */
  async processSingleEvent(event: SendGridWebhookEvent): Promise<boolean> {
    try {
      // Validate event structure
      if (!this.isValidEvent(event)) {
        this.logger.debug(`Invalid event structure: ${JSON.stringify(event)}`);
        return false;
      }

      // Check if event has campaign_id
      if (!this.hasCampaignId(event)) {
        this.logger.debug(
          `Event without campaign_id: ${event.event} for ${event.email}`,
        );
        return false;
      }

      // Delegate to CampaignMetricsService
      return await this.campaignMetricsService.updateMetricsFromWebhook(event);
    } catch (error) {
      this.logger.error(
        `Error processing single webhook event: ${error?.message}`,
        error?.stack,
      );
      return false;
    }
  }

  /**
   * Process webhook events asynchronously without waiting for completion
   *
   * This method is designed to be called by the controller to process events
   * in the background while returning 200 immediately to SendGrid.
   *
   * @param events - Array of SendGrid webhook events
   *
   * @requirements 12.7
   */
  processEventsAsync(events: SendGridWebhookEvent[]): void {
    // Fire and forget - process in background
    this.processWebhookEvents(events).catch((error) => {
      this.logger.error(
        `Async webhook processing failed: ${error?.message}`,
        error?.stack,
      );
    });
  }

  /**
   * Validate that an event has the required structure
   *
   * @param event - Event to validate
   * @returns True if event has valid structure
   */
  private isValidEvent(event: unknown): event is SendGridWebhookEvent {
    if (!event || typeof event !== 'object') {
      return false;
    }

    const e = event as Record<string, unknown>;

    // Must have event type
    if (typeof e.event !== 'string') {
      return false;
    }

    // Must be a valid event type we handle
    if (!VALID_EVENT_TYPES.includes(e.event as SendGridEventType)) {
      return false;
    }

    // Must have email
    if (typeof e.email !== 'string' || !e.email) {
      return false;
    }

    // Must have timestamp
    if (typeof e.timestamp !== 'number') {
      return false;
    }

    return true;
  }

  /**
   * Check if event carries a `campaign_id` value.
   *
   * SendGrid flattens our outgoing `customArgs` directly onto each
   * event, so the value normally appears at `event.campaign_id`. We
   * also accept the legacy nested `event.custom_args.campaign_id`
   * shape so existing fixtures and manual replays keep working.
   *
   * @requirements 12.6
   */
  private hasCampaignId(event: SendGridWebhookEvent): boolean {
    const flat = (event as any).campaign_id;
    if (flat !== undefined && flat !== null && String(flat) !== '') {
      return true;
    }
    return !!(
      event.custom_args &&
      typeof event.custom_args === 'object' &&
      event.custom_args.campaign_id
    );
  }

  /**
   * Extract `campaign_id` from a webhook event.
   *
   * Checks the flattened SendGrid shape first, then falls back to the
   * legacy nested `custom_args` form.
   *
   * @returns parsed integer or null when absent / not numeric
   */
  extractCampaignId(event: SendGridWebhookEvent): number | null {
    const raw =
      (event as any).campaign_id ?? event.custom_args?.campaign_id ?? null;
    if (raw === null || raw === undefined || raw === '') return null;
    const id = parseInt(String(raw), 10);
    return isNaN(id) ? null : id;
  }
}
