import { DataSource } from 'typeorm';
import { config } from 'dotenv';
import { join } from 'path';

import { User } from '../users/entities/user.entity';
import { Referral } from '../users/entities/referral.entity';
import { SubscriptionConfiguration } from '../users/entities/subscription-configuration.entity';
import { Role } from '../users/entities/role.entity';
import { Subscription } from '../users/entities/subscription.entity';
import { UserSubscription } from '../users/entities/user-subscription.entity';
import { PlanCreditTracking } from '../subscriptions/entities/plan-credit-tracking.entity';
import { Resume } from '../profile/entities/resume.entity';
import { AtsRun } from '../profile/entities/ats-run.entity';
import { Education } from '../profile/entities/education.entity';
import { Experience } from '../profile/entities/experience.entity';
import { Project } from '../profile/entities/project.entity';
import { Certification } from '../profile/entities/certification.entity';
import { Publication } from '../profile/entities/publication.entity';
import { Skill } from '../profile/entities/skill.entity';
import { ProfileSkill } from '../profile/entities/profile-skill.entity';
import { Degree } from '../profile/entities/degree.entity';
import { FieldOfStudy } from '../profile/entities/field-of-study.entity';
import { Industry } from '../profile/entities/industry.entity';
import { JobRole } from '../master-data/entities/job-role.entity';
import { WorkAuthorizationType } from '../profile/entities/work-authorization-type.entity';
import { UserWorkAuthorization } from '../profile/entities/user-work-authorization.entity';
import { UserWorkAuthSummary } from '../profile/entities/user-work-auth-summary.entity';
import { UserTargetRole } from '../profile/entities/user-target-role.entity';
import { UserTargetCompany } from '../profile/entities/user-target-company.entity';
import { Company } from '../schedulingjobs/jobs/entities/company.entity';
import { RawJob } from '../schedulingjobs/jobs/entities/raw-job.entity';
import { CompanyReview } from '../schedulingjobs/jobs/entities/company-review.entity';
import { CompanySalary } from '../company/entities/company-salary.entity';
import { BenefitsSubmission } from '../company/entities/benefits-submission.entity';
import { ResumeTemplate } from '../resume-builder/entities/resume-template.entity';
import { CoverLetter } from '../cover-letters/entities/cover-letter.entity';
import { CoverLetterTemplate } from '../cover-letters/entities/cover-letter-template.entity';
import { Job } from '../my-jobs/entities/job.entity';
import { Post } from '../resources/entities/post.entity';
import { PostTerm } from '../resources/entities/post-term.entity';
import { Term } from '../resources/entities/term.entity';
import { Taxonomy } from '../resources/entities/taxonomy.entity';
import { Like } from '../resources/entities/like.entity';
import { Comment } from '../resources/entities/comment.entity';
import { Follower } from '../resources/entities/follower.entity';
import { ListPost } from '../resources/entities/list-post.entity';
import { ListItem } from '../resources/entities/list-item.entity';
import { JobMatchResult } from '../job-match/entities/job-match-result.entity';
import { ReportJob } from '../report-job/entities/report-job.entity';
import { ConfigKey } from '../config/entities/config-key.entity';
import { Transaction } from '../billing/entities/transaction.entity';
import { ConsultantApplication } from '../users/entities/consultant-application.entity';
import { ProfileRequest } from '../users/entities/profile-request.entity';
import { ServiceCategory } from '../consultation/entities/service-category.entity';
import { ConsultationService as MasterConsultationService } from '../consultation/entities/consultation-service.entity';
import { ConsultantProfile } from '../consultation/entities/consultant-profile.entity';
import { ConsultantService } from '../consultation/entities/consultant-service.entity';
import { ConsultantAvailability } from '../consultation/entities/consultant-availability.entity';
import { UserConsultation } from '../consultation/entities/user-consultation.entity';
import { ConsultationFeedback } from '../consultation/entities/consultation-feedback.entity';
import { RefundRequest } from '../consultation/entities/refund-request.entity';
import { WithdrawalRequest } from '../consultation/entities/withdrawal-request.entity';
import { Notification } from '../notifications/entities/notification.entity';
import { UserNotificationPreferences } from '../users/entities/user-notification-preferences.entity';
import { SelfMarketingRequest } from '../self-marketing/entities/self-marketing-request.entity';
import { AgentProfile } from '../self-marketing/entities/agent-profile.entity';
import { AgentAssignment } from '../self-marketing/entities/agent-assignment.entity';
import { ReferralRequest } from '../referrals/entities/referral-request.entity';
import {
  Campaign,
  CampaignFailedDelivery,
  CampaignAuditLog,
} from '../campaigns/entities';
import { CareerJob } from '../careers/entities/career-job.entity';
import { JobApplication } from '../careers/entities/job-application.entity';

// Master Data entities (md schema)
import { Degree as MasterDegree } from '../master-data/entities/degree.entity';
import { FieldOfStudy as MasterFieldOfStudy } from '../master-data/entities/field-of-study.entity';
import { Industry as MasterIndustry } from '../master-data/entities/industry.entity';
import { JobRole as MasterJobRole } from '../master-data/entities/job-role.entity';
import { Skill as MasterSkill } from '../master-data/entities/skill.entity';
import { Country as MasterCountry } from '../master-data/entities/country.entity';

