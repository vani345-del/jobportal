import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Subscription } from '../users/entities/subscription.entity';
import { UserSubscription, SubscriptionStatus } from '../users/entities/user-subscription.entity';
import { ConfigKey } from '../config/entities/config-key.entity';
import { SubscriptionConfiguration } from '../users/entities/subscription-configuration.entity';
import { Resume } from '../profile/entities/resume.entity';
import { AtsRun } from '../profile/entities/ats-run.entity';
import { CoverLetter } from '../cover-letters/entities/cover-letter.entity';
import { JobMatchResult } from '../job-match/entities/job-match-result.entity';
import { Job } from '../my-jobs/entities/job.entity';
import { Referral, ReferralStatus } from '../users/entities/referral.entity';
import { User } from '../users/entities/user.entity';
import { Transaction, TransactionType } from '../billing/entities/transaction.entity';
import { Between, MoreThanOrEqual } from 'typeorm';
import { PaymentGatewayFactory } from './payment-gateway.factory';
import { CommissionService } from '../referrals/commission/commission.service';
import { EmailNotificationService } from '../email/email-notification.service';
import { EmailCustomTags } from '../email/email-custom-tags';

@Injectable()
export class SubscriptionsService {
    constructor(
        @InjectRepository(Subscription)
        private subscriptionRepo: Repository<Subscription>,
        @InjectRepository(UserSubscription)
        private userSubscriptionRepo: Repository<UserSubscription>,
        @InjectRepository(ConfigKey)
        private configKeyRepo: Repository<ConfigKey>,
        @InjectRepository(SubscriptionConfiguration)
        private configRepo: Repository<SubscriptionConfiguration>,
        @InjectRepository(Resume)
        private resumeRepo: Repository<Resume>,
        @InjectRepository(AtsRun)
        private atsRunRepo: Repository<AtsRun>,
        @InjectRepository(Referral)
        private referralRepo: Repository<Referral>,
        @InjectRepository(CoverLetter)
        private coverLetterRepo: Repository<CoverLetter>,
        @InjectRepository(JobMatchResult)
        private jobMatchRepo: Repository<JobMatchResult>,
        @InjectRepository(Job)
        private jobRepo: Repository<Job>,
        @InjectRepository(Transaction)
        private transactionRepo: Repository<Transaction>,
        private paymentGatewayFactory: PaymentGatewayFactory,
        private commissionService: CommissionService,
        private readonly emailNotificationService: EmailNotificationService,
    ) { }

    async getPlans() {
        return this.subscriptionRepo.find({ relations: ['configurations'] });
    }

    async getActiveSubscription(userId: number): Promise<UserSubscription | null> {
        // Find latest active subscription (paid or free)
        let activeSub = await this.userSubscriptionRepo.findOne({
            where: { user_id: userId, status: SubscriptionStatus.ACTIVE },
            relations: ['subscription'],
            order: { start_date: 'DESC' }
        });

        if (activeSub && activeSub.end_date && new Date() > new Date(activeSub.end_date)) {
            // Auto-expire if end_date is reached
            activeSub.status = SubscriptionStatus.EXPIRED;
            await this.userSubscriptionRepo.save(activeSub);
            activeSub = null;
        }

        if (!activeSub) {
            // No active subscription found
            console.log(`[Subscriptions] No active subscription found for user ${userId}`);
            return null;
        }

        return activeSub;
    }

