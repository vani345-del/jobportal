/**
 * Preservation Property Tests for Subscription Timing Fix
 *
 * **Validates: Requirements 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.7**
 *
 * These tests verify that fixing the subscription timing bug does NOT break
 * existing subscription functionality. All subscription operations that don't
 * involve cover letter limit checking should continue to work correctly.
 *
 * IMPORTANT: These tests should PASS on UNFIXED code (before migration).
 * They verify that existing functionality works correctly and will continue
 * to work after the fix is applied.
 */

import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as fc from 'fast-check';
import { SubscriptionsService } from './subscriptions.service';
import {
  UserSubscription,
  SubscriptionStatus,
} from '../users/entities/user-subscription.entity';
import { Subscription } from '../users/entities/subscription.entity';
import { SubscriptionConfiguration } from '../users/entities/subscription-configuration.entity';
import { Resume } from '../profile/entities/resume.entity';
import { CoverLetter } from '../cover-letters/entities/cover-letter.entity';
import { JobMatchResult } from '../job-match/entities/job-match-result.entity';
import { Job } from '../my-jobs/entities/job.entity';
import { ConfigKey } from '../config/entities/config-key.entity';
import { Referral } from '../users/entities/referral.entity';
import { Transaction } from '../billing/entities/transaction.entity';
import { PaymentGatewayFactory } from './payment-gateway.factory';
import { CommissionService } from '../referrals/commission/commission.service';
import { EmailNotificationService } from '../email/email-notification.service';

