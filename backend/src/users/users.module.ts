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
    ]),
  ],
  controllers: [UsersController],
  providers: [UsersService],
  exports: [UsersService, TypeOrmModule],
})
export class UsersModule { }
