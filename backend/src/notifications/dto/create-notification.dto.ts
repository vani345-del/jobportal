import { NotificationTypeId } from '../entities/notification.entity';

export class CreateNotificationDto {
  template_id?: number;
  notification_type: NotificationTypeId;
  target_user_id: number;
  target_email_id?: string;
  sender_id: number;
  sender_email_id?: string;
  email_subject: string;
  message_text: string;
  redirect_url?: string;
}
