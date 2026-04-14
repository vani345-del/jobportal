import { IsArray, IsNotEmpty, IsNumber, ArrayMinSize } from 'class-validator';

export class BulkReleasePaymentDto {
  @IsNotEmpty()
  @IsArray()
  @ArrayMinSize(1)
  @IsNumber({}, { each: true })
  withdrawal_ids: number[];
}
