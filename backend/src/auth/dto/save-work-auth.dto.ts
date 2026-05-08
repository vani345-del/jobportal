import {
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

export class WorkAuthLocationDto {
  @IsOptional()
  @IsString()
  @MaxLength(255)
  formatted?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  city?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  state?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  country?: string;
}

export class SaveWorkAuthDto {
  @IsOptional()
  @IsString()
  @MaxLength(60)
  jobIntent?: string;

  @IsOptional()
  @IsBoolean()
  isActivelyLooking?: boolean;

  @IsOptional()
  @IsBoolean()
  isExploringOpportunities?: boolean;

  @IsOptional()
  @IsBoolean()
  notLookingRightNow?: boolean;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  timeZone?: string;

  @IsOptional()
  @ValidateNested()
  @Type(() => WorkAuthLocationDto)
  location?: WorkAuthLocationDto;

  @IsOptional()
  @IsArray()
  @ArrayUnique()
  @IsString({ each: true })
  @MaxLength(60, { each: true })
  visaStatuses?: string[];

  @IsOptional()
  @IsArray()
  @ArrayUnique()
  @Type(() => Number)
  @IsInt({ each: true })
  @Min(1, { each: true })
  visaTypeIds?: number[];

  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'startDate must be in YYYY-MM-DD format',
  })
  startDate?: string;

  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'expiryDate must be in YYYY-MM-DD format',
  })
  expiryDate?: string;

  @IsOptional()
  @IsBoolean()
  requiresH1bSponsorship?: boolean;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  customTypeName?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  sponsorshipTimeline?: number;
}
