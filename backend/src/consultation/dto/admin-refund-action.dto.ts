import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsString, Min } from 'class-validator';

export class AdminRefundActionDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  request_id: number;

  @IsOptional()
  @IsString()
  reason?: string;
}
