import { CampaignStatus, CampaignType, TargetAudience } from '../entities';

/**
 * Base campaign response DTO
 *
 * Contains the core campaign data returned from API endpoints.
 */
export class CampaignResponseDto {
  id: number;
  name: string;
  campaignType: CampaignType | null;
  subject: string | null;
  bodyContent: string | null;
  targetAudience: TargetAudience | null;
  /**
   * Flat list of every selected location value (city + state + country
   * + legacy values), preserved for backwards-compatible UIs that just
   * want to render chips. New UIs should consume `locationFilters`
   * instead, which keeps each value scoped to its field.
   */
  locationFilter: string[] | null;
  /**
   * Structured location filter. Always populated (possibly with empty
   * arrays) when at least one location filter is set, so frontends can
   * render city/state/country chip groups without having to guess which
   * field a value came from.
   */
  locationFilters?: {
    cities: string[];
    states: string[];
    countries: string[];
    locations: string[];
  } | null;
  status: CampaignStatus;
  scheduledAt: Date | null;
  startedAt: Date | null;
  completedAt: Date | null;
  pausedAt: Date | null;
  cancelledAt: Date | null;
  cancelledBy: number | null;
  sentCount: number;
  deliveredCount: number;
  failedCount: number;
  openedCount: number;
  clickedCount: number;
  userCount: number | null;
  createdBy: number;
  createdOn: Date;
  updatedOn: Date | null;
}

/**
 * Campaign list item DTO
 *
 * Lightweight representation for campaign list views.
 * Contains summary information without full content.
 */
export class CampaignListItemDto {
  id: number;
  name: string;
  campaignType: CampaignType | null;
  status: CampaignStatus;
  scheduledAt: Date | null;
  userCount: number | null;
  sentCount: number;
  deliveredCount: number;
  failedCount: number;
  openedCount: number;
  clickedCount: number;
  createdBy: number;
  createdOn: Date;

  // Computed metrics
  deliveryRate: number;
  failureRate: number;
  openRate: number;
}

/**
 * Campaign detail DTO
 *
 * Full campaign information including content and all metrics.
 * Used for individual campaign view.
 */
export class CampaignDetailDto extends CampaignResponseDto {
  // Computed metrics
  deliveryRate: number;
  failureRate: number;
  openRate: number;
  clickRate: number;

  // Creator information
  creatorName?: string;
  creatorEmail?: string;

  // Canceller information (if cancelled)
  cancellerName?: string;
  cancellerEmail?: string;
}
