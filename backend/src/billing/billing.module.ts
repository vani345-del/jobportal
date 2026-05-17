import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BillingController } from './billing.controller';
import { BillingService } from './billing.service';
import { UserSubscription } from '../users/entities/user-subscription.entity';
import { UsersModule } from '../users/users.module';
import { SubscriptionsModule } from '../subscriptions/subscriptions.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([UserSubscription]),
    UsersModule,
    SubscriptionsModule,
  ],
  controllers: [BillingController],
  providers: [BillingService],
})
export class BillingModule {}
