/**
 * Reminder Scheduler Service
 *
 * Core service responsible for scheduling, cancelling, and managing
 * consultation reminder jobs in the BullMQ queue.
 */

import { Injectable, Logger, Optional } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bull';
import { Queue, Job } from 'bull';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, In, Between, MoreThan } from 'typeorm';
import { ConfigService } from '@nestjs/config';
import { EventEmitter2 } from '@nestjs/event-emitter';

// Entities
import {
  UserConsultation,
  ConsultationStatus,
} from '../../consultation/entities/user-consultation.entity';
import { ConsultantProfile } from '../../consultation/entities/consultant-profile.entity';
import { User } from '../../users/entities/user.entity';
import { UserSubscription } from '../../users/entities/user-subscription.entity';

// Interfaces
import {
  ReminderInterval,
  ALL_REMINDER_INTERVALS,
  REMINDER_INTERVALS_MS,
  ConsultationReminderPayload,
  ConsultationStartedPayload,
  DailySummaryPayload,
  PlanExpiryPayload,
  ReminderJobType,
  ConsultationReminderDetails,
} from '../interfaces';

// Constants
import {
  REMINDER_QUEUE_NAME,
  REMINDER_ENV_KEYS,
  REMINDER_DEFAULTS,
  REMINDER_EVENTS,
  INTERVAL_FEATURE_FLAGS,
  generateReminderIdempotencyKey,
  generateStartedIdempotencyKey,
  generatePlanExpiryIdempotencyKey,
} from '../constants';

// Services
import { ReminderTimeZoneService } from './reminder-time-zone.service';

@Injectable()
export class ReminderSchedulerService {
  private readonly logger = new Logger(ReminderSchedulerService.name);

  constructor(
    @Optional()
    @InjectQueue(REMINDER_QUEUE_NAME)
    private readonly reminderQueue: Queue | null,
    @InjectRepository(UserConsultation)
    private readonly consultationRepo: Repository<UserConsultation>,
    @InjectRepository(ConsultantProfile)
    private readonly consultantProfileRepo: Repository<ConsultantProfile>,
    @InjectRepository(User)
    private readonly userRepo: Repository<User>,
    @InjectRepository(UserSubscription)
    private readonly subscriptionRepo: Repository<UserSubscription>,
    private readonly configService: ConfigService,
    private readonly eventEmitter: EventEmitter2,
    private readonly timeZoneService: ReminderTimeZoneService,
  ) {}

  /**
   * Check if consultation reminders are globally enabled
   */
  private isRemindersEnabled(): boolean {
    const enabled = this.configService.get<string>(
      REMINDER_ENV_KEYS.CONSULTATION_REMINDERS_ENABLED,
      'true',
    );
    return enabled.toLowerCase() !== 'false';
  }

  /**
   * Check if a specific reminder interval is enabled
   */
  private isIntervalEnabled(interval: ReminderInterval): boolean {
    const flagKey = INTERVAL_FEATURE_FLAGS[interval];
    const enabled = this.configService.get<string>(flagKey, 'true');
    return enabled.toLowerCase() !== 'false';
  }

  /**
   * Check if plan expiry reminders are enabled
   */
  private isPlanExpiryEnabled(): boolean {
    const enabled = this.configService.get<string>(
      REMINDER_ENV_KEYS.PLAN_EXPIRY_REMINDERS_ENABLED,
      'true',
    );
    return enabled.toLowerCase() !== 'false';
  }

  /**
   * Check if daily summary is enabled
   */
  private isDailySummaryEnabled(): boolean {
    const enabled = this.configService.get<string>(
      REMINDER_ENV_KEYS.DAILY_SUMMARY_ENABLED,
      'true',
    );
    return enabled.toLowerCase() !== 'false';
  }

  /**
   * Get the configured daily summary hour
   */
  private getDailySummaryHour(): number {
    const hour = this.configService.get<string>(
      REMINDER_ENV_KEYS.DAILY_SUMMARY_HOUR,
      String(REMINDER_DEFAULTS.DAILY_SUMMARY_HOUR),
    );
    const parsed = parseInt(hour, 10);
    return Number.isFinite(parsed) && parsed >= 0 && parsed <= 23
      ? parsed
      : REMINDER_DEFAULTS.DAILY_SUMMARY_HOUR;
  }

