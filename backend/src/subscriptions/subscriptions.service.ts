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
import Razorpay from 'razorpay';
import * as crypto from 'crypto';

import { PaypalService } from './paypal.service';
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
        private paypalService: PaypalService,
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

        if (activeSub && activeSub.end_date && new Date() > activeSub.end_date) {
            // Auto-expire if end_date is reached
            activeSub.status = SubscriptionStatus.EXPIRED;
            await this.userSubscriptionRepo.save(activeSub);
            activeSub = null;
        }

        if (!activeSub) {
            // If no active subscription, try to find if the user EVER had a subscription
            const lastSub = await this.userSubscriptionRepo.findOne({
                where: { user_id: userId },
                relations: ['subscription'],
                order: { start_date: 'DESC' }
            });

            if (!lastSub) {
                // No subscription found - creation is handled by findOrCreateByClerkId only
                // This function is read-only (query only, never create)
                console.log(`[Subscriptions] No subscription found for user ${userId} - should be created during registration`);
                return null;
            } else {
                // User has an expired or cancelled subscription. 
                // We do NOT reactivate the free plan here if they already had any plan.
                return null;
            }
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

        // Create PayPal Order
        try {
            const paypalOrder = await this.paypalService.createOrder(amountToPay, planId, origin);
            const paypalClientId = await this.configKeyRepo.findOne({ where: { key: 'PAYPAL_CLIENT_ID' } });

            const approvalUrl = paypalOrder.links.find((link: any) => link.rel === 'approve')?.href;

            console.log(`[SubscriptionsService] PayPal order created: ${paypalOrder.id}, Approval URL: ${approvalUrl}`);

            return {
                provider: 'paypal',
                orderId: paypalOrder.id,
                approvalUrl,
                amount: amountToPay,
                currency: 'USD',
                paypalClientId: paypalClientId?.value
            };
        } catch (error: any) {
            console.error('PayPal Order Error:', error);
            throw new BadRequestException(error.message || 'Could not create PayPal order');
        }
    }

    async verifyPayment(userId: number, planId: number, paymentDetails: any) {
        const plan = await this.subscriptionRepo.findOne({ where: { id: planId } });
        if (!plan) throw new NotFoundException('Plan not found');

        let capturedAmount = Number(plan.price);
        let invoiceUrl: string | null = null;

        // PayPal Capture
        if (paymentDetails.orderID) {
            console.log(`[Subscriptions] Verifying PayPal Order: ${paymentDetails.orderID} for user ${userId}`);
            const capture = await this.paypalService.captureOrder(paymentDetails.orderID);
            console.log(`[Subscriptions] PayPal Capture Status: ${capture.status}`);
            console.log(`[Subscriptions] PayPal Capture Response:`, JSON.stringify(capture, null, 2));

            if (capture.status !== 'COMPLETED') {
                throw new Error('PayPal payment not completed');
            }

            // Use the actually captured amount from PayPal if available
            capturedAmount = Number(capture.purchase_units[0].payments.captures[0].amount.value);

            // Extract invoice URL from PayPal response
            // PayPal provides links in the response, look for invoice or receipt link
            if (capture.links && Array.isArray(capture.links)) {
                const invoiceLink = capture.links.find((link: any) =>
                    link.rel === 'invoice' || link.rel === 'receipt' || link.rel === 'self'
                );
                if (invoiceLink) {
                    invoiceUrl = invoiceLink.href;
                    console.log(`[Subscriptions] Invoice URL found: ${invoiceUrl}`);
                }
            }

            // Fallback: use the capture ID to construct a PayPal receipt URL
            if (!invoiceUrl && capture.id) {
                invoiceUrl = `https://www.paypal.com/activity/payment/${capture.id}`;
                console.log(`[Subscriptions] Using constructed invoice URL: ${invoiceUrl}`);
            }
        }

        return await this.userSubscriptionRepo.manager.transaction(async (transactionalManager) => {
            // DUPLICATE PREVENTION: Check if this payment has already been processed
            const existingTransaction = await transactionalManager.findOne(Transaction, {
                where: { payment_id: paymentDetails.orderID }
            });

            if (existingTransaction) {
                console.log(`[Subscriptions] Payment ${paymentDetails.orderID} already processed - returning existing subscription`);
                const existingSub = await transactionalManager.findOne(UserSubscription, {
                    where: { transaction_id: paymentDetails.orderID },
                    relations: ['subscription']
                });
                if (existingSub) {
                    return {
                        ...existingSub,
                        planName: existingSub.subscription.name,
                        amount: existingSub.paid_amount
                    };
                }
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
                    const commissionPercentage = referrer.commission_percentage || 10;
                    referralAmount = (capturedAmount * commissionPercentage) / 100;
                    console.log(`[Subscriptions] User ${userId} was referred by ${referrerId}, commission: ${commissionPercentage}%, amount: ${referralAmount}`);
                }
            }

            const newSub = transactionalManager.create(UserSubscription, {
                user: { id: userId },
                subscription: { id: plan.id },
                start_date: new Date(),
                // Paid plans last 30 days
                end_date: new Date(new Date().getTime() + plan.duration_days * 24 * 60 * 60 * 1000),
                status: SubscriptionStatus.ACTIVE,
                invoice_url: invoiceUrl || paymentDetails.invoiceUrl || null,
                paid_amount: capturedAmount,
                transaction_id: paymentDetails.orderID || null,
                referrer_id: referrerId,
                referral_amount: referralAmount,
            });

            console.log(`[Subscriptions] Activating new subscription: ${plan.name} with invoice_url: ${invoiceUrl || paymentDetails.invoiceUrl || 'NULL'}, referrer_id: ${referrerId}, referral_amount: ${referralAmount}`);
            const result = await transactionalManager.save(UserSubscription, newSub);
            console.log(`[Subscriptions] Subscription saved with ID: ${result.id}, invoice_url: ${result.invoice_url}`);

            // Create transaction record for the payment (USER pays subscription)
            const userTransaction = transactionalManager.create(Transaction, {
                user_id: userId,
                payment_id: paymentDetails.orderID || null,
                transaction_type: TransactionType.DEBIT,
                service_type: 'subscription',
                payment_mode: 'paypal',
                payment_amount: capturedAmount,
                currency: 'USD',
                time_zone: 'UTC',
            });
            await transactionalManager.save(Transaction, userTransaction);
            console.log(`[Subscriptions] Created USER DEBIT transaction for payment ${paymentDetails.orderID}`);

            // Create Admin CREDIT transaction (admin receives the payment)
            // Find admin user by role_id = 3
            const adminUser = await transactionalManager.findOne(User, {
                where: { role_id: 3 }
            });

            if (adminUser) {
                const adminTransaction = transactionalManager.create(Transaction, {
                    user_id: adminUser.id,
                    payment_id: paymentDetails.orderID || null,
                    transaction_type: TransactionType.CREDIT,
                    service_type: 'subscription',
                    payment_mode: 'paypal',
                    payment_amount: capturedAmount,
                    currency: 'USD',
                    time_zone: 'UTC',
                });
                await transactionalManager.save(Transaction, adminTransaction);
                console.log(`[Subscriptions] Created ADMIN CREDIT transaction for user ${adminUser.id} (payment ${paymentDetails.orderID})`);
            } else {
                console.error(`[Subscriptions] CRITICAL: No admin user found with role_id=3 - Admin CREDIT transaction NOT created`);
            }
            // Check if user has a referral record with TRIAL status (first payment only)
            const referral = await transactionalManager.findOne(Referral, {
                where: { referred_user_id: userId, status: ReferralStatus.TRIAL }
            });

            if (referral) {
                console.log(`[Subscriptions] Found TRIAL referral for user ${userId} - this is FIRST payment, calculating commission`);
                // Calculate commission ONLY for FIRST payment (status = TRIAL)
                try {
                    const commissionSuccess = await this.commissionService.calculateCommission(
                        referral.id,
                        capturedAmount,
                        paymentDetails.orderID,
                        result.id
                    );
                    if (commissionSuccess) {
                        console.log(`[Subscriptions] Commission calculated successfully for referral ${referral.id}, status changed to ACTIVE`);
                    } else {
                        console.error(`[Subscriptions] Commission calculation returned false for referral ${referral.id}`);
                    }
                } catch (error) {
                    console.error(`[Subscriptions] Error calculating commission:`, error);
                    // Don't throw - allow payment to succeed even if commission fails
                    // But log the error for manual intervention
                }
            } else {
                console.log(`[Subscriptions] No TRIAL referral found for user ${userId} - either not referred or already paid commission`);
            }

            return {
                ...result,
                planName: plan.name,
                amount: capturedAmount
            };
        });
    }
}
