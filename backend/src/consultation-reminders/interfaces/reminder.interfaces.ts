/**
 * Reminder Interfaces and Types
 * 
 * Defines all payload interfaces and enums for the consultation reminder system.
 */

/**
 * Reminder intervals before a consultation
 */
export enum ReminderInterval {
  HOURS_24 = '24h',
  HOURS_4 = '4h',
  HOURS_1 = '1h',
  MINUTES_30 = '30m',
  MINUTES_15 = '15m',
}

/**
 * Mapping of reminder intervals to milliseconds
 */
export const REMINDER_INTERVALS_MS: Record<ReminderInterval, number> = {
  [ReminderInterval.HOURS_24]: 24 * 60 * 60 * 1000,
  [ReminderInterval.HOURS_4]: 4 * 60 * 60 * 1000,
  [ReminderInterval.HOURS_1]: 1 * 60 * 60 * 1000,
  [ReminderInterval.MINUTES_30]: 30 * 60 * 1000,
  [ReminderInterval.MINUTES_15]: 15 * 60 * 1000,
};

/**
 * All reminder intervals in order (longest to shortest)
 */
export const ALL_REMINDER_INTERVALS: ReminderInterval[] = [
  ReminderInterval.HOURS_24,
  ReminderInterval.HOURS_4,
  ReminderInterval.HOURS_1,
  ReminderInterval.MINUTES_30,
  ReminderInterval.MINUTES_15,
];

/**
 * Recipient type for reminder notifications
 */
export type RecipientType = 'student' | 'consultant';

/**
 * Base payload for all reminder jobs
 */
export interface BaseReminderPayload {
  consultationId: number;
  scheduledAt: string; // ISO 8601 UTC timestamp
}

/**
 * Consultation reminder job payload
 */
export interface ConsultationReminderPayload extends BaseReminderPayload {
  reminderType: ReminderInterval;
  recipientType: RecipientType;
  recipientUserId: number;
}

/**
 * Consultation started notification payload
 */
export interface ConsultationStartedPayload extends BaseReminderPayload {
  studentUserId: number;
  consultantUserId: number;
}

/**
 * Daily summary job payload
 */
export interface DailySummaryPayload {
  consultantProfileId: number;
  consultantUserId: number;
  consultantTimeZone: string;
  targetDate: string; // YYYY-MM-DD in consultant's time zone
}

/**
 * Plan expiry reminder payload
 */
export interface PlanExpiryPayload {
  subscriptionId: number;
  userId: number;
  daysRemaining: 7 | 3 | 1;
  expiryDate: string; // ISO 8601 UTC timestamp
}

/**
 * Resource submission notification payload
 */
export interface ResourceSubmittedPayload {
  consultationId: number;
  consultantUserId: number;
  studentUserId: number;
  studentName: string;
  resourceType: 'resume' | 'notes' | 'both';
}

/**
 * Job types for the reminder queue
 */
export enum ReminderJobType {
  CONSULTATION_REMINDER = 'consultation-reminder',
  CONSULTATION_STARTED = 'consultation-started',
  DAILY_SUMMARY = 'daily-summary',
  PLAN_EXPIRY = 'plan-expiry',
  RESOURCE_SUBMITTED = 'resource-submitted',
}

/**
 * Event payload for consultation.booked event
 */
export interface ConsultationBookedEvent {
  consultationId: number;
  studentUserId: number;
  consultantUserId: number;
  consultantProfileId: number;
  scheduledAt: Date;
  serviceName: string;
  meetingLink?: string;
}

/**
 * Event payload for consultation.cancelled event
 */
export interface ConsultationCancelledEvent {
  consultationId: number;
  studentUserId: number;
  consultantUserId: number;
  reason?: string;
}

/**
 * Event payload for consultation.rescheduled event
 */
export interface ConsultationRescheduledEvent {
  consultationId: number;
  studentUserId: number;
  consultantUserId: number;
  consultantProfileId: number;
  oldScheduledAt: Date;
  newScheduledAt: Date;
  serviceName: string;
  meetingLink?: string;
}

/**
 * Event payload for consultation.resources_submitted event
 */
export interface ResourcesSubmittedEvent {
  consultationId: number;
  studentUserId: number;
  consultantUserId: number;
  studentName: string;
  resourceType: 'resume' | 'notes' | 'both';
  scheduledAt: Date;
  serviceName: string;
}

/**
 * Formatted date/time result from time zone service
 */
export interface FormattedDateTime {
  date: string;    // "DD MMM YYYY" format (e.g., "15 Apr 2026")
  time: string;    // "hh:mm A" format (e.g., "02:30 PM")
  zone: string;    // IANA time zone (e.g., "Asia/Kolkata")
  dateUtc: string; // UTC date for reference
  timeUtc: string; // UTC time for reference
}

/**
 * Consultation details for reminder emails
 */
export interface ConsultationReminderDetails {
  consultationId: number;
  studentUserId: number;
  studentName: string;
  studentEmail: string;
  studentTimeZone: string;
  consultantUserId: number;
  consultantProfileId: number;
  consultantName: string;
  consultantEmail: string;
  consultantTimeZone: string;
  serviceName: string;
  serviceDescription?: string;
  scheduledAt: Date;
  durationMin: number;
  meetingLink?: string;
  notesFromUser?: string;
  resumeUrl?: string;
  paidAmount?: number;
  currency?: string;
  consultationTimeZone?: string;
  status: number; // ConsultationStatus numeric value
}

/**
 * Daily summary consultation item
 */
export interface DailySummaryConsultation {
  consultationId: number;
  studentName: string;
  serviceName: string;
  scheduledTime: string; // Formatted time in consultant's time zone
  durationMin: number;
  meetingLink?: string;
}

/**
 * Subscription details for plan expiry reminders
 */
export interface SubscriptionExpiryDetails {
  subscriptionId: number;
  userId: number;
  userName: string;
  userEmail: string;
  userTimeZone: string;
  planName: string;
  expiryDate: Date;
  daysRemaining: number;
}
