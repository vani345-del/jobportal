import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { EventEmitter2 } from '@nestjs/event-emitter';
import {
  Notification,
  NotificationStatus,
  NotificationTypeId,
} from './entities/notification.entity';
import { CreateNotificationDto } from './dto/create-notification.dto';

const PAGE_SIZE_DEFAULT = 20;
const PAGE_SIZE_MAX = 50;

@Injectable()
export class NotificationService {
  private readonly logger = new Logger(NotificationService.name);

  constructor(
    @InjectRepository(Notification)
    private readonly repo: Repository<Notification>,
    private readonly eventEmitter: EventEmitter2,
  ) { }

  /**
   * Persist a single notification.
   */
  async create(dto: CreateNotificationDto): Promise<Notification | null> {
    try {
      const entity = this.repo.create({
        template_id: dto.template_id ?? dto.notification_type,
        notification_type: dto.notification_type,
        target_user_id: dto.target_user_id,
        target_email_id: dto.target_email_id ?? null,
        target_mobile_no: null,
        sender_id: dto.sender_id,
        sender_email_id: dto.sender_email_id ?? null,
        sender_mobile_no: null,
        email_subject: dto.email_subject,
        message_text: dto.message_text,
        redirect_url: dto.redirect_url ?? null,
        status: NotificationStatus.UNREAD,
      });
      const saved = await this.repo.save(entity);
      // Push to any open SSE stream for this user
      this.eventEmitter.emit(`notification.new.${saved.target_user_id}`, saved);
      return saved;
    } catch (err) {
      // Non-fatal: log and swallow so a notification failure never blocks the main flow
      this.logger.error('Failed to create notification', err?.stack ?? err);
      return null;
    }
  }

  /**
   * Create one notification for the user and one for the consultant in a single call.
   * Consultant's user_id must already be resolved before calling this.
   */
  async createPair(params: {
    userId: number;
    consultantUserId: number;
    type: NotificationTypeId;
    userSubject: string;
    userMessage: string;
    consultantSubject: string;
    consultantMessage: string;
    userRedirectUrl?: string;
    consultantRedirectUrl?: string;
  }): Promise<void> {
    await Promise.all([
      this.create({
        notification_type: params.type,
        target_user_id: params.userId,
        sender_id: params.consultantUserId,
        email_subject: params.userSubject,
        message_text: params.userMessage,
        redirect_url: params.userRedirectUrl,
      }),
      this.create({
        notification_type: params.type,
        target_user_id: params.consultantUserId,
        sender_id: params.userId,
        email_subject: params.consultantSubject,
        message_text: params.consultantMessage,
        redirect_url: params.consultantRedirectUrl,
      }),
    ]);
  }

  /**
   * Create a notification for a single recipient (e.g. user-only events).
   */
  async createForUser(params: {
    userId: number;
    senderId: number;
    type: NotificationTypeId;
    subject: string;
    message: string;
    redirectUrl?: string;
  }): Promise<void> {
    await this.create({
      notification_type: params.type,
      target_user_id: params.userId,
      sender_id: params.senderId,
      email_subject: params.subject,
      message_text: params.message,
      redirect_url: params.redirectUrl,
    });
  }

  /**
   * Return paginated notifications for a user (newest first).
   */
  async getForUser(
    userId: number,
    page = 1,
    limit = PAGE_SIZE_DEFAULT,
  ): Promise<{ data: Notification[]; total: number; unreadCount: number }> {
    const safePage = Math.max(1, page);
    const safeLimit = Math.min(Math.max(1, limit), PAGE_SIZE_MAX);

    const [data, total] = await this.repo.findAndCount({
      where: { target_user_id: userId },
      order: { delivered_at: 'DESC' },
      skip: (safePage - 1) * safeLimit,
      take: safeLimit,
    });

    const unreadCount = await this.getUnreadCount(userId);

    return { data, total, unreadCount };
  }

  /**
   * Count of unread notifications for a user.
   */
  async getUnreadCount(userId: number): Promise<number> {
    return this.repo.count({
      where: {
        target_user_id: userId,
        status: NotificationStatus.UNREAD,
      },
    });
  }

  /**
   * Mark a single notification as read.
   * Validates ownership so users can only mark their own notifications.
   */
  async markRead(notificationId: number, userId: number): Promise<void> {
    await this.repo.update(
      { id: notificationId, target_user_id: userId },
      { status: NotificationStatus.READ },
    );
  }

  /**
   * Mark all unread notifications for a user as read.
   */
  async markAllRead(userId: number): Promise<void> {
    await this.repo.update(
      { target_user_id: userId, status: NotificationStatus.UNREAD },
      { status: NotificationStatus.READ },
    );
  }
}
