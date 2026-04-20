import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Subscription } from '../users/entities/subscription.entity';
import { UserSubscription, SubscriptionStatus } from '../users/entities/user-subscription.entity';
import { ConfigKey } from '../config/entities/config-key.entity';
import { SubscriptionConfiguration } from '../users/entities/subscription-configuration.entity';
import { Resume } from '../profile/entities/resume.entity';
import { CoverLetter } from '../cover-letters/entities/cover-letter.entity';
import { JobMatchResult } from '../job-match/entities/job-match-result.entity';
import { Job } from '../my-jobs/entities/job.entity';
import { Referral, ReferralStatus } from '../users/entities/referral.entity';
import { User } from '../users/entities/user.entity';
import { Transaction, TransactionType } from '../billing/entities/transaction.entity';
import { Between, MoreThanOrEqual } from 'typeorm';
import { PaymentGatewayFactory } from './payment-gateway.factory';
import { CommissionService } from '../referrals/commission/commission.service';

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
        if (!activeSub) return { allowed: false, message: 'No active subscription found.' };

        const config = await this.configRepo.findOne({
            where: { subscription_id: activeSub.subscription_id }
        });

        if (!config) return { allowed: true }; // If no config, allow by default (safety fallback)

        const now = new Date();
        const oneDayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);
        const oneWeekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
        const oneMonthAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

        let dailyCount = 0;
        let weeklyCount = 0;
        let monthlyCount = 0;

        let maxDaily = 0;
        let maxWeekly = 0;
        let maxMonthly = 0;

        switch (action) {
            case 'resume':
                dailyCount = await this.resumeRepo.count({ where: { user_id: userId, created_on: MoreThanOrEqual(oneDayAgo) } });
                weeklyCount = await this.resumeRepo.count({ where: { user_id: userId, created_on: MoreThanOrEqual(oneWeekAgo) } });
                monthlyCount = await this.resumeRepo.count({ where: { user_id: userId, created_on: MoreThanOrEqual(oneMonthAgo) } });
                maxDaily = config.max_resumes_per_day;
                maxWeekly = config.max_resumes_per_week;
                maxMonthly = config.max_resumes_per_month;
                break;
            case 'cover_letter':
                dailyCount = await this.coverLetterRepo.count({ where: { userId: userId as any, createdOn: MoreThanOrEqual(oneDayAgo) } });
                weeklyCount = await this.coverLetterRepo.count({ where: { userId: userId as any, createdOn: MoreThanOrEqual(oneWeekAgo) } });
                monthlyCount = await this.coverLetterRepo.count({ where: { userId: userId as any, createdOn: MoreThanOrEqual(oneMonthAgo) } });
                maxDaily = config.max_cover_letters_per_day;
                maxWeekly = config.max_cover_letters_per_week;
                maxMonthly = config.max_cover_letters_per_month;
                break;
            case 'ats':
                // For ATS, we check how many resumes were scanned
                dailyCount = await this.resumeRepo.count({ where: { user_id: userId, ats_last_scanned_on: MoreThanOrEqual(oneDayAgo) } });
                weeklyCount = await this.resumeRepo.count({ where: { user_id: userId, ats_last_scanned_on: MoreThanOrEqual(oneWeekAgo) } });
                monthlyCount = await this.resumeRepo.count({ where: { user_id: userId, ats_last_scanned_on: MoreThanOrEqual(oneMonthAgo) } });
                maxDaily = config.max_ats_runs_per_day;
                maxWeekly = config.max_ats_runs_per_week;
                maxMonthly = config.max_ats_runs_per_month;
                break;
            case 'match':
                dailyCount = await this.jobMatchRepo.count({ where: { userId: userId as any, createdOn: MoreThanOrEqual(oneDayAgo) } });
                weeklyCount = await this.jobMatchRepo.count({ where: { userId: userId as any, createdOn: MoreThanOrEqual(oneWeekAgo) } });
                monthlyCount = await this.jobMatchRepo.count({ where: { userId: userId as any, createdOn: MoreThanOrEqual(oneMonthAgo) } });
                maxDaily = config.max_job_matches_per_day;
                maxWeekly = config.max_job_matches_per_week;
                maxMonthly = config.max_job_matches_per_month;
                break;
            case 'apply':
                dailyCount = await this.jobRepo.count({ where: { userId: userId as any, createdOn: MoreThanOrEqual(oneDayAgo) } });
                weeklyCount = await this.jobRepo.count({ where: { userId: userId as any, createdOn: MoreThanOrEqual(oneWeekAgo) } });
                monthlyCount = await this.jobRepo.count({ where: { userId: userId as any, createdOn: MoreThanOrEqual(oneMonthAgo) } });
                maxDaily = config.max_job_applies_per_day;
                maxWeekly = config.max_job_applies_per_week;
                maxMonthly = config.max_job_applies_per_month;
                break;
        }

        if (maxDaily > 0 && dailyCount >= maxDaily) return { allowed: false, message: `Daily limit of ${maxDaily} reached for ${action}.` };
        if (maxWeekly > 0 && weeklyCount >= maxWeekly) return { allowed: false, message: `Weekly limit of ${maxWeekly} reached for ${action}.` };
        if (maxMonthly > 0 && monthlyCount >= maxMonthly) return { allowed: false, message: `Monthly limit of ${maxMonthly} reached for ${action}.` };

        return { allowed: true };
    }

    async getUsageStats(userId: number) {
        const activeSub = await this.getActiveSubscription(userId);
        if (!activeSub) return null;

        const config = await this.configRepo.findOne({
            where: { subscription_id: activeSub.subscription_id }
        });

        if (!config) return null;

        const now = new Date();
        const oneMonthAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

        const resumeCount = await this.resumeRepo.count({ where: { user_id: userId, created_on: MoreThanOrEqual(oneMonthAgo) } });
        const coverLetterCount = await this.coverLetterRepo.count({ where: { userId: userId as any, createdOn: MoreThanOrEqual(oneMonthAgo) } });
        const atsCount = await this.resumeRepo.count({ where: { user_id: userId, ats_last_scanned_on: MoreThanOrEqual(oneMonthAgo) } });
        const matchCount = await this.jobMatchRepo.count({ where: { userId: userId as any, createdOn: MoreThanOrEqual(oneMonthAgo) } });
        const applyCount = await this.jobRepo.count({ where: { userId: userId as any, createdOn: MoreThanOrEqual(oneMonthAgo) } });

        return {
            resumes: { current: resumeCount, max: config.max_resumes_per_month },
            coverLetters: { current: coverLetterCount, max: config.max_cover_letters_per_month },
            atsRuns: { current: atsCount, max: config.max_ats_runs_per_month },
            jobMatches: { current: matchCount, max: config.max_job_matches_per_month },
            jobApplies: { current: applyCount, max: config.max_job_applies_per_month },
            planName: activeSub.subscription.name,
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

        // Consumed_Price = (Current_Date - Plan_Start_Date) * (Current_Plan_Price / 30)
        const dailyRate = Number(currentSub.subscription.price) / 30;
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
                start_date: new Date(),
                // Paid plans last 30 days
                end_date: new Date(new Date().getTime() + plan.duration_days * 24 * 60 * 60 * 1000),
                status: SubscriptionStatus.ACTIVE,
                invoice_url: safeInvoiceUrl,
                paid_amount: capturedAmount,
                transaction_id: paymentId || null,
                referrer_id: referrerId,
                referral_amount: referralAmount,
            } as any);

            console.log(`[Subscriptions] Activating new subscription: ${plan.name} with invoice_url: ${invoiceUrl || paymentDetails.invoiceUrl || 'NULL'}, referrer_id: ${referrerId}, referral_amount: ${referralAmount}`);
            const result = await transactionalManager.save(UserSubscription, newSub);
            console.log(`[Subscriptions] Subscription saved with ID: ${result.id}, invoice_url: ${result.invoice_url}`);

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

        return txResult.response;
    }

    /**
     * AUTO-ASSIGN 15-DAY TRIAL TO NEW USERS
     * Called during user creation in UsersService.findOrCreateByClerkId()
     */
    async assignTrialSubscription(userId: number): Promise<UserSubscription> {
        // Get Basic plan for trial (assuming Basic plan has is_trial=true)
        const trialPlan = await this.subscriptionRepo.findOne({
            where: { name: 'basic', is_trial: true }
        });

        if (!trialPlan) {
            throw new NotFoundException('Trial plan (Basic) not found or not configured for trial');
        }

        const user = await this.userSubscriptionRepo.manager.findOne(User, { where: { id: userId } });
        if (!user) {
            throw new NotFoundException('User not found');
        }

        // Remove any existing subscriptions to replace with trial
        const existingSubs = await this.userSubscriptionRepo.find({ where: { user_id: userId } });
        if (existingSubs.length > 0) {
            await this.userSubscriptionRepo.remove(existingSubs);
        }

        const now = new Date();
        const trialEndDate = new Date(now.getTime() + 15 * 24 * 60 * 60 * 1000); // 15 days

        const userSubscription = this.userSubscriptionRepo.create({
            user: user,
            subscription: trialPlan,
            start_date: now,
            end_date: trialEndDate,
            status: SubscriptionStatus.ACTIVE,
            trial_active: true,
            trial_end_date: trialEndDate,
        });

        const saved = await this.userSubscriptionRepo.save(userSubscription);
        console.log(`[Subscriptions] 15-day trial assigned to user ${userId}, expires on ${trialEndDate}`);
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
