import { Injectable, Logger, UnauthorizedException } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { createVerify } from 'crypto';
import { EMAIL_CONFIG_KEYS } from './email.constants';
import { EmailConfigService } from './email-config.service';

interface SendGridWebhookEvent {
  event?: string;
  email?: string;
  sg_message_id?: string;
  timestamp?: number;
  custom_args?: Record<string, unknown>;
  [key: string]: unknown;
}

@Injectable()
export class SendGridWebhookService {
  private readonly logger = new Logger(SendGridWebhookService.name);

  constructor(
    private readonly emailConfigService: EmailConfigService,
    private readonly eventEmitter: EventEmitter2,
  ) {}

  async assertSignature(
    signatureHeader: string | undefined,
    timestampHeader: string | undefined,
    rawBody: string,
  ): Promise<void> {
    const signingKey = await this.emailConfigService.getValue(
      EMAIL_CONFIG_KEYS.webhookSigningKey,
      null,
    );

    if (!signingKey) {
      throw new UnauthorizedException('Missing SENDGRID_WEBHOOK_SIGNING_KEY');
    }

    if (!signatureHeader || !timestampHeader) {
      throw new UnauthorizedException(
        'Missing SendGrid webhook signature headers',
      );
    }

    const verifier = createVerify('sha256');
    verifier.update(`${timestampHeader}${rawBody}`);
    verifier.end();

    let valid = false;
    try {
      valid = verifier.verify(signingKey, signatureHeader, 'base64');
    } catch {
      valid = false;
    }

    if (!valid) {
      throw new UnauthorizedException('Invalid SendGrid webhook signature');
    }
  }

  processEventsAsync(payload: unknown): void {
    setImmediate(() => {
      this.processEvents(payload).catch((error) => {
        this.logger.error(
          `Failed processing SendGrid webhook events: ${error?.message || error}`,
        );
      });
    });
  }

  private async processEvents(payload: unknown): Promise<void> {
    const events = Array.isArray(payload) ? payload : [];

    for (const eventRaw of events) {
      const event = (eventRaw || {}) as SendGridWebhookEvent;
      const eventName = String(event.event || '').toLowerCase();
      const recipientEmail = String(event.email || '')
        .trim()
        .toLowerCase();
      const customArgs = this.extractCustomArgs(event);
      const customTag = String(customArgs.custom_tag || '');
      const userId = customArgs.user_id ? Number(customArgs.user_id) : null;
      const entityId = customArgs.entity_id
        ? String(customArgs.entity_id)
        : null;
      const webhookMessageId = String(event.sg_message_id || '');

      this.logger.log(
        `SendGrid webhook event=${eventName} user_id=${userId || ''} custom_tag=${customTag} recipient_email=${recipientEmail} sendgrid_message_id=${webhookMessageId}`,
      );

      if (eventName === 'bounce' || eventName === 'dropped') {
        this.eventEmitter.emit('email.alert', {
          type: eventName,
          userId,
          recipient: recipientEmail,
          customTag,
          entityId,
          event,
        });
      }

      if (eventName === 'spam_report' || eventName === 'unsubscribe') {
        this.eventEmitter.emit('email.preferences.update', {
          type: eventName,
          userId,
          recipient: recipientEmail,
          customTag,
          entityId,
          event,
        });
      }
    }
  }

  private extractCustomArgs(
    event: SendGridWebhookEvent,
  ): Record<string, string> {
    const args = event.custom_args || {};

    return {
      user_id: args.user_id ? String(args.user_id) : '',
      custom_tag: args.custom_tag ? String(args.custom_tag) : '',
      event_name: args.event_name ? String(args.event_name) : '',
      entity_id: args.entity_id ? String(args.entity_id) : '',
      idempotency_key: args.idempotency_key ? String(args.idempotency_key) : '',
    };
  }
}
