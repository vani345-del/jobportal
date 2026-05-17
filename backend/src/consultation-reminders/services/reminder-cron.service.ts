/**
 * Reminder Cron Service
 *
 * Handles scheduled tasks for:
 * - Daily summary emails (hourly check for 7 AM in each consultant's time zone)
 * - Plan expiry reminders (daily at 9 AM UTC)
 */

import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { ConfigService } from '@nestjs/config';

// Services
import { ReminderSchedulerService } from './reminder-scheduler.service';

// Constants
import { REMINDER_ENV_KEYS } from '../constants';

@Injectable()
export class ReminderCronService {
  private readonly logger = new Logger(ReminderCronService.name);

  constructor(
    private readonly reminderSchedulerService: ReminderSchedulerService,
    private readonly configService: ConfigService,
  ) {}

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
   * Daily Summary Cron Job
   * Runs every hour to check for consultants in 7 AM local time
   *
   * Schedule: Every hour at minute 0
   */
  @Cron(CronExpression.EVERY_HOUR)
  async handleDailySummaryCron(): Promise<void> {
    if (!this.isDailySummaryEnabled()) {
      this.logger.debug('Daily summary is disabled, skipping cron');
      return;
    }

    this.logger.log('Running daily summary cron job...');

    try {
      await this.reminderSchedulerService.scheduleDailySummary();
      this.logger.log('Daily summary cron job completed');
    } catch (error) {
      this.logger.error(
        `Daily summary cron job failed: ${error?.message || error}`,
      );
    }
  }

  /**
   * Plan Expiry Cron Job
   * Runs daily at 9 AM UTC to check for expiring subscriptions
   *
   * Schedule: 9:00 AM UTC every day
   */
  @Cron('0 9 * * *', {
    timeZone: 'UTC',
  })
  async handlePlanExpiryCron(): Promise<void> {
    if (!this.isPlanExpiryEnabled()) {
      this.logger.debug('Plan expiry reminders are disabled, skipping cron');
      return;
    }

    this.logger.log('Running plan expiry cron job...');

    try {
      await this.reminderSchedulerService.processExpiringSubscriptions();
      this.logger.log('Plan expiry cron job completed');
    } catch (error) {
      this.logger.error(
        `Plan expiry cron job failed: ${error?.message || error}`,
      );
    }
  }

  /**
   * Manual trigger for daily summary (for testing/admin use)
   */
  async triggerDailySummary(): Promise<void> {
    this.logger.log('Manually triggering daily summary...');
    await this.reminderSchedulerService.scheduleDailySummary();
  }

  /**
   * Manual trigger for plan expiry check (for testing/admin use)
   */
  async triggerPlanExpiryCheck(): Promise<void> {
    this.logger.log('Manually triggering plan expiry check...');
    await this.reminderSchedulerService.processExpiringSubscriptions();
  }
}
