import { Injectable, Logger } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import sendgridMail from '@sendgrid/mail';
import { EMAIL_CONFIG_KEYS } from './email.constants';
import { EmailConfigService } from './email-config.service';
import { EmailTemplateService } from './email-template.service';
import { EmailRendererService } from './email-renderer.service';
import { TemplatedEmailDeliveryPayload } from './email.types';

interface SendGridActivityQuery {
  recipientEmail?: string;
  customTag?: string;
  fromDate?: Date;
  toDate?: Date;
  limit?: number;
}

@Injectable()
export class EmailDeliveryService {
  private readonly logger = new Logger(EmailDeliveryService.name);
  private loadedApiKey: string | null = null;

  constructor(
    private readonly emailConfigService: EmailConfigService,
    private readonly emailTemplateService: EmailTemplateService,
    private readonly emailRendererService: EmailRendererService,
    private readonly eventEmitter: EventEmitter2,
  ) {}

  async processTemplatedEmail(
    payload: TemplatedEmailDeliveryPayload,
  ): Promise<void> {
    const recipientEmail = this.normalizeEmail(payload.recipientEmail);
    if (!recipientEmail) {
      this.markFailure(payload, 'Invalid recipient email address', null, false);
      return;
    }

    const template = await this.emailTemplateService.getTemplate(
      payload.customTag,
      payload.templateRole,
    );

    if (!template) {
      this.markFailure(payload, 'No active template found', null, false);
      return;
    }

    const senderEmail = await this.emailConfigService.getValue(
      EMAIL_CONFIG_KEYS.senderEmail,
      null,
    );

    const normalizedSender = this.normalizeEmail(senderEmail);
    if (!normalizedSender) {
      this.markFailure(
        payload,
        'Missing or invalid SENDGRID_SENDER_EMAIL',
        null,
        false,
      );
      return;
    }

    const variables = payload.variables || {};
    const subject = this.emailRendererService.renderSubject(
      template.subject,
      variables,
    );
    const renderedHtml = this.emailRendererService.renderTemplate(
      template.html,
      variables,
    );

    try {
      await this.ensureApiKeyConfigured();

      const [response] = await sendgridMail.send({
        to: recipientEmail,
        from: normalizedSender,
        subject: subject || template.subject,
        html: renderedHtml,
        customArgs: {
          user_id: payload.targetUserId ? String(payload.targetUserId) : '',
          custom_tag: payload.customTag,
          event_name: payload.eventName || '',
          entity_id: payload.entityId || '',
          idempotency_key: payload.idempotencyKey,
          // Include campaign_id if present in variables for webhook tracking
          ...(variables.campaign_id !== undefined
            ? { campaign_id: String(variables.campaign_id) }
            : {}),
        },
      });

      const messageId = this.extractMessageId(response?.headers);

      this.logger.log(
        `Email send attempt status=sent user_id=${payload.targetUserId || ''} custom_tag=${payload.customTag} recipient_email=${recipientEmail} sendgrid_message_id=${messageId || ''}`,
      );

      this.eventEmitter.emit('email.sent', {
        userId: payload.targetUserId,
        customTag: payload.customTag,
        recipient: recipientEmail,
        eventName: payload.eventName,
        entityId: payload.entityId,
        messageId,
        idempotencyKey: payload.idempotencyKey,
      });
    } catch (error) {
      const shouldRetry = this.isTransientProviderError(error);
      // Debug: log full SendGrid error details
      const sgBody = error?.response?.body || error?.response?.data || null;
      if (sgBody) {
        this.logger.error(`SendGrid error details: ${JSON.stringify(sgBody)}`);
      }
      this.markFailure(
        payload,
        error?.message || 'SendGrid delivery failure',
        error,
        shouldRetry,
      );
      if (shouldRetry) {
        throw error;
      }
    }
  }

  async queryActivityByRecipient(
    recipientEmail: string,
    limit = 50,
  ): Promise<unknown> {
    return this.queryActivity({ recipientEmail, limit });
  }

  async queryActivityByCustomTag(
    customTag: string,
    limit = 50,
  ): Promise<unknown> {
    return this.queryActivity({ customTag, limit });
  }

