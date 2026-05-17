/**
 * Campaign Queue Processor
 *
 * Bull queue processor that handles campaign processing jobs.
 * This processor picks up jobs from the campaign queue and delegates
 * to the CampaignProcessorService for actual email sending.
 *
 * @requirements 7.1, 17.5
 */

import { Processor, Process } from '@nestjs/bull';
import { Logger } from '@nestjs/common';
import type { Job } from 'bull';
import { CampaignProcessorService } from '../services/campaign-processor.service';
import {
  CAMPAIGN_QUEUE_NAME,
  CAMPAIGN_JOB_NAME,
  CAMPAIGN_SCHEDULER_JOB_NAME,
} from '../constants/campaign.constants';

/**
 * Job payload for campaign processing
 */
interface CampaignJobPayload {
  campaignId: number;
}

@Processor(CAMPAIGN_QUEUE_NAME)
export class CampaignQueueProcessor {
  private readonly logger = new Logger(CampaignQueueProcessor.name);

  constructor(
    private readonly campaignProcessorService: CampaignProcessorService,
  ) {}

  /**
   * Process campaign execution job
   *
   * This handles both immediate launches and scheduled campaigns.
   *
   * @param job - Bull job containing campaignId
   */
  @Process(CAMPAIGN_JOB_NAME)
  async processCampaignJob(job: Job<CampaignJobPayload>): Promise<void> {
    const { campaignId } = job.data;

    this.logger.log(
      `Processing campaign job ${job.id} for campaign ${campaignId}`,
    );

    try {
      await this.campaignProcessorService.processCampaign(campaignId);
      this.logger.log(
        `Campaign job ${job.id} completed for campaign ${campaignId}`,
      );
    } catch (error) {
      this.logger.error(
        `Campaign job ${job.id} failed for campaign ${campaignId}: ${error.message}`,
        error.stack,
      );
      throw error; // Re-throw to let Bull handle retries
    }
  }

  /**
   * Process scheduled campaign job
   *
   * This handles campaigns that were scheduled for future execution.
   * When the scheduled time arrives, Bull triggers this processor.
   *
   * @param job - Bull job containing campaignId
   */
  @Process(CAMPAIGN_SCHEDULER_JOB_NAME)
  async processScheduledCampaignJob(
    job: Job<CampaignJobPayload>,
  ): Promise<void> {
    const { campaignId } = job.data;

    this.logger.log(
      `Processing scheduled campaign job ${job.id} for campaign ${campaignId}`,
    );

    try {
      await this.campaignProcessorService.processCampaign(campaignId);
      this.logger.log(
        `Scheduled campaign job ${job.id} completed for campaign ${campaignId}`,
      );
    } catch (error) {
      this.logger.error(
        `Scheduled campaign job ${job.id} failed for campaign ${campaignId}: ${error.message}`,
        error.stack,
      );
      throw error; // Re-throw to let Bull handle retries
    }
  }
}
