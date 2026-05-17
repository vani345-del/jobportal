import {
  IsString,
  IsNumber,
  IsBoolean,
  IsOptional,
  IsArray,
  Min,
  Max,
} from 'class-validator';

export class CreateSubscriptionPlanDto {
  @IsString()
  name: string;

  @IsNumber()
  @Min(0)
  price: number;

  @IsNumber()
  @Min(1)
  duration_days: number;

  @IsOptional()
  @IsBoolean()
  is_trial?: boolean;

  @IsOptional()
  @IsNumber()
  @Min(0)
  trial_duration_days?: number;

  @IsOptional()
  @IsBoolean()
  is_addon?: boolean;

  // Existing limits
  @IsOptional()
  @IsNumber()
  @Min(0)
  max_resumes_download?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  max_cover_letters_download?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  max_jobs_apply?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  max_jobs_tailor?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  max_ats_checks?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  max_job_match?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  max_resumes_build?: number;

  // Consultation Benefits
  @IsOptional()
  @IsNumber()
  @Min(0)
  max_free_consultant?: number;

  @IsOptional()
  @IsNumber()
  consultant_category_id?: number;

  @IsOptional()
  @IsArray()
  @IsNumber({}, { each: true })
  consult_services_ids?: number[];

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(100)
  max_discount?: number;
}

export class UpdateConsultationBenefitsDto {
  @IsOptional()
  @IsNumber()
  @Min(0)
  max_free_consultant?: number;

  @IsOptional()
  @IsNumber()
  consultant_category_id?: number;

  @IsOptional()
  @IsArray()
  @IsNumber({}, { each: true })
  consult_services_ids?: number[];

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(100)
  max_discount?: number;
}
