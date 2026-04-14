import {
  Controller,
  Get,
  Patch,
  Param,
  Query,
  Req,
  UseGuards,
  ParseIntPipe,
  DefaultValuePipe,
  NotFoundException,
  Sse,
  MessageEvent,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { NotificationService } from './notification.service';
import { ClerkAuthGuard } from '../auth/guards/clerk-auth.guard';
import { UsersService } from '../users/users.service';
import { Notification } from './entities/notification.entity';

@UseGuards(ClerkAuthGuard)
@Controller('notifications')
export class NotificationController {
  constructor(
    private readonly notificationService: NotificationService,
    private readonly usersService: UsersService,
    private readonly eventEmitter: EventEmitter2,
  ) {}

  /**
   * GET /api/notifications?page=1&limit=20
   * Returns paginated notifications for the authenticated user.
   */
  @Get()
  async getNotifications(
    @Req() req: any,
    @Query('page', new DefaultValuePipe(1), ParseIntPipe) page: number,
    @Query('limit', new DefaultValuePipe(20), ParseIntPipe) limit: number,
  ) {
    const user = await this.usersService.findByClerkId(req.user.sub);
    if (!user) throw new NotFoundException('User not found');
    return this.notificationService.getForUser(user.id, page, limit);
  }

  /**
   * GET /api/notifications/unread-count
   * Returns the unread notification count for the authenticated user.
   */
  @Get('unread-count')
  async getUnreadCount(@Req() req: any) {
    const user = await this.usersService.findByClerkId(req.user.sub);
    if (!user) throw new NotFoundException('User not found');
    const count = await this.notificationService.getUnreadCount(user.id);
    return { count };
  }

  /**
   * PATCH /api/notifications/:id/read
   * Marks a single notification as read (ownership-checked inside service).
   */
  @Patch(':id/read')
  async markRead(
    @Req() req: any,
    @Param('id', ParseIntPipe) id: number,
  ) {
    const user = await this.usersService.findByClerkId(req.user.sub);
    if (!user) throw new NotFoundException('User not found');
    await this.notificationService.markRead(id, user.id);
    return { success: true };
  }

  /**
   * PATCH /api/notifications/mark-all-read
   * Marks all unread notifications for the authenticated user as read.
   */
  @Patch('mark-all-read')
  async markAllRead(@Req() req: any) {
    const user = await this.usersService.findByClerkId(req.user.sub);
    if (!user) throw new NotFoundException('User not found');
    await this.notificationService.markAllRead(user.id);
    return { success: true };
  }

  /**
   * GET /api/notifications/stream
   * Server-Sent Events stream — pushes new notifications to the client in real time.
   * Uses @microsoft/fetch-event-source on the frontend (supports Authorization header).
   * A heartbeat comment is sent every 25s so proxies don't close the idle connection.
   */
  @Get('stream')
  @Sse()
  stream(@Req() req: any): Observable<MessageEvent> {
    return new Observable<MessageEvent>((subscriber) => {
      let userId: number | null = null;
      let notifHandler: ((n: Notification) => void) | null = null;
      let heartbeat: ReturnType<typeof setInterval> | null = null;

      this.usersService
        .findByClerkId(req.user.sub)
        .then((user) => {
          if (!user) {
            subscriber.error(new NotFoundException('User not found'));
            return;
          }
          userId = user.id;

          // Push new notifications as they are emitted
          notifHandler = (n: Notification) => {
            subscriber.next({ data: JSON.stringify(n) });
          };
          this.eventEmitter.on(`notification.new.${userId}`, notifHandler);

          // Keep-alive: send a heartbeat every 25s to prevent proxy disconnects
          heartbeat = setInterval(() => {
            subscriber.next({ data: 'heartbeat' } as MessageEvent);
          }, 25_000);
        })
        .catch((err) => subscriber.error(err));

      // Teardown: runs when client disconnects or the Observable is unsubscribed
      return () => {
        if (userId !== null && notifHandler !== null) {
          this.eventEmitter.off(`notification.new.${userId}`, notifHandler);
        }
        if (heartbeat !== null) clearInterval(heartbeat);
      };
    });
  }
}
