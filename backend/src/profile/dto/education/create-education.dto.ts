import {
  IsString,
  IsOptional,
  IsNumber,
  IsDateString,
  IsInt,
} from 'class-validator';
import { Type } from 'class-transformer';

export class CreateEducationDto {
  @IsString()
  school_name: string;

  @IsString()
  degree: string;

  @IsOptional()
  @IsString()
  field_of_study?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  field_of_study_id?: number;

  @IsDateString()
  start_date: string; // ISO date string

  @IsOptional()
  @IsDateString()
  end_date?: string; // ISO date string

  @IsOptional()
  gpa?: string | number;

  @IsOptional()
  @IsString()
  location?: string;

  @IsOptional()
  @IsString()
  description?: string;
}
