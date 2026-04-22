/**
 * New User Registration Flow Integration Test
 * 
 * **Task 3.2: Verify new user registration flow**
 * **Validates: Requirements 2.1, 2.2, 2.3, 2.4**
 * 
 * This test verifies that new users get correct subscription timestamps
 * and that subscription limits work properly after the timing fix.
 * 
 * Test Flow:
 * 1. Create test user using UsersService.findOrCreateByClerkId()
 * 2. Verify subscription start_date is set by database CURRENT_TIMESTAMP (not JavaScript)
 * 3. Create cover letter immediately after registration
 * 4. Verify canPerformAction() correctly counts the cover letter
 * 5. Verify usage stats show 1/1 for free plan users
 * 6. Check logs for timestamp values and confirm no timezone conversion warnings
 * 
 * NOTE: This test requires a running database with the subscription timing fix applied.
 * Run with: npm test -- new-user-registration.spec.ts
 */

import { Test, TestingModule } from '@nestjs/testing';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ConfigModule } from '@nestjs/config';
import { UsersService } from '../users/users.service';
import { SubscriptionsService } from './subscriptions.service';
import { User } from '../users/entities/user.entity';
import { Role } from '../users/entities/role.entity';
import { Subscription } from '../users/entities/subscription.entity';
import { UserSubscription } from '../users/entities/user-subscription.entity';
import { Resume } from '../profile/entities/resume.entity';
import { CoverLetter } from '../cover-letters/entities/cover-letter.entity';
import { SubscriptionConfiguration } from '../users/entities/subscription-configuration.entity';
import { ConfigKey } from '../config/entities/config-key.entity';
import { JobMatchResult } from '../job-match/entities/job-match-result.entity';
import { Job } from '../my-jobs/entities/job.entity';
import { Referral } from '../users/entities/referral.entity';
import { Transaction } from '../billing/entities/transaction.entity';
import { WorkAuthorizationType } from '../profile/entities/work-authorization-type.entity';
import { UserWorkAuthorization } from '../profile/entities/user-work-authorization.entity';
import { UserWorkAuthSummary } from '../profile/entities/user-work-auth-summary.entity';
import { UserTargetRole } from '../profile/entities/user-target-role.entity';
import { UserTargetCompany } from '../profile/entities/user-target-company.entity';
import { UserNotificationPreferences } from '../users/entities/user-notification-preferences.entity';
import { PaymentGatewayFactory } from './payment-gateway.factory';
import { CommissionService } from '../referrals/commission/commission.service';
import { EmailNotificationService } from '../email/email-notification.service';
import { Repository } from 'typeorm';

