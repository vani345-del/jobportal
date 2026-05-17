/**
 * Reminder Queue Processor
 *
 * BullMQ processor that handles all reminder job types:
 * - Consultation reminders (24h, 4h, 1h, 30m, 15m before)
 * - Consultation started notifications
 * - Daily summary emails for consultants
 * - Plan expiry reminders
 */

import { Process, Processor } from '@nestjs/bull';
import { Injectable, Logger } from '@nestjs/common';
import type { Job } from 'bull';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, Between } from 'typeorm';
import { EventEmitter2 } from '@nestjs/event-emitter';

// Entities
import {
  UserConsultation,
  ConsultationStatus,
} from '../../consultation/entities/user-consultation.entity';
import { User } from '../../users/entities/user.entity';
import { UserSubscription } from '../../users/entities/user-subscription.entity';

// Services
import { EmailNotificationService } from '../../email/email-notification.service';
import { NotificationService } from '../../notifications/notification.service';
import { NotificationTypeId } from '../../notifications/entities/notification.entity';
import { ReminderTimeZoneService } from '../services/reminder-time-zone.service';

// Interfaces
import {
  ReminderJobType,
  ConsultationReminderPayload,
  ConsultationStartedPayload,
  DailySummaryPayload,
  PlanExpiryPayload,
  ReminderInterval,
  ConsultationReminderDetails,
  DailySummaryConsultation,
} from '../interfaces';

// Constants
import {
  REMINDER_QUEUE_NAME,
  STUDENT_REMINDER_TAGS,
  CONSULTANT_REMINDER_TAGS,
  CONSULTATION_STARTED_TAGS,
  PLAN_EXPIRY_TAGS,
  OTHER_EMAIL_TAGS,
  REMINDER_EVENTS,
  INTERVAL_LABELS,
} from '../constants';

@Injectable()
@Processor(REMINDER_QUEUE_NAME)
export class ReminderQueueProcessor {
  private readonly logger = new Logger(ReminderQueueProcessor.name);

  constructor(
    @InjectRepository(UserConsultation)
    private readonly consultationRepo: Repository<UserConsultation>,
    @InjectRepository(User)
    private readonly userRepo: Repository<User>,
    @InjectRepository(UserSubscription)
    private readonly subscriptionRepo: Repository<UserSubscription>,
    private readonly emailNotificationService: EmailNotificationService,
    private readonly notificationService: NotificationService,
    private readonly timeZoneService: ReminderTimeZoneService,
    private readonly eventEmitter: EventEmitter2,
  ) {}

