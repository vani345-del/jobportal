import { DataSource } from 'typeorm';
import { config } from 'dotenv';

// Import all entities from datasource to avoid metadata errors
import { User } from '../users/entities/user.entity';
import { Referral } from '../users/entities/referral.entity';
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
import { seedResumeTemplates } from './seed-resume-templates';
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
  CampaignRecipient,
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

const AppDataSource = new DataSource({
  type: 'postgres',
  url: process.env.DATABASE_URL,
  // schema removed, using entity decorators
  synchronize: false,
  logging: true,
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
    CampaignRecipient,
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
  ssl: { rejectUnauthorized: false },
});

async function seed() {
  console.log('🌱 Starting database seeding...');
  console.log(
    '📍 Database URL:',
    process.env.DATABASE_URL?.split('@')[1] || 'Not set',
  );
  console.log(
    '📂 Schemas: cp (users, user_subs, resumes...), md (roles, subs)',
  );

  await AppDataSource.initialize();
  console.log('✅ Database connection established');

  // Seed Roles
  console.log('\n👥 Seeding Roles...');
  const roleRepo = AppDataSource.getRepository(Role);

  const roles = [
    {
      name: 'job seeker',
      description: 'User seeking employment opportunities',
    },
    { name: 'admin', description: 'Administrator managing the platform' },
    {
      name: 'recruiter',
      description: 'Recruiter posting jobs and finding talent',
    },
    { name: 'author', description: 'Content creator for blogs and resources' },
    { name: 'consultant', description: 'Career consultant providing guidance' },
    {
      name: 'super admin',
      description: 'System owner with full system access',
    },
  ];

  for (const roleData of roles) {
    const existingRole = await roleRepo.findOne({
      where: { name: roleData.name },
    });
    if (!existingRole) {
      const role = roleRepo.create(roleData);
      await roleRepo.save(role);
      console.log(`  ✅ Created role: ${roleData.name}`);
    } else {
      // Update description if it's missing or different
      if (
        !existingRole.description ||
        existingRole.description !== roleData.description
      ) {
        existingRole.description = roleData.description;
        await roleRepo.save(existingRole);
        console.log(`  🔄 Updated description for: ${roleData.name}`);
      } else {
        console.log(`  ⏭️  Role already exists: ${roleData.name}`);
      }
    }
  }

  // Seed Subscriptions
  console.log('\n💳 Seeding Subscriptions...');
  const subscriptionRepo = AppDataSource.getRepository(Subscription);

  const subscriptions = [
    {
      name: 'free',
      price: 0,
      duration_days: 15, // Free plan lasts 15 days only
      is_trial: false,
      trial_duration_days: 0,
      features: [
        'Basic Resume Builder',
        '3 Job Applications/month',
        'ATS Score Check (1/week)',
        'Community Support',
      ],
    },
    {
      name: 'basic',
      price: 9.99,
      duration_days: 30, // Basic plan lasts 30 days
      is_trial: false,
      trial_duration_days: 0,
      features: [
        'Advanced Resume Builder',
        'Unlimited Job Applications',
        'Unlimited ATS Checks',
        'Cover Letter Generator',
        'Priority Support',
        'Interview Prep Tools',
      ],
    },
    {
      name: 'premium',
      price: 19.99,
      duration_days: 30, // Premium plan lasts 30 days
      is_trial: false,
      trial_duration_days: 0,
      features: [
        'Everything in Basic',
        '1-on-1 Consultation (2/month)',
        'Attorney Consultation',
        'Salary Negotiation Guide',
        'Referral Network Access',
        'Tax Filing Assistance',
        'Dedicated Account Manager',
      ],
    },
  ];

  for (const subData of subscriptions) {
    const existingSub = await subscriptionRepo.findOne({
      where: { name: subData.name },
    });
    if (!existingSub) {
      const subscription = subscriptionRepo.create(subData);
      await subscriptionRepo.save(subscription);
      console.log(
        `  ✅ Created subscription: ${subData.name} ($${subData.price})`,
      );
    } else {
      console.log(`  ⏭️  Subscription already exists: ${subData.name}`);
    }
  }

  console.log('\n🎉 Seeding completed successfully!');

  // Run resume templates seeder (does upsert for Executive Elegance)
  try {
    console.log('\n🗂️  Seeding resume templates...');
    await seedResumeTemplates(AppDataSource as any);
  } catch (err) {
    console.error('❌ Error seeding resume templates:', err);
  }

  await AppDataSource.destroy();
}

seed().catch((error) => {
  console.error('❌ Error seeding database:', error);
  process.exit(1);
});
