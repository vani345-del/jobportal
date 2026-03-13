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
      duration_days: 365,
      features: {
        resumes: 1,
        applications: 10,
        atsScans: 3,
        support: 'email',
      },
    },
    {
      name: 'basic',
      price: 9.99,
      duration_days: 30,
      features: {
        resumes: 3,
        applications: 50,
        atsScans: 20,
        support: 'email',
        jobAlerts: true,
      },
    },
    {
      name: 'premium',
      price: 19.99,
      duration_days: 30,
      features: {
        resumes: 'unlimited',
        applications: 'unlimited',
        atsScans: 'unlimited',
        support: 'priority',
        jobAlerts: true,
        careerCoaching: true,
      },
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
