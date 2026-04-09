import {
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';

export class CreateConsultantServiceRequestDto {
  @IsOptional()
  @IsNumber()
  category_id?: number;

  @IsNotEmpty()
  @IsNumber()
  service_id: number;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  title?: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsNumber()
  pricing?: number;

  @IsOptional()
  @IsString()
  @MaxLength(10)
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
  @IsNumber()
  is_popular?: number;
}
