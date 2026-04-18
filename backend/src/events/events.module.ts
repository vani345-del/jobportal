import { Module } from '@nestjs/common';
import { EventsController } from './events.controller';
import { EventsService } from './events.service';
import { UsersModule } from '../users/users.module';
import { NotificationModule } from '../notifications/notification.module';

@Module({
  imports: [UsersModule, NotificationModule],
  controllers: [EventsController],
  providers: [EventsService],
})
export class EventsModule {}