config();

const isProduction = process.env.NODE_ENV === 'production';
const enableQueryLogging =
  (process.env.TYPEORM_LOGGING || '').trim().toLowerCase() === 'true';
const dbPoolMax = parseInt(process.env.DB_POOL_MAX || '30', 10);
const dbPoolMin = parseInt(process.env.DB_POOL_MIN || '5', 10);
const dbIdleTimeoutMs = parseInt(process.env.DB_IDLE_TIMEOUT_MS || '60000', 10);
const dbConnectionTimeoutMs = parseInt(
  process.env.DB_CONNECTION_TIMEOUT_MS || '30000',
  10,
);
const dbStatementTimeoutMs = parseInt(
  process.env.DB_STATEMENT_TIMEOUT_MS || '60000',
  10,
);

console.log('--- Database Connection Debug ---');
console.log('NODE_ENV:', process.env.NODE_ENV);
console.log('DATABASE_URL present:', !!process.env.DATABASE_URL);
if (process.env.DATABASE_URL) {
  const dbName = process.env.DATABASE_URL.split('/').pop();
  console.log('Connecting to DATABASE:', dbName);
} else {
  console.log('Fallback Host:', process.env.DB_HOST || 'localhost');
  console.log('Fallback Database:', process.env.DB_NAME || 'careerpanda');
}
console.log('Using SCHEMA: cp');
console.log('---------------------------------');

export const connectionSource = new DataSource({
  type: 'postgres',
  url: process.env.DATABASE_URL,
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT || '5432'),
  username: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD || 'postgres',
  database: process.env.DB_NAME || 'careerpanda',
  // explicitly list entities to avoid build/path issues
  entities: [
    User,
    Role,
    Subscription,
    UserSubscription,
    PlanCreditTracking,
    Resume,
    AtsRun,
    Education,
    Experience,
    Project,
    Certification,
    Publication,
    Skill,
    ProfileSkill,
    Degree,
    // Added SubscriptionConfiguration entity
    SubscriptionConfiguration,
    // Added Referral entity
    Referral,
    FieldOfStudy,
    Industry,
    JobRole,
    WorkAuthorizationType,
    UserWorkAuthorization,
    UserWorkAuthSummary,
    UserTargetRole,
    UserTargetCompany,
    Company,
    RawJob,
    CompanyReview,
    CompanySalary,
    BenefitsSubmission,
    ResumeTemplate,
    CoverLetter,
    CoverLetterTemplate,
    Job,
    Post,
    PostTerm,
    Term,
    Taxonomy,
    Like,
    Comment,
    Follower,
    ListPost,
    ListItem,
    JobMatchResult,
    ReportJob,
    ConfigKey,
    Transaction,
    ConsultantApplication,
    ProfileRequest,
    ServiceCategory,
    MasterConsultationService,
    ConsultantProfile,
    ConsultantService,
    ConsultantAvailability,
    UserConsultation,
    ConsultationFeedback,
    RefundRequest,
    WithdrawalRequest,
    Notification,
    UserNotificationPreferences,
    SelfMarketingRequest,
    AgentProfile,
    AgentAssignment,
    ReferralRequest,
    Campaign,
    CampaignFailedDelivery,
    CampaignAuditLog,
    CareerJob,
    JobApplication,
    // Master Data entities (md schema)
    MasterDegree,
    MasterFieldOfStudy,
    MasterIndustry,
    MasterJobRole,
    MasterSkill,
    MasterCountry,
  ],
  migrations: [join(__dirname, '/migrations/**/*{.ts,.js}')],
  synchronize: false,
  logging: isProduction ? false : enableQueryLogging,
  // FIX: Enable SSL whenever DATABASE_URL is present (Railway requires SSL even from local dev).
  // The old "isProduction only" logic caused Railway to accept then silently terminate
  // connections because the proxy enforces SSL after the handshake completes.
  ssl: process.env.DATABASE_URL ? { rejectUnauthorized: false } : false,
  extra: {
    timezone: 'UTC',
    // Pool max: allow more concurrent connections to avoid pool starvation.
    // Railway PgBouncer can handle many connections; the bottleneck was the 10-cap
    // causing 22s waits when the pool was full.
    max: Math.min(dbPoolMax, 20),
    // min=0 so no idle connections sit in the pool.
    // With min>0, pg-pool keeps connections alive permanently. Railway's PgBouncer
    // eventually kills these idle connections server-side, but pg-pool thinks they
    // are still valid — next query on a dead connection → "Connection terminated unexpectedly".
    min: 0,
    // Recycle connections after 30s idle — long enough to reuse across requests,
    // short enough to avoid Railway's proxy killing them silently.
    // Previous value (5000ms) was too aggressive — every request had to create a new
    // connection through Railway's proxy, which takes 7-22 seconds!
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: dbConnectionTimeoutMs,
    statement_timeout: dbStatementTimeoutMs,
    query_timeout: dbStatementTimeoutMs,
    // TCP keepalive probes every 10s to prevent NAT/proxy from silently dropping the socket.
    keepAlive: true,
    keepAliveInitialDelayMillis: 10000,
    allowExitOnIdle: false,
  },
});
