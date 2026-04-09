import {
  IsBoolean,
  IsNumber,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';

export class UpdateConsultationServiceDto {
  @IsOptional()
  @IsNumber()
  category_id?: number;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  service?: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsNumber()
  default_price?: number;

  @IsOptional()
  @IsNumber()
  default_duration_minutes?: number;

  @IsOptional()
  @IsNumber()
  default_buffer_time?: number;

  @IsOptional()
  @IsNumber()
  default_commision_percentage?: number;

  @IsOptional()
  @IsBoolean()
  is_popular?: boolean;

  @IsOptional()
  @IsBoolean()
  status?: boolean;

  @IsOptional()
  @IsString()
  icon?: string | null;

  @IsOptional()
  @IsString()
  image?: string | null;
}
