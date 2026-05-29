import {
  IsString,
  IsEnum,
  IsOptional,
  MinLength,
  MaxLength,
  IsArray,
} from 'class-validator';
import { CampaignType, TargetAudience } from '../entities';

/**
 * DTO for creating a new campaign
 *
 * Validates campaign creation input with the following rules:
 * - name: required, 3-100 characters
 * - campaignType: required, must be valid CampaignType enum
 * - subject: optional, 5-150 characters
 * - bodyContent: optional, text content
 * - targetAudience: optional, must be valid TargetAudience enum
 * - locationFilter: optional, array of location strings
 */
export class CreateCampaignDto {
  @IsString()
  @MinLength(3, { message: 'Campaign name must be at least 3 characters' })
  @MaxLength(100, { message: 'Campaign name must not exceed 100 characters' })
  name: string;

  @IsEnum(CampaignType, {
    message:
      'Campaign type must be one of: welcome_email, newsletter, promotion, re_engagement',
  })
  campaignType: CampaignType;

  @IsOptional()
  @IsString()
  @MinLength(5, { message: 'Subject must be at least 5 characters' })
  @MaxLength(150, { message: 'Subject must not exceed 150 characters' })
  subject?: string;

  @IsOptional()
  @IsString()
  bodyContent?: string;

  @IsOptional()
  @IsEnum(TargetAudience, {
    message:
      'Target audience must be one of: all_users, active_subscribers, inactive_users',
  })
  targetAudience?: TargetAudience;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  locationFilter?: string[];

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  cities?: string[];

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  states?: string[];

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  countries?: string[];
}