  /**
   * Process consultation reminder jobs
   */
  @Process(ReminderJobType.CONSULTATION_REMINDER)
  async handleConsultationReminder(
    job: Job<ConsultationReminderPayload>,
  ): Promise<void> {
    const { consultationId, reminderType, recipientType, recipientUserId } =
      job.data;

    this.logger.debug(
      `Processing ${reminderType} reminder for ${recipientType} (consultation ${consultationId})`,
    );

    try {
      // Get consultation details with validation
      const details = await this.getConsultationDetails(consultationId);

      if (!details) {
        this.logger.warn(
          `Consultation ${consultationId} not found, skipping reminder`,
        );
        this.emitSkipped(job.id, consultationId, 'consultation_not_found');
        return;
      }

      // Validate consultation status
      if (!this.isValidForReminder(details, consultationId)) {
        return;
      }

      // Validate scheduled time hasn't passed
      if (new Date(details.scheduledAt) <= new Date()) {
        this.logger.debug(
          `Consultation ${consultationId} scheduled time has passed, skipping`,
        );
        this.emitSkipped(job.id, consultationId, 'scheduled_time_passed');
        return;
      }

      // Get recipient time zone and format date/time
      const recipientTimeZone =
        recipientType === 'student'
          ? await this.timeZoneService.getStudentTimeZone(
              details.studentUserId,
              details.consultationTimeZone,
            )
          : await this.timeZoneService.getConsultantTimeZone(
              details.consultantProfileId,
              details.consultationTimeZone,
            );

      const formattedDateTime = this.timeZoneService.formatDateTime(
        details.scheduledAt,
        recipientTimeZone,
      );

      // Determine email tag and notification message
      const emailTag =
        recipientType === 'student'
          ? STUDENT_REMINDER_TAGS[reminderType]
          : CONSULTANT_REMINDER_TAGS[reminderType];

      const intervalLabel = INTERVAL_LABELS[reminderType];
      const recipientName =
        recipientType === 'student'
          ? details.studentName
          : details.consultantName;
      const otherPartyName =
        recipientType === 'student'
          ? details.consultantName
          : details.studentName;

      // Build email variables
      const emailVariables = {
        consultation_id: consultationId,
        service_name: details.serviceName,
        service_description: details.serviceDescription || '',
        scheduled_date: formattedDateTime.date,
        scheduled_time: formattedDateTime.time,
        time_zone: formattedDateTime.zone,
        duration_min: details.durationMin,
        meeting_link: details.meetingLink || '',
        interval_label: intervalLabel,
        // Student-specific
        consultant_name: details.consultantName,
        // Consultant-specific
        student_name: details.studentName,
        notes_from_user: details.notesFromUser || '',
        resume_url: details.resumeUrl || '',
      };

      // Send email (non-blocking - failures don't stop in-app notification)
      try {
        await this.emailNotificationService.sendToUserByTag({
          userId: recipientUserId,
          customTag: emailTag,
          role: recipientType === 'student' ? 'STUDENT' : 'CONSULTANT',
          variables: emailVariables,
          eventName: `consultation_reminder_${reminderType}`,
          entityId: String(consultationId),
        });
      } catch (emailError) {
        this.logger.error(
          `Failed to send reminder email for consultation ${consultationId}: ${emailError?.message || emailError}`,
        );
        // Continue to send in-app notification
      }

      // Create in-app notification
      try {
        const notificationSubject = `Consultation in ${intervalLabel}`;
        const notificationMessage =
          recipientType === 'student'
            ? `Your consultation with ${details.consultantName} for "${details.serviceName}" is in ${intervalLabel}. Scheduled for ${formattedDateTime.date} at ${formattedDateTime.time} (${formattedDateTime.zone}).`
            : `Your consultation with ${details.studentName} for "${details.serviceName}" is in ${intervalLabel}. Scheduled for ${formattedDateTime.date} at ${formattedDateTime.time} (${formattedDateTime.zone}).`;

        await this.notificationService.createForUser({
          userId: recipientUserId,
          senderId:
            recipientType === 'student'
              ? details.consultantUserId
              : details.studentUserId,
          type: NotificationTypeId.CONSULTATION_REMINDER,
          subject: notificationSubject,
          message: notificationMessage,
        });
      } catch (notifError) {
        this.logger.error(
          `Failed to create in-app notification for consultation ${consultationId}: ${notifError?.message || notifError}`,
        );
      }

      this.emitSent(job.id, consultationId, reminderType, recipientType);
      this.logger.log(
        `Sent ${reminderType} reminder to ${recipientType} for consultation ${consultationId}`,
      );
    } catch (error) {
      this.logger.error(
        `Failed to process reminder for consultation ${consultationId}: ${error?.message || error}`,
      );
      this.emitFailed(
        job.id,
        consultationId,
        error?.message || 'unknown_error',
      );
      throw error; // Re-throw to trigger retry
    }
  }

