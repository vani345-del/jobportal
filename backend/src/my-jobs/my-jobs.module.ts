import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { MyJobsController } from './controllers/my-jobs.controller';
import { MyJobsService } from './services/my-jobs.service';
import { Job } from './entities/job.entity';
import { RawJob } from '../schedulingjobs/jobs/entities/raw-job.entity';
import { Company } from '../schedulingjobs/jobs/entities/company.entity';
import { Resume } from '../profile/entities/resume.entity';
import { CoverLetter } from '../cover-letters/entities/cover-letter.entity';
import { AgentAssignment } from '../self-marketing/entities/agent-assignment.entity';
import { UsersModule } from '../users/users.module';
import { SubscriptionsModule } from '../subscriptions/subscriptions.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Job,
      RawJob,
      Company,
      Resume,
      CoverLetter,
      AgentAssignment,
    ]),
    UsersModule,
    SubscriptionsModule,
  ],
  controllers: [MyJobsController],
  providers: [MyJobsService],
  exports: [MyJobsService],
})
export class MyJobsModule {}
