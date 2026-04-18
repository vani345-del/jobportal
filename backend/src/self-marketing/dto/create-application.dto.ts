import { IsNotEmpty, IsOptional, IsString, IsUrl } from 'class-validator';

export class CreateApplicationDto {
  @IsString()
  @IsNotEmpty()
  company: string;

  @IsString()
  @IsNotEmpty()
  role_title: string;

  @IsOptional()
  @IsUrl()
  job_url?: string;

  @IsOptional()
  @IsString()
  application_status?: string;

  @IsOptional()
  @IsString()
  notes?: string;
}
