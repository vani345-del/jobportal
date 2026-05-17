import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bull';
import { ScheduleModule } from '@nestjs/schedule';
import { SchedulerService } from './scheduler.service';
import { NoopSchedulerService } from './noop-scheduler.service';

const isSchedulerEnabled =
  process.env.ENABLE_SCHEDULER === 'true' &&
  process.env.JOB_FETCH_ENABLED === 'true';

@Module({
  imports: [
    ScheduleModule.forRoot(),
    ...(isSchedulerEnabled
      ? [
          BullModule.registerQueue({
            name: 'job-fetch-queue',
          }),
        ]
      : []),
  ],
  providers: [
    isSchedulerEnabled
      ? SchedulerService
      : { provide: SchedulerService, useClass: NoopSchedulerService },
  ],
  exports: [SchedulerService],
})
export class SchedulerModule {}
