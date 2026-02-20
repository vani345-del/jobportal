import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BullModule } from '@nestjs/bull';
import { Company } from './entities/company.entity';
import { RawJob } from './entities/raw-job.entity';
import { JobsController } from './controllers/jobs.controller';
import { JobsService } from './services/jobs.service';
import { ApifyService } from './services/apify.service';
import { JobTransformerService } from './services/job-transformer.service';
import { JobFetchProcessor } from './processors/job-fetch.processor';
import { SchedulerModule } from '../scheduler/scheduler.module';
import { CompanyModule } from '../../company/company.module';

const isSchedulerEnabled = process.env.ENABLE_SCHEDULER === 'true';

@Module({
  imports: [
    TypeOrmModule.forFeature([Company, RawJob]),
    ...(isSchedulerEnabled
      ? [
        BullModule.registerQueue({
          name: 'job-fetch-queue',
        }),
      ]
      : []),
    SchedulerModule,
    CompanyModule,
  ],
  controllers: [JobsController],
  providers: [
    JobsService,
    ApifyService,
    JobTransformerService,
    ...(isSchedulerEnabled ? [JobFetchProcessor] : []),
  ],
  exports: [JobsService],
})
export class JobsModule { }