  /**
   * Schedule all reminders for a consultation
   * @param consultationId - ID of the consultation to schedule reminders for
   */
  async scheduleReminders(consultationId: number): Promise<void> {
    if (!this.isRemindersEnabled() || !this.reminderQueue) {
      return;
    }

    const consultation = await this.getConsultationDetails(consultationId);
    if (!consultation) {
      this.logger.warn(
        `Consultation ${consultationId} not found, skipping reminder scheduling`,
      );
      return;
    }

    if (consultation.status !== ConsultationStatus.ACCEPTED) {
      this.logger.debug(
        `Consultation ${consultationId} status is not ACCEPTED, skipping`,
      );
      return;
    }

    const scheduledAt = new Date(consultation.scheduledAt);
    const now = Date.now();

    // Schedule reminders for each interval
    for (const interval of ALL_REMINDER_INTERVALS) {
      if (!this.isIntervalEnabled(interval)) {
        continue;
      }

      const intervalMs = REMINDER_INTERVALS_MS[interval];
      const reminderTime = scheduledAt.getTime() - intervalMs;
      const delay = reminderTime - now;

      // Skip if the reminder time has already passed
      if (delay <= 0) {
        this.logger.debug(
          `Skipping ${interval} reminder for consultation ${consultationId} - time already passed`,
        );
        continue;
      }

      // Schedule student reminder
      await this.scheduleReminderJob(
        {
          consultationId,
          scheduledAt: scheduledAt.toISOString(),
          reminderType: interval,
          recipientType: 'student',
          recipientUserId: consultation.studentUserId,
        },
        delay,
      );

      // Schedule consultant reminder
      await this.scheduleReminderJob(
        {
          consultationId,
          scheduledAt: scheduledAt.toISOString(),
          reminderType: interval,
          recipientType: 'consultant',
          recipientUserId: consultation.consultantUserId,
        },
        delay,
      );
    }

    // Schedule "consultation started" notification at exact scheduled time
    const startedDelay = scheduledAt.getTime() - now;
    if (startedDelay > 0) {
      await this.scheduleStartedJob(
        {
          consultationId,
          scheduledAt: scheduledAt.toISOString(),
          studentUserId: consultation.studentUserId,
          consultantUserId: consultation.consultantUserId,
        },
        startedDelay,
      );
    }

    this.logger.log(`Scheduled reminders for consultation ${consultationId}`);
  }

  /**
   * Schedule a single reminder job
   */
  private async scheduleReminderJob(
    payload: ConsultationReminderPayload,
    delay: number,
  ): Promise<void> {
    const queue = this.reminderQueue!;
    const jobId = generateReminderIdempotencyKey(
      payload.consultationId,
      payload.reminderType,
      payload.recipientType,
    );

    try {
      const existingJob = await queue.getJob(jobId);
      if (existingJob) {
        this.logger.debug(`Reminder job ${jobId} already exists, skipping`);
        return;
      }

      await queue.add(ReminderJobType.CONSULTATION_REMINDER, payload, {
        jobId,
        delay,
        removeOnComplete: true,
      });

      this.eventEmitter.emit(REMINDER_EVENTS.SCHEDULED, {
        consultationId: payload.consultationId,
        reminderType: payload.reminderType,
        recipientType: payload.recipientType,
        scheduledFor: new Date(Date.now() + delay).toISOString(),
      });

      this.logger.debug(
        `Scheduled ${payload.reminderType} reminder for ${payload.recipientType} ` +
          `(consultation ${payload.consultationId}) in ${Math.round(delay / 60000)} minutes`,
      );
    } catch (error) {
      this.logger.error(
        `Failed to schedule reminder job ${jobId}: ${error?.message || error}`,
      );
    }
  }

  /**
   * Schedule a "consultation started" job
   */
  private async scheduleStartedJob(
    payload: ConsultationStartedPayload,
    delay: number,
  ): Promise<void> {
    const queue = this.reminderQueue!;
    const studentJobId = generateStartedIdempotencyKey(
      payload.consultationId,
      'student',
    );
    const consultantJobId = generateStartedIdempotencyKey(
      payload.consultationId,
      'consultant',
    );

    try {
      const existingStudentJob = await queue.getJob(studentJobId);
      const existingConsultantJob = await queue.getJob(consultantJobId);

      if (!existingStudentJob) {
        await queue.add(
          ReminderJobType.CONSULTATION_STARTED,
          { ...payload, recipientType: 'student' },
          { jobId: studentJobId, delay, removeOnComplete: true },
        );
      }

      if (!existingConsultantJob) {
        await queue.add(
          ReminderJobType.CONSULTATION_STARTED,
          { ...payload, recipientType: 'consultant' },
          { jobId: consultantJobId, delay, removeOnComplete: true },
        );
      }

      this.logger.debug(
        `Scheduled consultation started notifications for consultation ${payload.consultationId}`,
      );
    } catch (error) {
      this.logger.error(
        `Failed to schedule started job for consultation ${payload.consultationId}: ${error?.message || error}`,
      );
    }
  }

