/**
 * Location DTO
 *
 * Contains location information for audience targeting.
 */
export class LocationDto {
  /**
   * Location name (city or location value)
   */
  location: string;

  /**
   * Number of users in this location
   */
  userCount: number;
}
