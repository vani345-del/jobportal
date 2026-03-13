import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ReferralsController } from './referrals.controller';
import { ReferralsService } from './referrals.service';
import { CommissionService } from './commission/commission.service';
import { Referral } from '../users/entities/referral.entity';
import { User } from '../users/entities/user.entity';
import { Transaction } from '../billing/entities/transaction.entity';
import { UsersModule } from '../users/users.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([Referral, User, Transaction]),
    UsersModule
  ],
  controllers: [ReferralsController],
  providers: [ReferralsService, CommissionService],
  exports: [ReferralsService, CommissionService]
})
export class ReferralsModule { }