  /**
   * Cancel all pending reminders for a consultation
   * @param consultationId - ID of the consultation
   * @returns Number of cancelled jobs
   */
  async cancelReminders(consultationId: number): Promise<number> {
    if (!this.reminderQueue) {
      return 0;
    }
    const queue = this.reminderQueue;
    let cancelledCount = 0;

    try {
      const jobIds: string[] = [];

      for (const interval of ALL_REMINDER_INTERVALS) {
        jobIds.push(
          generateReminderIdempotencyKey(consultationId, interval, 'student'),
        );
        jobIds.push(
          generateReminderIdempotencyKey(
            consultationId,
            interval,
            'consultant',
          ),
        );
      }
      jobIds.push(generateStartedIdempotencyKey(consultationId, 'student'));
      jobIds.push(generateStartedIdempotencyKey(consultationId, 'consultant'));

      for (const jobId of jobIds) {
        try {
          const job = await queue.getJob(jobId);
          if (job) {
            await job.remove();
            cancelledCount++;
          }
        } catch (error) {
          // Job might not exist or already completed, ignore
        }
      }

      if (cancelledCount > 0) {
        this.logger.log(
          `Cancelled ${cancelledCount} reminder jobs for consultation ${consultationId}`,
        );
      }
    } catch (error) {
      this.logger.error(
        `Failed to cancel reminders for consultation ${consultationId}: ${error?.message || error}`,
      );
    }

    return cancelledCount;
  }

  /**
   * Reschedule reminders for a consultation (cancel existing + schedule new)
   * @param consultationId - ID of the consultation
   */
  async rescheduleReminders(consultationId: number): Promise<void> {
    // Cancel existing reminders
    await this.cancelReminders(consultationId);

    // Schedule new reminders
    await this.scheduleReminders(consultationId);

    this.logger.log(`Rescheduled reminders for consultation ${consultationId}`);
  }

  /**
   * Schedule daily summary emails for consultants
   * Called by cron job hourly to check for consultants in 7 AM local time
   */
  async scheduleDailySummary(): Promise<void> {
    if (!this.isDailySummaryEnabled() || !this.reminderQueue) {
      return;
    }
    const queue = this.reminderQueue;
    const targetHour = this.getDailySummaryHour();

    try {
      // Get all consultant profiles with their user info
      const consultants = await this.consultantProfileRepo.query(`
        SELECT DISTINCT
          cp.id as profile_id,
          cp.consultant_id as user_id,
          COALESCE(ca.time_zone, 'UTC') as time_zone
        FROM cp.consultant_profiles cp
        LEFT JOIN cp.consultant_availability ca ON ca.consultant_id = cp.id
        WHERE cp.is_available = true
        GROUP BY cp.id, cp.consultant_id, ca.time_zone
      `);

      let processedCount = 0;

      for (const consultant of consultants) {
        const timeZone =
          this.timeZoneService.normalizeTimeZone(consultant.time_zone) || 'UTC';
        const currentHour =
          this.timeZoneService.getCurrentHourInTimeZone(timeZone);

        // Only process if it's the target hour in the consultant's time zone
        if (currentHour !== targetHour) {
          continue;
        }

        const targetDate =
          this.timeZoneService.getCurrentDateInTimeZone(timeZone);

        // Check if consultant has consultations today
        const { startOfDay, endOfDay } =
          this.timeZoneService.getTodayBoundsInTimeZone(timeZone);

        const consultationsToday = await this.consultationRepo.count({
          where: {
            consultant_id: consultant.profile_id,
            status: ConsultationStatus.ACCEPTED,
            scheduled_at: Between(startOfDay, endOfDay),
          },
        });

        if (consultationsToday === 0) {
          continue;
        }

        // Schedule daily summary job
        const payload: DailySummaryPayload = {
          consultantProfileId: consultant.profile_id,
          consultantUserId: consultant.user_id,
          consultantTimeZone: timeZone,
          targetDate,
        };

        const jobId = `daily_summary:${consultant.profile_id}:${targetDate}`;

        try {
          const existingJob = await queue.getJob(jobId);
          if (!existingJob) {
            await queue.add(ReminderJobType.DAILY_SUMMARY, payload, {
              jobId,
              removeOnComplete: true,
            });
            processedCount++;
          }
        } catch (error) {
          this.logger.error(
            `Failed to schedule daily summary for consultant ${consultant.profile_id}: ${error?.message || error}`,
          );
        }

        // Batch processing limit
        if (processedCount >= REMINDER_DEFAULTS.BATCH_SIZE_CONSULTANTS) {
          break;
        }
      }

      if (processedCount > 0) {
        this.logger.log(`Scheduled ${processedCount} daily summary emails`);
      }
    } catch (error) {
      this.logger.error(
        `Failed to schedule daily summaries: ${error?.message || error}`,
      );
    }
  }

