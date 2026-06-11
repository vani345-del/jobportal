import * as dotenv from 'dotenv';
import * as path from 'path';

// Ensure backend/.env is loaded even when the process starts from a different cwd.
// In development: __dirname is src, so we go up one level
// In production (dist): __dirname is dist/src, so we go up two levels
const envPath = __dirname.includes('dist')
  ? path.resolve(__dirname, '..', '..', '.env')
  : path.resolve(__dirname, '..', '.env');

console.log('[ENV DEBUG] __dirname:', __dirname);
console.log('[ENV DEBUG] Loading .env from:', envPath);
console.log('[ENV DEBUG] .env file exists:', require('fs').existsSync(envPath));

const result = dotenv.config({ path: envPath });

if (result.error) {
  console.error('[ENV DEBUG] Error loading .env:', result.error);
} else {
  console.log('[ENV DEBUG] .env loaded successfully');
  console.log(
    '[ENV DEBUG] OPENAI_API_KEY exists:',
    !!process.env.OPENAI_API_KEY,
  );
  console.log(
    '[ENV DEBUG] OPENAI_API_KEY length:',
    process.env.OPENAI_API_KEY?.length || 0,
  );
}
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
import { BgJobsModule } from './bg-jobs/bg-jobs.module';
import { AgentManagedModule } from './shared/guards/agent-managed.module';
import { ResumeImportModule } from './resume-import/resume-import.module';

const isJobQueueEnabled =
  process.env.ENABLE_SCHEDULER === 'true' &&
  process.env.JOB_FETCH_ENABLED === 'true';
const isEmailQueueEnabled = process.env.EMAIL_QUEUE_ENABLED === 'true';
const isReminderQueueEnabled =
  process.env.CONSULTATION_REMINDERS_ENABLED === 'true';
// Enable Bull only when at least one queue-backed feature is explicitly enabled.
const isBullEnabled =
  isJobQueueEnabled || isEmailQueueEnabled || isReminderQueueEnabled;

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
    }),
    EventEmitterModule.forRoot({ wildcard: false, global: true }),
    TypeOrmModule.forRoot(connectionSource.options),
    ThrottlerModule.forRoot([
      {
        ttl: 60000, // 1 minute
        limit: 1000, // 1000 requests per minute
      },
    ]),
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
    MasterDataModule,
    BgJobsModule,
    AgentManagedModule,
    ResumeImportModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