  /**
   * Process consultation started notifications
   */
  @Process(ReminderJobType.CONSULTATION_STARTED)
  async handleConsultationStarted(
    job: Job<
      ConsultationStartedPayload & { recipientType: 'student' | 'consultant' }
    >,
  ): Promise<void> {
    const { consultationId, recipientType } = job.data;

    this.logger.debug(
      `Processing consultation started notification for ${recipientType} (consultation ${consultationId})`,
    );

    try {
      const details = await this.getConsultationDetails(consultationId);

      if (!details) {
        this.logger.warn(
          `Consultation ${consultationId} not found, skipping started notification`,
        );
        return;
      }

      // Only send if consultation is still ACCEPTED
      if (details.status !== ConsultationStatus.ACCEPTED) {
        this.logger.debug(
          `Consultation ${consultationId} status is not ACCEPTED, skipping started notification`,
        );
        return;
      }

      const recipientUserId =
        recipientType === 'student'
          ? details.studentUserId
          : details.consultantUserId;
      const recipientTimeZone =
        recipientType === 'student'
          ? await this.timeZoneService.getStudentTimeZone(
              details.studentUserId,
              details.consultationTimeZone,
            )
          : await this.timeZoneService.getConsultantTimeZone(
              details.consultantProfileId,
              details.consultationTimeZone,
            );

      const formattedDateTime = this.timeZoneService.formatDateTime(
        details.scheduledAt,
        recipientTimeZone,
      );

      const emailTag =
        recipientType === 'student'
          ? CONSULTATION_STARTED_TAGS.STUDENT
          : CONSULTATION_STARTED_TAGS.CONSULTANT;

      const emailVariables = {
        consultation_id: consultationId,
        service_name: details.serviceName,
        scheduled_date: formattedDateTime.date,
        scheduled_time: formattedDateTime.time,
        time_zone: formattedDateTime.zone,
        duration_min: details.durationMin,
        meeting_link: details.meetingLink || '',
        consultant_name: details.consultantName,
        student_name: details.studentName,
      };

      // Send email
      try {
        await this.emailNotificationService.sendToUserByTag({
          userId: recipientUserId,
          customTag: emailTag,
          role: recipientType === 'student' ? 'STUDENT' : 'CONSULTANT',
          variables: emailVariables,
          eventName: 'consultation_started',
          entityId: String(consultationId),
        });
      } catch (emailError) {
        this.logger.error(
          `Failed to send started email for consultation ${consultationId}: ${emailError?.message || emailError}`,
        );
      }

      // Create in-app notification
      try {
        const notificationSubject = 'Consultation Started';
        const notificationMessage =
          recipientType === 'student'
            ? `Your consultation with ${details.consultantName} for "${details.serviceName}" is starting now. Click to join the meeting.`
            : `Your consultation with ${details.studentName} for "${details.serviceName}" is starting now. Click to join the meeting.`;

        await this.notificationService.createForUser({
          userId: recipientUserId,
          senderId:
            recipientType === 'student'
              ? details.consultantUserId
              : details.studentUserId,
          type: NotificationTypeId.CONSULTATION_STARTED,
          subject: notificationSubject,
          message: notificationMessage,
        });
      } catch (notifError) {
        this.logger.error(
          `Failed to create started notification for consultation ${consultationId}: ${notifError?.message || notifError}`,
        );
      }

      this.logger.log(
        `Sent consultation started notification to ${recipientType} for consultation ${consultationId}`,
      );
    } catch (error) {
      this.logger.error(
        `Failed to process started notification for consultation ${consultationId}: ${error?.message || error}`,
      );
      throw error;
    }
  }

