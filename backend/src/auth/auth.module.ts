import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ConfigModule } from '@nestjs/config';
import { AuthController } from './auth.controller';
import { UsersModule } from '../users/users.module';
import { ClerkAuthGuard } from './guards/clerk-auth.guard';
import { RolesGuard } from './guards/roles.guard';
import { SubscriptionGuard } from './guards/subscription.guard';
import { IsActiveGuard } from './guards/is-active.guard';
import { WorkAuthorizationType } from '../profile/entities/work-authorization-type.entity';
import { UserWorkAuthorization } from '../profile/entities/user-work-authorization.entity';
import { UserWorkAuthSummary } from '../profile/entities/user-work-auth-summary.entity';
import { UserTargetRole } from '../profile/entities/user-target-role.entity';
import { UserTargetCompany } from '../profile/entities/user-target-company.entity';
import { ProfileRequest } from '../users/entities/profile-request.entity';
import { User } from '../users/entities/user.entity';
import { Role } from '../users/entities/role.entity';
import { EmailModule } from '../email/email.module';

@Module({
  imports: [
    ConfigModule,
    UsersModule,
    EmailModule,
    TypeOrmModule.forFeature([
      WorkAuthorizationType,
      UserWorkAuthorization,
      UserWorkAuthSummary,
      UserTargetRole,
      UserTargetCompany,
      ProfileRequest,
      User,
      Role,
    ]),
  ],
  providers: [ClerkAuthGuard, RolesGuard, SubscriptionGuard, IsActiveGuard],
  controllers: [AuthController],
  exports: [ClerkAuthGuard, RolesGuard, SubscriptionGuard, IsActiveGuard],
})
export class AuthModule {}
