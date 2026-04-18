import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SelfMarketingController } from './self-marketing.controller';
import { SelfMarketingService } from './self-marketing.service';
import { DelegationGuard } from './delegation.guard';
import { SelfMarketingRequest } from './entities/self-marketing-request.entity';
import { AgentProfile } from './entities/agent-profile.entity';
import { AgentAssignment } from './entities/agent-assignment.entity';
import { SelfMarketingApplication } from './entities/self-marketing-application.entity';
import { UsersModule } from '../users/users.module';
import { User } from '../users/entities/user.entity';
import { Role } from '../users/entities/role.entity';
import { Transaction } from '../billing/entities/transaction.entity';
import { SubscriptionsModule } from '../subscriptions/subscriptions.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      SelfMarketingRequest,
      AgentProfile,
      AgentAssignment,
      SelfMarketingApplication,
      User,
      Role,
      Transaction,
    ]),
    UsersModule,
    SubscriptionsModule,
  ],
  controllers: [SelfMarketingController],
  providers: [SelfMarketingService, DelegationGuard],
  exports: [SelfMarketingService],
})
export class SelfMarketingModule {}
