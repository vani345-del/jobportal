import { IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class CreateRefundRequestDto {
  @IsOptional()
  @IsString()
  refund_reason?: string;

  @IsNotEmpty()
  @IsString()
  refund_type: string; // 'consultation' | 'subscription'
}

