/**
 * Campaign DTOs Barrel Export
 *
 * Exports all campaign-related DTOs for easy importing.
 */

// Input DTOs
export { CreateCampaignDto } from './create-campaign.dto';
export { UpdateCampaignDto } from './update-campaign.dto';
export { ScheduleCampaignDto } from './schedule-campaign.dto';
export { AudienceFilterDto } from './audience-filter.dto';
export { ListCampaignsQueryDto } from './list-campaigns-query.dto';
export {
  PreviewCampaignDto,
  PreviewCampaignResponseDto,
} from './preview-campaign.dto';

// Response DTOs
export {
  CampaignResponseDto,
  CampaignListItemDto,
  CampaignDetailDto,
} from './campaign-response.dto';
export { AudienceEstimateDto } from './audience-estimate.dto';
export {
  FailedDeliveryDto,
  FailedDeliverySummaryDto,
} from './failed-delivery.dto';
export { AuditLogEntryDto } from './audit-log.dto';
export { LocationDto } from './location.dto';
