import { Type } from 'class-transformer';
import { IsInt, IsNotEmpty, IsString, Min } from 'class-validator';

export class UserRequestRefundDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  consultation_booking_id: number;

  @IsString()
  @IsNotEmpty()
  refund_reason: string;
}