  /**
   * Process expiring subscriptions and send reminders
   * Called by cron job daily at 9 AM UTC
   */
  async processExpiringSubscriptions(): Promise<void> {
    if (!this.isPlanExpiryEnabled() || !this.reminderQueue) {
      return;
    }
    const queue = this.reminderQueue;
    const now = new Date();
    const daysToCheck = [7, 3, 1] as const;

    for (const days of daysToCheck) {
      try {
        // Calculate the target date range
        const targetDate = new Date(now);
        targetDate.setDate(targetDate.getDate() + days);

        const startOfDay = new Date(targetDate);
        startOfDay.setUTCHours(0, 0, 0, 0);

        const endOfDay = new Date(targetDate);
        endOfDay.setUTCHours(23, 59, 59, 999);

        // Find subscriptions expiring on this day
        const expiringSubscriptions = await this.subscriptionRepo.query(
          `
          SELECT 
            us.id as subscription_id,
            us.user_id,
            us.end_date,
            s.name as plan_name
          FROM cp.user_subscriptions us
          JOIN md.subscriptions s ON s.id = us.subscription_id
          WHERE us.status = 'active'
            AND us.end_date >= $1
            AND us.end_date <= $2
        `,
          [startOfDay.toISOString(), endOfDay.toISOString()],
        );

        for (const subscription of expiringSubscriptions) {
          const payload: PlanExpiryPayload = {
            subscriptionId: subscription.subscription_id,
            userId: subscription.user_id,
            daysRemaining: days,
            expiryDate: subscription.end_date,
          };

          const jobId = generatePlanExpiryIdempotencyKey(
            subscription.subscription_id,
            days,
          );

          try {
            const existingJob = await queue.getJob(jobId);
            if (!existingJob) {
              await queue.add(ReminderJobType.PLAN_EXPIRY, payload, {
                jobId,
                removeOnComplete: true,
              });
            }
          } catch (error) {
            this.logger.error(
              `Failed to schedule plan expiry reminder for subscription ${subscription.subscription_id}: ${error?.message || error}`,
            );
          }
        }

        if (expiringSubscriptions.length > 0) {
          this.logger.log(
            `Scheduled ${expiringSubscriptions.length} plan expiry reminders for ${days} days`,
          );
        }
      } catch (error) {
        this.logger.error(
          `Failed to process ${days}-day expiring subscriptions: ${error?.message || error}`,
        );
      }
    }
  }

  /**
   * Get consultation details for reminder scheduling
   */
  private async getConsultationDetails(consultationId: number): Promise<{
    consultationId: number;
    studentUserId: number;
    consultantUserId: number;
    consultantProfileId: number;
    scheduledAt: Date;
    status: ConsultationStatus;
  } | null> {
    try {
      const rows = await this.consultationRepo.query(
        `
        SELECT 
          uc.id as consultation_id,
          uc.user_id as student_user_id,
          cp.consultant_id as consultant_user_id,
          uc.consultant_id as consultant_profile_id,
          uc.scheduled_at,
          uc.status
        FROM cp.user_consultations uc
        JOIN cp.consultant_profiles cp ON cp.id = uc.consultant_id
        WHERE uc.id = $1
        LIMIT 1
      `,
        [consultationId],
      );

      if (!rows?.length) {
        return null;
      }

      const row = rows[0];
      return {
        consultationId: Number(row.consultation_id),
        studentUserId: Number(row.student_user_id),
        consultantUserId: Number(row.consultant_user_id),
        consultantProfileId: Number(row.consultant_profile_id),
        scheduledAt: new Date(row.scheduled_at),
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
   * Get queue status for monitoring
   */
  async getQueueStatus(): Promise<{
    waiting: number;
    active: number;
    completed: number;
    failed: number;
    delayed: number;
  }> {
    if (!this.reminderQueue) {
      return { waiting: 0, active: 0, completed: 0, failed: 0, delayed: 0 };
    }
    const queue = this.reminderQueue;
    try {
      const [waiting, active, completed, failed, delayed] = await Promise.all([
        queue.getWaitingCount(),
        queue.getActiveCount(),
        queue.getCompletedCount(),
        queue.getFailedCount(),
        queue.getDelayedCount(),
      ]);

      return { waiting, active, completed, failed, delayed };
    } catch (error) {
      this.logger.error(
        `Failed to get queue status: ${error?.message || error}`,
      );
      return { waiting: 0, active: 0, completed: 0, failed: 0, delayed: 0 };
    }
  }
}
