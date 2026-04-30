import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SubscriptionsController } from './subscriptions.controller';
import { SubscriptionsService } from './subscriptions.service';
import { TrialExpirationService } from './trial-expiration.service';
import { CreditTrackingService } from './credit-tracking.service';
import { Subscription } from '../users/entities/subscription.entity';
import { UserSubscription } from '../users/entities/user-subscription.entity';
import { PlanCreditTracking } from './entities/plan-credit-tracking.entity';
import { User } from '../users/entities/user.entity';
import { UsersModule } from '../users/users.module';
import { ConfigKey } from '../config/entities/config-key.entity';
import { Resume } from '../profile/entities/resume.entity';
import { AtsRun } from '../profile/entities/ats-run.entity';
import { CoverLetter } from '../cover-letters/entities/cover-letter.entity';
import { JobMatchResult } from '../job-match/entities/job-match-result.entity';
import { Job } from '../my-jobs/entities/job.entity';
import { Referral } from '../users/entities/referral.entity';
import { Transaction } from '../billing/entities/transaction.entity';

import { PaypalService } from './paypal.service';
import { StripeService } from './stripe.service';
import { RazorpayService } from './razorpay.service';
import { PaymentGatewayFactory } from './payment-gateway.factory';
import { ReferralsModule } from '../referrals/referrals.module';
import { EmailModule } from '../email/email.module';
import { ConsultationModule } from '../consultation/consultation.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Subscription,
      UserSubscription,
      PlanCreditTracking,
      User,
      ConfigKey,
      Resume,
      AtsRun,
      CoverLetter,
      JobMatchResult,
      Job,
      Referral,
      Transaction
    ]),
    UsersModule,
    ReferralsModule,
    EmailModule,
    ConsultationModule,
  ],
  controllers: [SubscriptionsController],
  providers: [
    SubscriptionsService, 
    TrialExpirationService,
    CreditTrackingService,
    PaypalService, 
    StripeService, 
    RazorpayService, 
    PaymentGatewayFactory
  ],
  exports: [SubscriptionsService, CreditTrackingService, PaymentGatewayFactory]
})
export class SubscriptionsModule { }
