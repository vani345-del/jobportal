import {
  IsOptional,
  IsInt,
  IsString,
  IsIn,
  Min,
  Max,
} from 'class-validator';
import { Type } from 'class-transformer';

/**
 * DTO for listing master data with pagination, search, sort, and filters
 *
 * Validates query parameters with the following rules:
 * - page: optional, integer >= 1, defaults to 1
 * - limit: optional, integer 1-100, defaults to 25
 * - search: optional, string for searching name and slug
 * - sort: optional, must be 'name', 'id', or 'created_on', defaults to 'created_on'
 * - order: optional, must be 'asc' or 'desc', defaults to 'desc'
 * - degree_id: optional, integer for filtering field_of_study by degree
 * - industry_id: optional, integer for filtering job_roles by industry
 */
export class ListQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number = 25;

  @IsOptional()
  @IsString()
  search?: string = '';

  @IsOptional()
  @IsString()
  @IsIn(['name', 'id', 'created_on'])
  sort?: string = 'created_on';

  @IsOptional()
  @IsString()
  @IsIn(['asc', 'desc'])
  order?: string = 'desc';

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  degree_id?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  industry_id?: number;
}