    async canPerformAction(userId: number, action: 'resume' | 'cover_letter' | 'ats' | 'match' | 'apply'): Promise<{ allowed: boolean; message?: string }> {
        const activeSub = await this.getActiveSubscription(userId);
        if (!activeSub) return { allowed: false, message: 'No active subscription found. Please upgrade your plan.' };

        // Check if subscription has expired
        if (activeSub.end_date && new Date() > new Date(activeSub.end_date)) {
            return { allowed: false, message: 'Your subscription has expired. Please upgrade your plan.' };
        }

        const config = await this.configRepo.findOne({
            where: { subscription_id: activeSub.subscription_id },
            relations: ['subscription']
        });

        if (!config) return { allowed: true }; // If no config, allow by default (safety fallback)

        // Count usage from subscription start_date (not rolling window)
        // This ensures limits are tied to the actual subscription period
        const subscriptionStartDate = new Date(activeSub.start_date);

        let monthlyCount = 0;
        let maxMonthly = 0;

        switch (action) {
            case 'resume':
                // Only count completed resumes that are NOT manually uploaded (is_manual !== true)
                // This includes user-created resumes and AI-generated resumes
                monthlyCount = await this.resumeRepo.count({ 
                    where: { 
                        user_id: userId, 
                        created_on: MoreThanOrEqual(subscriptionStartDate),
                        is_manual: false,
                        status: 'completed'
                    } 
                });
                maxMonthly = config.max_resumes_per_month;
                break;
            case 'cover_letter':
                // Enhanced logging for subscription timing debugging
                console.log(`[Subscriptions] Cover Letter Limit Check - User: ${userId}`);
                console.log(`[Subscriptions]   Subscription Start Date: ${subscriptionStartDate.toISOString()}`);
                console.log(`[Subscriptions]   Subscription ID: ${activeSub.subscription_id}, Plan: ${activeSub.subscription.name}`);
                
                // PRODUCTION FIX: Use raw SQL with explicit UTC timezone handling
                // This ensures consistent timezone comparison regardless of database/app timezone settings
                const coverLetterQuery = `
                    SELECT cl.id, cl.created_on, cl.user_id
                    FROM cp.cover_letters cl
                    WHERE cl.user_id = $1 
                    AND cl.created_on AT TIME ZONE 'UTC' >= $2 AT TIME ZONE 'UTC'
                    ORDER BY cl.created_on ASC
                `;
                
                const coverLetterResults = await this.coverLetterRepo.query(coverLetterQuery, [
                    userId,
                    subscriptionStartDate.toISOString()
                ]);
                
                monthlyCount = coverLetterResults.length;
                maxMonthly = config.max_cover_letters_per_month;
                
                console.log(`[Subscriptions]   DEBUG: Found ${coverLetterResults.length} total cover letters for user ${userId}`);
                
                // Enhanced debugging: Show all cover letters with their timestamps
                if (coverLetterResults.length > 0) {
                    coverLetterResults.forEach((cl: any, index: number) => {
                        const createdDate = new Date(cl.created_on);
                        console.log(`[Subscriptions]   Cover Letter ${index + 1}: ID=${cl.id}, Created=${createdDate.toISOString()}, UserId=${cl.user_id}`);
                    });
                } else {
                    console.log(`[Subscriptions]   No cover letters found after subscription start`);
                }
                
                // Additional debugging: Check for timing issues by querying all cover letters
                const allCoverLettersQuery = `
                    SELECT cl.id, cl.created_on, cl.user_id
                    FROM cp.cover_letters cl
                    WHERE cl.user_id = $1 
                    ORDER BY cl.created_on ASC
                `;
                
                const allCoverLetters = await this.coverLetterRepo.query(allCoverLettersQuery, [userId]);
                
                if (allCoverLetters.length > 0) {
                    console.log(`[Subscriptions]   DEBUG: Query with startDate filter returned ${coverLetterResults.length} results`);
                    console.log(`[Subscriptions]   DEBUG: Subscription start date: ${subscriptionStartDate.toISOString()}`);
                    console.log(`[Subscriptions]   DEBUG: Subscription start date type: ${typeof subscriptionStartDate}`);
                    
                    // Check for cover letters created before subscription start (indicates timing bug)
                    const beforeSubscription = allCoverLetters.filter((cl: any) => 
                        new Date(cl.created_on) < subscriptionStartDate
                    );
                    
                    if (beforeSubscription.length > 0) {
                        console.warn(`[Subscriptions]   WARNING: ${beforeSubscription.length} cover letters created BEFORE subscription start!`);
                        console.warn(`[Subscriptions]   This indicates a subscription timing bug.`);
                        beforeSubscription.forEach((cl: any, index: number) => {
                            const createdDate = new Date(cl.created_on);
                            console.warn(`[Subscriptions]   Before Sub ${index + 1}: ID=${cl.id}, Created=${createdDate.toISOString()}`);
                        });
                    }
                }
                
                console.log(`[Subscriptions]   Cover Letters Found: ${monthlyCount}/${maxMonthly}`);
                break;
            case 'ats':
                // Enhanced logging for subscription timing debugging
                console.log(`[Subscriptions] ATS Run Limit Check - User: ${userId}`);
                console.log(`[Subscriptions]   Subscription Start Date: ${subscriptionStartDate.toISOString()}`);
                console.log(`[Subscriptions]   Subscription ID: ${activeSub.subscription_id}, Plan: ${activeSub.subscription.name}`);
                
                // PRODUCTION FIX: Use raw SQL with explicit UTC timezone handling
                // This ensures consistent timezone comparison regardless of database/app timezone settings
                const atsRunQuery = `
                    SELECT ar.id, ar.created_on, ar.user_id
                    FROM cp.ats_runs ar
                    WHERE ar.user_id = $1 
                    AND ar.created_on AT TIME ZONE 'UTC' >= $2 AT TIME ZONE 'UTC'
                    ORDER BY ar.created_on ASC
                `;
                
                const atsRunResults = await this.atsRunRepo.query(atsRunQuery, [
                    userId,
                    subscriptionStartDate.toISOString()
                ]);
                
                monthlyCount = atsRunResults.length;
                maxMonthly = config.max_ats_runs_per_month;
                
                console.log(`[Subscriptions]   DEBUG: Found ${atsRunResults.length} total ATS runs for user ${userId}`);
                
                // Enhanced debugging: Show all ATS runs with their timestamps
                if (atsRunResults.length > 0) {
                    atsRunResults.forEach((ar: any, index: number) => {
                        const createdDate = new Date(ar.created_on);
                        console.log(`[Subscriptions]   ATS Run ${index + 1}: ID=${ar.id}, Created=${createdDate.toISOString()}, UserId=${ar.user_id}`);
                    });
                } else {
                    console.log(`[Subscriptions]   No ATS runs found after subscription start`);
                }
                
                // Additional debugging: Check for timing issues by querying all ATS runs
                const allAtsRunsQuery = `
                    SELECT ar.id, ar.created_on, ar.user_id
                    FROM cp.ats_runs ar
                    WHERE ar.user_id = $1 
                    ORDER BY ar.created_on ASC
                `;
                
                const allAtsRuns = await this.atsRunRepo.query(allAtsRunsQuery, [userId]);
                
                if (allAtsRuns.length > 0) {
                    console.log(`[Subscriptions]   DEBUG: Query with startDate filter returned ${atsRunResults.length} results`);
                    console.log(`[Subscriptions]   DEBUG: Subscription start date: ${subscriptionStartDate.toISOString()}`);
                    console.log(`[Subscriptions]   DEBUG: Subscription start date type: ${typeof subscriptionStartDate}`);
                    
                    // Check for ATS runs created before subscription start (indicates timing bug)
                    const beforeSubscription = allAtsRuns.filter((ar: any) => 
                        new Date(ar.created_on) < subscriptionStartDate
                    );
                    
                    if (beforeSubscription.length > 0) {
                        console.warn(`[Subscriptions]   WARNING: ${beforeSubscription.length} ATS runs created BEFORE subscription start!`);
                        console.warn(`[Subscriptions]   This indicates a subscription timing bug.`);
                        beforeSubscription.forEach((ar: any, index: number) => {
                            const createdDate = new Date(ar.created_on);
                            console.warn(`[Subscriptions]   Before Sub ${index + 1}: ID=${ar.id}, Created=${createdDate.toISOString()}`);
                        });
                    }
                }
                
                console.log(`[Subscriptions]   ATS Runs Found: ${monthlyCount}/${maxMonthly}`);
                break;
            case 'match':
                monthlyCount = await this.jobMatchRepo.count({ 
                    where: { 
                        userId: userId, 
                        createdOn: MoreThanOrEqual(subscriptionStartDate) 
                    } 
                });
                maxMonthly = config.max_job_matches_per_month;
                break;
            case 'apply':
                monthlyCount = await this.jobRepo.count({ 
                    where: { 
                        userId: userId, 
                        createdOn: MoreThanOrEqual(subscriptionStartDate) 
                    } 
                });
                maxMonthly = config.max_job_applies_per_month;
                break;
        }

        // Check monthly limit for current subscription period
        // Only prevent when EXCEEDED (>) the limit, not when reached (>=)
        if (maxMonthly > 0 && monthlyCount > maxMonthly) {
            return { 
                allowed: false, 
                message: `Monthly limit of ${maxMonthly} exceeded for ${action}. Please upgrade your plan.` 
            };
        }

        return { allowed: true };
    }

