import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { Repository } from 'typeorm';
import * as sendgridMail from '@sendgrid/mail';
import { EmailLog } from './entities/email-log.entity';
import { EMAIL_CONFIG_KEYS } from './email.constants';
import { EmailConfigService } from './email-config.service';
import { EmailTemplateService } from './email-template.service';
import { EmailRendererService } from './email-renderer.service';

@Injectable()
export class EmailDeliveryService {
  private readonly logger = new Logger(EmailDeliveryService.name);
  private loadedApiKey: string | null = null;

  constructor(
    @InjectRepository(EmailLog)
    private readonly emailLogRepo: Repository<EmailLog>,
    private readonly emailConfigService: EmailConfigService,
    private readonly emailTemplateService: EmailTemplateService,
    private readonly emailRendererService: EmailRendererService,
    private readonly eventEmitter: EventEmitter2,
  ) {}

  async processLog(logId: number): Promise<void> {
    const log = await this.emailLogRepo.findOne({ where: { id: logId } });
    if (!log) {
      return;
    }

    if (log.status === 'sent' || log.status === 'duplicate' || log.status === 'skipped') {
      return;
    }

    log.status = 'processing';
    log.attempts = Number(log.attempts || 0) + 1;
    await this.emailLogRepo.save(log);

    if (!this.isValidEmail(log.recipient_email)) {
      await this.markFailure(log, 'Invalid recipient email address', null, false);
      return;
    }

    const template = await this.emailTemplateService.getTemplate(
      log.template_custom_tag,
      (log.template_role || 'SYSTEM') as any,
    );

    if (!template) {
      await this.markFailure(log, 'No active template found for custom tag and role', null, false);
      return;
    }

    const senderEmail = await this.emailConfigService.getValue(
      EMAIL_CONFIG_KEYS.senderEmail,
      null,
    );

    if (!senderEmail || !this.isValidEmail(senderEmail)) {
      await this.markFailure(log, 'Missing or invalid SENDGRID_SENDER_EMAIL', null, false);
      return;
    }

    const variables = (log.variables_json || {}) as Record<string, unknown>;
    const subject = this.emailRendererService.renderSubject(template.subject, variables);
    const renderedHtml = this.emailRendererService.renderTemplate(template.html, variables);

    log.template_id = template.id;
    log.subject = subject || template.subject;
    log.rendered_html = renderedHtml;

    try {
      await this.ensureApiKeyConfigured();

      const [response] = await sendgridMail.send({
        to: log.recipient_email,
        from: senderEmail,
        subject: log.subject || template.subject,
        html: renderedHtml,
      });

      const messageId = this.extractMessageId(response?.headers);

      log.status = 'sent';
      log.provider_message_id = messageId;
      log.sent_on = new Date();
      log.error_message = null;
      log.error_payload = null;
      await this.emailLogRepo.save(log);

      this.eventEmitter.emit('email.sent', {
        logId: log.id,
        userId: log.target_user_id,
        customTag: log.template_custom_tag,
        recipient: log.recipient_email,
      });
    } catch (error) {
      const shouldRetry = this.isTransientProviderError(error);
      await this.markFailure(log, error?.message || 'SendGrid delivery failure', error, shouldRetry);
      if (shouldRetry) {
        throw error;
      }
    }
  }

  private async ensureApiKeyConfigured(): Promise<void> {
    const apiKey = await this.emailConfigService.getValue(EMAIL_CONFIG_KEYS.apiKey, null);
    if (!apiKey) {
      throw new Error('Missing SENDGRID_API_KEY in md.config_keys');
    }

    if (this.loadedApiKey !== apiKey) {
      sendgridMail.setApiKey(apiKey);
      this.loadedApiKey = apiKey;
    }
  }

  private isValidEmail(email: string | null | undefined): boolean {
    if (!email) return false;
    const normalized = String(email).trim().toLowerCase();
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized);
  }

  private extractMessageId(headers: Record<string, any> | undefined): string | null {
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

  private async markFailure(
    log: EmailLog,
    message: string,
    error: any,
    retryable: boolean,
  ): Promise<void> {
    log.status = 'failed';
    log.error_message = message;
    log.error_payload = error
      ? {
          message: error?.message || String(error),
          code: error?.code || error?.response?.statusCode || null,
          retryable,
        }
      : { retryable };

    await this.emailLogRepo.save(log);

    this.logger.warn(
      `Email delivery failed for log ${log.id} (${log.template_custom_tag}) to ${log.recipient_email}: ${message}`,
    );

    this.eventEmitter.emit('email.failed', {
      logId: log.id,
      userId: log.target_user_id,
      customTag: log.template_custom_tag,
      recipient: log.recipient_email,
      retryable,
      message,
    });
  }
}
