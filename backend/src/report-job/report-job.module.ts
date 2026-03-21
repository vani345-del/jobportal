import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ReportJob } from './entities/report-job.entity';
import { ReportJobService } from './services/report-job.service';
import { ReportJobController } from './controllers/report-job.controller';
import { UsersModule } from '../users/users.module';
import { RawJob } from '../schedulingjobs/jobs/entities/raw-job.entity';
import { Job } from '../my-jobs/entities/job.entity';

@Module({
    imports: [
        TypeOrmModule.forFeature([ReportJob, RawJob, Job]),
        UsersModule,
    ],
    controllers: [ReportJobController],
    providers: [ReportJobService],
})
export class ReportJobModule {}
