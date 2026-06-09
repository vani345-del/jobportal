import {
  IsString,
  IsOptional,
  IsInt,
  MinLength,
  MaxLength,
  Matches,
} from 'class-validator';

/**
 * DTO for creating master data records
 *
 * Validates creation input with the following rules:
 * - name: required, 2-100 characters
 * - slug: required, lowercase letters, numbers, and hyphens only, max 100 chars
 * - description: optional, max 500 characters
 * - degree_id: optional, integer (for field_of_study)
 * - industry_id: optional, integer (for job_roles)
 * - category: optional, max 100 characters (for skills)
 */
export class CreateMasterDataDto {
  @IsString()
  @MinLength(2, { message: 'Name must be at least 2 characters' })
  @MaxLength(100, { message: 'Name must not exceed 100 characters' })
  name: string;

  @IsString()
  @Matches(/^[a-z0-9-]+$/, {
    message: 'Slug must contain only lowercase letters, numbers, and hyphens',
  })
  @MaxLength(100, { message: 'Slug must not exceed 100 characters' })
  slug: string;

  @IsOptional()
  @IsString()
  @MaxLength(500, { message: 'Description must not exceed 500 characters' })
  description?: string;

  @IsOptional()
  @IsInt()
  degree_id?: number;

  @IsOptional()
  @IsInt()
  industry_id?: number;

  @IsOptional()
  @IsString()
  @MaxLength(100, { message: 'Category must not exceed 100 characters' })
  category?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500, { message: 'Reference link must not exceed 500 characters' })
  reference_link?: string;
}