    async getUsageStats(userId: number) {
        const activeSub = await this.getActiveSubscription(userId);
        if (!activeSub) return null;

        const config = await this.configRepo.findOne({
            where: { subscription_id: activeSub.subscription_id },
            relations: ['subscription']
        });

        if (!config) return null;

        // Count usage from subscription start_date (not rolling window)
        const subscriptionStartDate = new Date(activeSub.start_date);

        // Only count completed resumes that are NOT manually uploaded (is_manual !== true)
        const resumeCount = await this.resumeRepo.count({ 
            where: { 
                user_id: userId, 
                created_on: MoreThanOrEqual(subscriptionStartDate),
                is_manual: false,
                status: 'completed'
            } 
        });
        const coverLetterCount = await this.coverLetterRepo.count({ 
            where: { 
                userId: userId as any, 
                createdOn: MoreThanOrEqual(subscriptionStartDate) 
            } 
        });
        
        // PRODUCTION FIX: Count ATS runs using raw SQL with explicit UTC timezone handling
        // This ensures consistent timezone comparison regardless of database/app timezone settings
        const atsRunQuery = `
            SELECT ar.id, ar.created_on, ar.user_id
            FROM cp.ats_runs ar
            WHERE ar.user_id = $1 
            AND ar.created_on AT TIME ZONE 'UTC' >= $2 AT TIME ZONE 'UTC'
            ORDER BY ar.created_on ASC
        `;
        
        const atsRunResults = await this.atsRunRepo.query(atsRunQuery, [
            userId,
            subscriptionStartDate.toISOString()
        ]);
        
        const atsCount = atsRunResults.length;
        
        console.log(`[Subscriptions] getUsageStats - ATS Runs: ${atsCount} for user ${userId} since ${subscriptionStartDate.toISOString()}`);
        
        const matchCount = await this.jobMatchRepo.count({ 
            where: { 
                userId: userId as any, 
                createdOn: MoreThanOrEqual(subscriptionStartDate) 
            } 
        });
        const applyCount = await this.jobRepo.count({ 
            where: { 
                userId: userId as any, 
                createdOn: MoreThanOrEqual(subscriptionStartDate) 
            } 
        });

        return {
            resumes: { current: resumeCount, max: config.max_resumes_per_month },
            coverLetters: { current: coverLetterCount, max: config.max_cover_letters_per_month },
            atsRuns: { current: atsCount, max: config.max_ats_runs_per_month },
            jobMatches: { current: matchCount, max: config.max_job_matches_per_month },
            jobApplies: { current: applyCount, max: config.max_job_applies_per_month },
            planName: activeSub.subscription.name,
            planDurationDays: activeSub.subscription.duration_days,
            startDate: activeSub.start_date,
            endDate: activeSub.end_date
        };
    }

