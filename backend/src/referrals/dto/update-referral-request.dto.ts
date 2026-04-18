import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsEnum,
  IsOptional,
  IsString,
  MaxLength,
  Min,
} from 'class-validator';
import { ReferralRequestStatus } from '../entities/referral-request.entity';

export class UpdateReferralRequestDto {
  @IsOptional()
  @IsEnum(ReferralRequestStatus)
  status?: ReferralRequestStatus;

  @IsOptional()
  @IsString()
  @MaxLength(150)
  placed_company?: string;

  @IsOptional()
  @Type(() => Number)
  @Min(0)
  placed_salary?: number;

  @IsOptional()
  @IsString()
  @MaxLength(150)
  refered_by?: string;

  @IsOptional()
  @Type(() => Boolean)
  @IsBoolean()
  is_placed?: boolean;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  handled_by?: string;
}
