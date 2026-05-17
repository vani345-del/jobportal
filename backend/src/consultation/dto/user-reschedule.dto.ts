import { Type } from 'class-transformer';
import {
  IsDateString,
  IsInt,
  IsOptional,
  IsString,
  Min,
} from 'class-validator';

export class UserRescheduleDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  consultation_booking_id: number;

  @IsDateString()
  scheduled_at: string;

  @IsOptional()
  @IsString()
  reason?: string;
}