  async queryActivityByDateRange(
    fromDate: Date,
    toDate: Date,
    limit = 50,
  ): Promise<unknown> {
    return this.queryActivity({ fromDate, toDate, limit });
  }

  async queryActivity(filters: SendGridActivityQuery): Promise<unknown> {
    await this.ensureApiKeyConfigured();

    const queryParts: string[] = [];
    if (filters.recipientEmail) {
      queryParts.push(
        `to_email=\"${this.normalizeEmail(filters.recipientEmail) || ''}\"`,
      );
    }
    if (filters.customTag) {
      queryParts.push(
        `custom_args.custom_tag=\"${String(filters.customTag).trim()}\"`,
      );
    }
    if (filters.fromDate) {
      queryParts.push(
        `last_event_time>=TIMESTAMP \"${filters.fromDate.toISOString()}\"`,
      );
    }
    if (filters.toDate) {
      queryParts.push(
        `last_event_time<=TIMESTAMP \"${filters.toDate.toISOString()}\"`,
      );
    }

    const request = {
      method: 'GET',
      url: '/v3/messages',
      qs: {
        limit: Math.max(1, Math.min(filters.limit || 50, 200)),
        ...(queryParts.length ? { query: queryParts.join(' AND ') } : {}),
      },
    };

    const [response, body] = await (sendgridMail as any).client.request(
      request,
    );

    return {
      statusCode: response?.statusCode || null,
      body,
    };
  }

  private async ensureApiKeyConfigured(): Promise<void> {
    const apiKey = await this.emailConfigService.getValue(
      EMAIL_CONFIG_KEYS.apiKey,
      null,
    );

    // Debug: log key info (first 10 chars only for security)
    const keyPreview = apiKey ? `${apiKey.substring(0, 10)}...` : 'NULL';
    const keyLength = apiKey ? apiKey.length : 0;
    this.logger.debug(
      `SendGrid API key check: preview=${keyPreview} length=${keyLength} cached=${this.loadedApiKey ? 'yes' : 'no'} changed=${this.loadedApiKey !== apiKey}`,
    );

    if (!apiKey) {
      throw new Error('Missing SENDGRID_API_KEY in md.config_keys');
    }

    if (this.loadedApiKey !== apiKey) {
      this.logger.log(`SendGrid API key updated (length=${keyLength})`);
      sendgridMail.setApiKey(apiKey);
      this.loadedApiKey = apiKey;
    }
  }

  private normalizeEmail(email: string | null | undefined): string | null {
    const normalized = String(email || '')
      .trim()
      .toLowerCase();
    if (!normalized) {
      return null;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)) {
      return null;
    }

    return normalized;
  }

  private extractMessageId(
    headers: Record<string, any> | undefined,
  ): string | null {
    if (!headers) return null;

    const headerValue =
      headers['x-message-id'] ||
      headers['X-Message-Id'] ||
      headers['x-message-id'.toLowerCase()] ||
      null;

    if (Array.isArray(headerValue)) {
      return headerValue[0] ? String(headerValue[0]) : null;
    }

    return headerValue ? String(headerValue) : null;
  }

  private isTransientProviderError(error: any): boolean {
    const statusCode = Number(error?.code || error?.response?.statusCode || 0);
    if (statusCode === 429) return true;
    if (statusCode >= 500) return true;

    const message = String(error?.message || '').toLowerCase();
    return (
      message.includes('timeout') ||
      message.includes('econnreset') ||
      message.includes('network')
    );
  }

  private markFailure(
    payload: TemplatedEmailDeliveryPayload,
    message: string,
    error: any,
    retryable: boolean,
  ): void {
    const code = error?.code || error?.response?.statusCode || null;
    const level = retryable ? 'warn' : 'error';
    this.logger[level](
      `Email send attempt status=failed user_id=${payload.targetUserId || ''} custom_tag=${payload.customTag} recipient_email=${payload.recipientEmail} retryable=${retryable} code=${code || ''} message=${message}`,
    );

    this.eventEmitter.emit('email.failed', {
      userId: payload.targetUserId,
      customTag: payload.customTag,
      recipient: payload.recipientEmail,
      eventName: payload.eventName,
      entityId: payload.entityId,
      idempotencyKey: payload.idempotencyKey,
      retryable,
      message,
    });
  }
}
