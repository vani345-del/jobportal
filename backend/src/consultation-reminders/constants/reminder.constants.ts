/**
 * Reminder Constants
 *
 * Configuration constants for the consultation reminder system.
 */

import { ReminderInterval } from '../interfaces';

/**
 * BullMQ queue name for consultation reminders
 */
export const REMINDER_QUEUE_NAME = 'consultation-reminder-queue';

/**
 * Queue configuration
 */
export const REMINDER_QUEUE_CONFIG = {
  name: REMINDER_QUEUE_NAME,
  defaultJobOptions: {
    attempts: 3,
    backoff: { type: 'exponential' as const, delay: 5000 },
    removeOnComplete: { age: 86400 }, // 24 hours
    removeOnFail: { age: 604800 }, // 7 days
  },
};

/**
 * Student reminder email custom tags mapping
 */
export const STUDENT_REMINDER_TAGS: Record<ReminderInterval, string> = {
  [ReminderInterval.HOURS_24]: 'STUDENT_CONSULTATION_REMINDER_24H',
  [ReminderInterval.HOURS_4]: 'STUDENT_CONSULTATION_REMINDER_4H',
  [ReminderInterval.HOURS_1]: 'STUDENT_CONSULTATION_REMINDER_1H',
  [ReminderInterval.MINUTES_30]: 'STUDENT_CONSULTATION_REMINDER_30M',
  [ReminderInterval.MINUTES_15]: 'STUDENT_CONSULTATION_REMINDER_15M',
};

/**
 * Consultant reminder email custom tags mapping
 */
export const CONSULTANT_REMINDER_TAGS: Record<ReminderInterval, string> = {
  [ReminderInterval.HOURS_24]: 'CONSULTANT_CONSULTATION_REMINDER_24H',
  [ReminderInterval.HOURS_4]: 'CONSULTANT_CONSULTATION_REMINDER_4H',
  [ReminderInterval.HOURS_1]: 'CONSULTANT_CONSULTATION_REMINDER_1H',
  [ReminderInterval.MINUTES_30]: 'CONSULTANT_CONSULTATION_REMINDER_30M',
  [ReminderInterval.MINUTES_15]: 'CONSULTANT_CONSULTATION_REMINDER_15M',
};

/**
 * Consultation started email custom tags
 */
export const CONSULTATION_STARTED_TAGS = {
  STUDENT: 'STUDENT_CONSULTATION_STARTED',
  CONSULTANT: 'CONSULTANT_CONSULTATION_STARTED',
};

/**
 * Plan expiry email custom tags
 */
export const PLAN_EXPIRY_TAGS = {
  DAYS_7: 'STUDENT_PLAN_EXPIRY_7D',
  DAYS_3: 'STUDENT_PLAN_EXPIRY_3D',
  DAYS_1: 'STUDENT_PLAN_EXPIRY_1D',
};

/**
 * Other email custom tags
 */
export const OTHER_EMAIL_TAGS = {
  CONSULTANT_STUDENT_RESOURCES_SUBMITTED:
    'CONSULTANT_STUDENT_RESOURCES_SUBMITTED',
  CONSULTANT_DAILY_SUMMARY: 'CONSULTANT_DAILY_SUMMARY',
};

/**
 * Environment variable keys for feature flags
 */
export const REMINDER_ENV_KEYS = {
  CONSULTATION_REMINDERS_ENABLED: 'CONSULTATION_REMINDERS_ENABLED',
  PLAN_EXPIRY_REMINDERS_ENABLED: 'PLAN_EXPIRY_REMINDERS_ENABLED',
  DAILY_SUMMARY_ENABLED: 'DAILY_SUMMARY_ENABLED',
  DAILY_SUMMARY_HOUR: 'DAILY_SUMMARY_HOUR',
  REMINDER_24H_ENABLED: 'REMINDER_24H_ENABLED',
  REMINDER_4H_ENABLED: 'REMINDER_4H_ENABLED',
  REMINDER_1H_ENABLED: 'REMINDER_1H_ENABLED',
  REMINDER_30M_ENABLED: 'REMINDER_30M_ENABLED',
  REMINDER_15M_ENABLED: 'REMINDER_15M_ENABLED',
};

