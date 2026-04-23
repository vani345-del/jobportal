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
} from './campaign.entity';

// Campaign recipient entity and enums
export {
  CampaignRecipient,
  RecipientStatus,
} from './campaign-recipient.entity';

// Campaign failed delivery entity and enums
export {
  CampaignFailedDelivery,
  FailureCategory,
} from './campaign-failed-delivery.entity';

// Campaign audit log entity and enums
export {
  CampaignAuditLog,
  AuditAction,
} from './campaign-audit-log.entity';