  /**
   * Process daily summary emails for consultants
   */
  @Process(ReminderJobType.DAILY_SUMMARY)
  async handleDailySummary(job: Job<DailySummaryPayload>): Promise<void> {
    const {
      consultantProfileId,
      consultantUserId,
      consultantTimeZone,
      targetDate,
    } = job.data;

    this.logger.debug(
      `Processing daily summary for consultant ${consultantProfileId} (${targetDate})`,
    );

    try {
      // Get today's bounds in consultant's time zone
      const { startOfDay, endOfDay } =
        this.timeZoneService.getTodayBoundsInTimeZone(consultantTimeZone);

      // Query consultations for today
      const consultations = await this.consultationRepo.query(
        `
        SELECT 
          uc.id as consultation_id,
          u.first_name || ' ' || COALESCE(u.last_name, '') as student_name,
          cs.service as service_name,
          uc.scheduled_at,
          uc.duration_min,
          uc.meeting_link
        FROM cp.user_consultations uc
        JOIN cp.users u ON u.id = uc.user_id
        JOIN md.consultation_services cs ON cs.id = uc.service_id
        WHERE uc.consultant_id = $1
          AND uc.status = $2
          AND uc.scheduled_at >= $3
          AND uc.scheduled_at <= $4
        ORDER BY uc.scheduled_at ASC
      `,
        [
          consultantProfileId,
          ConsultationStatus.ACCEPTED,
          startOfDay.toISOString(),
          endOfDay.toISOString(),
        ],
      );

      if (!consultations || consultations.length === 0) {
        this.logger.debug(
          `No consultations for consultant ${consultantProfileId} on ${targetDate}, skipping summary`,
        );
        return;
      }

      // Format consultations for email
      const consultationsList: DailySummaryConsultation[] = consultations.map(
        (c: any) => {
          const formatted = this.timeZoneService.formatDateTime(
            new Date(c.scheduled_at),
            consultantTimeZone,
          );
          return {
            consultationId: c.consultation_id,
            studentName: c.student_name?.trim() || 'Student',
            serviceName: c.service_name,
            scheduledTime: formatted.time,
            durationMin: c.duration_min,
            meetingLink: c.meeting_link || '',
          };
        },
      );

      // Get consultant details
      const consultant = await this.userRepo.findOne({
        where: { id: consultantUserId },
        select: ['id', 'first_name', 'last_name', 'email'],
      });

      const consultantName = consultant
        ? [consultant.first_name, consultant.last_name]
            .filter(Boolean)
            .join(' ')
            .trim()
        : 'Consultant';

      const emailVariables = {
        consultant_name: consultantName,
        target_date: targetDate,
        time_zone: consultantTimeZone,
        consultations_count: consultationsList.length,
        consultations_list: consultationsList,
      };

      // Send email
      try {
        await this.emailNotificationService.sendToUserByTag({
          userId: consultantUserId,
          customTag: OTHER_EMAIL_TAGS.CONSULTANT_DAILY_SUMMARY,
          role: 'CONSULTANT',
          variables: emailVariables,
          eventName: 'daily_summary',
          entityId: `${consultantProfileId}_${targetDate}`,
        });
      } catch (emailError) {
        this.logger.error(
          `Failed to send daily summary email for consultant ${consultantProfileId}: ${emailError?.message || emailError}`,
        );
      }

      // Create in-app notification
      try {
        await this.notificationService.createForUser({
          userId: consultantUserId,
          senderId: consultantUserId, // Self-notification
          type: NotificationTypeId.DAILY_SUMMARY,
          subject: `You have ${consultationsList.length} consultation${consultationsList.length > 1 ? 's' : ''} today`,
          message: `Your consultations for today (${targetDate}): ${consultationsList.map((c) => `${c.scheduledTime} - ${c.studentName}`).join(', ')}`,
        });
      } catch (notifError) {
        this.logger.error(
          `Failed to create daily summary notification for consultant ${consultantProfileId}: ${notifError?.message || notifError}`,
        );
      }

      this.logger.log(
        `Sent daily summary to consultant ${consultantProfileId} with ${consultationsList.length} consultations`,
      );
    } catch (error) {
      this.logger.error(
        `Failed to process daily summary for consultant ${consultantProfileId}: ${error?.message || error}`,
      );
      throw error;
    }
  }

