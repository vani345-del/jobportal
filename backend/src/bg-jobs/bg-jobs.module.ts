import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AuthModule } from '../auth/auth.module';
import { UsersModule } from '../users/users.module';
import { BgJobsController } from './bg-jobs.controller';
import { BgJobsService } from './bg-jobs.service';

@Module({
  imports: [ConfigModule, AuthModule, UsersModule],
  controllers: [BgJobsController],
  providers: [BgJobsService],
})
export class BgJobsModule {}
