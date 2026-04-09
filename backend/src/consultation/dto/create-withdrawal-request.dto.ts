import { IsNotEmpty, IsNumber, IsOptional, IsString } from 'class-validator';
import { WithdrawalType } from '../entities/withdrawal-request.entity';

export class CreateWithdrawalRequestDto {
  @IsNotEmpty()
  @IsNumber()
  withdrawal_type: WithdrawalType;

  @IsNotEmpty()
  @IsNumber()
  withdrawal_amount: number;

  @IsNotEmpty()
  @IsNumber()
  current_amount: number;

  @IsOptional()
  @IsString()
  currency?: string;

  @IsOptional()
  @IsString()
  timezone?: string;
}

