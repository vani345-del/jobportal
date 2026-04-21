export const EMAIL_QUEUE_NAME = 'email-queue';
export const EMAIL_QUEUE_JOB_NAME = 'send-templated-email';

export const EMAIL_CONFIG_KEYS = {
  apiKey: 'SENDGRID_API_KEY',
  senderEmail: 'SENDGRID_SENDER_EMAIL',
  webhookSigningKey: 'SENDGRID_WEBHOOK_SIGNING_KEY',
  queueEnabled: 'EMAIL_QUEUE_ENABLED',
  templateCacheTtlSeconds: 'EMAIL_TEMPLATE_CACHE_TTL_SECONDS',
  globalEventsEnabled: 'EMAIL_EVENTS_GLOBAL_ENABLED',
  templateTypeId: 'EMAIL_TEMPLATE_TYPE_ID',
} as const;