    private calculateUpgradePrice(currentSub: UserSubscription, newPlan: Subscription): number {
        if (!currentSub || currentSub.subscription.name === 'free') {
            return Number(newPlan.price);
        }

        const now = new Date();
        const startDate = new Date(currentSub.start_date);
        const diffInMs = now.getTime() - startDate.getTime();
        const diffInDays = Math.max(0, Math.floor(diffInMs / (1000 * 60 * 60 * 24)));

        // Use the current plan's duration_days instead of hardcoded 30
        const planDurationDays = currentSub.subscription.duration_days || 30;
        
        // Consumed_Price = (Current_Date - Plan_Start_Date) * (Current_Plan_Price / Plan_Duration_Days)
        const dailyRate = Number(currentSub.subscription.price) / planDurationDays;
        const consumedPrice = diffInDays * dailyRate;

        // Remaining_Amount = Current_Plan_Price - Consumed_Price
        const remainingAmount = Number(currentSub.subscription.price) - consumedPrice;

        // Need_To_Pay = New_Plan_Price - Remaining_Amount
        let needToPay = Number(newPlan.price) - remainingAmount;

        return Math.max(0, Number(needToPay.toFixed(2)));
    }

    async createOrder(userId: number, planId: number, origin?: string) {
        console.log(`[SubscriptionsService] Starting createOrder for user ${userId}, plan ${planId}`);
        const plan = await this.subscriptionRepo.findOne({ where: { id: planId } });
        if (!plan) {
            console.error(`[SubscriptionsService] Plan ${planId} not found`);
            throw new NotFoundException('Plan not found');
        }

        const user = await this.userSubscriptionRepo.manager.findOne(User, {
            where: { id: userId },
            select: ['id', 'email'],
        });

        const currentSub = await this.getActiveSubscription(userId);
        let amountToPay = Number(plan.price);

        if (currentSub) {
            console.log(`[SubscriptionsService] Active subscription found: ${currentSub.subscription.name} (ID: ${currentSub.subscription_id})`);
            // Restriction: Re-subscribing same plan
            if (currentSub.subscription_id === planId) {
                throw new BadRequestException('Your current plan is still active.');
            }

            // Restriction: Upgrade only (if active plan is not free)
            if (currentSub.subscription.name !== 'free' && Number(plan.price) <= Number(currentSub.subscription.price)) {
                console.warn(`[SubscriptionsService] Downgrade attempt: ${currentSub.subscription.price} -> ${plan.price}`);
                throw new BadRequestException('Downgrades are not allowed until the current plan expires.');
            }

            // Calculate Upgrade Price
            amountToPay = this.calculateUpgradePrice(currentSub, plan);
        }

        console.log(`[SubscriptionsService] Amount to pay: ${amountToPay} for plan ${plan.name} (${planId})`);

        try {
            const provider = await this.paymentGatewayFactory.getActiveProvider();
            const result = await provider.createCheckoutSession(
                amountToPay,
                'USD',
                planId,
                origin || '',
                user?.email || undefined,
            );

            console.log(`[SubscriptionsService] ${provider.getProviderName()} order created: ${result.orderId}, Redirect URL: ${result.redirectUrl}`);

            return {
                provider: provider.getProviderName(),
                orderId: result.orderId,
                redirectUrl: result.redirectUrl,
                amount: amountToPay,
                currency: 'USD',
            };
        } catch (error: any) {
            console.error('Payment Order Error:', error);
            throw new BadRequestException(error.message || 'Could not create payment order');
        }
    }

