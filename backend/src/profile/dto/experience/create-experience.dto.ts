import {
  IsString,
  IsOptional,
  IsNumber,
  IsBoolean,
  IsArray,
  IsDateString,
  IsInt,
} from 'class-validator';
import { Type, Transform } from 'class-transformer';

export class CreateExperienceDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  job_role_id?: number;

  @IsOptional()
  @IsString()
  title?: string;

  @IsString()
  company_name: string;

  @IsOptional()
  @IsString()
  location?: string;

  @IsDateString()
  start_date: string; // ISO date string

  @IsOptional()
  @IsDateString()
  end_date?: string; // ISO date string

  @IsOptional()
  @IsBoolean()
  is_current?: boolean;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsArray()
  @Type(() => Number)
  @IsInt({ each: true })
  skill_ids?: number[];
}
