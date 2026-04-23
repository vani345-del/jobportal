/**
 * Audience estimate DTO
 *
 * Contains the estimated reach for a campaign based on targeting criteria.
 */
export class AudienceEstimateDto {
  /**
   * Total number of users matching the targeting criteria
   */
  estimatedReach: number;

  /**
   * Breakdown by location (if location filter is applied)
   */
  locationBreakdown?: {
    location: string;
    count: number;
  }[];

  /**
   * Target audience segment used for estimation
   */
  targetAudience?: string;

  /**
   * Locations used for filtering
   */
  locations?: string[];
}