    async verifyPayment(userId: number, planId: number, paymentDetails: any) {
        const plan = await this.subscriptionRepo.findOne({ where: { id: planId } });
        if (!plan) throw new NotFoundException('Plan not found');

        // Detect provider from paymentDetails keys
        let detectedProvider: string;
        if (paymentDetails.sessionId) {
            detectedProvider = 'stripe';
        } else if (paymentDetails.orderID) {
            detectedProvider = 'paypal';
        } else if (paymentDetails.razorpay_payment_id) {
            detectedProvider = 'razorpay';
        } else {
            throw new BadRequestException('Cannot detect payment provider from payment details');
        }

        console.log(`[Subscriptions] Detected provider: ${detectedProvider} for user ${userId}`);

        const provider = this.paymentGatewayFactory.getProviderByName(detectedProvider);
        const verificationResult = await provider.verifyPayment(paymentDetails);

        const capturedAmount = verificationResult.capturedAmount;
        const invoiceUrl = verificationResult.invoiceUrl;
        const paymentId = verificationResult.paymentId;

        const txResult = await this.userSubscriptionRepo.manager.transaction(async (transactionalManager) => {
            let pendingCommission: { referralId: number; amount: number; paymentId: string; subscriptionId: number } | null = null;
            // DUPLICATE PREVENTION: Check if this payment has already been processed
            const existingTransaction = await transactionalManager.findOne(Transaction, {
                where: { payment_id: paymentId }
            });

            if (existingTransaction) {
                console.log(`[Subscriptions] Payment ${paymentId} already processed - returning existing subscription`);
                const existingSub = await transactionalManager.findOne(UserSubscription, {
                    where: { transaction_id: paymentId, user_id: userId },
                    relations: ['subscription']
                });
                if (existingSub) {
                    return {
                        response: {
                            ...existingSub,
                            planName: existingSub.subscription.name,
                            amount: existingSub.paid_amount
                        },
                        pendingCommission,
                    };
                }

                // Safety fallback for partially-processed payments: do not create duplicate transactions.
                const activeSub = await transactionalManager.findOne(UserSubscription, {
                    where: { user_id: userId, status: SubscriptionStatus.ACTIVE },
                    relations: ['subscription'],
                    order: { start_date: 'DESC' },
                });

                if (activeSub) {
                    return {
                        response: {
                            ...activeSub,
                            planName: activeSub.subscription.name,
                            amount: activeSub.paid_amount,
                        },
                        pendingCommission,
                    };
                }

                throw new BadRequestException('Payment already processed but subscription record not found. Please contact support.');
            }

            const currentSub = await transactionalManager.findOne(UserSubscription, {
                where: { user_id: userId, status: SubscriptionStatus.ACTIVE },
                relations: ['subscription'],
                order: { start_date: 'DESC' }
            });

            // Deactivate current plan if it's an upgrade
            if (currentSub) {
                console.log(`[Subscriptions] Deactivating current plan: ${currentSub.subscription.name} in transaction`);
                currentSub.status = SubscriptionStatus.EXPIRED;
                await transactionalManager.save(UserSubscription, currentSub);
            }

            // Look up referrer information for paid subscription
            let referrerId: string | null = null;
            let referralAmount: number | null = null;

            // Check if this user was referred (look for existing referral record)
            const existingReferral = await transactionalManager.findOne(Referral, {
                where: { referred_user_id: userId }
            });

            if (existingReferral) {
                const referrer = await transactionalManager.findOne(User, {
                    where: { id: existingReferral.referrer_id }
                });
                if (referrer) {
                    referrerId = referrer.id.toString();
                    let commissionPercentage = Number(referrer.commission_percentage ?? 0);
                    if (!Number.isFinite(commissionPercentage) || commissionPercentage <= 0) {
                        commissionPercentage = 10;
                        await transactionalManager
                            .createQueryBuilder()
                            .update(User)
                            .set({ commission_percentage: commissionPercentage as any })
                            .where('id = :id', { id: referrer.id })
                            .andWhere('(commission_percentage IS NULL OR commission_percentage <= 0)')
                            .execute();
                        console.warn(`[Subscriptions] Referrer ${referrer.id} had invalid commission_percentage; reset to default ${commissionPercentage}%`);
                    }
                    referralAmount = (capturedAmount * commissionPercentage) / 100;
                    console.log(`[Subscriptions] User ${userId} was referred by ${referrerId}, commission: ${commissionPercentage}%, amount: ${referralAmount}`);
                }
            }

            // Production DB may still have invoice_url capped at varchar(100).
            // Avoid hard-failing payment insertion on oversized provider receipt URLs.
            const candidateInvoiceUrl = invoiceUrl || paymentDetails.invoiceUrl || null;
            const safeInvoiceUrl = candidateInvoiceUrl && candidateInvoiceUrl.length > 100
                ? null
                : candidateInvoiceUrl;

            if (candidateInvoiceUrl && !safeInvoiceUrl) {
                console.warn('[Subscriptions] invoice_url exceeded legacy DB length; storing NULL to avoid payment failure.');
            }

            const newSub = transactionalManager.create(UserSubscription, {
                user_id: userId,
                subscription_id: plan.id,
                // start_date will be set automatically by database default (CURRENT_TIMESTAMP)
                // This ensures perfect sync with cover letter/resume timestamps
                end_date: new Date(Date.now() + plan.duration_days * 24 * 60 * 60 * 1000),
                status: SubscriptionStatus.ACTIVE,
                invoice_url: safeInvoiceUrl,
                paid_amount: capturedAmount,
                transaction_id: paymentId || null,
                referrer_id: referrerId,
                referral_amount: referralAmount,
            } as any);

            console.log(`[Subscriptions] Activating new subscription: ${plan.name} with invoice_url: ${invoiceUrl || paymentDetails.invoiceUrl || 'NULL'}, referrer_id: ${referrerId}, referral_amount: ${referralAmount}`);
            const result = await transactionalManager.save(UserSubscription, newSub);
            console.log(`[Subscriptions] Subscription saved with ID: ${result.id}, start_date: ${result.start_date.toISOString()}, invoice_url: ${result.invoice_url}`);

            // Create transaction record for the payment (USER pays subscription)
            const existingUserDebitTxn = await transactionalManager.findOne(Transaction, {
                where: {
                    payment_id: paymentId,
                    user_id: userId,
                    transaction_type: TransactionType.DEBIT,
                },
            });

            if (!existingUserDebitTxn) {
                const userTransaction = transactionalManager.create(Transaction, {
                    user_id: userId,
                    payment_id: paymentId || undefined,
                    transaction_type: TransactionType.DEBIT,
                    service_type: 'subscription',
                    payment_mode: detectedProvider,
                    payment_amount: capturedAmount,
                    currency: 'USD',
                    time_zone: 'UTC',
                });
                await transactionalManager.save(Transaction, userTransaction);
                console.log(`[Subscriptions] Created USER DEBIT transaction for payment ${paymentId}`);
            } else {
                console.log(`[Subscriptions] USER DEBIT transaction already exists for payment ${paymentId}, skipping duplicate`);
            }

            // Create Admin CREDIT transaction (admin receives the payment)
            // Find admin user by role_id = 3
            const adminUser = await transactionalManager.findOne(User, {
                where: { role_id: 3 }
            });

            if (adminUser) {
                const existingAdminCreditTxn = await transactionalManager.findOne(Transaction, {
                    where: {
                        payment_id: paymentId,
                        user_id: adminUser.id,
                        transaction_type: TransactionType.CREDIT,
                    },
                });

                if (!existingAdminCreditTxn) {
                    const adminTransaction = transactionalManager.create(Transaction, {
                        user_id: adminUser.id,
                        payment_id: paymentId || undefined,
                        transaction_type: TransactionType.CREDIT,
                        service_type: 'subscription',
                        payment_mode: detectedProvider,
                        payment_amount: capturedAmount,
                        currency: 'USD',
                        time_zone: 'UTC',
                    });
                    await transactionalManager.save(Transaction, adminTransaction);
                    console.log(`[Subscriptions] Created ADMIN CREDIT transaction for user ${adminUser.id} (payment ${paymentId})`);
                } else {
                    console.log(`[Subscriptions] ADMIN CREDIT transaction already exists for payment ${paymentId}, skipping duplicate`);
                }
            } else {
                console.error(`[Subscriptions] CRITICAL: No admin user found with role_id=3 - Admin CREDIT transaction NOT created`);
            }
            // Pull referral regardless of status so we can keep subscription_id linkage up to date.
            const anyReferral = await transactionalManager.findOne(Referral, {
                where: { referred_user_id: userId },
            });

            if (anyReferral) {
                if (anyReferral.status === ReferralStatus.TRIAL) {
                    // Run commission after transaction commit so payment callback returns quickly.
                    pendingCommission = {
                        referralId: anyReferral.id,
                        amount: capturedAmount,
                        paymentId,
                        subscriptionId: plan.id,
                    };
                } else {
                    // Preserve first paid subscription linkage for referral records.
                    // Do not overwrite on later upgrades; only backfill missing values.
                    if (!anyReferral.subscription_id) {
                        anyReferral.subscription_id = plan.id;
                        await transactionalManager.save(Referral, anyReferral);
                        console.log(`[Subscriptions] Backfilled referral ${anyReferral.id} with subscription_id=${plan.id}`);
                    }
                    console.log(`[Subscriptions] Referral ${anyReferral.id} already in status=${anyReferral.status}; skipping duplicate commission`);
                }
            } else {
                console.log(`[Subscriptions] No referral record found for subscribed user ${userId}`);
            }

            return {
                response: {
                    ...result,
                    planName: plan.name,
                    amount: capturedAmount
                },
                pendingCommission,
            };
        });

        if (txResult.pendingCommission) {
            const { referralId, amount, paymentId: commissionPaymentId, subscriptionId } = txResult.pendingCommission;
            console.log(`[Subscriptions] Processing deferred commission for referral ${referralId}`);
            void this.commissionService
                .calculateCommission(referralId, amount, commissionPaymentId, subscriptionId)
                .then((commissionSuccess) => {
                    if (commissionSuccess) {
                        console.log(`[Subscriptions] Deferred commission calculated successfully for referral ${referralId}`);
                    } else {
                        console.error(`[Subscriptions] Deferred commission calculation returned false for referral ${referralId}`);
                    }
                })
                .catch((error) => {
                    console.error(`[Subscriptions] Deferred commission calculation failed for referral ${referralId}:`, error);
                });
        }

        try {
            await this.emailNotificationService.sendToUserByTag({
                userId,
                customTag: EmailCustomTags.STUDENT_PLAN_PURCHASED,
                role: 'STUDENT',
                variables: {
                    plan_name: plan.name,
                    amount: txResult.response?.amount || capturedAmount,
                },
                eventName: 'subscription_plan_purchased',
                entityId: `${txResult.response?.id || plan.id}`,
                featureFlagKey: 'EMAIL_FEATURE_SUBSCRIPTIONS_ENABLED',
            });

            await this.emailNotificationService.sendToAdminsByTag({
                customTag: EmailCustomTags.ADMIN_NEW_USER_REGISTERED,
                role: 'ADMIN',
                variables: {
                    plan_name: plan.name,
                    purchaser_user_id: userId,
                    amount: txResult.response?.amount || capturedAmount,
                },
                eventName: 'subscription_plan_purchased',
                entityId: `${txResult.response?.id || plan.id}`,
                featureFlagKey: 'EMAIL_FEATURE_SUBSCRIPTIONS_ENABLED',
            });
        } catch (error) {
            console.warn(
                `[Subscriptions] Failed to enqueue subscription emails for user ${userId}: ${
                    (error as any)?.message || error
                }`,
            );
        }

        return txResult.response;
    }

