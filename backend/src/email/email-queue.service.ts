import { Injectable, Logger, Optional } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bull';
import { InjectRepository } from '@nestjs/typeorm';
import { createHash } from 'crypto';
import type { Queue } from 'bull';
import { Repository } from 'typeorm';
import { EMAIL_CONFIG_KEYS, EMAIL_QUEUE_JOB_NAME, EMAIL_QUEUE_NAME } from './email.constants';
import { EmailLog } from './entities/email-log.entity';
import { QueueEmailResult, QueueTemplatedEmailPayload } from './email.types';
import { EmailDeliveryService } from './email-delivery.service';
import { EmailConfigService } from './email-config.service';

@Injectable()
export class EmailQueueService {
  private readonly logger = new Logger(EmailQueueService.name);

  constructor(
    @InjectRepository(EmailLog)
    private readonly emailLogRepo: Repository<EmailLog>,
    @Optional()
    @InjectQueue(EMAIL_QUEUE_NAME)
    private readonly emailQueue?: Queue,
    private readonly emailDeliveryService?: EmailDeliveryService,
    private readonly emailConfigService?: EmailConfigService,
  ) {}

  async enqueueTemplatedEmail(
    payload: QueueTemplatedEmailPayload,
  ): Promise<QueueEmailResult> {
    const recipientEmail = this.normalizeEmail(payload.recipientEmail);
    if (!recipientEmail) {
      return { queued: false, reason: 'Invalid recipient email address' };
    }

    const idempotencyKey =
      payload.idempotencyKey ||
      this.createIdempotencyKey(
        payload.customTag,
        payload.templateRole,
        recipientEmail,
        payload.eventName,
        payload.entityId,
      );

    const log = this.emailLogRepo.create({
      idempotency_key: idempotencyKey,
      template_custom_tag: payload.customTag,
      template_role: payload.templateRole,
      target_user_id: payload.targetUserId ?? null,
      recipient_email: recipientEmail,
      event_name: payload.eventName || null,
      entity_id: payload.entityId || null,
      status: 'pending',
      attempts: 0,
      variables_json: payload.variables || {},
    });

    let saved: EmailLog;

    try {
      saved = await this.emailLogRepo.save(log);
    } catch (error: any) {
      if (error?.code === '23505') {
        return {
          queued: false,
          duplicate: true,
          reason: 'Duplicate idempotency key',
          idempotencyKey,
        };
      }
      throw error;
    }

    const queueEnabled = await this.emailConfigService?.getBoolean(
      EMAIL_CONFIG_KEYS.queueEnabled,
      true,
    );

    if (queueEnabled && this.emailQueue) {
      await this.emailQueue.add(
        EMAIL_QUEUE_JOB_NAME,
        { logId: saved.id },
        {
          jobId: idempotencyKey,
          attempts: 3,
          backoff: {
            type: 'exponential',
            delay: 2000,
          },
          removeOnComplete: true,
          removeOnFail: false,
        },
      );

      return {
        queued: true,
        idempotencyKey,
        logId: saved.id,
      };
    }

    setImmediate(() => {
      this.emailDeliveryService
        ?.processLog(saved.id)
        .catch((error) => {
          this.logger.error(
            `Inline email processing failed for log ${saved.id}: ${error?.message || error}`,
          );
        });
    });

    return {
      queued: true,
      idempotencyKey,
      logId: saved.id,
    };
  }

  private createIdempotencyKey(
    customTag: string,
    role: string,
    email: string,
    eventName?: string,
    entityId?: string,
  ): string {
    return createHash('sha256')
      .update(`${customTag}|${role}|${email}|${eventName || ''}|${entityId || ''}`)
      .digest('hex');
  }

  private normalizeEmail(email: string | null | undefined): string | null {
    const normalized = String(email || '').trim().toLowerCase();
    if (!normalized) return null;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)) return null;
    return normalized;
  }
}
