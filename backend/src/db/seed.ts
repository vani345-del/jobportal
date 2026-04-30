import { DataSource } from 'typeorm';
import { config } from 'dotenv';
import { Role } from '../users/entities/role.entity';
import { User } from '../users/entities/user.entity';
import { UserSubscription } from '../users/entities/user-subscription.entity';
import { Subscription } from '../users/entities/subscription.entity';
import { SubscriptionConfiguration } from '../users/entities/subscription-configuration.entity';

import { Resume } from '../profile/entities/resume.entity';
import { Experience } from '../profile/entities/experience.entity';
import { Project } from '../profile/entities/project.entity';

import { seedCoverLetterTemplates } from './seed-cover-letter-templates';
import { seedResumeTemplates } from './seed-resume-templates';
import { ResumeTemplate } from '../resume-builder/entities/resume-template.entity';
import { CoverLetterTemplate } from '../cover-letters/entities/cover-letter-template.entity';

config();

const AppDataSource = new DataSource({
  type: 'postgres',
  url: process.env.DATABASE_URL,
  // schema removed, using entity decorators
  synchronize: false,
  logging: true,
  entities: [
    Role,
    User,
    UserSubscription,
    Subscription,
    Resume,
    Experience,
    Project,
    Subscription,
    SubscriptionConfiguration,
    ResumeTemplate,
    CoverLetterTemplate,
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
      duration_days: 15,  // Free plan lasts 15 days only
      is_trial: false,
      trial_duration_days: 0,
      features: [
        'Basic Resume Builder',
        '3 Job Applications/month', 
        'ATS Score Check (1/week)',
        'Community Support'
      ],
    },
    {
      name: 'basic',
      price: 9.99,
      duration_days: 30,  // Basic plan lasts 30 days
      is_trial: false,
      trial_duration_days: 0,
      features: [
        'Advanced Resume Builder',
        'Unlimited Job Applications',
        'Unlimited ATS Checks', 
        'Cover Letter Generator',
        'Priority Support',
        'Interview Prep Tools'
      ],
    },
    {
      name: 'premium',
      price: 19.99,
      duration_days: 30,  // Premium plan lasts 30 days
      is_trial: false,
      trial_duration_days: 0,
      features: [
        'Everything in Basic',
        '1-on-1 Consultation (2/month)',
        'Attorney Consultation', 
        'Salary Negotiation Guide',
        'Referral Network Access',
        'Tax Filing Assistance',
        'Dedicated Account Manager'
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

  // Seed Subscription Configurations
  console.log('\n⚙️  Seeding Subscription Configurations...');
  const configurationRepo = AppDataSource.getRepository(SubscriptionConfiguration);

  const configurations = [
    {
      subscription: { name: 'free' },
      max_resumes_per_day: 0,
      max_resumes_per_week: 0,
      max_resumes_per_month: 1,
      max_cover_letters_per_day: 0,
      max_cover_letters_per_week: 0,
      max_cover_letters_per_month: 1,
      max_ats_runs_per_day: 0,
      max_ats_runs_per_week: 0,
      max_ats_runs_per_month: 3,
      max_job_matches_per_day: 0,
      max_job_matches_per_week: 0,
      max_job_matches_per_month: 5,
      max_job_applies_per_day: 0,
      max_job_applies_per_week: 0,
      max_job_applies_per_month: 10,
    },
    {
      subscription: { name: 'basic' },
      max_resumes_per_day: 0,
      max_resumes_per_week: 0,
      max_resumes_per_month: 3,
      max_cover_letters_per_day: 0,
      max_cover_letters_per_week: 0,
      max_cover_letters_per_month: 10,
      max_ats_runs_per_day: 0,
      max_ats_runs_per_week: 0,
      max_ats_runs_per_month: 20,
      max_job_matches_per_day: 0,
      max_job_matches_per_week: 0,
      max_job_matches_per_month: 50,
      max_job_applies_per_day: 0,
      max_job_applies_per_week: 0,
      max_job_applies_per_month: 50,
    },
    {
      subscription: { name: 'premium' },
      max_resumes_per_day: 0,
      max_resumes_per_week: 0,
      max_resumes_per_month: 999,
      max_cover_letters_per_day: 0,
      max_cover_letters_per_week: 0,
      max_cover_letters_per_month: 999,
      max_ats_runs_per_day: 0,
      max_ats_runs_per_week: 0,
      max_ats_runs_per_month: 999,
      max_job_matches_per_day: 0,
      max_job_matches_per_week: 0,
      max_job_matches_per_month: 999,
      max_job_applies_per_day: 0,
      max_job_applies_per_week: 0,
      max_job_applies_per_month: 999,
    },
  ];

  for (const configData of configurations) {
    const subscription = await subscriptionRepo.findOne({
      where: { name: (configData.subscription as any).name },
    });

    if (subscription) {
      const existingConfig = await configurationRepo.findOne({
        where: { subscription_id: subscription.id },
      });

      if (!existingConfig) {
        const config = configurationRepo.create({
          ...configData,
          subscription,
          subscription_id: subscription.id,
        });
        await configurationRepo.save(config);
        console.log(
          `  ✅ Created configuration for: ${subscription.name}`,
        );
      } else {
        console.log(
          `  ⏭️  Configuration already exists for: ${subscription.name}`,
        );
      }
    }
  }

  console.log('\n🎉 Seeding completed successfully!');

  // Seed Cover Letter Templates
  console.log('\n📝 Seeding Cover Letter Templates...');
  await seedCoverLetterTemplates(AppDataSource);

  // Seed Resume Templates
  console.log('\n📄 Seeding Resume Templates...');
  await seedResumeTemplates(AppDataSource);

  await AppDataSource.destroy();
}

seed().catch((error) => {
  console.error('❌ Error seeding database:', error);
  process.exit(1);
});
