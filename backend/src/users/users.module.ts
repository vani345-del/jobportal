import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { User } from './entities/user.entity';
import { UsersService } from './users.service';
import { UsersController } from './users.controller';
import { Role } from './entities/role.entity';
import { Subscription } from './entities/subscription.entity';
import { UserSubscription } from './entities/user-subscription.entity';
import { Resume } from '../profile/entities/resume.entity';
import { SubscriptionConfiguration } from './entities/subscription-configuration.entity';
import { Referral } from './entities/referral.entity';
import { WorkAuthorizationType } from '../profile/entities/work-authorization-type.entity';
import { UserWorkAuthorization } from '../profile/entities/user-work-authorization.entity';
import { UserWorkAuthSummary } from '../profile/entities/user-work-auth-summary.entity';
import { UserTargetRole } from '../profile/entities/user-target-role.entity';
import { UserTargetCompany } from '../profile/entities/user-target-company.entity';
import { ProfileRequest } from './entities/profile-request.entity';
import { UserNotificationPreferences } from './entities/user-notification-preferences.entity';
import { EmailModule } from '../email/email.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      User,
      Role,
      Subscription,
      UserSubscription,
      Resume,
      SubscriptionConfiguration,
      Referral,
      WorkAuthorizationType,
      UserWorkAuthorization,
      UserWorkAuthSummary,
      UserTargetRole,
      UserTargetCompany,
      ProfileRequest,
      UserNotificationPreferences,
    ]),
    EmailModule,
  ],
  controllers: [UsersController],
  providers: [UsersService],
  exports: [UsersService, TypeOrmModule],
})
export class UsersModule { }
