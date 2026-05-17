import {
  IsArray,
  IsBoolean,
  IsEmail,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUrl,
  MaxLength,
  Min,
} from 'class-validator';
import { Type } from 'class-transformer';

export class CreateReferralRequestDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  name!: string;

  @IsEmail()
  email!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(30)
  mobile_no!: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  city?: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  state?: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  country?: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  appling_position!: string;

  @IsOptional()
  @IsString()
  @MaxLength(250)
  target_companies?: string;

  @IsOptional()
  @IsString()
  @IsUrl({ require_tld: false }, { message: 'job_link must be a valid URL.' })
  job_link?: string;

  @IsOptional()
  @IsString()
  @IsUrl(
    { require_tld: false },
    { message: 'linkedin_url must be a valid URL.' },
  )
  linkedin_url?: string;

  @IsOptional()
  @IsString()
  @IsUrl(
    { require_tld: false },
    { message: 'git_hub_url must be a valid URL.' },
  )
  git_hub_url?: string;

  @IsString()
  @IsNotEmpty()
  resume!: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  skills?: string[];

  @IsOptional()
  @IsString()
  extra_details?: string;

  @IsOptional()
  @Type(() => Boolean)
  @IsBoolean()
  currently_working?: boolean;

  @IsOptional()
  @IsString()
  @MaxLength(150)
  current_company?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  current_role_name?: string;

  @IsOptional()
  @Type(() => Number)
  @Min(0)
  current_salary?: number;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  y_refer?: string;

  @Type(() => Boolean)
  @IsBoolean()
  terms_aggree!: boolean;

  @IsOptional()
  @Type(() => Boolean)
  @IsBoolean()
  previously_applied?: boolean;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  notice_period?: number;

  @IsOptional()
  @Type(() => Number)
  @Min(0)
  expected_salary?: number;
}
