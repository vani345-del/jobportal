import * as dotenv from 'dotenv';
import * as path from 'path';

// Ensure backend/.env is loaded even when the process starts from a different cwd.
dotenv.config({ path: path.resolve(__dirname, '..', '.env') });
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { BullModule } from '@nestjs/bull';
import { ThrottlerModule } from '@nestjs/throttler';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { connectionSource } from './db/datasource';
import { UsersModule } from './users/users.module';
import { AuthModule } from './auth/auth.module';
import { ProfileModule } from './profile/profile.module';
import { JobsModule } from './schedulingjobs/jobs/jobs.module';
import { CompanyModule } from './company/company.module';
import { MyJobsModule } from './my-jobs/my-jobs.module';
import { CoverLettersModule } from './cover-letters/cover-letters.module';
import { ResumeBuilderModule } from './resume-builder/resume-builder.module';
import { ResourcesModule } from './resources/resources.module';
import { JobMatchModule } from './job-match/job-match.module';
import { ReferralsModule } from './referrals/referrals.module';
import { BillingModule } from './billing/billing.module';
import { SubscriptionsModule } from './subscriptions/subscriptions.module';
import { ReportJobModule } from './report-job/report-job.module';
import { getBullConfig } from './config/bull.config';
import { AdminModule } from './admin/admin.module';
import { ConsultationModule } from './consultation/consultation.module';
import { GoogleCalendarModule } from './google-calendar/google-calendar.module';
import { NotificationModule } from './notifications/notification.module';
import { EventsModule } from './events/events.module';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { SelfMarketingModule } from './self-marketing/self-marketing.module';
import { EmailModule } from './email/email.module';
import { CareersModule } from './careers/careers.module';
import { CampaignsModule } from './campaigns/campaigns.module';
import { ConsultationReminderModule } from './consultation-reminders/consultation-reminders.module';
import { MasterDataModule } from './master-data/master-data.module';

const isJobQueueEnabled =
  process.env.ENABLE_SCHEDULER === 'true' &&
  process.env.JOB_FETCH_ENABLED === 'true';
const isEmailQueueEnabled = process.env.EMAIL_QUEUE_ENABLED === 'true';
const isReminderQueueEnabled = process.env.CONSULTATION_REMINDERS_ENABLED === 'true';
// Bull is enabled if any queue feature is on, OR if Redis is configured (for campaign queue)
const isBullEnabled = isJobQueueEnabled || isEmailQueueEnabled || isReminderQueueEnabled || true;

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
    }),
    EventEmitterModule.forRoot({ wildcard: false, global: true }),
    TypeOrmModule.forRoot(connectionSource.options),
    ThrottlerModule.forRoot([{
      ttl: 60000, // 1 minute
      limit: 1000, // 1000 requests per minute
    }]),
    ...(isBullEnabled
      ? [
        BullModule.forRootAsync({
          imports: [ConfigModule],
          inject: [ConfigService],
          useFactory: getBullConfig,
        }),
      ]
      : []),
    UsersModule,
    AuthModule,
    ProfileModule,
    JobsModule,
    CompanyModule,
    MyJobsModule,
    CoverLettersModule,
    ResumeBuilderModule,
    ResourcesModule,
    JobMatchModule,
    ReferralsModule,
    BillingModule,
    SubscriptionsModule,
    ReportJobModule,
    AdminModule,
    ConsultationModule,
    EventsModule,
    GoogleCalendarModule,
    NotificationModule,
    SelfMarketingModule,
    EmailModule,
    CareersModule,
    CampaignsModule,
    ConsultationReminderModule,
    MasterDataModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule { }
