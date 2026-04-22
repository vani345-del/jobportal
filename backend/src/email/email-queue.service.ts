import { Injectable, Logger, Optional } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bull';
import { createHash } from 'crypto';
import type { Queue } from 'bull';
import { EMAIL_CONFIG_KEYS, EMAIL_QUEUE_JOB_NAME, EMAIL_QUEUE_NAME } from './email.constants';
import {
  QueueEmailResult,
  QueueTemplatedEmailPayload,
  TemplatedEmailDeliveryPayload,
} from './email.types';
import { EmailDeliveryService } from './email-delivery.service';
import { EmailConfigService } from './email-config.service';

const INLINE_IDEMPOTENCY_TTL_MS = 10 * 60_000;

@Injectable()
export class EmailQueueService {
  private readonly logger = new Logger(EmailQueueService.name);
  private readonly inlineSeenIdempotency = new Map<string, number>();

  constructor(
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

    const deliveryPayload: TemplatedEmailDeliveryPayload = {
      customTag: payload.customTag,
      templateRole: payload.templateRole,
      recipientEmail,
      targetUserId: payload.targetUserId ?? null,
      variables: payload.variables || {},
      eventName: payload.eventName || null,
      entityId: payload.entityId || null,
      idempotencyKey,
    };

    const queueEnabled = await this.emailConfigService?.getBoolean(
      EMAIL_CONFIG_KEYS.queueEnabled,
      true,
    );

    if (queueEnabled && this.emailQueue) {
      try {
        await this.emailQueue.add(
          EMAIL_QUEUE_JOB_NAME,
          deliveryPayload,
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
      } catch (error) {
        if (this.isDuplicateQueueJobError(error)) {
          return {
            queued: false,
            duplicate: true,
            reason: 'Duplicate idempotency key',
            idempotencyKey,
          };
        }
        throw error;
      }

      return {
        queued: true,
        idempotencyKey,
      };
    }

    this.pruneInlineIdempotencyCache();
    if (this.inlineSeenIdempotency.has(idempotencyKey)) {
      return {
        queued: false,
        duplicate: true,
        reason: 'Duplicate idempotency key',
        idempotencyKey,
      };
    }
    this.inlineSeenIdempotency.set(idempotencyKey, Date.now() + INLINE_IDEMPOTENCY_TTL_MS);

    setImmediate(() => {
      this.emailDeliveryService
        ?.processTemplatedEmail(deliveryPayload)
        .catch((error) => {
          this.logger.error(
            `Inline email processing failed for ${payload.customTag} to ${recipientEmail}: ${error?.message || error}`,
          );
        });
    });

    return {
      queued: true,
      idempotencyKey,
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

  private isDuplicateQueueJobError(error: any): boolean {
    const message = String(error?.message || '').toLowerCase();
    return message.includes('job') && message.includes('exists');
  }

  private pruneInlineIdempotencyCache(): void {
    const now = Date.now();
    for (const [key, expiresAt] of this.inlineSeenIdempotency.entries()) {
      if (expiresAt <= now) {
        this.inlineSeenIdempotency.delete(key);
      }
    }
  }
}
