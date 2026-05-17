import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BullModule } from '@nestjs/bull';
import { Company } from './entities/company.entity';
import { RawJob } from './entities/raw-job.entity';
import { JobsController } from './controllers/jobs.controller';
import { JobsService } from './services/jobs.service';
import { ApifyService } from './services/apify.service';
import { JobTransformerService } from './services/job-transformer.service';
import { MasterDataService } from './services/master-data.service';
import { JobFetchProcessor } from './processors/job-fetch.processor';
import { SchedulerModule } from '../scheduler/scheduler.module';
import { CompanyModule } from '../../company/company.module';
import { UsersModule } from '../../users/users.module';
import { Industry } from '../../profile/entities/industry.entity';
import { JobRole } from '../../master-data/entities/job-role.entity';
import { AgentAssignment } from '../../self-marketing/entities/agent-assignment.entity';
import { EmailModule } from '../../email/email.module';

const isSchedulerEnabled =
  process.env.ENABLE_SCHEDULER === 'true' &&
  process.env.JOB_FETCH_ENABLED === 'true';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Company,
      RawJob,
      Industry,
      JobRole,
      AgentAssignment,
    ]),
    ...(isSchedulerEnabled
      ? [
          BullModule.registerQueue({
            name: 'job-fetch-queue',
          }),
        ]
      : []),
    SchedulerModule,
    CompanyModule,
    UsersModule,
    EmailModule,
  ],
  controllers: [JobsController],
  providers: [
    JobsService,
    ApifyService,
    JobTransformerService,
    MasterDataService,
    ...(isSchedulerEnabled ? [JobFetchProcessor] : []),
  ],
  exports: [JobsService, MasterDataService],
})
export class JobsModule {}
