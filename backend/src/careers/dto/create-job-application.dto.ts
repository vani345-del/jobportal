import { IsString, IsEmail, IsOptional, IsNotEmpty } from 'class-validator';
import { Transform } from 'class-transformer';

export class CreateJobApplicationDto {
  @IsString()
  @IsNotEmpty()
  applicantName: string;

  @IsEmail()
  @IsNotEmpty()
  applicantEmail: string;

  @IsString()
  @IsOptional()
  @Transform(({ value }) => value || undefined)
  applicantPhone?: string;

  @IsString()
  @IsOptional()
  @Transform(({ value }) => value || undefined)
  applicantLinkedin?: string;

  @IsString()
  @IsOptional()
  @Transform(({ value }) => value || undefined)
  resumeUrl?: string;

  @IsString()
  @IsOptional()
  @Transform(({ value }) => value || undefined)
  coverLetterUrl?: string;

  @IsString()
  @IsOptional()
  @Transform(({ value }) => value || undefined)
  coverLetterText?: string;
}
