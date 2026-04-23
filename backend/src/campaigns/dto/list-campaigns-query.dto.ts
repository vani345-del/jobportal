import {
  IsOptional,
  IsInt,
  Min,
  Max,
  IsEnum,
  IsString,
} from 'class-validator';
import { Type } from 'class-transformer';
import { CampaignStatus } from '../entities';

/**
 * DTO for listing campaigns with pagination and filtering
 *
 * Validates query parameters:
 * - page: optional, integer >= 1, defaults to 1
 * - limit: optional, integer 1-100, defaults to 10
 * - status: optional, filter by campaign status
 * - search: optional, search by campaign name
 */
export class ListCampaignsQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'Page must be an integer' })
  @Min(1, { message: 'Page must be at least 1' })
  page?: number = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'Limit must be an integer' })
  @Min(1, { message: 'Limit must be at least 1' })
  @Max(100, { message: 'Limit must not exceed 100' })
  limit?: number = 10;

  @IsOptional()
  @IsEnum(CampaignStatus, {
    message: 'Status must be one of: draft, scheduled, in_progress, paused, completed, failed, cancelled',
  })
  status?: CampaignStatus;

  @IsOptional()
  @IsString()
  search?: string;
}
