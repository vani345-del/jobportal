import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ReportJob } from './entities/report-job.entity';
import { ReportJobService } from './services/report-job.service';
import { ReportJobController } from './controllers/report-job.controller';
import { UsersModule } from '../users/users.module';

@Module({
    imports: [
        TypeOrmModule.forFeature([ReportJob]),
        UsersModule,
    ],
    controllers: [ReportJobController],
    providers: [ReportJobService],
})
export class ReportJobModule {}
