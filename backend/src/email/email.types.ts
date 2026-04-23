export type EmailTemplateRole =
  | 'ADMIN'
  | 'STUDENT'
  | 'AUTHOR'
  | 'CONSULTANT'
  | 'AGENT'
  | 'SYSTEM'
  | 'CAMPAIGN';

export type EmailDeliveryStatus =
  | 'pending'
  | 'processing'
  | 'sent'
  | 'failed'
  | 'bounced'
  | 'dropped'
  | 'deferred'
  | 'blocked'
  | 'spamreport'
  | 'duplicate'
  | 'skipped';

export interface QueueTemplatedEmailPayload {
  customTag: string;
  templateRole: EmailTemplateRole;
  recipientEmail: string;
  targetUserId?: number;
  variables?: Record<string, unknown>;
  eventName?: string;
  entityId?: string;
  idempotencyKey?: string;
}

export interface TemplatedEmailDeliveryPayload {
  customTag: string;
  templateRole: EmailTemplateRole;
  recipientEmail: string;
  targetUserId: number | null;
  variables: Record<string, unknown>;
  eventName: string | null;
  entityId: string | null;
  idempotencyKey: string;
}

export interface QueueEmailResult {
  queued: boolean;
  duplicate?: boolean;
  reason?: string;
  idempotencyKey?: string;
}
