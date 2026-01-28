import { Module } from '@nestjs/common';
import { AuthController } from './auth.controller';
import { UsersModule } from '../users/users.module';
import { ClerkAuthGuard } from './guards/clerk-auth.guard';
import { RolesGuard } from './guards/roles.guard';

import { SubscriptionGuard } from './guards/subscription.guard';

@Module({
  imports: [UsersModule],
  providers: [ClerkAuthGuard, RolesGuard, SubscriptionGuard],
  controllers: [AuthController],
  exports: [ClerkAuthGuard, RolesGuard, SubscriptionGuard],
})
export class AuthModule { }
