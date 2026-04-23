import { IsDateString, IsNotEmpty } from 'class-validator';

/**
 * DTO for scheduling a campaign
 *
 * Validates scheduling input:
 * - scheduledAt: required, must be a valid ISO 8601 date string
 *
 * Note: The service layer validates that the date is in the future.
 * The date should be provided in UTC timezone.
 */
export class ScheduleCampaignDto {
  @IsNotEmpty({ message: 'Scheduled date is required' })
  @IsDateString(
    {},
    { message: 'Scheduled date must be a valid ISO 8601 date string' },
  )
  scheduledAt: string;
}
