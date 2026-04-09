import { IsString, IsOptional, IsUrl } from 'class-validator';

export class CreateConsultantApplicationDto {
  @IsString()
  experience: string;

  @IsString()
  credentials: string;

  @IsOptional()
  @IsUrl()
  linkedin_url?: string;

  @IsOptional()
  @IsUrl()
  portfolio_url?: string;
}
