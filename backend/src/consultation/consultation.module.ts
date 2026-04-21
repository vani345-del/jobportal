import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ConsultationController } from './consultation.controller';
import { ConsultationService } from './consultation.service';
import { StripeConnectService } from './stripe-connect.service';
import { GoogleCalendarModule } from '../google-calendar/google-calendar.module';
import { ServiceCategory } from './entities/service-category.entity';
import { ConsultationService as MasterConsultationService } from './entities/consultation-service.entity';
import { ConsultantProfile } from './entities/consultant-profile.entity';
import { ConsultantService } from './entities/consultant-service.entity';
import { ConsultantAvailability } from './entities/consultant-availability.entity';
import { UserConsultation } from './entities/user-consultation.entity';
import { ConsultationFeedback } from './entities/consultation-feedback.entity';
import { RefundRequest } from './entities/refund-request.entity';
import { WithdrawalRequest } from './entities/withdrawal-request.entity';
import { Transaction } from '../billing/entities/transaction.entity';
import { User } from '../users/entities/user.entity';
import { UsersModule } from '../users/users.module';
import { ConfigKey } from '../config/entities/config-key.entity';
import { NotificationModule } from '../notifications/notification.module';
import { EmailModule } from '../email/email.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      ServiceCategory,
      MasterConsultationService,
      ConsultantProfile,
      ConsultantService,
      ConsultantAvailability,
      UserConsultation,
      ConsultationFeedback,
      RefundRequest,
      WithdrawalRequest,
      Transaction,
      User,
      ConfigKey,
    ]),
    UsersModule,
    GoogleCalendarModule,
    NotificationModule,
    EmailModule,
  ],
  controllers: [ConsultationController],
  providers: [ConsultationService, StripeConnectService],
})
export class ConsultationModule {}
