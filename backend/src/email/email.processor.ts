import { Process, Processor } from '@nestjs/bull';
import { Logger } from '@nestjs/common';
import type { Job } from 'bull';
import { EMAIL_QUEUE_JOB_NAME, EMAIL_QUEUE_NAME } from './email.constants';
import { EmailDeliveryService } from './email-delivery.service';

@Processor(EMAIL_QUEUE_NAME)
export class EmailProcessor {
  private readonly logger = new Logger(EmailProcessor.name);

  constructor(private readonly emailDeliveryService: EmailDeliveryService) {}

  @Process(EMAIL_QUEUE_JOB_NAME)
  async processEmailJob(job: Job<{ logId: number }>): Promise<void> {
    this.logger.debug(`Processing email job ${job.id} for log ${job.data?.logId}`);
    await this.emailDeliveryService.processLog(job.data.logId);
  }
}
