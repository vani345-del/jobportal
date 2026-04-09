import { IsNotEmpty, IsNumber, IsOptional, IsString } from 'class-validator';

export class CreateConsultantServiceDto {
  @IsNotEmpty()
  @IsNumber()
  category_id: number;

  @IsNotEmpty()
  @IsNumber()
  service_id: number;

  @IsOptional()
  @IsString()
  title?: string;

  @IsNotEmpty()
  @IsString()
  description: string;

  @IsNotEmpty()
  @IsNumber()
  pricing: number;

  @IsNotEmpty()
  @IsString()
  currency: string;

  @IsOptional()
  @IsNumber()
  duration_min?: number;

  @IsOptional()
  @IsNumber()
  buffer_min?: number;

  @IsNotEmpty()
  @IsNumber()
  commision_percentage: number;
}

