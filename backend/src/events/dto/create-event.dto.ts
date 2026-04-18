import { Transform, Type } from 'class-transformer';
import {
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  ValidateIf,
  ValidateNested,
} from 'class-validator';

export enum EventStatus {
  DRAFT = 'draft',
  PUBLISHED = 'published',
  CLOSED = 'closed',
}

export class EventHostDto {
  @IsString()
  @MaxLength(120)
  name: string;

  @IsOptional()
  @IsString()
  @MaxLength(2048)
  image?: string | null;
}

export class CreateEventDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(180)
  event_name: string;

  @IsOptional()
  @IsString()
  @MaxLength(2048)
  cover_image?: string | null;

  @IsString()
  @IsNotEmpty()
  event_description: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(20)
  start_date: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(20)
  start_time: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  timezone?: string;

  @Transform(({ value }) => (value == null ? undefined : Number(value)))
  @IsOptional()
  @IsInt()
  @Min(1)
  capacity?: number | null;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  registration_end_date?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(2048)
  meeting_link?: string | null;

  @Transform(({ value }) => (value == null ? undefined : Number(value)))
  @IsOptional()
  @IsInt()
  @Min(1)
  duration_min?: number | null;

  @ValidateIf((obj: CreateEventDto) => obj.is_free === false)
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  payment_amount?: number | null;

  @IsBoolean()
  is_free: boolean;

  @IsOptional()
  @IsEnum(EventStatus)
  status?: EventStatus;

  @IsOptional()
  @IsArray()
  @ArrayUnique()
  @Type(() => Number)
  @IsInt({ each: true })
  @Min(1, { each: true })
  category_ids?: number[];

  @IsOptional()
  @IsArray()
  @ArrayUnique()
  @IsString({ each: true })
  media_assets?: string[];

  @ValidateNested()
  @Type(() => EventHostDto)
  primary_host: EventHostDto;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => EventHostDto)
  co_hosts?: EventHostDto[];

}