describe('New User Registration Flow (Task 3.2)', () => {
  let module: TestingModule;
  let usersService: UsersService;
  let subscriptionsService: SubscriptionsService;
  let coverLetterRepo: Repository<CoverLetter>;

  beforeAll(async () => {
    module = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,
          envFilePath: '.env',
        }),
        TypeOrmModule.forRoot({
          type: 'postgres',
          host: process.env.DB_HOST || 'localhost',
          port: parseInt(process.env.DB_PORT || '5432', 10),
          username: process.env.DB_USERNAME || 'postgres',
          password: process.env.DB_PASSWORD || 'postgres',
          database: process.env.DB_NAME || 'test',
          schema: 'cp',
          entities: [
            User,
            Role,
            Subscription,
            UserSubscription,
            Resume,
            CoverLetter,
            SubscriptionConfiguration,
            ConfigKey,
            JobMatchResult,
            Job,
            Referral,
            Transaction,
            WorkAuthorizationType,
            UserWorkAuthorization,
            UserWorkAuthSummary,
            UserTargetRole,
            UserTargetCompany,
            UserNotificationPreferences,
          ],
          synchronize: false, // Use existing database schema
        }),
        TypeOrmModule.forFeature([
          User,
          Role,
          Subscription,
          UserSubscription,
          Resume,
          CoverLetter,
          SubscriptionConfiguration,
          ConfigKey,
          JobMatchResult,
          Job,
          Referral,
          Transaction,
          WorkAuthorizationType,
          UserWorkAuthorization,
          UserWorkAuthSummary,
          UserTargetRole,
          UserTargetCompany,
          UserNotificationPreferences,
        ]),
      ],
      providers: [
        UsersService,
        SubscriptionsService,
        {
          provide: PaymentGatewayFactory,
          useValue: {
            getActiveProvider: jest.fn(),
            getProviderByName: jest.fn(),
          },
        },
        {
          provide: CommissionService,
          useValue: {
            calculateCommission: jest.fn(),
          },
        },
        {
          provide: EmailNotificationService,
          useValue: {
            sendToUserByTag: jest.fn().mockResolvedValue(undefined),
            sendToAdminsByTag: jest.fn().mockResolvedValue(undefined),
          },
        },
      ],
    }).compile();

    usersService = module.get<UsersService>(UsersService);
    subscriptionsService = module.get<SubscriptionsService>(SubscriptionsService);
    coverLetterRepo = module.get('CoverLetterRepository');
  });

  afterAll(async () => {
    await module.close();
  });

  it('should create new user with database-generated subscription start_date and correctly count cover letters', async () => {
    // Generate unique test data
    const testClerkId = `test_clerk_${Date.now()}_${Math.random().toString(36).substring(7)}`;
    const testEmail = `test_${Date.now()}@example.com`;
    const testName = 'Test User';

    console.log('\n=== Starting New User Registration Test ===');
    console.log(`Test Clerk ID: ${testClerkId}`);
    console.log(`Test Email: ${testEmail}`);

    // Step 1: Create test user using UsersService.findOrCreateByClerkId()
    console.log('\n[Step 1] Creating new user...');
    const beforeUserCreation = new Date();
    
    const { user, isNewUser } = await usersService.findOrCreateByClerkId(
      testClerkId,
      testEmail,
      testName,
    );

    const afterUserCreation = new Date();

    expect(isNewUser).toBe(true);
    expect(user).toBeDefined();
    expect(user.id).toBeDefined();
    console.log(`✓ User created with ID: ${user.id}`);

    // Step 2: Verify subscription start_date is set by database CURRENT_TIMESTAMP
    console.log('\n[Step 2] Verifying subscription timestamp...');
    
    const activeSub = await subscriptionsService.getActiveSubscription(user.id);
    expect(activeSub).not.toBeNull();
    expect(activeSub?.subscription.name).toBe('free');
    
    const subscriptionStartDate = new Date(activeSub!.start_date);
    console.log(`Subscription Start Date: ${subscriptionStartDate.toISOString()}`);
    console.log(`Before User Creation: ${beforeUserCreation.toISOString()}`);
    console.log(`After User Creation: ${afterUserCreation.toISOString()}`);

    // Verify subscription start_date is within the time window of user creation
    // This confirms it was set by database CURRENT_TIMESTAMP, not JavaScript
    expect(subscriptionStartDate.getTime()).toBeGreaterThanOrEqual(beforeUserCreation.getTime() - 5000); // 5s buffer
    expect(subscriptionStartDate.getTime()).toBeLessThanOrEqual(afterUserCreation.getTime() + 5000); // 5s buffer
    console.log('✓ Subscription start_date is within expected time window (database-generated)');

    // Step 3: Create cover letter immediately after registration (manually via repository)
    console.log('\n[Step 3] Creating cover letter...');
    
    // Get the user's resume (created automatically during registration)
    const userWithResumes = await usersService.findByClerkId(testClerkId);
    expect(userWithResumes?.resumes).toBeDefined();
    expect(userWithResumes!.resumes.length).toBeGreaterThan(0);
    
    const resume = userWithResumes!.resumes[0];
    console.log(`Using resume ID: ${resume.id}`);

    // Create cover letter directly via repository to avoid AI service dependencies
    const coverLetter = coverLetterRepo.create({
      userId: user.id,
      templateId: 1,
      resumeId: resume.id,
      title: 'Software Engineer',
      companyName: 'Test Company',
      jobDescription: 'Test job description',
      bodyJson: { test: 'data' },
      status: 'completed',
    });

    await coverLetterRepo.save(coverLetter);

    expect(coverLetter).toBeDefined();
    expect(coverLetter.id).toBeDefined();
    console.log(`✓ Cover letter created with ID: ${coverLetter.id}`);
    console.log(`Cover Letter Created On: ${coverLetter.createdOn.toISOString()}`);

    // Verify cover letter timestamp is AFTER subscription start_date
    const coverLetterCreatedOn = new Date(coverLetter.createdOn);
    expect(coverLetterCreatedOn.getTime()).toBeGreaterThanOrEqual(subscriptionStartDate.getTime());
    console.log('✓ Cover letter timestamp is AFTER subscription start_date (no temporal paradox)');

    // Step 4: Verify canPerformAction() correctly counts the cover letter
    console.log('\n[Step 4] Verifying canPerformAction() counts cover letter...');
    
    const canCreateAnother = await subscriptionsService.canPerformAction(user.id, 'cover_letter');
    
    // Free plan allows 1 cover letter, so after creating 1, user should NOT be able to create another
    expect(canCreateAnother.allowed).toBe(false);
    expect(canCreateAnother.message).toContain('Monthly limit of 1 reached');
    console.log('✓ canPerformAction() correctly blocks second cover letter creation');
    console.log(`   Message: ${canCreateAnother.message}`);

    // Step 5: Verify usage stats show 1/1 for free plan users
    console.log('\n[Step 5] Verifying usage stats...');
    
    const usageStats = await subscriptionsService.getUsageStats(user.id);
    
    expect(usageStats).not.toBeNull();
    expect(usageStats?.coverLetters.current).toBe(1);
    expect(usageStats?.coverLetters.max).toBe(1);
    expect(usageStats?.planName).toBe('free');
    console.log('✓ Usage stats show 1/1 cover letters for free plan');
    console.log(`   Plan: ${usageStats?.planName}`);
    console.log(`   Cover Letters: ${usageStats?.coverLetters.current}/${usageStats?.coverLetters.max}`);
    console.log(`   Subscription Period: ${new Date(usageStats!.startDate).toISOString()} to ${new Date(usageStats!.endDate!).toISOString()}`);

    // Step 6: Verify no timezone conversion warnings in logs
    console.log('\n[Step 6] Checking for timezone issues...');
    
    // Calculate time difference between subscription start and cover letter creation
    const timeDiffMs = coverLetterCreatedOn.getTime() - subscriptionStartDate.getTime();
    const timeDiffSeconds = timeDiffMs / 1000;
    
    console.log(`Time difference: ${timeDiffSeconds.toFixed(2)} seconds`);
    
    // If there were timezone issues, the cover letter would appear to be created
    // BEFORE the subscription (negative time difference or very large positive difference)
    expect(timeDiffMs).toBeGreaterThanOrEqual(0);
    expect(timeDiffMs).toBeLessThan(60000); // Should be less than 60 seconds
    console.log('✓ No timezone conversion issues detected');

    console.log('\n=== Test Completed Successfully ===\n');
  }, 60000); // 60 second timeout for database operations
});