    /**
     * AUTO-ASSIGN FREE PLAN TO NEW USERS
     * Called during user creation in UsersService.findOrCreateByClerkId()
     * Always assigns subscription_id = 1 (Free plan)
     */
    async assignTrialSubscription(userId: number): Promise<UserSubscription> {
        // Get Free plan (subscription_id = 1)
        const freePlan = await this.subscriptionRepo.findOne({
            where: { id: 1 } // Always use Free plan (subscription_id = 1)
        });

        if (!freePlan) {
            console.error('[Subscriptions] CRITICAL: Free plan (id=1) not found in database!');
            throw new NotFoundException('Free plan (id=1) not found. Please ensure subscription_id=1 exists in md.subscriptions table.');
        }

        const user = await this.userSubscriptionRepo.manager.findOne(User, { where: { id: userId } });
        if (!user) {
            throw new NotFoundException('User not found');
        }

        // Remove any existing subscriptions to replace with free plan
        const existingSubs = await this.userSubscriptionRepo.find({ where: { user_id: userId } });
        if (existingSubs.length > 0) {
            await this.userSubscriptionRepo.remove(existingSubs);
        }

        // Let database set start_date automatically using CURRENT_TIMESTAMP
        // This ensures perfect sync with cover letter created_on timestamps
        const freeEndDate = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000); // 365 days (permanent until upgrade)

