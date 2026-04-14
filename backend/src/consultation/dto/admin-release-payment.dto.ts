import { IsNotEmpty, IsNumber, IsPositive } from 'class-validator';

export class AdminReleasePaymentDto {
  @IsNotEmpty()
  @IsNumber()
  @IsPositive()
  withdrawal_id: number;
}