  /**
   * Process plan expiry reminder jobs
   */
  @Process(ReminderJobType.PLAN_EXPIRY)
  async handlePlanExpiry(job: Job<PlanExpiryPayload>): Promise<void> {
    const { subscriptionId, userId, daysRemaining, expiryDate } = job.data;

    this.logger.debug(
      `Processing plan expiry reminder for subscription ${subscriptionId} (${daysRemaining} days)`,
    );

    try {
      // Verify subscription is still active
      const subscription = await this.subscriptionRepo.query(
        `
        SELECT 
          us.id,
          us.user_id,
          us.status,
          us.end_date,
          s.name as plan_name
        FROM cp.user_subscriptions us
        JOIN md.subscriptions s ON s.id = us.subscription_id
        WHERE us.id = $1
        LIMIT 1
      `,
        [subscriptionId],
      );

      if (!subscription || subscription.length === 0) {
        this.logger.warn(
          `Subscription ${subscriptionId} not found, skipping expiry reminder`,
        );
        return;
      }

      const sub = subscription[0];

      // Only send if subscription is still active
      if (sub.status?.toLowerCase() !== 'active') {
        this.logger.debug(
          `Subscription ${subscriptionId} is not active (${sub.status}), skipping expiry reminder`,
        );
        return;
      }

      // Get user details and time zone
      const userRows = await this.userRepo.query(
        `SELECT id, first_name, last_name, email FROM cp.users WHERE id = $1 LIMIT 1`,
        [userId],
      );

      if (!userRows || userRows.length === 0) {
        this.logger.warn(`User ${userId} not found, skipping expiry reminder`);
        return;
      }

      const user = userRows[0];
      const userTimeZone = 'UTC'; // Users table has no time_zone column
      const formattedExpiry = this.timeZoneService.formatDateTime(
        new Date(expiryDate),
        userTimeZone,
      );

      const userName =
        [user.first_name, user.last_name].filter(Boolean).join(' ').trim() ||
        'User';

      // Determine email tag based on days remaining
      let emailTag: string;
      switch (daysRemaining) {
        case 7:
          emailTag = PLAN_EXPIRY_TAGS.DAYS_7;
          break;
        case 3:
          emailTag = PLAN_EXPIRY_TAGS.DAYS_3;
          break;
        case 1:
          emailTag = PLAN_EXPIRY_TAGS.DAYS_1;
          break;
        default:
          emailTag = PLAN_EXPIRY_TAGS.DAYS_7;
      }

      const emailVariables = {
        user_name: userName,
        plan_name: sub.plan_name,
        expiry_date: formattedExpiry.date,
        days_remaining: daysRemaining,
        renewal_link: `${process.env.FRONTEND_URL || 'https://careerpanda.io'}/pricing`,
      };

      // Send email
      try {
        await this.emailNotificationService.sendToUserByTag({
          userId,
          customTag: emailTag,
          role: 'STUDENT',
          variables: emailVariables,
          eventName: `plan_expiry_${daysRemaining}d`,
          entityId: String(subscriptionId),
        });
      } catch (emailError) {
        this.logger.error(
          `Failed to send plan expiry email for subscription ${subscriptionId}: ${emailError?.message || emailError}`,
        );
      }

      // Create in-app notification
      try {
        await this.notificationService.createForUser({
          userId,
          senderId: userId, // Self-notification
          type: NotificationTypeId.PLAN_EXPIRY_REMINDER,
          subject: `Your ${sub.plan_name} plan expires in ${daysRemaining} day${daysRemaining > 1 ? 's' : ''}`,
          message: `Your ${sub.plan_name} subscription will expire on ${formattedExpiry.date}. Renew now to continue enjoying all features.`,
        });
      } catch (notifError) {
        this.logger.error(
          `Failed to create plan expiry notification for subscription ${subscriptionId}: ${notifError?.message || notifError}`,
        );
      }

      this.logger.log(
        `Sent plan expiry reminder for subscription ${subscriptionId} (${daysRemaining} days)`,
      );
    } catch (error) {
      this.logger.error(
        `Failed to process plan expiry reminder for subscription ${subscriptionId}: ${error?.message || error}`,
      );
      throw error;
    }
  }

