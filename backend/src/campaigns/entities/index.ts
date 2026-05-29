/**
 * Campaign Entities Barrel Export
 *
 * Exports all campaign-related entities and enums for easy importing.
 */

// Campaign entity and enums
export {
  Campaign,
  CampaignStatus,
  CampaignStatusNumeric,
  CampaignType,
  TargetAudience,
  flattenLocationFilter,
  normalizeLocationFilter,
} from './campaign.entity';
export type { LocationFilter } from './campaign.entity';

// Campaign failed delivery entity and enums
export {
  CampaignFailedDelivery,
  FailureCategory,
} from './campaign-failed-delivery.entity';

// Campaign audit log entity and enums
export { CampaignAuditLog, AuditAction } from './campaign-audit-log.entity';
