/**
 * Free Plan Limit Enforcement Integration Test
 * 
 * **Task 3.3: Test free plan limit enforcement**
 * **Validates: Requirements 2.4**
 * 
 * This test verifies that with the timestamp fix applied, free plan users are 
 * correctly blocked after reaching their 1 cover letter limit. Previously, the 
 * timing mismatch caused the system to show 0/1 usage even after creating 
 * multiple cover letters.
 * 
 * Test Flow:
 * 1. Create new free plan user (limit: 1 cover letter)
 * 2. Create first cover letter
 * 3. Verify usage shows 1/1 in getUsageStats()
 * 4. Attempt to create second cover letter
 * 5. Verify canPerformAction() returns { allowed: false, message: 'Monthly limit of 1 reached...' }
 * 6. Verify frontend displays upgrade modal (via API response)
 * 
 * Expected Outcome: Free plan user can create 1 cover letter, usage shows 1/1, 
 * second attempt is blocked with upgrade message.
 * 
 * NOTE: This test requires a running database with the subscription timing fix applied.
 * Run with: npm test -- free-plan-limit-enforcement.spec.ts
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
import { CoverLetterTemplate } from '../cover-letters/entities/cover-letter-template.entity';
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
import { connectionSource } from '../db/datasource';

describe('Free Plan Limit Enforcement (Task 3.3)', () => {
  let module: TestingModule;
  let usersService: UsersService;
  let subscriptionsService: SubscriptionsService;
  let coverLetterRepo: Repository<CoverLetter>;
  let templateRepo: Repository<any>;

  beforeAll(async () => {
    module = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,
          envFilePath: '.env',
        }),
        TypeOrmModule.forRoot(connectionSource.options),
        TypeOrmModule.forFeature([
          User,
          Role,
          Subscription,
          UserSubscription,
          Resume,
          CoverLetter,
          CoverLetterTemplate,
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
    templateRepo = module.get('CoverLetterTemplateRepository');
  }, 30000); // 30 second timeout for database connection

  afterAll(async () => {
    await module.close();
  }, 30000); // 30 second timeout for cleanup

  it('should enforce free plan limit of 1 cover letter and block second attempt with upgrade message', async () => {
    // Generate unique test data
    const testClerkId = `test_free_limit_${Date.now()}_${Math.random().toString(36).substring(7)}`;
    const testEmail = `test_free_${Date.now()}@example.com`;
    const testName = 'Free Plan Test User';

    console.log('\n=== Starting Free Plan Limit Enforcement Test ===');
    console.log(`Test Clerk ID: ${testClerkId}`);
    console.log(`Test Email: ${testEmail}`);

    // Step 1: Create new free plan user (limit: 1 cover letter)
    console.log('\n[Step 1] Creating new free plan user...');
    
    const { user, isNewUser } = await usersService.findOrCreateByClerkId(
      testClerkId,
      testEmail,
      testName,
    );

    expect(isNewUser).toBe(true);
    expect(user).toBeDefined();
    expect(user.id).toBeDefined();
    console.log(`✓ Free plan user created with ID: ${user.id}`);

    // Verify user has free plan subscription
    const activeSub = await subscriptionsService.getActiveSubscription(user.id);
    expect(activeSub).not.toBeNull();
    expect(activeSub?.subscription.name).toBe('free');
    console.log(`✓ User has free plan subscription`);
    console.log(`   Subscription Start Date: ${new Date(activeSub!.start_date).toISOString()}`);

    // Step 2: Create first cover letter
    console.log('\n[Step 2] Creating first cover letter...');
    
    // Get the user's resume (created automatically during registration)
    const userWithResumes = await usersService.findByClerkId(testClerkId);
    expect(userWithResumes?.resumes).toBeDefined();
    expect(userWithResumes!.resumes.length).toBeGreaterThan(0);
    
    const resume = userWithResumes!.resumes[0];
    console.log(`Using resume ID: ${resume.id}`);

    // Get a valid template ID from the database
    const templates = await templateRepo.find({ where: { templateTypeId: 2 }, take: 1 });
    expect(templates.length).toBeGreaterThan(0);
    const templateId = templates[0].id;
    console.log(`Using template ID: ${templateId}`);

    // Create first cover letter directly via repository
    const firstCoverLetter = coverLetterRepo.create({
      userId: user.id,
      templateId: templateId,
      resumeId: resume.id,
      title: 'Software Engineer Position',
      companyName: 'Tech Company A',
      jobDescription: 'First cover letter test job description',
      bodyJson: { content: 'First cover letter content' },
      status: 'completed',
    });

    await coverLetterRepo.save(firstCoverLetter);

    expect(firstCoverLetter).toBeDefined();
    expect(firstCoverLetter.id).toBeDefined();
    console.log(`✓ First cover letter created with ID: ${firstCoverLetter.id}`);
    console.log(`   Created On: ${firstCoverLetter.createdOn.toISOString()}`);

    // Step 3: Verify usage shows 1/1 in getUsageStats()
    console.log('\n[Step 3] Verifying usage stats show 1/1...');
    
    const usageStatsAfterFirst = await subscriptionsService.getUsageStats(user.id);
    
    expect(usageStatsAfterFirst).not.toBeNull();
    expect(usageStatsAfterFirst?.coverLetters.current).toBe(1);
    expect(usageStatsAfterFirst?.coverLetters.max).toBe(1);
    expect(usageStatsAfterFirst?.planName).toBe('free');
    console.log('✓ Usage stats correctly show 1/1 cover letters');
    console.log(`   Plan: ${usageStatsAfterFirst?.planName}`);
    console.log(`   Cover Letters: ${usageStatsAfterFirst?.coverLetters.current}/${usageStatsAfterFirst?.coverLetters.max}`);

    // Step 4: Attempt to create second cover letter
    console.log('\n[Step 4] Attempting to create second cover letter...');
    
    // First, check if user can perform the action (this is what the API would check)
    const canCreateSecond = await subscriptionsService.canPerformAction(user.id, 'cover_letter');
    
    console.log(`canPerformAction() result: ${JSON.stringify(canCreateSecond)}`);

    // Step 5: Verify canPerformAction() returns { allowed: false, message: 'Monthly limit of 1 reached...' }
    console.log('\n[Step 5] Verifying canPerformAction() blocks second cover letter...');
    
    expect(canCreateSecond.allowed).toBe(false);
    expect(canCreateSecond.message).toBeDefined();
    expect(canCreateSecond.message).toContain('Monthly limit of 1 reached');
    expect(canCreateSecond.message).toContain('cover_letter');
    expect(canCreateSecond.message).toContain('upgrade');
    console.log('✓ canPerformAction() correctly blocks second cover letter creation');
    console.log(`   Allowed: ${canCreateSecond.allowed}`);
    console.log(`   Message: "${canCreateSecond.message}"`);

    // Step 6: Verify frontend displays upgrade modal (via API response)
    console.log('\n[Step 6] Verifying upgrade modal trigger...');
    
    // The frontend would receive the canPerformAction() response and display upgrade modal
    // We verify the response contains the necessary information for the modal
    expect(canCreateSecond.allowed).toBe(false);
    expect(canCreateSecond.message).toMatch(/upgrade/i);
    console.log('✓ API response contains upgrade message for frontend modal');
    console.log(`   Frontend would display: "You've reached your limit. ${canCreateSecond.message}"`);

    // Additional verification: Ensure usage stats still show 1/1 (not 2/1)
    console.log('\n[Additional Verification] Confirming usage stats remain 1/1...');
    
    const finalUsageStats = await subscriptionsService.getUsageStats(user.id);
    
    expect(finalUsageStats?.coverLetters.current).toBe(1);
    expect(finalUsageStats?.coverLetters.max).toBe(1);
    console.log('✓ Usage stats remain 1/1 (second cover letter was not created)');

    // Verify the timestamp fix is working correctly
    console.log('\n[Timestamp Verification] Checking subscription timing...');
    
    const subscriptionStartDate = new Date(activeSub!.start_date);
    const coverLetterCreatedOn = new Date(firstCoverLetter.createdOn);
    const timeDiffMs = coverLetterCreatedOn.getTime() - subscriptionStartDate.getTime();
    
    console.log(`Subscription Start: ${subscriptionStartDate.toISOString()}`);
    console.log(`Cover Letter Created: ${coverLetterCreatedOn.toISOString()}`);
    console.log(`Time Difference: ${(timeDiffMs / 1000).toFixed(2)} seconds`);
    
    // Verify cover letter was created AFTER subscription (no temporal paradox)
    expect(timeDiffMs).toBeGreaterThanOrEqual(0);
    console.log('✓ Cover letter timestamp is AFTER subscription start (timestamp fix working)');

    console.log('\n=== Test Completed Successfully ===');
    console.log('Summary:');
    console.log('  - Free plan user created with 1 cover letter limit');
    console.log('  - First cover letter created successfully');
    console.log('  - Usage stats correctly show 1/1');
    console.log('  - Second cover letter attempt blocked with upgrade message');
    console.log('  - Frontend would display upgrade modal');
    console.log('  - Timestamp synchronization working correctly\n');
  }, 60000); // 60 second timeout for database operations
});
