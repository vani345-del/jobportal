/**
 * Consultation Event Listener
 *
 * Listens to consultation lifecycle events and triggers appropriate
 * reminder scheduling/cancellation actions.
 */

import { Injectable, Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';

// Services
import { ReminderSchedulerService } from '../services/reminder-scheduler.service';
import { EmailNotificationService } from '../../email/email-notification.service';
import { NotificationService } from '../../notifications/notification.service';
import { NotificationTypeId } from '../../notifications/entities/notification.entity';
import { ReminderTimeZoneService } from '../services/reminder-time-zone.service';

// Interfaces
import type {
  ConsultationBookedEvent,
  ConsultationCancelledEvent,
  ConsultationRescheduledEvent,
  ResourcesSubmittedEvent,
} from '../interfaces';

// Constants
import {
  CONSULTATION_EVENTS,
  OTHER_EMAIL_TAGS,
  REMINDER_DEFAULTS,
} from '../constants';

@Injectable()
export class ConsultationEventListener {
  private readonly logger = new Logger(ConsultationEventListener.name);

  // Track last resource notification time per consultation for deduplication
  private readonly resourceNotificationCache = new Map<number, number>();

  constructor(
    private readonly reminderSchedulerService: ReminderSchedulerService,
    private readonly emailNotificationService: EmailNotificationService,
    private readonly notificationService: NotificationService,
    private readonly timeZoneService: ReminderTimeZoneService,
  ) {}

  /**
   * Handle consultation booked event
   * Schedules all reminder jobs for the consultation
   */
  @OnEvent(CONSULTATION_EVENTS.BOOKED)
  async handleConsultationBooked(
    event: ConsultationBookedEvent,
  ): Promise<void> {
    this.logger.log(
      `Consultation booked event received for consultation ${event.consultationId}`,
    );

    try {
      await this.reminderSchedulerService.scheduleReminders(
        event.consultationId,
      );
      this.logger.log(
        `Scheduled reminders for consultation ${event.consultationId}`,
      );
    } catch (error) {
      this.logger.error(
        `Failed to schedule reminders for consultation ${event.consultationId}: ${error?.message || error}`,
      );
    }
  }

  /**
   * Handle consultation cancelled event
   * Cancels all pending reminder jobs for the consultation
   */
  @OnEvent(CONSULTATION_EVENTS.CANCELLED)
  async handleConsultationCancelled(
    event: ConsultationCancelledEvent,
  ): Promise<void> {
    this.logger.log(
      `Consultation cancelled event received for consultation ${event.consultationId}`,
    );

    try {
      const cancelledCount =
        await this.reminderSchedulerService.cancelReminders(
          event.consultationId,
        );
      this.logger.log(
        `Cancelled ${cancelledCount} reminders for consultation ${event.consultationId}`,
      );
    } catch (error) {
      this.logger.error(
        `Failed to cancel reminders for consultation ${event.consultationId}: ${error?.message || error}`,
      );
    }
  }

  /**
   * Handle consultation rescheduled event
   * Cancels existing reminders and schedules new ones for the updated time
   */
  @OnEvent(CONSULTATION_EVENTS.RESCHEDULED)
  async handleConsultationRescheduled(
    event: ConsultationRescheduledEvent,
  ): Promise<void> {
    this.logger.log(
      `Consultation rescheduled event received for consultation ${event.consultationId} ` +
        `(${event.oldScheduledAt.toISOString()} → ${event.newScheduledAt.toISOString()})`,
    );

    try {
      await this.reminderSchedulerService.rescheduleReminders(
        event.consultationId,
      );
      this.logger.log(
        `Rescheduled reminders for consultation ${event.consultationId}`,
      );
    } catch (error) {
      this.logger.error(
        `Failed to reschedule reminders for consultation ${event.consultationId}: ${error?.message || error}`,
      );
    }
  }

  /**
   * Handle resources submitted event
   * Sends notification to consultant when student submits resources
   * Implements 5-minute deduplication window
   */
  @OnEvent(CONSULTATION_EVENTS.RESOURCES_SUBMITTED)
  async handleResourcesSubmitted(
    event: ResourcesSubmittedEvent,
  ): Promise<void> {
    this.logger.log(
      `Resources submitted event received for consultation ${event.consultationId} ` +
        `(type: ${event.resourceType})`,
    );

    try {
      // Check deduplication - skip if notification sent within 5 minutes
      const now = Date.now();
      const lastNotificationTime = this.resourceNotificationCache.get(
        event.consultationId,
      );

      if (
        lastNotificationTime &&
        now - lastNotificationTime < REMINDER_DEFAULTS.RESOURCE_DEDUP_WINDOW_MS
      ) {
        this.logger.debug(
          `Skipping resource notification for consultation ${event.consultationId} - ` +
            `sent ${Math.round((now - lastNotificationTime) / 1000)}s ago`,
        );
        return;
      }

      // Update cache
      this.resourceNotificationCache.set(event.consultationId, now);

      // Clean up old cache entries (older than 10 minutes)
      this.cleanupResourceCache();

      // Get consultant time zone for formatting
      const consultantTimeZone =
        await this.timeZoneService.getConsultantTimeZone(
          event.consultantUserId,
          undefined,
        );

      const formattedDateTime = this.timeZoneService.formatDateTime(
        event.scheduledAt,
        consultantTimeZone,
      );

      // Determine resource type label
      let resourceTypeLabel: string;
      switch (event.resourceType) {
        case 'resume':
          resourceTypeLabel = 'resume';
          break;
        case 'notes':
          resourceTypeLabel = 'notes';
          break;
        case 'both':
          resourceTypeLabel = 'resume and notes';
          break;
        default:
          resourceTypeLabel = 'resources';
      }

      const emailVariables = {
        consultation_id: event.consultationId,
        student_name: event.studentName,
        service_name: event.serviceName,
        resource_type: resourceTypeLabel,
        scheduled_date: formattedDateTime.date,
        scheduled_time: formattedDateTime.time,
        time_zone: formattedDateTime.zone,
      };

      // Send email to consultant
      try {
        await this.emailNotificationService.sendToUserByTag({
          userId: event.consultantUserId,
          customTag: OTHER_EMAIL_TAGS.CONSULTANT_STUDENT_RESOURCES_SUBMITTED,
          role: 'CONSULTANT',
          variables: emailVariables,
          eventName: 'resources_submitted',
          entityId: String(event.consultationId),
        });
      } catch (emailError) {
        this.logger.error(
          `Failed to send resource notification email for consultation ${event.consultationId}: ${emailError?.message || emailError}`,
        );
      }

      // Create in-app notification for consultant
      try {
        await this.notificationService.createForUser({
          userId: event.consultantUserId,
          senderId: event.studentUserId,
          type: NotificationTypeId.RESOURCE_SUBMITTED,
          subject: `${event.studentName} submitted ${resourceTypeLabel}`,
          message: `${event.studentName} has submitted ${resourceTypeLabel} for your upcoming consultation "${event.serviceName}" scheduled for ${formattedDateTime.date} at ${formattedDateTime.time} (${formattedDateTime.zone}).`,
        });
      } catch (notifError) {
        this.logger.error(
          `Failed to create resource notification for consultation ${event.consultationId}: ${notifError?.message || notifError}`,
        );
      }

      this.logger.log(
        `Sent resource notification to consultant for consultation ${event.consultationId}`,
      );
    } catch (error) {
      this.logger.error(
        `Failed to process resource notification for consultation ${event.consultationId}: ${error?.message || error}`,
      );
    }
  }

  /**
   * Clean up old entries from the resource notification cache
   */
  private cleanupResourceCache(): void {
    const now = Date.now();
    const maxAge = REMINDER_DEFAULTS.RESOURCE_DEDUP_WINDOW_MS * 2; // 10 minutes

    for (const [
      consultationId,
      timestamp,
    ] of this.resourceNotificationCache.entries()) {
      if (now - timestamp > maxAge) {
        this.resourceNotificationCache.delete(consultationId);
      }
    }
  }
}
