import {
  IsString,
  IsNumber,
  IsBoolean,
  IsOptional,
  IsNotEmpty,
  IsArray,
  IsDateString,
} from 'class-validator';
import { Type } from 'class-transformer';

export class CreateJobDto {
  @IsOptional()
  @IsString()
  api_job_id?: string;

  @IsOptional()
  @IsString()
  job_link?: string;

  @IsOptional()
  @IsString()
  api_company_id?: string;

  @IsNotEmpty()
  @IsString()
  job_title: string;

  @IsOptional()
  @IsString()
  job_description?: string;

  @IsOptional()
  @IsBoolean()
  easy_apply?: boolean;

  @IsOptional()
  @IsString()
  job_apply_grad?: string;

  @IsOptional()
  @IsString()
  job_benefits?: string;

  @IsNotEmpty()
  @IsNumber()
  our_company_id: number;

  @IsOptional()
  @IsString()
  job_domain?: string;

  @IsOptional()
  @IsString()
  job_sub_domain?: string;

  @IsOptional()
  @IsString()
  education_qualification?: string;

  @IsOptional()
  @IsNumber()
  experience_years?: number;

  @IsOptional()
  @IsNumber()
  industry_id?: number;

  @IsOptional()
  @Type(() => Date)
  post_date?: Date;

  @IsOptional()
  @Type(() => Date)
  last_date?: Date;

  @IsOptional()
  @IsString()
  role?: string;

  @IsOptional()
  @IsString()
  job_level?: string;

  @IsOptional()
  @IsString()
  city?: string;

  @IsOptional()
  @IsString()
  state?: string;

  @IsOptional()
  @IsString()
  country?: string;

  @IsOptional()
  @IsNumber()
  salary_max?: number;

  @IsOptional()
  @IsNumber()
  salary_min?: number;

  @IsOptional()
  @IsString()
  salary_type?: string;

  @IsOptional()
  @IsString()
  security_clearance?: string;

  @IsOptional()
  @IsString()
  shift_schedule?: string;

  @IsOptional()
  @IsString()
  sponsorship?: string;

  @IsOptional()
  @IsString()
  requirements?: string;

  @IsOptional()
  @IsString()
  responsibilities?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  skills?: string[];

  @IsOptional()
  @IsString()
  travel_requirement?: string;

  @IsOptional()
  @IsString()
  job_work_mode?: string;

  @IsOptional()
  @IsBoolean()
  status?: boolean;

  @IsOptional()
  @IsBoolean()
  technical?: boolean;

  @IsOptional()
  @IsNumber()
  job_category_id?: number;

  @IsOptional()
  @IsString()
  salary_currency?: string;

  @IsOptional()
  @IsString()
  work_authorization?: string;
}
