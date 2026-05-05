import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ConfigModule } from '@nestjs/config';

import { JobMatchResult } from './entities/job-match-result.entity';
import { Resume } from '../profile/entities/resume.entity';
import { Job } from '../my-jobs/entities/job.entity';
import { AgentAssignment } from '../self-marketing/entities/agent-assignment.entity';

import { JobMatchController } from './controllers/job-match.controller';
import { JobMatchService } from './services/job-match.service';
import { JobMatchAiService } from './services/job-match-ai.service';

import { UsersModule } from '../users/users.module';
import { SubscriptionsModule } from '../subscriptions/subscriptions.module';
import { NotificationModule } from '../notifications/notification.module';
import { EmailModule } from '../email/email.module';

@Module({
    imports: [
        TypeOrmModule.forFeature([JobMatchResult, Resume, Job, AgentAssignment]),
        ConfigModule,
        UsersModule,
        SubscriptionsModule,
        NotificationModule,
        EmailModule,
    ],
    controllers: [JobMatchController],
    providers: [JobMatchService, JobMatchAiService],
    exports: [JobMatchService],
})
export class JobMatchModule { }
