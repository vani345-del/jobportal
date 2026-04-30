import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ConfigModule } from '@nestjs/config';
import { AdminController } from './admin.controller';
import { ProfileRequest } from '../users/entities/profile-request.entity';
import { User } from '../users/entities/user.entity';
import { Role } from '../users/entities/role.entity';
import { Subscription } from '../users/entities/subscription.entity';
import { UsersModule } from '../users/users.module';
import { EmailModule } from '../email/email.module';
import { ConsultationModule } from '../consultation/consultation.module';
import { NotificationModule } from '../notifications/notification.module';

@Module({
  imports: [
    ConfigModule,
    TypeOrmModule.forFeature([ProfileRequest, User, Role, Subscription]),
    UsersModule,
    EmailModule,
    ConsultationModule,
    NotificationModule,
  ],
  controllers: [AdminController],
})
export class AdminModule {}
