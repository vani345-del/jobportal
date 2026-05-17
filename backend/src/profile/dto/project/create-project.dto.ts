import {
  IsString,
  IsOptional,
  IsNumber,
  IsArray,
  IsDateString,
  IsUrl,
  ValidateIf,
  IsInt,
} from 'class-validator';
import { Type } from 'class-transformer';

export class CreateProjectDto {
  @IsOptional()
  @IsString()
  title?: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @ValidateIf((o) => o.project_url && o.project_url !== '')
  @IsUrl()
  project_url?: string;

  @IsOptional()
  @ValidateIf((o) => o.pdf_url && o.pdf_url !== '')
  @IsUrl()
  pdf_url?: string;

  @IsDateString()
  start_date: string;

  @IsOptional()
  @IsDateString()
  end_date?: string;

  @IsOptional()
  @IsArray()
  @Type(() => Number)
  @IsInt({ each: true })
  skill_ids?: number[];
}
