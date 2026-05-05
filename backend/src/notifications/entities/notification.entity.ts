import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
} from 'typeorm';

/**
 * notification_type IDs used in cp.notifications
 * These numeric values identify the kind of event.
 */
export enum NotificationTypeId {
  BOOKING_SUCCESS = 1,
  SESSION_COMPLETED = 2,
  SESSION_CANCELLED = 3,
  REFUND_REQUESTED = 4,
  REFUND_APPROVED = 5,
  REFUND_DENIED = 6,
  SESSION_RESCHEDULED = 7,
  ARTICLE_SUBMITTED_FOR_REVIEW = 8,
  ARTICLE_APPROVED = 9,
  ARTICLE_REJECTED = 10,
  WITHDRAWAL_REQUESTED = 11,
  WITHDRAWAL_APPROVED = 12,
  WITHDRAWAL_PAID = 13,
  WITHDRAWAL_FAILED = 14,
  BANK_VERIFIED = 15,
  REFERRAL_REQUEST_SUBMITTED = 16,
  // Consultation reminder notification types
  CONSULTATION_REMINDER = 17,
  CONSULTATION_STARTED = 18,
  PLAN_EXPIRY_REMINDER = 19,
  RESOURCE_SUBMITTED = 20,
  DAILY_SUMMARY = 21,
  CONSULTANT_PROFILE_APPROVED = 22,
  // Resume-related notification types
  RESUME_DOWNLOADED = 23,
  RESUME_ATS_CHECK_COMPLETED = 24,
  RESUME_JOB_MATCH_COMPLETED = 25,
  RESUME_TAILORED_COMPLETED = 26,
}

/**
 * status values for cp.notifications
 * stored as smallint: 0 = unread, 1 = read
 */
export enum NotificationStatus {
  UNREAD = 0,
  READ = 1,
}

/**
 * Maps to the existing cp.notifications table.
 * Do NOT use synchronize on this entity — table already exists in the DB.
 */
@Entity({ name: 'notifications', schema: 'cp' })
export class Notification {
  @PrimaryGeneratedColumn({ type: 'bigint' })
  id: number;

  /** Links to a notification template (reuse notification_type as template_id when no distinct template exists) */
  @Column({ type: 'bigint' })
  template_id: number;

  /** Identifies the type of event — use NotificationTypeId enum */
  @Column({ type: 'bigint' })
  notification_type: number;

  /** The user who should receive and see this notification */
  @Column({ type: 'bigint' })
  target_user_id: number;

  @Column({ type: 'varchar', nullable: true })
  target_email_id: string | null;

  @Column({ type: 'varchar', nullable: true })
  target_mobile_no: string | null;

  /** The user (or system actor) who triggered the notification */
  @Column({ type: 'bigint' })
  sender_id: number;

  @Column({ type: 'varchar', nullable: true })
  sender_email_id: string | null;

  @Column({ type: 'varchar', nullable: true })
  sender_mobile_no: string | null;

  /** Short title / subject line shown in the bell dropdown */
  @Column({ type: 'varchar', nullable: true })
  email_subject: string | null;

  /** Full notification message body */
  @Column({ type: 'text', nullable: true })
  message_text: string | null;

  /** Optional redirect URL for when the notification is clicked */
  @Column({ type: 'varchar', nullable: true })
  redirect_url: string | null;

  /**
   * Read/unread state.
   * 0 = unread (NotificationStatus.UNREAD)
   * 1 = read   (NotificationStatus.READ)
   */
  @Column({ type: 'smallint', default: NotificationStatus.UNREAD })
  status: number;

  /** When the notification was created / delivered */
  @CreateDateColumn({ type: 'timestamptz', name: 'delivered_at' })
  delivered_at: Date;
}
