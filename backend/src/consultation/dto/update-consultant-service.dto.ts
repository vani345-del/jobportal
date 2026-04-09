import { IsBoolean, IsNumber, IsOptional, IsString } from 'class-validator';

export class UpdateConsultantServiceDto {
  @IsOptional()
  @IsString()
  title?: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsNumber()
  pricing?: number;

  @IsOptional()
  @IsString()
  currency?: string;

  @IsOptional()
  @IsNumber()
  duration_min?: number;

  @IsOptional()
  @IsNumber()
  buffer_min?: number;

  @IsOptional()
  @IsNumber()
  commision_percentage?: number;

  @IsOptional()
  @IsBoolean()
  is_active?: boolean;

  @IsOptional()
  @IsBoolean()
  is_popular?: boolean;
}