  /**
   * Get consultation details for reminder processing
   */
  private async getConsultationDetails(
    consultationId: number,
  ): Promise<ConsultationReminderDetails | null> {
    try {
      const rows = await this.consultationRepo.query(
        `
        SELECT 
          uc.id as consultation_id,
          uc.user_id as student_user_id,
          u.first_name || ' ' || COALESCE(u.last_name, '') as student_name,
          u.email as student_email,
          COALESCE(uc.time_zone, 'UTC') as student_time_zone,
          cp.consultant_id as consultant_user_id,
          uc.consultant_id as consultant_profile_id,
          cu.first_name || ' ' || COALESCE(cu.last_name, '') as consultant_name,
          cu.email as consultant_email,
          COALESCE(ca.time_zone, 'UTC') as consultant_time_zone,
          cs.service as service_name,
          cs.description as service_description,
          uc.scheduled_at,
          uc.duration_min,
          uc.meeting_link,
          uc.notes_from_user,
          uc.time_zone as consultation_time_zone,
          uc.paid_amount,
          uc.currency,
          uc.status
        FROM cp.user_consultations uc
        JOIN cp.users u ON u.id = uc.user_id
        JOIN cp.consultant_profiles cp ON cp.id = uc.consultant_id
        JOIN cp.users cu ON cu.id = cp.consultant_id
        JOIN md.consultation_services cs ON cs.id = uc.service_id
        LEFT JOIN cp.consultant_availability ca ON ca.consultant_id = cp.id
        WHERE uc.id = $1
        LIMIT 1
      `,
        [consultationId],
      );

      if (!rows || rows.length === 0) {
        return null;
      }

      const row = rows[0];
      return {
        consultationId: Number(row.consultation_id),
        studentUserId: Number(row.student_user_id),
        studentName: row.student_name?.trim() || 'Student',
        studentEmail: row.student_email || '',
        studentTimeZone: row.student_time_zone || 'UTC',
        consultantUserId: Number(row.consultant_user_id),
        consultantProfileId: Number(row.consultant_profile_id),
        consultantName: row.consultant_name?.trim() || 'Consultant',
        consultantEmail: row.consultant_email || '',
        consultantTimeZone: row.consultant_time_zone || 'UTC',
        serviceName: row.service_name || 'Consultation',
        serviceDescription: row.service_description || '',
        scheduledAt: new Date(row.scheduled_at),
        durationMin: Number(row.duration_min) || 30,
        meetingLink: row.meeting_link || '',
        notesFromUser: row.notes_from_user || '',
        resumeUrl: row.resume_url || '',
        paidAmount: row.paid_amount ? Number(row.paid_amount) : undefined,
        currency: row.currency || 'INR',
        consultationTimeZone: row.consultation_time_zone || undefined,
        status: Number(row.status) as ConsultationStatus,
      };
    } catch (error) {
      this.logger.error(
        `Failed to get consultation details for ${consultationId}: ${error?.message || error}`,
      );
      return null;
    }
  }

  /**
   * Validate consultation is eligible for reminder
   */
  private isValidForReminder(
    details: ConsultationReminderDetails,
    consultationId: number,
  ): boolean {
    if (details.status !== ConsultationStatus.ACCEPTED) {
      this.logger.debug(
        `Consultation ${consultationId} status is ${details.status}, not ACCEPTED, skipping reminder`,
      );
      this.emitSkipped(null, consultationId, 'invalid_status');
      return false;
    }
    return true;
  }

  /**
   * Emit reminder sent event
   */
  private emitSent(
    jobId: string | number | null | undefined,
    consultationId: number,
    reminderType: ReminderInterval,
    recipientType: string,
  ): void {
    this.eventEmitter.emit(REMINDER_EVENTS.SENT, {
      jobId,
      consultationId,
      reminderType,
      recipientType,
      sentAt: new Date().toISOString(),
    });
  }

  /**
   * Emit reminder skipped event
   */
  private emitSkipped(
    jobId: string | number | null | undefined,
    consultationId: number,
    reason: string,
  ): void {
    this.eventEmitter.emit(REMINDER_EVENTS.SKIPPED, {
      jobId,
      consultationId,
      reason,
      skippedAt: new Date().toISOString(),
    });
  }

  /**
   * Emit reminder failed event
   */
  private emitFailed(
    jobId: string | number | null | undefined,
    consultationId: number,
    error: string,
  ): void {
    this.eventEmitter.emit(REMINDER_EVENTS.FAILED, {
      jobId,
      consultationId,
      error,
      failedAt: new Date().toISOString(),
    });
  }
}
