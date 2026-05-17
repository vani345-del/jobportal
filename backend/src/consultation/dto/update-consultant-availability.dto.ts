import { Type } from 'class-transformer';
import {
  IsArray,
  IsDate,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  ValidateNested,
} from 'class-validator';

export class AvailabilitySlotDto {
  @IsNotEmpty()
  @IsDate()
  @Type(() => Date)
  start_time: Date;

  @IsNotEmpty()
  @IsDate()
  @Type(() => Date)
  end_time: Date;

  @IsOptional()
  @IsString()
  time_zone?: string;
}

export class UpdateConsultantAvailabilityDto {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => AvailabilitySlotDto)
  slots: AvailabilitySlotDto[];
}
