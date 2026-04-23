/**
 * Campaigns Module
 *
 * Main module for the email campaigns feature.
 * Registers all entities, services, processors, and controllers
 * for campaign management.
 *
 * @requirements 17.1, 17.6
 */

import {
  Module,
  OnModuleDestroy,
  Logger,
} from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BullModule } from '@nestjs/bull';
import { ScheduleModule } from '@nestjs/schedule';

// Entities
import {
  Campaign,
  CampaignRecipient,
  CampaignFailedDelivery,
  CampaignAuditLog,
} from './entities';

// Services
import {
  CampaignService,
  CampaignAudienceService,
  CampaignSchedulerService,
  CampaignProcessorService,
  CampaignMetricsService,
  CampaignTemplateService,
} from './services';

// Processors
import { CampaignWebhookProcessor } from './processors';
import { CampaignQueueProcessor } from './processors/campaign-queue.processor';

// Controllers
import { CampaignController } from './campaigns.controller';
import { CampaignWebhookController } from './campaigns-webhook.controller';
import { CampaignHealthController } from './campaigns-health.controller';

// Constants
import { CAMPAIGN_QUEUE_NAME, CAMPAIGN_QUEUE_OPTIONS } from './constants/campaign.constants';

// External modules
import { EmailModule } from '../email/email.module';
import { UsersModule } from '../users/users.module';
import { User } from '../users/entities/user.entity';

/**
 * Check if campaign queue should be enabled
 * Enabled when Redis is configured and email queue is enabled
 */
const isCampaignQueueEnabled = process.env.EMAIL_QUEUE_ENABLED === 'true';

@Module({
  imports: [
    // Register entities with TypeORM
    TypeOrmModule.forFeature([
      Campaign,
      CampaignRecipient,
      CampaignFailedDelivery,
      CampaignAuditLog,
      User, // Needed for controller's user lookup
    ]),

    // Register BullMQ queue for campaign processing (conditional)
    ...(isCampaignQueueEnabled
      ? [
          BullModule.registerQueue({
            name: CAMPAIGN_QUEUE_NAME,
            ...CAMPAIGN_QUEUE_OPTIONS,
          }),
        ]
      : []),

    // Import ScheduleModule for cron jobs
    ScheduleModule.forRoot(),

    // Import EmailModule for email services
    EmailModule,

    // Import UsersModule for RolesGuard dependency
    UsersModule,
  ],
  controllers: [
    CampaignController,
    CampaignWebhookController,
    CampaignHealthController,
  ],
  providers: [
    // Core services
    CampaignService,
    CampaignAudienceService,
    CampaignSchedulerService,
    CampaignProcessorService,
    CampaignMetricsService,
    CampaignTemplateService,

    // Processors
    CampaignWebhookProcessor,
    ...(isCampaignQueueEnabled ? [CampaignQueueProcessor] : []),
  ],
  exports: [
    // Export services that might be needed by other modules
    CampaignService,
    CampaignAudienceService,
    CampaignMetricsService,
    CampaignTemplateService,
  ],
})
export class CampaignsModule implements OnModuleDestroy {
  private readonly logger = new Logger(CampaignsModule.name);

  /**
   * Graceful shutdown handler
   *
   * Called when the module is being destroyed (e.g., during server shutdown).
   * Ensures any in-progress campaign processing is properly handled.
   *
   * @requirements 17.6
   */
  async onModuleDestroy(): Promise<void> {
    this.logger.log('CampaignsModule shutting down...');

    // Note: The CampaignSchedulerService handles recovery of interrupted campaigns
    // on startup, so we don't need to do anything special here.
    // The BullMQ queue will handle job persistence automatically.

    this.logger.log('CampaignsModule shutdown complete');
  }
}
