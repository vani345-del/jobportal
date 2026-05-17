import { IsEnum, IsOptional, IsArray, IsString } from 'class-validator';
import { TargetAudience } from '../entities';

/**
 * DTO for audience filtering
 *
 * Used for estimating audience reach and filtering recipients.
 * - targetAudience: optional, filter by user segment
 * - locations: optional, array of location strings for geographic targeting
 */
export class AudienceFilterDto {
  @IsOptional()
  @IsEnum(TargetAudience, {
    message:
      'Target audience must be one of: all_users, active_subscribers, inactive_users',
  })
  targetAudience?: TargetAudience;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  locations?: string[];
}
