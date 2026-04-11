import { IsDateString } from 'class-validator';
import { AdminRefundActionDto } from './admin-refund-action.dto';

export class AdminRefundRescheduleDto extends AdminRefundActionDto {
  @IsDateString()
  scheduled_at: string;
}
