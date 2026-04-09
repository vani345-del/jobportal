import { Type } from 'class-transformer';
import { IsDate, IsNotEmpty, IsNumber, IsOptional, IsString } from 'class-validator';

export class BookConsultationDto {
  @IsNotEmpty()
  @IsNumber()
  consultant_service_id: number;

  @IsNotEmpty()
  @IsDate()
  @Type(() => Date)
  scheduled_at: Date;

  @IsNotEmpty()
  @IsNumber()
  duration_min: number;

  @IsNotEmpty()
  @IsNumber()
  paid_amount: number;

  @IsNotEmpty()
  @IsString()
  currency: string;

  @IsOptional()
  @IsString()
  time_zone?: string;

  @IsOptional()
  @IsString()
  meeting_link?: string;

  @IsOptional()
  @IsString()
  notes_from_user?: string;

  @IsOptional()
  @IsString()
  payment_id?: string;

  @IsOptional()
  @IsString()
  payment_mode?: string;
}