        const userSubscription = this.userSubscriptionRepo.create({
            user: user,
            subscription: freePlan,
            // start_date will be set automatically by database default
            end_date: freeEndDate,
            status: SubscriptionStatus.ACTIVE,
            trial_active: false, // Free plan is not a trial
            trial_end_date: null,
        });

        const saved = await this.userSubscriptionRepo.save(userSubscription);
        console.log(`[Subscriptions] Free plan (id=${freePlan.id}) assigned to user ${userId}, start: ${saved.start_date.toISOString()}, expires: ${freeEndDate.toISOString()}`);
        return saved;
    }

    /**
     * GET TRIAL STATUS AND REMAINING DAYS
     */
    async getTrialStatus(userId: number): Promise<{
        isTrialActive: boolean;
        daysRemaining: number;
        trialEndDate: Date | null;
        message: string;
    }> {
        const activeSub = await this.getActiveSubscription(userId);

        if (!activeSub) {
            return {
                isTrialActive: false,
                daysRemaining: 0,
                trialEndDate: null,
                message: 'No active subscription',
            };
        }

        if (!activeSub.trial_active || !activeSub.trial_end_date) {
            return {
                isTrialActive: false,
                daysRemaining: 0,
                trialEndDate: null,
                message: `You are on the ${activeSub.subscription.name} plan (paid)`,
            };
        }

        const now = new Date();
        const trialEndDate = new Date(activeSub.trial_end_date);
        const diffInMs = trialEndDate.getTime() - now.getTime();
        const daysRemaining = Math.ceil(diffInMs / (1000 * 60 * 60 * 24));

        if (daysRemaining <= 0) {
            // Trial has expired
            return {
                isTrialActive: false,
                daysRemaining: 0,
                trialEndDate: trialEndDate,
                message: `Your 15-day trial has expired on ${trialEndDate.toDateString()}`,
            };
        }

        return {
            isTrialActive: true,
            daysRemaining: Math.max(0, daysRemaining),
            trialEndDate: trialEndDate,
            message: `Your trial expires in ${daysRemaining} day(s) on ${trialEndDate.toDateString()}`,
        };
    }

    /**
     * CHECK IF TRIAL IS EXPIRING SOON (for warning banners)
     */
    async isTrialExpiringWarning(userId: number): Promise<boolean> {
        const trialStatus = await this.getTrialStatus(userId);
        return trialStatus.isTrialActive && trialStatus.daysRemaining <= 3;
    }

    /**
     * ENFORCE TRIAL RESTRICTIONS
     * Block premium features if trial has expired
     */
    async enforceTrialRestrictions(userId: number): Promise<{ allowed: boolean; message?: string }> {
        const activeSub = await this.getActiveSubscription(userId);

        if (!activeSub) {
            return { allowed: false, message: 'No active subscription found. Please upgrade to continue.' };
        }

        const now = new Date();
        if (activeSub.trial_active && activeSub.trial_end_date && now > new Date(activeSub.trial_end_date)) {
            // Trial has expired - mark as expired
            activeSub.status = SubscriptionStatus.EXPIRED;
            activeSub.trial_active = false;
            await this.userSubscriptionRepo.save(activeSub);

            return {
                allowed: false,
                message: `Your 15-day trial has expired. Please upgrade to continue using premium features.`,
            };
        }

        return { allowed: true };
    }

    /**
     * EXTEND TRIAL BY N DAYS (for promotions/referrals)
     */
    async extendTrial(userId: number, additionalDays: number): Promise<UserSubscription> {
        const activeSub = await this.getActiveSubscription(userId);

        if (!activeSub || !activeSub.trial_active) {
            throw new BadRequestException('User does not have an active trial to extend');
        }

        const currentTrialEndDate = new Date(activeSub.trial_end_date || new Date());
        const newTrialEndDate = new Date(currentTrialEndDate.getTime() + additionalDays * 24 * 60 * 60 * 1000);

        activeSub.trial_end_date = newTrialEndDate;
        activeSub.end_date = newTrialEndDate;

        const updated = await this.userSubscriptionRepo.save(activeSub);
        console.log(`[Subscriptions] Trial extended for user ${userId} by ${additionalDays} days, new end date: ${newTrialEndDate}`);
        return updated;
    }

    /**
     * CONVERT TRIAL TO PAID PLAN
     * Called when user upgrades from trial to paid plan
     */
    async convertTrialToPaid(userId: number, planId: number): Promise<UserSubscription> {
        const plan = await this.subscriptionRepo.findOne({ where: { id: planId } });
        if (!plan) {
            throw new NotFoundException('Plan not found');
        }

        const activeSub = await this.getActiveSubscription(userId);
        if (!activeSub) {
            throw new BadRequestException('No active subscription to convert');
        }

        const user = await this.userSubscriptionRepo.manager.findOne(User, { where: { id: userId } });
        if (!user) {
            throw new NotFoundException('User not found');
        }

        // Create new paid subscription
        const now = new Date();
        const paidEndDate = new Date(now.getTime() + plan.duration_days * 24 * 60 * 60 * 1000);

        const paidSubscription = this.userSubscriptionRepo.create({
            user: user,
            subscription: plan,
            start_date: now,
            end_date: paidEndDate,
            status: SubscriptionStatus.ACTIVE,
            trial_active: false,
            trial_end_date: null,
            paid_amount: plan.price,
        });

        // Deactivate old trial subscription
        activeSub.status = SubscriptionStatus.EXPIRED;
        await this.userSubscriptionRepo.save(activeSub);

        const saved = await this.userSubscriptionRepo.save(paidSubscription);
        console.log(`[Subscriptions] Trial converted to paid ${plan.name} plan for user ${userId}`);
        return saved;
    }

    /**
     * USAGE STATS WITH TRIAL INFO
     */
    async getUsageStatsWithTrial(userId: number) {
        const usageStats = await this.getUsageStats(userId);
        if (!usageStats) return null;

        const trialStatus = await this.getTrialStatus(userId);

        return {
            ...usageStats,
            trial: trialStatus,
        };
    }
}
