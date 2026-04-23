/**
 * Reminder Recovery Service
 * 
 * Handles startup recovery to ensure no reminders are missed after
 * application restart or deployment.
 */

import { Injectable, Logger, OnModuleInit, Optional } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bull';
import { Queue } from 'bull';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, MoreThan } from 'typeorm';
import { ConfigService } from '@nestjs/config';

// Entities
import { UserConsultation, ConsultationStatus } from '../../consultation/entities/user-consultation.entity';

// Services
import { ReminderSchedulerService } from './reminder-scheduler.service';

// Interfaces
import {
  ReminderInterval,
  ALL_REMINDER_INTERVALS,
  REMINDER_INTERVALS_MS,
} from '../interfaces';

// Constants
import {
  REMINDER_QUEUE_NAME,
  REMINDER_ENV_KEYS,
  REMINDER_DEFAULTS,
  generateReminderIdempotencyKey,
  generateStartedIdempotencyKey,
} from '../constants';

@Injectable()
export class ReminderRecoveryService implements OnModuleInit {
  private readonly logger = new Logger(ReminderRecoveryService.name);

  constructor(
    @Optional()
    @InjectQueue(REMINDER_QUEUE_NAME)
    private readonly reminderQueue: Queue | null,
    @InjectRepository(UserConsultation)
    private readonly consultationRepo: Repository<UserConsultation>,
    private readonly reminderSchedulerService: ReminderSchedulerService,
    private readonly configService: ConfigService,
  ) {}

  /**
   * Run recovery on module initialization
   */
  async onModuleInit(): Promise<void> {
    // Check if reminders are enabled and queue is available
    if (!this.reminderQueue) {
      this.logger.log('Reminder queue not available, skipping recovery');
      return;
    }

    const enabled = this.configService.get<string>(
      REMINDER_ENV_KEYS.CONSULTATION_REMINDERS_ENABLED,
      'true',
    );
    
    if (enabled.toLowerCase() === 'false') {
      this.logger.log('Consultation reminders disabled, skipping recovery');
      return;
    }

    // Run recovery in background to not block startup
    this.runRecovery().catch((error) => {
      this.logger.error(`Recovery failed: ${error?.message || error}`);
    });
  }

  /**
   * Run the recovery process
   * Finds consultations with missing reminder jobs and schedules them
   */
  async runRecovery(): Promise<void> {
    const startTime = Date.now();
    const timeout = REMINDER_DEFAULTS.STARTUP_RECOVERY_TIMEOUT_MS;
    
    this.logger.log('Starting reminder recovery process...');

    try {
      let totalRecovered = 0;
      let offset = 0;
      const batchSize = REMINDER_DEFAULTS.BATCH_SIZE_CONSULTATIONS;

      while (true) {
        // Check timeout
        if (Date.now() - startTime > timeout) {
          this.logger.warn(
            `Recovery timeout reached after ${Math.round((Date.now() - startTime) / 1000)}s, ` +
            `recovered ${totalRecovered} consultations`,
          );
          break;
        }

        // Query batch of upcoming consultations
        const consultations = await this.getUpcomingConsultations(offset, batchSize);
        
        if (consultations.length === 0) {
          break;
        }

        // Process each consultation
        for (const consultation of consultations) {
          // Check timeout within batch
          if (Date.now() - startTime > timeout) {
            break;
          }

          const recovered = await this.recoverConsultation(consultation);
          if (recovered) {
            totalRecovered++;
          }
        }

        offset += batchSize;

        // Safety limit
        if (offset >= 10000) {
          this.logger.warn('Recovery safety limit reached (10000 consultations)');
          break;
        }
      }

      const duration = Math.round((Date.now() - startTime) / 1000);
      this.logger.log(
        `Recovery completed in ${duration}s, recovered ${totalRecovered} consultations`,
      );
    } catch (error) {
      this.logger.error(`Recovery process failed: ${error?.message || error}`);
    }
  }

  /**
   * Get upcoming consultations that need recovery
   */
  private async getUpcomingConsultations(
    offset: number,
    limit: number,
  ): Promise<Array<{ id: number; scheduled_at: Date }>> {
    try {
      const now = new Date();
      
      const rows = await this.consultationRepo.query(`
        SELECT id, scheduled_at
        FROM cp.user_consultations
        WHERE status = $1
          AND scheduled_at > $2
        ORDER BY scheduled_at ASC
        LIMIT $3 OFFSET $4
      `, [ConsultationStatus.ACCEPTED, now.toISOString(), limit, offset]);

      return rows.map((row: any) => ({
        id: Number(row.id),
        scheduled_at: new Date(row.scheduled_at),
      }));
    } catch (error) {
      this.logger.error(`Failed to query upcoming consultations: ${error?.message || error}`);
      return [];
    }
  }

  /**
   * Recover reminders for a single consultation
   * Returns true if any jobs were scheduled
   */
  private async recoverConsultation(
    consultation: { id: number; scheduled_at: Date },
  ): Promise<boolean> {
    const { id: consultationId, scheduled_at: scheduledAt } = consultation;
    const now = Date.now();
    let recoveredAny = false;

    try {
      // Check each reminder interval
      for (const interval of ALL_REMINDER_INTERVALS) {
        const intervalMs = REMINDER_INTERVALS_MS[interval];
        const reminderTime = scheduledAt.getTime() - intervalMs;
        
        // Skip if reminder time has passed
        if (reminderTime <= now) {
          continue;
        }

        // Check if jobs exist for both student and consultant
        for (const recipientType of ['student', 'consultant'] as const) {
          const jobId = generateReminderIdempotencyKey(consultationId, interval, recipientType);
          
          try {
            const existingJob = await this.reminderQueue.getJob(jobId);
            if (!existingJob) {
              // Job is missing, need to schedule
              recoveredAny = true;
            }
          } catch (error) {
            // Error checking job, assume it needs recovery
            recoveredAny = true;
          }
        }
      }

      // Check "consultation started" jobs
      const startedTime = scheduledAt.getTime();
      if (startedTime > now) {
        for (const recipientType of ['student', 'consultant'] as const) {
          const jobId = generateStartedIdempotencyKey(consultationId, recipientType);
          
          try {
            const existingJob = await this.reminderQueue.getJob(jobId);
            if (!existingJob) {
              recoveredAny = true;
            }
          } catch (error) {
            recoveredAny = true;
          }
        }
      }

      // If any jobs are missing, reschedule all reminders for this consultation
      if (recoveredAny) {
        await this.reminderSchedulerService.scheduleReminders(consultationId);
        this.logger.debug(`Recovered reminders for consultation ${consultationId}`);
      }

      return recoveredAny;
    } catch (error) {
      this.logger.error(
        `Failed to recover consultation ${consultationId}: ${error?.message || error}`,
      );
      return false;
    }
  }

  /**
   * Manual recovery trigger (for admin use)
   */
  async triggerManualRecovery(): Promise<{ recovered: number; duration: number }> {
    const startTime = Date.now();
    
    this.logger.log('Manual recovery triggered');
    
    await this.runRecovery();
    
    const duration = Math.round((Date.now() - startTime) / 1000);
    
    // Get approximate count (we don't track exact count in runRecovery)
    return { recovered: -1, duration };
  }
}