/**
 * Per-interval feature flag mapping
 */
export const INTERVAL_FEATURE_FLAGS: Record<ReminderInterval, string> = {
  [ReminderInterval.HOURS_24]: REMINDER_ENV_KEYS.REMINDER_24H_ENABLED,
  [ReminderInterval.HOURS_4]: REMINDER_ENV_KEYS.REMINDER_4H_ENABLED,
  [ReminderInterval.HOURS_1]: REMINDER_ENV_KEYS.REMINDER_1H_ENABLED,
  [ReminderInterval.MINUTES_30]: REMINDER_ENV_KEYS.REMINDER_30M_ENABLED,
  [ReminderInterval.MINUTES_15]: REMINDER_ENV_KEYS.REMINDER_15M_ENABLED,
};

/**
 * Default values for configuration
 */
export const REMINDER_DEFAULTS = {
  DAILY_SUMMARY_HOUR: 7, // 7 AM in consultant's time zone
  DEFAULT_TIME_ZONE: 'UTC',
  BATCH_SIZE_CONSULTANTS: 50,
  BATCH_SIZE_CONSULTATIONS: 100,
  RESOURCE_DEDUP_WINDOW_MS: 5 * 60 * 1000, // 5 minutes
  STARTUP_RECOVERY_TIMEOUT_MS: 60 * 1000, // 60 seconds
};

/**
 * Event names for consultation lifecycle
 */
export const CONSULTATION_EVENTS = {
  BOOKED: 'consultation.booked',
  CANCELLED: 'consultation.cancelled',
  RESCHEDULED: 'consultation.rescheduled',
  RESOURCES_SUBMITTED: 'consultation.resources_submitted',
};

/**
 * Event names for reminder monitoring
 */
export const REMINDER_EVENTS = {
  SCHEDULED: 'reminder.scheduled',
  SENT: 'reminder.sent',
  FAILED: 'reminder.failed',
  SKIPPED: 'reminder.skipped',
};

/**
 * Idempotency key prefixes
 */
export const IDEMPOTENCY_PREFIXES = {
  REMINDER: 'reminder',
  PLAN_EXPIRY: 'plan_expiry',
  RESOURCE_SUBMITTED: 'resource_submitted',
};

/**
 * Generate idempotency key for consultation reminder
 */
export function generateReminderIdempotencyKey(
  consultationId: number,
  interval: ReminderInterval,
  recipientType: 'student' | 'consultant',
): string {
  return `${IDEMPOTENCY_PREFIXES.REMINDER}:${consultationId}:${interval}:${recipientType}`;
}

/**
 * Generate idempotency key for consultation started notification
 */
export function generateStartedIdempotencyKey(
  consultationId: number,
  recipientType: 'student' | 'consultant',
): string {
  return `${IDEMPOTENCY_PREFIXES.REMINDER}:${consultationId}:started:${recipientType}`;
}

/**
 * Generate idempotency key for plan expiry reminder
 */
export function generatePlanExpiryIdempotencyKey(
  subscriptionId: number,
  daysRemaining: number,
): string {
  return `${IDEMPOTENCY_PREFIXES.PLAN_EXPIRY}:${subscriptionId}:${daysRemaining}`;
}

/**
 * Generate idempotency key for resource submission notification
 */
export function generateResourceSubmittedIdempotencyKey(
  consultationId: number,
  timestamp: number,
): string {
  // Round timestamp to 5-minute window for deduplication
  const windowStart = Math.floor(
    timestamp / REMINDER_DEFAULTS.RESOURCE_DEDUP_WINDOW_MS,
  );
  return `${IDEMPOTENCY_PREFIXES.RESOURCE_SUBMITTED}:${consultationId}:${windowStart}`;
}

/**
 * Human-readable interval labels
 */
export const INTERVAL_LABELS: Record<ReminderInterval, string> = {
  [ReminderInterval.HOURS_24]: '24 hours',
  [ReminderInterval.HOURS_4]: '4 hours',
  [ReminderInterval.HOURS_1]: '1 hour',
  [ReminderInterval.MINUTES_30]: '30 minutes',
  [ReminderInterval.MINUTES_15]: '15 minutes',
};
