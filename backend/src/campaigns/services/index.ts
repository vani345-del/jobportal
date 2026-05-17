/**
 * Campaign Services Barrel Export
 *
 * Exports all campaign-related services for easy importing.
 */

// Main campaign service
export { CampaignService } from './campaign.service';

// Audience service
export { CampaignAudienceService } from './campaign-audience.service';
export type {
  RecipientInfo,
  LocationWithCount,
} from './campaign-audience.service';

// Scheduler service
export { CampaignSchedulerService } from './campaign-scheduler.service';

// Processor service
export { CampaignProcessorService } from './campaign-processor.service';

// Metrics service
export { CampaignMetricsService } from './campaign-metrics.service';
export type {
  SendGridEventType,
  SendGridWebhookEvent,
} from './campaign-metrics.service';

// Template service
export { CampaignTemplateService } from './campaign-template.service';
export type {
  PreviewSampleData,
  TemplatePreviewResult,
} from './campaign-template.service';

// SendGrid Suppression service
export { SendGridSuppressionService } from './sendgrid-suppression.service';
