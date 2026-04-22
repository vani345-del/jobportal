import { IsString, IsNotEmpty, IsEmail, IsOptional } from 'class-validator';

export class ApplyJobDto {
  @IsString()
  @IsNotEmpty()
  name: string;

  @IsEmail()
  @IsNotEmpty()
  email: string;

  @IsString()
  @IsNotEmpty()
  phone: string;

  @IsString()
  @IsOptional()
  resume_url?: string;

  @IsString()
  @IsOptional()
  cover_letter?: string;

  @IsString()
  @IsOptional()
  linkedin_url?: string;
}
