import { IsDate, IsEnum, IsNumber, IsOptional, IsString } from 'class-validator';
import { Type } from 'class-transformer';
import { ConsultationStatus } from '../entities/user-consultation.entity';

export class UpdateConsultationStatusDto {
  @IsEnum(ConsultationStatus)
  status: ConsultationStatus;

  @IsOptional()
  @IsString()
  reason?: string;

  @IsOptional()
  @IsString()
  meeting_link?: string;

  @IsOptional()
  @Type(() => Date)
  @IsDate()
  scheduled_at?: Date;

  @IsOptional()
  @IsNumber()
  duration_min?: number;
}

