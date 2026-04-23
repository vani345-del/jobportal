import { CampaignStatus } from '../entities';

/**
 * Audit log entry DTO
 *
 * Contains information about a campaign audit log entry.
 * Derived from campaign table timestamps — no separate audit log table.
 */
export class AuditLogEntryDto {
  id: number;
  campaignId: number;
  adminUserId: number;
  action: string; // e.g. 'created', 'launched', 'paused', 'cancelled', 'completed'
  previousStatus: CampaignStatus | null;
  newStatus: CampaignStatus | null;
  details: Record<string, unknown> | null;
  createdAt: Date;

  // Admin user information (optional, not always available from timeline)
  adminName?: string;
  adminEmail?: string;
}