describe('SubscriptionsService - Preservation Properties', () => {
  let service: SubscriptionsService;
  let userSubscriptionRepo: Repository<UserSubscription>;
  let subscriptionRepo: Repository<Subscription>;
  let configRepo: Repository<SubscriptionConfiguration>;
  let resumeRepo: Repository<Resume>;
  let coverLetterRepo: Repository<CoverLetter>;
  let jobMatchRepo: Repository<JobMatchResult>;
  let jobRepo: Repository<Job>;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SubscriptionsService,
        {
          provide: getRepositoryToken(Subscription),
          useValue: {
            find: jest.fn(),
            findOne: jest.fn(),
          },
        },
        {
          provide: getRepositoryToken(UserSubscription),
          useValue: {
            findOne: jest.fn(),
            find: jest.fn(),
            save: jest.fn(),
            create: jest.fn(),
            remove: jest.fn(),
            manager: {
              findOne: jest.fn(),
              transaction: jest.fn(),
            },
          },
        },
        {
          provide: getRepositoryToken(ConfigKey),
          useValue: {
            findOne: jest.fn(),
          },
        },
        {
          provide: getRepositoryToken(SubscriptionConfiguration),
          useValue: {
            findOne: jest.fn(),
          },
        },
        {
          provide: getRepositoryToken(Resume),
          useValue: {
            count: jest.fn(),
          },
        },
        {
          provide: getRepositoryToken(CoverLetter),
          useValue: {
            count: jest.fn(),
            find: jest.fn(),
          },
        },
        {
          provide: getRepositoryToken(JobMatchResult),
          useValue: {
            count: jest.fn(),
          },
        },
        {
          provide: getRepositoryToken(Job),
          useValue: {
            count: jest.fn(),
          },
        },
        {
          provide: getRepositoryToken(Referral),
          useValue: {
            findOne: jest.fn(),
          },
        },
        {
          provide: getRepositoryToken(Transaction),
          useValue: {
            findOne: jest.fn(),
          },
        },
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
            sendToUserByTag: jest.fn(),
            sendToAdminsByTag: jest.fn(),
          },
        },
      ],
    }).compile();

    service = module.get<SubscriptionsService>(SubscriptionsService);
    userSubscriptionRepo = module.get<Repository<UserSubscription>>(
      getRepositoryToken(UserSubscription),
    );
    subscriptionRepo = module.get<Repository<Subscription>>(
      getRepositoryToken(Subscription),
    );
    configRepo = module.get<Repository<SubscriptionConfiguration>>(
      getRepositoryToken(SubscriptionConfiguration),
    );
    resumeRepo = module.get<Repository<Resume>>(getRepositoryToken(Resume));
    coverLetterRepo = module.get<Repository<CoverLetter>>(
      getRepositoryToken(CoverLetter),
    );
    jobMatchRepo = module.get<Repository<JobMatchResult>>(
      getRepositoryToken(JobMatchResult),
    );
    jobRepo = module.get<Repository<Job>>(getRepositoryToken(Job));
  });

  /**
   * Property 1: Subscription Expiration
   *
   * **Validates: Requirement 3.2**
   *
   * For all subscriptions with end_date < CURRENT_TIMESTAMP,
   * the system SHALL correctly identify them as expired.
   */
  describe('Property 1: Subscription Expiration', () => {
    it('should mark subscriptions as expired when end_date is in the past', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.integer({ min: 1, max: 1000 }), // userId
          fc.integer({ min: 1, max: 10 }), // subscriptionId
          fc.integer({ min: 1, max: 365 }), // daysInPast
          async (userId, subscriptionId, daysInPast) => {
            // Arrange: Create subscription with end_date in the past
            const now = new Date();
            const pastDate = new Date(
              now.getTime() - daysInPast * 24 * 60 * 60 * 1000,
            );
            const startDate = new Date(
              pastDate.getTime() - 30 * 24 * 60 * 60 * 1000,
            );

            const mockSubscription: Partial<UserSubscription> = {
              id: 1,
              user_id: userId,
              subscription_id: subscriptionId,
              start_date: startDate,
              end_date: pastDate,
              status: SubscriptionStatus.ACTIVE,
              subscription: {
                id: subscriptionId,
                name: 'Test Plan',
                price: 10,
                duration_days: 30,
              } as Subscription,
            };

            jest
              .spyOn(userSubscriptionRepo, 'findOne')
              .mockResolvedValue(mockSubscription as UserSubscription);
            jest.spyOn(userSubscriptionRepo, 'save').mockResolvedValue({
              ...mockSubscription,
              status: SubscriptionStatus.EXPIRED,
            } as UserSubscription);

            // Act: Get active subscription (should auto-expire)
            const result = await service.getActiveSubscription(userId);

            // Assert: Subscription should be marked as expired
            expect(result).toBeNull();
            expect(userSubscriptionRepo.save).toHaveBeenCalledWith(
              expect.objectContaining({
                status: SubscriptionStatus.EXPIRED,
              }),
            );
          },
        ),
        { numRuns: 50 },
      );
    });

    it('should NOT expire subscriptions when end_date is in the future', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.integer({ min: 1, max: 1000 }), // userId
          fc.integer({ min: 1, max: 10 }), // subscriptionId
          fc.integer({ min: 1, max: 365 }), // daysInFuture
          async (userId, subscriptionId, daysInFuture) => {
            // Arrange: Create subscription with end_date in the future
            const now = new Date();
            const futureDate = new Date(
              now.getTime() + daysInFuture * 24 * 60 * 60 * 1000,
            );
            const startDate = new Date(
              now.getTime() - 10 * 24 * 60 * 60 * 1000,
            );

            const mockSubscription: Partial<UserSubscription> = {
              id: 1,
              user_id: userId,
              subscription_id: subscriptionId,
              start_date: startDate,
              end_date: futureDate,
              status: SubscriptionStatus.ACTIVE,
              subscription: {
                id: subscriptionId,
                name: 'Test Plan',
                price: 10,
                duration_days: 30,
              } as Subscription,
            };

            jest
              .spyOn(userSubscriptionRepo, 'findOne')
              .mockResolvedValue(mockSubscription as UserSubscription);

            // Act: Get active subscription
            const result = await service.getActiveSubscription(userId);

            // Assert: Subscription should still be active
            expect(result).not.toBeNull();
            expect(result?.status).toBe(SubscriptionStatus.ACTIVE);
            expect(userSubscriptionRepo.save).not.toHaveBeenCalled();
          },
        ),
        { numRuns: 50 },
      );
    });
  });

  /**
   * Property 2: Upgrade Pricing Calculation
   *
   * **Validates: Requirement 3.3**
   *
   * For all subscription upgrades, the system SHALL correctly calculate
   * prorated amounts based on start_date and end_date.
   *
   * Formula: Need_To_Pay = New_Plan_Price - (Current_Plan_Price - Consumed_Price)
   * Where: Consumed_Price = (Current_Date - Plan_Start_Date) * (Current_Plan_Price / Plan_Duration_Days)
   */
  describe('Property 2: Upgrade Pricing Calculation', () => {
    it('should calculate correct prorated upgrade price', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.integer({ min: 1, max: 1000 }), // userId
          fc.double({ min: 10, max: 100, noNaN: true }), // currentPlanPrice
          fc.double({ min: 50, max: 200, noNaN: true }), // newPlanPrice
          fc.integer({ min: 1, max: 29 }), // daysElapsed
          fc.integer({ min: 30, max: 365 }), // planDurationDays
          async (
            userId,
            currentPlanPrice,
            newPlanPrice,
            daysElapsed,
            planDurationDays,
          ) => {
            // Skip if new plan is cheaper (downgrades not allowed)
            if (newPlanPrice <= currentPlanPrice) return;

            // Skip if daysElapsed >= planDurationDays (invalid state)
            if (daysElapsed >= planDurationDays) return;

            // Arrange: Create current subscription
            const now = new Date();
            const startDate = new Date(
              now.getTime() - daysElapsed * 24 * 60 * 60 * 1000,
            );
            const endDate = new Date(
              startDate.getTime() + planDurationDays * 24 * 60 * 60 * 1000,
            );

            const currentSub: Partial<UserSubscription> = {
              id: 1,
              user_id: userId,
              subscription_id: 1,
              start_date: startDate,
              end_date: endDate,
              status: SubscriptionStatus.ACTIVE,
              subscription: {
                id: 1,
                name: 'Current Plan',
                price: currentPlanPrice,
                duration_days: planDurationDays,
              } as Subscription,
            };

            const newPlan: Partial<Subscription> = {
              id: 2,
              name: 'New Plan',
              price: newPlanPrice,
              duration_days: planDurationDays,
            };

            jest
              .spyOn(userSubscriptionRepo, 'findOne')
              .mockResolvedValue(currentSub as UserSubscription);
            jest
              .spyOn(subscriptionRepo, 'findOne')
              .mockResolvedValue(newPlan as Subscription);

            // Calculate expected upgrade price
            const dailyRate = currentPlanPrice / planDurationDays;
            const consumedPrice = daysElapsed * dailyRate;
            const remainingAmount = currentPlanPrice - consumedPrice;
            const expectedPrice = Math.max(0, newPlanPrice - remainingAmount);

            // Act: Create order (which calculates upgrade price)
            const mockProvider = {
              createCheckoutSession: jest.fn().mockResolvedValue({
                orderId: 'test-order',
                redirectUrl: 'https://test.com',
              }),
              getProviderName: jest.fn().mockReturnValue('test-provider'),
            };

            const paymentGatewayFactory = service['paymentGatewayFactory'];
            jest
              .spyOn(paymentGatewayFactory, 'getActiveProvider')
              .mockResolvedValue(mockProvider as any);

            const result = await service.createOrder(userId, 2);

            // Assert: Upgrade price should be calculated correctly
            expect(result.amount).toBeCloseTo(expectedPrice, 2);
          },
        ),
        { numRuns: 50 },
      );
    });
  });

  /**
   * Property 3: Usage Tracking for Non-Cover-Letter Features
   *
   * **Validates: Requirement 3.4**
   *
   * For all subscription usage tracking (resumes, ATS runs, job matches, job applications),
   * the system SHALL accurately count usage from subscription start_date.
   */
  describe('Property 3: Usage Tracking for Non-Cover-Letter Features', () => {
    it('should accurately count resume usage from subscription start_date', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.integer({ min: 1, max: 1000 }), // userId
          fc.integer({ min: 0, max: 10 }), // resumeCount
          fc.integer({ min: 1, max: 100 }), // maxResumes
          async (userId, resumeCount, maxResumes) => {
            // Arrange: Create subscription and resumes
            const now = new Date();
            const startDate = new Date(
              now.getTime() - 15 * 24 * 60 * 60 * 1000,
            );

            const mockSubscription: Partial<UserSubscription> = {
              id: 1,
              user_id: userId,
              subscription_id: 1,
              start_date: startDate,
              end_date: new Date(now.getTime() + 15 * 24 * 60 * 60 * 1000),
              status: SubscriptionStatus.ACTIVE,
              subscription: {
                id: 1,
                name: 'Test Plan',
                price: 10,
                duration_days: 30,
              } as Subscription,
            };

            const mockConfig: Partial<SubscriptionConfiguration> = {
              subscription_id: 1,
              max_resumes_per_month: maxResumes,
              max_cover_letters_per_month: 10,
              max_ats_runs_per_month: 10,
              max_job_matches_per_month: 10,
              max_job_applies_per_month: 10,
            };

            jest
              .spyOn(userSubscriptionRepo, 'findOne')
              .mockResolvedValue(mockSubscription as UserSubscription);
            jest
              .spyOn(configRepo, 'findOne')
              .mockResolvedValue(mockConfig as SubscriptionConfiguration);
            jest.spyOn(resumeRepo, 'count').mockResolvedValue(resumeCount);

            // Act: Check if user can create resume
            const result = await service.canPerformAction(userId, 'resume');

            // Assert: Should allow if under limit, block if at/over limit
            if (resumeCount >= maxResumes && maxResumes > 0) {
              expect(result.allowed).toBe(false);
              expect(result.message).toContain('Monthly limit');
            } else {
              expect(result.allowed).toBe(true);
            }
          },
        ),
        { numRuns: 50 },
      );
    });

    it('should accurately count ATS run usage from subscription start_date', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.integer({ min: 1, max: 1000 }), // userId
          fc.integer({ min: 0, max: 10 }), // atsCount
          fc.integer({ min: 1, max: 100 }), // maxAts
          async (userId, atsCount, maxAts) => {
            // Arrange: Create subscription
            const now = new Date();
            const startDate = new Date(
              now.getTime() - 15 * 24 * 60 * 60 * 1000,
            );

            const mockSubscription: Partial<UserSubscription> = {
              id: 1,
              user_id: userId,
              subscription_id: 1,
              start_date: startDate,
              end_date: new Date(now.getTime() + 15 * 24 * 60 * 60 * 1000),
              status: SubscriptionStatus.ACTIVE,
              subscription: {
                id: 1,
                name: 'Test Plan',
                price: 10,
                duration_days: 30,
              } as Subscription,
            };

            const mockConfig: Partial<SubscriptionConfiguration> = {
              subscription_id: 1,
              max_resumes_per_month: 10,
              max_cover_letters_per_month: 10,
              max_ats_runs_per_month: maxAts,
              max_job_matches_per_month: 10,
              max_job_applies_per_month: 10,
            };

            jest
              .spyOn(userSubscriptionRepo, 'findOne')
              .mockResolvedValue(mockSubscription as UserSubscription);
            jest
              .spyOn(configRepo, 'findOne')
              .mockResolvedValue(mockConfig as SubscriptionConfiguration);
            jest.spyOn(resumeRepo, 'count').mockResolvedValue(atsCount);

            // Act: Check if user can run ATS
            const result = await service.canPerformAction(userId, 'ats');

            // Assert: Should allow if under limit, block if at/over limit
            if (atsCount >= maxAts && maxAts > 0) {
              expect(result.allowed).toBe(false);
              expect(result.message).toContain('Monthly limit');
            } else {
              expect(result.allowed).toBe(true);
            }
          },
        ),
        { numRuns: 50 },
      );
    });

    it('should accurately count job match usage from subscription start_date', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.integer({ min: 1, max: 1000 }), // userId
          fc.integer({ min: 0, max: 10 }), // matchCount
          fc.integer({ min: 1, max: 100 }), // maxMatches
          async (userId, matchCount, maxMatches) => {
            // Arrange: Create subscription
            const now = new Date();
            const startDate = new Date(
              now.getTime() - 15 * 24 * 60 * 60 * 1000,
            );

            const mockSubscription: Partial<UserSubscription> = {
              id: 1,
              user_id: userId,
              subscription_id: 1,
              start_date: startDate,
              end_date: new Date(now.getTime() + 15 * 24 * 60 * 60 * 1000),
              status: SubscriptionStatus.ACTIVE,
              subscription: {
                id: 1,
                name: 'Test Plan',
                price: 10,
                duration_days: 30,
              } as Subscription,
            };

            const mockConfig: Partial<SubscriptionConfiguration> = {
              subscription_id: 1,
              max_resumes_per_month: 10,
              max_cover_letters_per_month: 10,
              max_ats_runs_per_month: 10,
              max_job_matches_per_month: maxMatches,
              max_job_applies_per_month: 10,
            };

            jest
              .spyOn(userSubscriptionRepo, 'findOne')
              .mockResolvedValue(mockSubscription as UserSubscription);
            jest
              .spyOn(configRepo, 'findOne')
              .mockResolvedValue(mockConfig as SubscriptionConfiguration);
            jest.spyOn(jobMatchRepo, 'count').mockResolvedValue(matchCount);

            // Act: Check if user can create job match
            const result = await service.canPerformAction(userId, 'match');

            // Assert: Should allow if under limit, block if at/over limit
            if (matchCount >= maxMatches && maxMatches > 0) {
              expect(result.allowed).toBe(false);
              expect(result.message).toContain('Monthly limit');
            } else {
              expect(result.allowed).toBe(true);
            }
          },
        ),
        { numRuns: 50 },
      );
    });

    it('should accurately count job application usage from subscription start_date', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.integer({ min: 1, max: 1000 }), // userId
          fc.integer({ min: 0, max: 10 }), // applyCount
          fc.integer({ min: 1, max: 100 }), // maxApplies
          async (userId, applyCount, maxApplies) => {
            // Arrange: Create subscription
            const now = new Date();
            const startDate = new Date(
              now.getTime() - 15 * 24 * 60 * 60 * 1000,
            );

            const mockSubscription: Partial<UserSubscription> = {
              id: 1,
              user_id: userId,
              subscription_id: 1,
              start_date: startDate,
              end_date: new Date(now.getTime() + 15 * 24 * 60 * 60 * 1000),
              status: SubscriptionStatus.ACTIVE,
              subscription: {
                id: 1,
                name: 'Test Plan',
                price: 10,
                duration_days: 30,
              } as Subscription,
            };

            const mockConfig: Partial<SubscriptionConfiguration> = {
              subscription_id: 1,
              max_resumes_per_month: 10,
              max_cover_letters_per_month: 10,
              max_ats_runs_per_month: 10,
              max_job_matches_per_month: 10,
              max_job_applies_per_month: maxApplies,
            };

            jest
              .spyOn(userSubscriptionRepo, 'findOne')
              .mockResolvedValue(mockSubscription as UserSubscription);
            jest
              .spyOn(configRepo, 'findOne')
              .mockResolvedValue(mockConfig as SubscriptionConfiguration);
            jest.spyOn(jobRepo, 'count').mockResolvedValue(applyCount);

            // Act: Check if user can apply to job
            const result = await service.canPerformAction(userId, 'apply');

            // Assert: Should allow if under limit, block if at/over limit
            if (applyCount >= maxApplies && maxApplies > 0) {
              expect(result.allowed).toBe(false);
              expect(result.message).toContain('Monthly limit');
            } else {
              expect(result.allowed).toBe(true);
            }
          },
        ),
        { numRuns: 50 },
      );
    });
  });

  /**
   * Property 4: Usage Stats Display
   *
   * **Validates: Requirement 3.4**
   *
   * For all subscription usage statistics, the system SHALL display
   * accurate counts for all features (resumes, ATS, job matches, job applications).
   */
  describe('Property 4: Usage Stats Display', () => {
    it('should return accurate usage statistics for all features', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.integer({ min: 1, max: 1000 }), // userId
          fc.integer({ min: 0, max: 10 }), // resumeCount
          fc.integer({ min: 0, max: 10 }), // atsCount
          fc.integer({ min: 0, max: 10 }), // matchCount
          fc.integer({ min: 0, max: 10 }), // applyCount
          async (userId, resumeCount, atsCount, matchCount, applyCount) => {
            // Arrange: Create subscription with usage
            const now = new Date();
            const startDate = new Date(
              now.getTime() - 15 * 24 * 60 * 60 * 1000,
            );

            const mockSubscription: Partial<UserSubscription> = {
              id: 1,
              user_id: userId,
              subscription_id: 1,
              start_date: startDate,
              end_date: new Date(now.getTime() + 15 * 24 * 60 * 60 * 1000),
              status: SubscriptionStatus.ACTIVE,
              subscription: {
                id: 1,
                name: 'Test Plan',
                price: 10,
                duration_days: 30,
              } as Subscription,
            };

            const mockConfig: Partial<SubscriptionConfiguration> = {
              subscription_id: 1,
              max_resumes_per_month: 10,
              max_cover_letters_per_month: 10,
              max_ats_runs_per_month: 10,
              max_job_matches_per_month: 10,
              max_job_applies_per_month: 10,
            };

            jest
              .spyOn(userSubscriptionRepo, 'findOne')
              .mockResolvedValue(mockSubscription as UserSubscription);
            jest
              .spyOn(configRepo, 'findOne')
              .mockResolvedValue(mockConfig as SubscriptionConfiguration);
            jest
              .spyOn(resumeRepo, 'count')
              .mockResolvedValueOnce(resumeCount) // For resumes
              .mockResolvedValueOnce(atsCount); // For ATS runs
            jest.spyOn(coverLetterRepo, 'count').mockResolvedValue(0);
            jest.spyOn(jobMatchRepo, 'count').mockResolvedValue(matchCount);
            jest.spyOn(jobRepo, 'count').mockResolvedValue(applyCount);

            // Act: Get usage stats
            const result = await service.getUsageStats(userId);

            // Assert: All counts should match
            expect(result).not.toBeNull();
            expect(result?.resumes.current).toBe(resumeCount);
            expect(result?.atsRuns.current).toBe(atsCount);
            expect(result?.jobMatches.current).toBe(matchCount);
            expect(result?.jobApplies.current).toBe(applyCount);
          },
        ),
        { numRuns: 50 },
      );
    });
  });
});
