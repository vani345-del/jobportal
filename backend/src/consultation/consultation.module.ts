import { Module, forwardRef } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ConsultationController } from './consultation.controller';
import { ConsultationService } from './consultation.service';
import { ConsultationBenefitService } from './consultation-benefit.service';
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
import { UserSubscription } from '../users/entities/user-subscription.entity';
import { Subscription } from '../users/entities/subscription.entity';
import { UsersModule } from '../users/users.module';
import { ConfigKey } from '../config/entities/config-key.entity';
import { NotificationModule } from '../notifications/notification.module';
import { EmailModule } from '../email/email.module';
import { SubscriptionsModule } from '../subscriptions/subscriptions.module';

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
      UserSubscription,
      Subscription,
      ConfigKey,
    ]),
    UsersModule,
    GoogleCalendarModule,
    NotificationModule,
    EmailModule,
    forwardRef(() => SubscriptionsModule),
  ],
  controllers: [ConsultationController],
  providers: [
    ConsultationService,
    ConsultationBenefitService,
    StripeConnectService,
  ],
  exports: [ConsultationBenefitService],
})
export class ConsultationModule {}
