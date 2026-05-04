import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CareersService } from './careers.service';
import { CareersController } from './careers.controller';
import { CareerJob } from './entities/career-job.entity';
import { JobApplication } from './entities/job-application.entity';
import { JobApplicationsService } from './job-applications.service';
import { JobApplicationsController } from './job-applications.controller';
import { UsersModule } from '../users/users.module';
import { SubscriptionsModule } from '../subscriptions/subscriptions.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([CareerJob, JobApplication]),
    UsersModule,
    SubscriptionsModule,
  ],
  controllers: [CareersController, JobApplicationsController],
  providers: [CareersService, JobApplicationsService],
  exports: [CareersService, JobApplicationsService],
})
export class CareersModule { }
