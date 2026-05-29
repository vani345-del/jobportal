/**
 * Campaign Webhook Controller
 *
 * Handles SendGrid webhook events for campaign email tracking.
 * This controller is separate from the main CampaignController
 * because it does not require authentication (webhooks come from SendGrid).
 *
 * The endpoint processes events asynchronously and returns 200 immediately
 * to prevent SendGrid from retrying the webhook.
 *
 * @requirements 12.1, 12.7
 */

import {
  Controller,
  Post,
  Body,
  HttpCode,
  HttpStatus,
  Logger,
  Headers,
} from '@nestjs/common';
import { CampaignWebhookProcessor } from './processors';
import type { SendGridWebhookEvent } from './services/campaign-metrics.service';

@Controller('webhooks/sendgrid')
export class CampaignWebhookController {
  private readonly logger = new Logger(CampaignWebhookController.name);

  constructor(private readonly webhookProcessor: CampaignWebhookProcessor) {}

  /**
   * Handle SendGrid webhook events for campaigns
   *
   * POST /webhooks/sendgrid/campaign
   *
   * SendGrid sends webhook events as an array of event objects.
   * This endpoint:
   * 1. Returns 200 immediately to acknowledge receipt
   * 2. Processes events asynchronously in the background
   *
   * Note: Webhook signature validation can be added later for security.
   * For now, we rely on the endpoint being obscure and the campaign_id
   * custom arg to associate events with campaigns.
   *
   * @param events - Array of SendGrid webhook events
   * @param signature - Optional SendGrid webhook signature header
   * @returns Acknowledgment response
   *
   * @requirements 12.1, 12.7
   */
  @Post('campaign')
  @HttpCode(HttpStatus.OK)
  async handleCampaignWebhook(
    @Body() events: SendGridWebhookEvent[],
    @Headers('x-twilio-email-event-webhook-signature') signature?: string,
  ): Promise<{ received: boolean; count: number }> {
    // Validate that we received an array
    if (!Array.isArray(events)) {
      this.logger.warn('Received non-array webhook payload, wrapping in array');
      events = [events];
    }

    this.logger.log(`Received ${events.length} webhook events from SendGrid`);

    // DEBUG: log the first event so we can see exactly what SendGrid is sending
    if (events.length > 0) {
      try {
        this.logger.log(
          `[DEBUG] First webhook event payload: ${JSON.stringify(events[0])}`,
        );
      } catch {
        /* noop */
      }
    }

    // TODO: Validate SendGrid webhook signature for security
    // This can be implemented later using the x-twilio-email-event-webhook-signature header
    // and the SendGrid webhook verification key
    // if (signature) {
    //   const isValid = this.validateSignature(events, signature);
    //   if (!isValid) {
    //     this.logger.warn('Invalid webhook signature');
    //     // Still return 200 to prevent retries, but don't process
    //     return { received: true, count: 0 };
    //   }
    // }

    // Process events asynchronously - don't await
    // This ensures we return 200 immediately to SendGrid
    this.webhookProcessor.processEventsAsync(events);

    return {
      received: true,
      count: events.length,
    };
  }

  /**
   * Health check endpoint for webhook
   *
   * GET /webhooks/sendgrid/campaign/health
   *
   * Can be used to verify the webhook endpoint is accessible.
   */
  @Post('campaign/health')
  @HttpCode(HttpStatus.OK)
  healthCheck(): { status: string } {
    return { status: 'ok' };
  }
}
