import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bull';
import { TypeOrmModule } from '@nestjs/typeorm';
import { User } from '../users/entities/user.entity';
import { EMAIL_QUEUE_NAME } from './email.constants';
import { EmailLog } from './entities/email-log.entity';
import { EmailConfigService } from './email-config.service';
import { EmailTemplateService } from './email-template.service';
import { EmailRendererService } from './email-renderer.service';
import { EmailDeliveryService } from './email-delivery.service';
import { EmailQueueService } from './email-queue.service';
import { EmailNotificationService } from './email-notification.service';
import { EmailProcessor } from './email.processor';

const isEmailQueueEnabled = process.env.EMAIL_QUEUE_ENABLED === 'true';

@Module({
  imports: [
    TypeOrmModule.forFeature([EmailLog, User]),
    ...(isEmailQueueEnabled
      ? [
          BullModule.registerQueue({
            name: EMAIL_QUEUE_NAME,
          }),
        ]
      : []),
  ],
  providers: [
    EmailConfigService,
    EmailTemplateService,
    EmailRendererService,
    EmailDeliveryService,
    EmailQueueService,
    EmailNotificationService,
    ...(isEmailQueueEnabled ? [EmailProcessor] : []),
  ],
  exports: [EmailQueueService, EmailNotificationService],
})
export class EmailModule {}
