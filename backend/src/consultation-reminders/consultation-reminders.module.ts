/**
 * Consultation Reminders Module
 * 
 * Provides scheduled email and in-app notifications for consultation bookings,
 * including multi-stage reminders, consultation start notifications, daily
 * consultant summaries, and subscription plan expiry reminders.
 */

import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bull';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ScheduleModule } from '@nestjs/schedule';

// Entities
import { User } from '../users/entities/user.entity';
import { UserConsultation } from '../consultation/entities/user-consultation.entity';
import { ConsultantProfile } from '../consultation/entities/consultant-profile.entity';
import { ConsultantAvailability } from '../consultation/entities/consultant-availability.entity';
import { UserSubscription } from '../users/entities/user-subscription.entity';
import { ConsultationService as MasterConsultationService } from '../consultation/entities/consultation-service.entity';

// Constants
import { REMINDER_QUEUE_NAME, REMINDER_QUEUE_CONFIG } from './constants';

// Services
import { ReminderSchedulerService } from './services/reminder-scheduler.service';
import { ReminderTimeZoneService } from './services/reminder-time-zone.service';
import { ReminderRecoveryService } from './services/reminder-recovery.service';
import { ReminderCronService } from './services/reminder-cron.service';

// Processors
import { ReminderQueueProcessor } from './processors/reminder-queue.processor';

// Listeners
import { ConsultationEventListener } from './listeners/consultation-event.listener';

// External modules
import { EmailModule } from '../email/email.module';
import { NotificationModule } from '../notifications/notification.module';

/**
 * Check if reminder queue should be enabled
 * Only enabled when explicitly set to 'true'
 */
const isReminderQueueEnabled =
  process.env.CONSULTATION_REMINDERS_ENABLED === 'true';

@Module({
  imports: [
    // Schedule module for cron jobs
    ScheduleModule.forRoot(),
    
    // Email and notification modules
    EmailModule,
    NotificationModule,
    
    // TypeORM entities
    TypeOrmModule.forFeature([
      User,
      UserConsultation,
      ConsultantProfile,
      ConsultantAvailability,
      UserSubscription,
      MasterConsultationService,
    ]),
    
    // BullMQ queue registration (conditional)
    ...(isReminderQueueEnabled
      ? [
          BullModule.registerQueue({
            name: REMINDER_QUEUE_NAME,
            defaultJobOptions: REMINDER_QUEUE_CONFIG.defaultJobOptions,
          }),
        ]
      : []),
  ],
  providers: [
    // Core services
    ReminderTimeZoneService,
    ReminderSchedulerService,
    ReminderRecoveryService,
    ReminderCronService,
    
    // Processors (conditional on queue being enabled)
    ...(isReminderQueueEnabled ? [ReminderQueueProcessor] : []),
    
    // Event listeners
    ConsultationEventListener,
  ],
  exports: [
    // Export services for use by other modules
    ReminderSchedulerService,
    ReminderTimeZoneService,
  ],
})
export class ConsultationReminderModule {}
