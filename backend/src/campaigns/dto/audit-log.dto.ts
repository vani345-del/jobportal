import { AuditAction, CampaignStatus } from '../entities';

/**
 * Audit log entry DTO
 *
 * Contains information about a campaign audit log entry.
 */
export class AuditLogEntryDto {
  id: number;
  campaignId: number;
  adminUserId: number;
  action: AuditAction;
  previousStatus: CampaignStatus | null;
  newStatus: CampaignStatus | null;
  details: Record<string, unknown> | null;
  createdAt: Date;

  // Admin user information
  adminName?: string;
  adminEmail?: string;
}
