import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Subscription } from '../users/entities/subscription.entity';
import { UserSubscription, SubscriptionStatus } from '../users/entities/user-subscription.entity';
import { ConfigKey } from '../config/entities/config-key.entity';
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

    /**
     * TASK 15: Update getPlans API to include trial/addon fields
     * Returns all plans with filtering and sorting options
     */
    async getPlans(filters?: { is_addon?: boolean; is_trial?: boolean; ids?: number[] }) {
        const queryBuilder = this.subscriptionRepo.createQueryBuilder('subscription');

        // TASK 15.2: Add query parameter to filter by is_addon=true
        if (filters?.is_addon !== undefined) {
            queryBuilder.andWhere('subscription.is_addon = :is_addon', { is_addon: filters.is_addon });
        }

        // TASK 15.3: Add query parameter to filter by is_trial=true
        if (filters?.is_trial !== undefined) {
            queryBuilder.andWhere('subscription.is_trial = :is_trial', { is_trial: filters.is_trial });
        }

        // Add ID filtering
        if (filters?.ids && filters.ids.length > 0) {
            queryBuilder.andWhere('subscription.id IN (:...ids)', { ids: filters.ids });
        }

        // TASK 15.4: Order plans by price ascending
        queryBuilder.orderBy('subscription.price', 'ASC');

        const plans = await queryBuilder.getMany();

        // TASK 15.5: Add plan type categorization (regular, trial, addon)
        return plans.map(plan => ({
            ...plan,
            planType: plan.is_trial ? 'trial' : plan.is_addon ? 'addon' : 'regular',
        }));
    }

    /**
     * GET ALL ACTIVE SUBSCRIPTIONS (main plan + add-ons)
     * Returns array of all active subscriptions for a user
     * Supports multiple active subscriptions for add-on system
     */
    async getActiveSubscriptions(userId: number): Promise<UserSubscription[]> {
        // Find ALL active subscriptions (main plan + add-ons)
        let activeSubs = await this.userSubscriptionRepo.find({
            where: { user_id: userId, status: SubscriptionStatus.ACTIVE },
            relations: ['subscription'],
            order: { end_date: 'ASC' } // Order by expiration date (earliest first)
        });

        if (activeSubs.length === 0) {
            console.log(`[Subscriptions] No active subscriptions found for user ${userId}`);
            return [];
        }

        // Auto-expire subscriptions that have reached their end_date
        const now = new Date();
        const expiredSubs: UserSubscription[] = [];
        const validSubs: UserSubscription[] = [];

        for (const sub of activeSubs) {
            if (sub.end_date && now > new Date(sub.end_date)) {
                sub.status = SubscriptionStatus.EXPIRED;
                expiredSubs.push(sub);
                console.log(`[Subscriptions] Auto-expiring subscription ${sub.id} for user ${userId}`);
            } else {
                validSubs.push(sub);
            }
        }

        // Save expired subscriptions
        if (expiredSubs.length > 0) {
            await this.userSubscriptionRepo.save(expiredSubs);
        }

        console.log(`[Subscriptions] Found ${validSubs.length} active subscription(s) for user ${userId}`);
        return validSubs;
    }

    /**
     * GET MAIN SUBSCRIPTION (backward compatible)
     * Returns the non-addon subscription (is_addon=false)
     * Used for backward compatibility with existing code
     */
    async getMainSubscription(userId: number): Promise<UserSubscription | null> {
        const activeSubs = await this.getActiveSubscriptions(userId);

        // Find the main plan (is_addon=false)
        const mainSub = activeSubs.find(sub => !sub.is_addon);

        if (!mainSub) {
            console.log(`[Subscriptions] No main subscription found for user ${userId}`);
            return null;
        }

        return mainSub;
    }

    /**
     * DEPRECATED: Use getActiveSubscriptions() or getMainSubscription() instead
     * Kept for backward compatibility - returns main subscription only
     */
    async getActiveSubscription(userId: number): Promise<UserSubscription | null> {
        console.warn(`[Subscriptions] getActiveSubscription() is deprecated. Use getMainSubscription() instead.`);
        return this.getMainSubscription(userId);
    }

    /**
     * GET AGGREGATED LIMITS across all active subscriptions
     * Sums max and remaining limits from main plan + all add-ons
     * TASK 23.4: Add fallback to main plan limits if aggregation fails
     */
    async getAggregatedLimits(userId: number): Promise<{
        max_resumes_download: number;
        max_cover_letters_download: number;
        max_jobs_apply: number;
        max_jobs_tailor: number;
        max_ats_checks: number;
        max_job_match: number;
        max_resumes_build: number;
        remaining_resumes_download: number;
        remaining_cover_letters_download: number;
        remaining_jobs_apply: number;
        remaining_jobs_tailor: number;
        remaining_ats_checks: number;
        remaining_job_match: number;
        remaining_resumes_build: number;
    }> {
        try {
            const activeSubs = await this.getActiveSubscriptions(userId);

            // Handle case where user has no active subscriptions
            if (activeSubs.length === 0) {
                console.log(`[Subscriptions] No active subscriptions for user ${userId}, returning zero limits`);
                return {
                    max_resumes_download: 0,
                    max_cover_letters_download: 0,
                    max_jobs_apply: 0,
                    max_jobs_tailor: 0,
                    max_ats_checks: 0,
                    max_job_match: 0,
                    max_resumes_build: 0,
                    remaining_resumes_download: 0,
                    remaining_cover_letters_download: 0,
                    remaining_jobs_apply: 0,
                    remaining_jobs_tailor: 0,
                    remaining_ats_checks: 0,
                    remaining_job_match: 0,
                    remaining_resumes_build: 0,
                };
            }

            // Sum limits across all active subscriptions
            const aggregated = activeSubs.reduce((acc, sub) => {
                return {
                    max_resumes_download: acc.max_resumes_download + sub.max_resumes_download,
                    max_cover_letters_download: acc.max_cover_letters_download + sub.max_cover_letters_download,
                    max_jobs_apply: acc.max_jobs_apply + sub.max_jobs_apply,
                    max_jobs_tailor: acc.max_jobs_tailor + sub.max_jobs_tailor,
                    max_ats_checks: acc.max_ats_checks + sub.max_ats_checks,
                    max_job_match: acc.max_job_match + sub.max_job_match,
                    max_resumes_build: acc.max_resumes_build + sub.max_resumes_build,
                    remaining_resumes_download: acc.remaining_resumes_download + sub.remaining_resumes_download,
                    remaining_cover_letters_download: acc.remaining_cover_letters_download + sub.remaining_cover_letters_download,
                    remaining_jobs_apply: acc.remaining_jobs_apply + sub.remaining_jobs_apply,
                    remaining_jobs_tailor: acc.remaining_jobs_tailor + sub.remaining_jobs_tailor,
                    remaining_ats_checks: acc.remaining_ats_checks + sub.remaining_ats_checks,
                    remaining_job_match: acc.remaining_job_match + sub.remaining_job_match,
                    remaining_resumes_build: acc.remaining_resumes_build + sub.remaining_resumes_build,
                };
            }, {
                max_resumes_download: 0,
                max_cover_letters_download: 0,
                max_jobs_apply: 0,
                max_jobs_tailor: 0,
                max_ats_checks: 0,
                max_job_match: 0,
                max_resumes_build: 0,
                remaining_resumes_download: 0,
                remaining_cover_letters_download: 0,
                remaining_jobs_apply: 0,
                remaining_jobs_tailor: 0,
                remaining_ats_checks: 0,
                remaining_job_match: 0,
                remaining_resumes_build: 0,
            });

            console.log(`[Subscriptions] Aggregated limits for user ${userId}:`, {
                subscriptions: activeSubs.length,
                total_max_resumes: aggregated.max_resumes_download,
                total_remaining_resumes: aggregated.remaining_resumes_download,
                total_max_cover_letters: aggregated.max_cover_letters_download,
                total_remaining_cover_letters: aggregated.remaining_cover_letters_download,
            });

            return aggregated;
        } catch (error) {
            // TASK 23.4: Fallback to main plan limits if aggregation fails
            console.error(
                `[Subscriptions] Error aggregating limits for user ${userId}, falling back to main plan only`,
                error instanceof Error ? error.stack : String(error)
            );

            try {
                const mainSub = await this.getMainSubscription(userId);
                if (mainSub) {
                    console.log(`[Subscriptions] Fallback: Using main plan limits for user ${userId}`);
                    return {
                        max_resumes_download: mainSub.max_resumes_download,
                        max_cover_letters_download: mainSub.max_cover_letters_download,
                        max_jobs_apply: mainSub.max_jobs_apply,
                        max_jobs_tailor: mainSub.max_jobs_tailor,
                        max_ats_checks: mainSub.max_ats_checks,
                        max_job_match: mainSub.max_job_match,
                        max_resumes_build: mainSub.max_resumes_build,
                        remaining_resumes_download: mainSub.remaining_resumes_download,
                        remaining_cover_letters_download: mainSub.remaining_cover_letters_download,
                        remaining_jobs_apply: mainSub.remaining_jobs_apply,
                        remaining_jobs_tailor: mainSub.remaining_jobs_tailor,
                        remaining_ats_checks: mainSub.remaining_ats_checks,
                        remaining_job_match: mainSub.remaining_job_match,
                        remaining_resumes_build: mainSub.remaining_resumes_build,
                    };
                }
            } catch (fallbackError) {
                console.error(
                    `[Subscriptions] Fallback also failed for user ${userId}`,
                    fallbackError instanceof Error ? fallbackError.stack : String(fallbackError)
                );
            }

            // Last resort: return zero limits
            return {
                max_resumes_download: 0,
                max_cover_letters_download: 0,
                max_jobs_apply: 0,
                max_jobs_tailor: 0,
                max_ats_checks: 0,
                max_job_match: 0,
                max_resumes_build: 0,
                remaining_resumes_download: 0,
                remaining_cover_letters_download: 0,
                remaining_jobs_apply: 0,
                remaining_jobs_tailor: 0,
                remaining_ats_checks: 0,
                remaining_job_match: 0,
                remaining_resumes_build: 0,
            };
        }
    }

    async canPerformAction(
        userId: number,
        action: 'resume' | 'cover_letter' | 'ats' | 'match' | 'apply' | 'build' | 'tailor',
        resumeOrigin?: 'user_builder' | 'ai_generated' | 'user_upload' | 'system_placeholder'
    ): Promise<{ allowed: boolean; message?: string }> {
        console.log(`[Subscriptions] canPerformAction - User: ${userId}, Action: ${action}, ResumeOrigin: ${resumeOrigin}`);

        // Use aggregated limits across all active subscriptions (main + add-ons)
        const aggregatedLimits = await this.getAggregatedLimits(userId);
        console.log(`[Subscriptions] Aggregated Limits:`, aggregatedLimits);

        // Check if user has any active subscriptions
        const activeSubs = await this.getActiveSubscriptions(userId);
        console.log(`[Subscriptions] Active Subscriptions Count: ${activeSubs.length}`);

        if (activeSubs.length === 0) {
            console.error(`[Subscriptions] No active subscription found for user ${userId}`);
            return { allowed: false, message: 'No active subscription found. Please upgrade your plan.' };
        }

        // Check if any subscription has expired (already handled in getActiveSubscriptions)
        // Now check aggregated remaining limits
        let remaining = 0;
        let actionName = '';

        switch (action) {
            case 'resume':
                // ALL resume downloads use the same download limit
                // regardless of resume_origin (user_builder, ai_generated, etc.)
                remaining = aggregatedLimits.remaining_resumes_download;
                actionName = 'resume downloads';
                console.log(`[Subscriptions] Resume Download Limit Check - User: ${userId}, Origin: ${resumeOrigin}, Total Remaining: ${remaining}`);
                break;
            case 'cover_letter':
                remaining = aggregatedLimits.remaining_cover_letters_download;
                actionName = 'cover letter downloads';
                console.log(`[Subscriptions] Cover Letter Limit Check - User: ${userId}, Total Remaining: ${remaining}`);
                break;
            case 'ats':
                remaining = aggregatedLimits.remaining_ats_checks;
                actionName = 'ATS checks';
                console.log(`[Subscriptions] ATS Check Limit Check - User: ${userId}, Total Remaining: ${remaining}`);
                break;
            case 'match':
                remaining = aggregatedLimits.remaining_job_match;
                actionName = 'job matches';
                break;
            case 'apply':
                remaining = aggregatedLimits.remaining_jobs_apply;
                actionName = 'job applications';
                break;
            case 'build':
                remaining = aggregatedLimits.remaining_resumes_build;
                actionName = 'resume builds';
                console.log(`[Subscriptions] Resume Build Limit Check - User: ${userId}, Total Remaining: ${remaining}`);
                break;
            case 'tailor':
                remaining = aggregatedLimits.remaining_jobs_tailor;
                actionName = 'job-tailored resumes';
                console.log(`[Subscriptions] Job Tailor Limit Check - User: ${userId}, Total Remaining: ${remaining}`);
                break;
        }

        // Check if user has remaining quota across all subscriptions
        if (remaining <= 0) {
            console.error(`[Subscriptions] Limit reached - User: ${userId}, Action: ${actionName}, Remaining: ${remaining}`);
            return {
                allowed: false,
                message: `You have used all your ${actionName}. Please upgrade your plan or purchase an add-on.`
            };
        }

        console.log(`[Subscriptions] Action allowed - User: ${userId}, Action: ${actionName}, Remaining: ${remaining}`);
        return { allowed: true };
    }

    async getUsageStats(userId: number) {
        // Get all active subscriptions (main + add-ons)
        const activeSubs = await this.getActiveSubscriptions(userId);
        if (activeSubs.length === 0) return null;

        // Get aggregated limits
        const aggregatedLimits = await this.getAggregatedLimits(userId);

        // IMPORTANT: In config mode, limits are MERGED (old remaining + new max)
        // This means remaining can be GREATER than max, so we need to calculate current usage differently
        // 
        // Calculate current usage by counting actual usage from database
        // NOT by subtracting remaining from max (which gives negative values in config mode)
        // Retry once on "Connection terminated" — Railway PgBouncer can drop idle connections
        const retryOnConnDrop = async <T>(fn: () => Promise<T>): Promise<T> => {
            try { return await fn(); } catch (err) {
                if ((err?.message || '').includes('Connection terminated')) {
                    await new Promise(r => setTimeout(r, 300));
                    return fn();
                }
                throw err;
            }
        };
        const [resumeCount, coverLetterCount, atsRunCount, jobMatchCount, jobApplyCount] = await retryOnConnDrop(() => Promise.all([
            this.resumeRepo.count({ where: { user_id: userId } }),
            this.coverLetterRepo.count({ where: { userId: userId } }), // FIXED: CoverLetter entity uses 'userId' not 'user_id'
            this.atsRunRepo.count({ where: { user_id: userId } }),
            this.jobMatchRepo.count({ where: { userId: userId } }), // FIXED: JobMatchResult entity uses 'userId' not 'user_id'
            this.jobRepo.count({ where: { userId: userId, applied: true } }), // FIXED: Job entity uses 'userId' and 'applied' is boolean
        ]));

        // For job tailor, count AI-generated resumes
        const jobTailorCount = await retryOnConnDrop(() => this.resumeRepo.count({
            where: { user_id: userId, resume_origin: 'ai_generated' }
        }));

        // IMPORTANT: In config mode, remaining can be GREATER than max (merged limits)
        // So we need to show:
        // - max: The TOTAL available (which is the remaining limit)
        // - current: How much has been used (calculated from remaining)
        // - remaining: How much is left
        //
        // Example in config mode:
        // - Old plan: 3 remaining
        // - New plan: 10 max
        // - Merged: 13 remaining
        // - User creates 2 resumes
        // - New remaining: 11
        // - Display: current=2, max=13, remaining=11
        //
        // The key insight: In config mode, the "max" shown to user should be the MERGED total (remaining),
        // not the plan's max_resumes_download

        const stats = {
            resumes: {
                current: Math.max(0, aggregatedLimits.max_resumes_download - aggregatedLimits.remaining_resumes_download),
                max: aggregatedLimits.max_resumes_download,
                remaining: aggregatedLimits.remaining_resumes_download
            },
            coverLetters: {
                current: Math.max(0, aggregatedLimits.max_cover_letters_download - aggregatedLimits.remaining_cover_letters_download),
                max: aggregatedLimits.max_cover_letters_download,
                remaining: aggregatedLimits.remaining_cover_letters_download
            },
            atsRuns: {
                current: Math.max(0, aggregatedLimits.max_ats_checks - aggregatedLimits.remaining_ats_checks),
                max: aggregatedLimits.max_ats_checks,
                remaining: aggregatedLimits.remaining_ats_checks
            },
            jobMatches: {
                current: Math.max(0, aggregatedLimits.max_job_match - aggregatedLimits.remaining_job_match),
                max: aggregatedLimits.max_job_match,
                remaining: aggregatedLimits.remaining_job_match
            },
            jobApplies: {
                current: Math.max(0, aggregatedLimits.max_jobs_apply - aggregatedLimits.remaining_jobs_apply),
                max: aggregatedLimits.max_jobs_apply,
                remaining: aggregatedLimits.remaining_jobs_apply
            },
            jobTailor: {
                current: Math.max(0, aggregatedLimits.max_jobs_tailor - aggregatedLimits.remaining_jobs_tailor),
                max: aggregatedLimits.max_jobs_tailor,
                remaining: aggregatedLimits.remaining_jobs_tailor
            },
            resumesBuild: {
                current: Math.max(0, aggregatedLimits.max_resumes_build - aggregatedLimits.remaining_resumes_build),
                max: aggregatedLimits.max_resumes_build,
                remaining: aggregatedLimits.remaining_resumes_build
            },
        };

        // Get main subscription for plan details
        const mainSub = activeSubs.find(sub => !sub.is_addon);

        // TASK 17: Build subscriptions array with details
        const now = new Date();
        const sevenDaysFromNow = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);

        // TASK 17.3: Sort by is_addon ascending (main plan first)
        const sortedSubs = [...activeSubs].sort((a, b) => {
            if (a.is_addon === b.is_addon) return 0;
            return a.is_addon ? 1 : -1; // false (main plan) comes before true (add-on)
        });

        const subscriptions = sortedSubs.map(sub => {
            // TASK 17.4: Add expiring_soon flag for subscriptions ending within 7 days
            const endDate = sub.end_date ? new Date(sub.end_date) : null;
            const expiringSoon = endDate ? endDate <= sevenDaysFromNow : false;

            return {
                id: sub.id,
                planName: sub.subscription.name,
                isAddon: sub.is_addon,
                isTrial: sub.trial_active,
                startDate: sub.start_date,
                endDate: sub.end_date,
                price: sub.paid_amount || sub.subscription.price,
                expiringSoon: expiringSoon, // TASK 17.4
            };
        });

        // TASK 17.5: Calculate total monthly cost
        const totalMonthlyCost = activeSubs.reduce((sum, sub) => {
            return sum + Number(sub.paid_amount || sub.subscription.price);
        }, 0);

        // TASK 6.4: Include trial status in getUsageStats() response
        const trialStatus = await this.getTrialStatus(userId);

        // Aggregate consultation benefits from all active subscriptions
        let totalFreeConsultations = 0;
        let remainingFreeConsultations = 0;
        let maxDiscount = 0;
        const eligibleCategoryIds: number[] = [];
        const eligibleServiceIds: number[] = [];

        for (const sub of activeSubs) {
            // Sum free consultations
            totalFreeConsultations += sub.max_free_consultant || 0;
            remainingFreeConsultations += sub.remaining_free_consultant || 0;

            // Find maximum discount
            if ((sub.max_discount || 0) > maxDiscount) {
                maxDiscount = sub.max_discount || 0;
            }

            // Union category restrictions
            if (sub.consultant_category_id && Array.isArray(sub.consultant_category_id)) {
                for (const categoryId of sub.consultant_category_id) {
                    if (!eligibleCategoryIds.includes(categoryId)) {
                        eligibleCategoryIds.push(categoryId);
                    }
                }
            }

            // Union service ID restrictions
            if (sub.consult_services_ids) {
                const serviceIds = sub.consult_services_ids.split(',').map((id: string) => parseInt(id.trim())).filter((id: number) => !isNaN(id));
                for (const serviceId of serviceIds) {
                    if (!eligibleServiceIds.includes(serviceId)) {
                        eligibleServiceIds.push(serviceId);
                    }
                }
            }
        }

        // Fetch category names if there are eligible categories
        let eligibleCategories: Array<{ id: number; category: string }> = [];
        if (eligibleCategoryIds.length > 0) {
            const categoryRows = await this.userSubscriptionRepo.query(
                `SELECT id, category FROM md.service_categories WHERE id = ANY($1)`,
                [eligibleCategoryIds],
            );
            eligibleCategories = categoryRows.map((row: any) => ({
                id: Number(row.id),
                category: row.category || 'Unknown',
            }));
        }

        // Fetch service names if there are eligible service IDs
        let eligibleServices: Array<{ id: number; service: string; categoryId: number | null }> = [];
        if (eligibleServiceIds.length > 0) {
            const serviceRows = await this.userSubscriptionRepo.query(
                `SELECT id, service, category_id FROM md.consultation_services WHERE id = ANY($1)`,
                [eligibleServiceIds],
            );
            eligibleServices = serviceRows.map((row: any) => ({
                id: Number(row.id),
                service: row.service || 'Unknown',
                categoryId: row.category_id ? Number(row.category_id) : null,
            }));
        }

        return {
            ...stats,
            planName: mainSub ? mainSub.subscription.name : 'Unknown',
            planDurationDays: mainSub ? mainSub.subscription.duration_days : 0,
            startDate: mainSub ? mainSub.start_date : null,
            endDate: mainSub ? mainSub.end_date : null,
            subscriptions: subscriptions,
            totalMonthlyCost: totalMonthlyCost,
            // Trial status fields
            isTrialActive: trialStatus.isTrialActive,
            daysRemaining: trialStatus.daysRemaining,
            trialEndDate: trialStatus.trialEndDate,
            expiringSoon: trialStatus.expiringSoon,
            // Consultation benefits
            consultationBenefits: {
                totalFreeConsultations,
                remainingFreeConsultations,
                maxDiscount,
                eligibleCategoryIds,
                eligibleCategories,
                eligibleServiceIds,
                eligibleServices,
            },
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

    /**
     * READ UPGRADE MODE FROM CONFIG
     * Returns 'payment' or 'config'
     */
    private async readUpgradeMode(): Promise<'payment' | 'config'> {
        try {
            console.log('[Subscriptions] ========================================');
            console.log('[Subscriptions] READING UPGRADE MODE FROM DATABASE');
            console.log('[Subscriptions] ========================================');

            // Try direct query first for debugging
            const allKeys = await this.configKeyRepo.find();
            console.log(`[Subscriptions] Total config keys found: ${allKeys.length}`);

            const configKey = await this.configKeyRepo.findOne({
                where: { key: 'PAYMENT_UPGRADE_TYPE' }
            });

            if (!configKey) {
                console.error('[Subscriptions] ❌ PAYMENT_UPGRADE_TYPE not found in database!');
                console.error('[Subscriptions] Defaulting to PAYMENT mode');
                console.error('[Subscriptions] Please run: UPDATE md.config_keys SET value = \'config\' WHERE key = \'PAYMENT_UPGRADE_TYPE\';');
                return 'payment';
            }

            console.log(`[Subscriptions] ✅ Found config key:`);
            console.log(`[Subscriptions]    - ID: ${configKey.id}`);
            console.log(`[Subscriptions]    - Key: ${configKey.key}`);
            console.log(`[Subscriptions]    - Value: "${configKey.value}"`);
            console.log(`[Subscriptions]    - Description: ${configKey.description || 'N/A'}`);

            const mode = configKey.value.toLowerCase().trim();
            if (mode !== 'payment' && mode !== 'config') {
                console.error(`[Subscriptions] ❌ Invalid PAYMENT_UPGRADE_TYPE: "${mode}"`);
                console.error(`[Subscriptions] Must be either 'payment' or 'config'`);
                console.error(`[Subscriptions] Defaulting to PAYMENT mode`);
                return 'payment';
            }

            console.log(`[Subscriptions] ========================================`);
            console.log(`[Subscriptions] ✅ UPGRADE MODE: ${mode.toUpperCase()}`);
            console.log(`[Subscriptions] ========================================`);
            return mode as 'payment' | 'config';
        } catch (error) {
            console.error('[Subscriptions] ❌ Error reading upgrade mode:', error);
            console.error('[Subscriptions] Defaulting to PAYMENT mode');
            return 'payment';
        }
    }

    /**
     * CALCULATE PRORATED CHARGE (PAYMENT MODE)
     */
    private calculateProrationCharge(
        currentSub: UserSubscription,
        newPlan: Subscription
    ): number {
        // If current plan is free, charge full price
        if (!currentSub || currentSub.subscription.name === 'free') {
            return Number(newPlan.price);
        }

        const now = new Date();
        const startDate = new Date(currentSub.start_date);
        const diffInMs = now.getTime() - startDate.getTime();
        const usedDays = Math.max(0, Math.floor(diffInMs / (1000 * 60 * 60 * 24)));

        const planDurationDays = currentSub.subscription.duration_days || 30;

        // Consumed_Price = used_days * (current_price / duration_days)
        const dailyRate = Number(currentSub.paid_amount || currentSub.subscription.price) / planDurationDays;
        const consumedPrice = usedDays * dailyRate;

        // Remaining_Amount = current_price - consumed_price
        const remainingAmount = Number(currentSub.paid_amount || currentSub.subscription.price) - consumedPrice;

        // Charge = new_price - remaining_amount
        const charge = Number(newPlan.price) - remainingAmount;

        console.log(`[Subscriptions] Proration: used ${usedDays}/${planDurationDays} days, consumed ${consumedPrice.toFixed(2)}, remaining ${remainingAmount.toFixed(2)}, charge ${charge.toFixed(2)}`);

        return Math.max(0, Number(charge.toFixed(2)));
    }

    /**
     * CALCULATE MERGED LIMITS (CONFIG MODE)
     * Only merge limits if upgrading WITHIN the active plan period
     * If upgrading AFTER expiration, give fresh limits
     */
    private calculateMergedLimits(
        currentSub: UserSubscription | null,
        newPlan: Subscription
    ): {
        remaining_resumes_download: number;
        remaining_cover_letters_download: number;
        remaining_jobs_apply: number;
        remaining_jobs_tailor: number;
        remaining_ats_checks: number;
        remaining_job_match: number;
        remaining_resumes_build: number;
    } {
        // If current plan is free, ignore remaining limits
        if (!currentSub || currentSub.subscription.name === 'free') {
            console.log('[Subscriptions] No active plan or free plan - giving fresh limits');
            return {
                remaining_resumes_download: newPlan.max_resumes_download,
                remaining_cover_letters_download: newPlan.max_cover_letters_download,
                remaining_jobs_apply: newPlan.max_jobs_apply,
                remaining_jobs_tailor: newPlan.max_jobs_tailor,
                remaining_ats_checks: newPlan.max_ats_checks,
                remaining_job_match: newPlan.max_job_match,
                remaining_resumes_build: newPlan.max_resumes_build,
            };
        }

        // Check if current plan is still active (not expired)
        const now = new Date();
        const endDate = currentSub.end_date ? new Date(currentSub.end_date) : null;
        const isExpired = endDate && now > endDate;

        console.log(`[Subscriptions] ========================================`);
        console.log(`[Subscriptions] CALCULATE MERGED LIMITS - DETAILED DEBUG`);
        console.log(`[Subscriptions] ========================================`);
        console.log(`[Subscriptions] Current Plan: ${currentSub.subscription.name}`);
        console.log(`[Subscriptions] Current End Date: ${endDate?.toISOString()}`);
        console.log(`[Subscriptions] Current Time: ${now.toISOString()}`);
        console.log(`[Subscriptions] Is Expired: ${isExpired}`);
        console.log(`[Subscriptions] Current Remaining Resumes: ${currentSub.remaining_resumes_download}`);
        console.log(`[Subscriptions] Current Remaining Cover Letters: ${currentSub.remaining_cover_letters_download}`);
        console.log(`[Subscriptions] New Plan: ${newPlan.name}`);
        console.log(`[Subscriptions] New Max Resumes: ${newPlan.max_resumes_download}`);
        console.log(`[Subscriptions] New Max Cover Letters: ${newPlan.max_cover_letters_download}`);
        console.log(`[Subscriptions] ========================================`);

        if (isExpired) {
            // Plan has expired - give fresh limits (no carry forward)
            console.log('[Subscriptions] Current plan EXPIRED - giving fresh limits (no carry forward)');
            return {
                remaining_resumes_download: newPlan.max_resumes_download,
                remaining_cover_letters_download: newPlan.max_cover_letters_download,
                remaining_jobs_apply: newPlan.max_jobs_apply,
                remaining_jobs_tailor: newPlan.max_jobs_tailor,
                remaining_ats_checks: newPlan.max_ats_checks,
                remaining_job_match: newPlan.max_job_match,
                remaining_resumes_build: newPlan.max_resumes_build,
            };
        }

        // Plan is still active - merge limits (old remaining + new max)
        const merged = {
            remaining_resumes_download: Math.max(0, currentSub.remaining_resumes_download + newPlan.max_resumes_download),
            remaining_cover_letters_download: Math.max(0, currentSub.remaining_cover_letters_download + newPlan.max_cover_letters_download),
            remaining_jobs_apply: Math.max(0, currentSub.remaining_jobs_apply + newPlan.max_jobs_apply),
            remaining_jobs_tailor: Math.max(0, currentSub.remaining_jobs_tailor + newPlan.max_jobs_tailor),
            remaining_ats_checks: Math.max(0, currentSub.remaining_ats_checks + newPlan.max_ats_checks),
            remaining_job_match: Math.max(0, currentSub.remaining_job_match + newPlan.max_job_match),
            remaining_resumes_build: Math.max(0, currentSub.remaining_resumes_build + newPlan.max_resumes_build),
        };

        console.log('[Subscriptions] Current plan ACTIVE - merging limits (old remaining + new max)');
        console.log(`[Subscriptions] Example: Resumes = ${currentSub.remaining_resumes_download} (old) + ${newPlan.max_resumes_download} (new) = ${merged.remaining_resumes_download} (total)`);
        return merged;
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

        // TASK 10.1: Detect add-on plans (is_addon=true)
        if (plan.is_addon) {
            console.log(`[SubscriptionsService] Add-on plan detected: ${plan.name}`);

            // TASK 10.2: Validate user has at least one active main plan (is_addon=false)
            const activeSubs = await this.getActiveSubscriptions(userId);
            const hasMainPlan = activeSubs.some(sub => !sub.is_addon);

            // TASK 10.3: If no main plan, reject with error
            if (!hasMainPlan) {
                console.error(`[SubscriptionsService] User ${userId} has no active main plan, cannot purchase add-on`);
                throw new BadRequestException('You must have an active subscription to purchase add-ons');
            }

            // TASK 10.5: Charge full add-on price (no proration)
            const amountToPay = Number(plan.price);
            console.log(`[SubscriptionsService] Add-on purchase: charging full price ${amountToPay} for ${plan.name}`);

            // Create payment order for add-on
            try {
                const provider = await this.paymentGatewayFactory.getActiveProvider();
                const result = await provider.createCheckoutSession(
                    amountToPay,
                    'USD',
                    planId,
                    origin || '',
                    user?.email || undefined,
                );

                console.log(`[SubscriptionsService] ${provider.getProviderName()} add-on order created: ${result.orderId}, Redirect URL: ${result.redirectUrl}`);

                return {
                    provider: provider.getProviderName(),
                    orderId: result.orderId,
                    redirectUrl: result.redirectUrl,
                    amount: amountToPay,
                    currency: 'USD',
                    isAddon: true, // Flag to indicate this is an add-on purchase
                };
            } catch (error: any) {
                console.error('[SubscriptionsService] Add-on payment order error:', error);
                throw new BadRequestException(error.message || 'Could not create add-on payment order');
            }
        }

        // TASK 5.1: Detect trial plans (is_trial=true)
        if (plan.is_trial) {
            console.log(`[SubscriptionsService] Trial plan detected: ${plan.name}, trial_duration_days: ${plan.trial_duration_days}`);

            // VALIDATION: Check if user is eligible for trial
            const currentSub = await this.getMainSubscription(userId);

            // Rule 1: Can't start trial if already on paid plan (Basic or Premium)
            if (currentSub && currentSub.subscription.name !== 'free') {
                console.error(`[SubscriptionsService] User ${userId} cannot start trial - already on paid plan: ${currentSub.subscription.name}`);
                throw new BadRequestException(
                    'You already have a paid subscription. Free trials are only available for new users on the Free plan.'
                );
            }

            // Rule 2: Can't start trial if already had one before (one trial per user lifetime)
            const hadTrialBefore = await this.userSubscriptionRepo.findOne({
                where: { user_id: userId, trial_active: true }
            });

            if (hadTrialBefore) {
                console.error(`[SubscriptionsService] User ${userId} cannot start trial - already used trial before`);
                throw new BadRequestException(
                    'You have already used your free trial. Please upgrade to a paid plan to continue using premium features.'
                );
            }

            console.log(`[SubscriptionsService] User ${userId} is eligible for trial - proceeding with trial activation`);

            // Expire existing active main plan (Free plan)
            if (currentSub) {
                console.log(`[SubscriptionsService] Expiring current subscription: ${currentSub.subscription.name} (ID: ${currentSub.subscription_id})`);
                currentSub.status = SubscriptionStatus.EXPIRED;
                await this.userSubscriptionRepo.save(currentSub);
            }

            // TASK 5.3: Calculate trial_end_date (start_date + trial_duration_days)
            // Note: start_date will be set by database CURRENT_TIMESTAMP, so we calculate from now
            const now = new Date();
            const trialEndDate = new Date(now.getTime() + plan.trial_duration_days * 24 * 60 * 60 * 1000);
            const subscriptionEndDate = new Date(now.getTime() + plan.duration_days * 24 * 60 * 60 * 1000);

            // TASK 5.2 & 5.6: Create trial subscription with paid_amount=0, trial_active=true, and copy all limits
            const trialSubscription = this.userSubscriptionRepo.create({
                user_id: userId,
                subscription_id: plan.id,
                // start_date will be set automatically by database default (CURRENT_TIMESTAMP)
                end_date: subscriptionEndDate,
                status: SubscriptionStatus.ACTIVE,
                paid_amount: 0, // TASK 5.2: No payment during trial
                trial_active: true, // TASK 5.3: Mark as active trial
                trial_end_date: trialEndDate, // TASK 5.3: Set trial end date
                is_addon: false,
                // TASK 5.6: Copy all limit values from plan to user subscription
                max_resumes_download: plan.max_resumes_download,
                max_cover_letters_download: plan.max_cover_letters_download,
                max_jobs_apply: plan.max_jobs_apply,
                max_jobs_tailor: plan.max_jobs_tailor,
                max_ats_checks: plan.max_ats_checks,
                max_job_match: plan.max_job_match,
                max_resumes_build: plan.max_resumes_build,
                remaining_resumes_download: plan.max_resumes_download,
                remaining_cover_letters_download: plan.max_cover_letters_download,
                remaining_jobs_apply: plan.max_jobs_apply,
                remaining_jobs_tailor: plan.max_jobs_tailor,
                remaining_ats_checks: plan.max_ats_checks,
                remaining_job_match: plan.max_job_match,
                remaining_resumes_build: plan.max_resumes_build,
                // Consultation Benefits: Copy from plan to user subscription
                max_free_consultant: plan.max_free_consultant || 0,
                remaining_free_consultant: plan.max_free_consultant || 0,
                consultant_category_id: plan.consultant_category_id || null,
                consult_services_ids: plan.consult_services_ids || null,
                max_discount: plan.max_discount || 0,
            } as any);

            const savedSubscription = await this.userSubscriptionRepo.save(trialSubscription);
            const savedSub = Array.isArray(savedSubscription) ? savedSubscription[0] : savedSubscription;
            console.log(`[SubscriptionsService] Trial subscription created: ID ${savedSub.id}, trial_end_date: ${trialEndDate.toISOString()}`);

            // TASK 9.1: Send "Trial Started" email notification
            try {
                await this.emailNotificationService.sendToUserByTag({
                    userId: userId,
                    customTag: EmailCustomTags.STUDENT_TRIAL_STARTED,
                    role: 'STUDENT',
                    variables: {
                        plan_name: plan.name,
                        trial_duration_days: plan.trial_duration_days,
                        trial_end_date: trialEndDate.toDateString(),
                        plan_price: plan.price,
                    },
                    eventName: 'trial_started',
                    entityId: `${savedSub.id}`,
                    featureFlagKey: 'EMAIL_FEATURE_SUBSCRIPTIONS_ENABLED',
                });
            } catch (error) {
                console.warn(
                    `[SubscriptionsService] Failed to send trial started email to user ${userId}`,
                    error instanceof Error ? error.message : String(error)
                );
            }

            // TASK 5.4: Return subscription details instead of payment redirect URL for trials
            return {
                provider: 'trial',
                orderId: null,
                redirectUrl: null, // No payment redirect for trials
                amount: 0,
                currency: 'USD',
                subscription: {
                    id: savedSub.id,
                    planName: plan.name,
                    trialActive: true,
                    trialEndDate: trialEndDate,
                    endDate: subscriptionEndDate,
                    daysRemaining: plan.trial_duration_days,
                },
            };
        }

        const currentSub = await this.getMainSubscription(userId);
        let amountToPay = Number(plan.price);

        // IMPORTANT: getMainSubscription() returns ONLY the main plan (is_addon=false)
        // Add-on subscriptions are NOT considered when calculating upgrade pricing
        if (currentSub) {
            console.log(`[SubscriptionsService] Active main subscription found: ${currentSub.subscription.name} (ID: ${currentSub.subscription_id})`);
            console.log(`[SubscriptionsService] Current plan price: ${currentSub.subscription.price}, New plan price: ${plan.price}`);

            // Restriction: Re-subscribing same plan
            if (currentSub.subscription_id === planId) {
                throw new BadRequestException('Your current plan is still active.');
            }

            // Restriction: Upgrade only (if active plan is not free)
            if (currentSub.subscription.name !== 'free' && Number(plan.price) <= Number(currentSub.subscription.price)) {
                console.warn(`[SubscriptionsService] Downgrade attempt: ${currentSub.subscription.price} -> ${plan.price}`);
                throw new BadRequestException('Downgrades are not allowed until the current plan expires.');
            }

            // Read upgrade mode to determine pricing
            const upgradeMode = await this.readUpgradeMode();
            console.log(`[SubscriptionsService] ========================================`);
            console.log(`[SubscriptionsService] UPGRADE MODE: ${upgradeMode.toUpperCase()}`);
            console.log(`[SubscriptionsService] ========================================`);

            if (upgradeMode === 'payment') {
                // Payment mode: Calculate prorated charge
                amountToPay = this.calculateProrationCharge(currentSub, plan);
                console.log(`[SubscriptionsService] ✅ PAYMENT MODE - Prorated amount: ${amountToPay}`);
                console.log(`[SubscriptionsService]    - Credit for unused time applied`);
                console.log(`[SubscriptionsService]    - Limits will be FRESH (no carry forward)`);
            } else {
                // Config mode: Charge full price (no proration)
                amountToPay = Number(plan.price);
                console.log(`[SubscriptionsService] ✅ CONFIG MODE - Full price: ${amountToPay}`);
                console.log(`[SubscriptionsService]    - NO proration (full amount charged)`);
                console.log(`[SubscriptionsService]    - Limits will be MERGED (old remaining + new max)`);
            }
        } else {
            console.log(`[SubscriptionsService] No active main subscription found - charging full price: ${amountToPay}`);
        }

        console.log(`[SubscriptionsService] ========================================`);
        console.log(`[SubscriptionsService] CREATING PAYMENT ORDER`);
        console.log(`[SubscriptionsService] ========================================`);
        console.log(`[SubscriptionsService] User ID: ${userId}`);
        console.log(`[SubscriptionsService] Plan ID: ${planId}`);
        console.log(`[SubscriptionsService] Plan Name: ${plan.name}`);
        console.log(`[SubscriptionsService] Plan Price: $${plan.price}`);
        console.log(`[SubscriptionsService] Amount to Pay: $${amountToPay}`);
        console.log(`[SubscriptionsService] ========================================`);

        try {
            const provider = await this.paymentGatewayFactory.getActiveProvider();
            console.log(`[SubscriptionsService] Payment Provider: ${provider.getProviderName()}`);

            const result = await provider.createCheckoutSession(
                amountToPay,
                'USD',
                planId,
                origin || '',
                user?.email || undefined,
            );

            console.log(`[SubscriptionsService] ✅ ${provider.getProviderName()} checkout session created`);
            console.log(`[SubscriptionsService]    - Order ID: ${result.orderId}`);
            console.log(`[SubscriptionsService]    - Amount Sent to ${provider.getProviderName()}: $${amountToPay}`);
            console.log(`[SubscriptionsService]    - Redirect URL: ${result.redirectUrl}`);
            console.log(`[SubscriptionsService] ========================================`);

            return {
                provider: provider.getProviderName(),
                orderId: result.orderId,
                redirectUrl: result.redirectUrl,
                amount: amountToPay,
                currency: 'USD',
            };
        } catch (error: any) {
            console.error('[SubscriptionsService] ❌ Payment Order Error:', error);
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

            // TASK 12.1: Check if plan is add-on
            const isAddonPurchase = plan.is_addon;
            console.log(`[Subscriptions] Processing ${isAddonPurchase ? 'add-on' : 'main plan'} purchase`);

            const currentSub = await transactionalManager.findOne(UserSubscription, {
                where: { user_id: userId, status: SubscriptionStatus.ACTIVE },
                relations: ['subscription'],
                order: { start_date: 'DESC' }
            });

            // Read upgrade mode to determine how to handle limits (only for main plans)
            const upgradeMode = isAddonPurchase ? null : await this.readUpgradeMode();
            if (!isAddonPurchase) {
                console.log(`[Subscriptions] Processing upgrade in ${upgradeMode} mode`);
            }

            // Calculate limits based on mode (only for main plans)
            let newLimits: {
                remaining_resumes_download: number;
                remaining_cover_letters_download: number;
                remaining_jobs_apply: number;
                remaining_jobs_tailor: number;
                remaining_ats_checks: number;
                remaining_job_match: number;
                remaining_resumes_build: number;
            };

            if (isAddonPurchase) {
                // TASK 12.4: For add-ons, set limits from plan definition (snapshot)
                newLimits = {
                    remaining_resumes_download: plan.max_resumes_download,
                    remaining_cover_letters_download: plan.max_cover_letters_download,
                    remaining_jobs_apply: plan.max_jobs_apply,
                    remaining_jobs_tailor: plan.max_jobs_tailor,
                    remaining_ats_checks: plan.max_ats_checks,
                    remaining_job_match: plan.max_job_match,
                    remaining_resumes_build: plan.max_resumes_build,
                };
                console.log(`[Subscriptions] Add-on: Limits set from plan definition`);
            } else if (upgradeMode === 'payment') {
                // Payment mode: Fresh limits from new plan (no carry forward)
                newLimits = {
                    remaining_resumes_download: plan.max_resumes_download,
                    remaining_cover_letters_download: plan.max_cover_letters_download,
                    remaining_jobs_apply: plan.max_jobs_apply,
                    remaining_jobs_tailor: plan.max_jobs_tailor,
                    remaining_ats_checks: plan.max_ats_checks,
                    remaining_job_match: plan.max_job_match,
                    remaining_resumes_build: plan.max_resumes_build,
                };
                console.log(`[Subscriptions] Payment mode: Fresh limits assigned`);
            } else {
                // Config mode: Merge old remaining + new max
                newLimits = this.calculateMergedLimits(currentSub || null, plan);
                console.log(`[Subscriptions] Config mode: Merged limits assigned`);
                console.log(`[Subscriptions] DETAILED LIMIT BREAKDOWN:`);
                console.log(`[Subscriptions]   - Resumes: ${newLimits.remaining_resumes_download}`);
                console.log(`[Subscriptions]   - Cover Letters: ${newLimits.remaining_cover_letters_download}`);
                console.log(`[Subscriptions]   - ATS Checks: ${newLimits.remaining_ats_checks}`);
                console.log(`[Subscriptions]   - Job Matches: ${newLimits.remaining_job_match}`);
                console.log(`[Subscriptions]   - Job Applies: ${newLimits.remaining_jobs_apply}`);
                console.log(`[Subscriptions]   - Job Tailors: ${newLimits.remaining_jobs_tailor}`);
            }

            // TASK 12.2: If add-on, do NOT expire existing subscriptions
            // Deactivate current plan only if it's a main plan upgrade
            if (currentSub && !isAddonPurchase) {
                console.log(`[Subscriptions] Deactivating current plan: ${currentSub.subscription.name} in transaction`);
                currentSub.status = SubscriptionStatus.EXPIRED;
                currentSub.is_upgraded = true;
                currentSub.upgraded_type = upgradeMode;
                await transactionalManager.save(UserSubscription, currentSub);
            } else if (isAddonPurchase) {
                console.log(`[Subscriptions] Add-on purchase: preserving existing subscriptions`);
            }

            // Look up referrer information for paid subscription (only for main plans, not add-ons)
            let referrerId: string | null = null;
            let referralAmount: number | null = null;

            // TASK 12.6: Do NOT invoke CommissionService for add-ons (only for main plans)
            if (!isAddonPurchase) {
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
            } else {
                console.log(`[Subscriptions] Add-on purchase: skipping commission calculation`);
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

            // TASK 12.3: Create new UserSubscription with is_addon flag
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
                is_upgraded: false,
                upgraded_type: null,
                is_addon: isAddonPurchase, // TASK 12.3: Set is_addon flag
                // IMPORTANT: In config mode with merged limits, max should equal the merged total
                // Otherwise, max < remaining which causes display issues
                // Example: Premium plan has max=10, but merged remaining=13 (3 old + 10 new)
                // If we set max=10 and remaining=13, then current = max - remaining = -3 (wrong!)
                // Solution: Set max = remaining (the merged total) in config mode
                max_resumes_download: upgradeMode === 'config' && !isAddonPurchase ? newLimits.remaining_resumes_download : plan.max_resumes_download,
                max_cover_letters_download: upgradeMode === 'config' && !isAddonPurchase ? newLimits.remaining_cover_letters_download : plan.max_cover_letters_download,
                max_jobs_apply: upgradeMode === 'config' && !isAddonPurchase ? newLimits.remaining_jobs_apply : plan.max_jobs_apply,
                max_jobs_tailor: upgradeMode === 'config' && !isAddonPurchase ? newLimits.remaining_jobs_tailor : plan.max_jobs_tailor,
                max_ats_checks: upgradeMode === 'config' && !isAddonPurchase ? newLimits.remaining_ats_checks : plan.max_ats_checks,
                max_job_match: upgradeMode === 'config' && !isAddonPurchase ? newLimits.remaining_job_match : plan.max_job_match,
                max_resumes_build: upgradeMode === 'config' && !isAddonPurchase ? newLimits.remaining_resumes_build : plan.max_resumes_build,
                // Set remaining limits based on upgrade mode or add-on
                remaining_resumes_download: newLimits.remaining_resumes_download,
                remaining_cover_letters_download: newLimits.remaining_cover_letters_download,
                remaining_jobs_apply: newLimits.remaining_jobs_apply,
                remaining_jobs_tailor: newLimits.remaining_jobs_tailor,
                remaining_ats_checks: newLimits.remaining_ats_checks,
                remaining_job_match: newLimits.remaining_job_match,
                remaining_resumes_build: newLimits.remaining_resumes_build,
                // Consultation Benefits: Copy from plan to user subscription
                max_free_consultant: plan.max_free_consultant || 0,
                remaining_free_consultant: plan.max_free_consultant || 0,
                consultant_category_id: plan.consultant_category_id || null,
                consult_services_ids: plan.consult_services_ids || null,
                max_discount: plan.max_discount || 0,
            } as any);

            console.log(`[Subscriptions] Activating new ${isAddonPurchase ? 'add-on' : 'main'} subscription: ${plan.name} with invoice_url: ${invoiceUrl || paymentDetails.invoiceUrl || 'NULL'}, referrer_id: ${referrerId}, referral_amount: ${referralAmount}`);
            const result = await transactionalManager.save(UserSubscription, newSub);
            console.log(`[Subscriptions] Subscription saved with ID: ${result.id}, start_date: ${result.start_date.toISOString()}, invoice_url: ${result.invoice_url}, is_addon: ${result.is_addon}`);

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
            // TASK 12.6: Skip commission processing for add-ons
            const anyReferral = !isAddonPurchase ? await transactionalManager.findOne(Referral, {
                where: { referred_user_id: userId },
            }) : null;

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
                if (isAddonPurchase) {
                    console.log(`[Subscriptions] Add-on purchase: skipping referral commission processing`);
                } else {
                    console.log(`[Subscriptions] No referral record found for subscribed user ${userId}`);
                }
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
                `[Subscriptions] Failed to enqueue subscription emails for user ${userId}: ${(error as any)?.message || error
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
     * TASK 6: Implement trial status tracking
     */
    async getTrialStatus(userId: number): Promise<{
        isTrialActive: boolean;
        daysRemaining: number;
        trialEndDate: Date | null;
        expiringSoon: boolean;
        message: string;
    }> {
        const activeSub = await this.getMainSubscription(userId);

        if (!activeSub) {
            return {
                isTrialActive: false,
                daysRemaining: 0,
                trialEndDate: null,
                expiringSoon: false,
                message: 'No active subscription',
            };
        }

        if (!activeSub.trial_active || !activeSub.trial_end_date) {
            return {
                isTrialActive: false,
                daysRemaining: 0,
                trialEndDate: null,
                expiringSoon: false,
                message: `You are on the ${activeSub.subscription.name} plan (paid)`,
            };
        }

        const now = new Date();
        const trialEndDate = new Date(activeSub.trial_end_date);
        const diffInMs = trialEndDate.getTime() - now.getTime();

        // TASK 6.2: Calculate daysRemaining: CEIL((trial_end_date - now) / 86400000)
        const daysRemaining = Math.ceil(diffInMs / 86400000);

        // TASK 6.5: Handle expired trials (trial_end_date < now)
        if (daysRemaining <= 0) {
            return {
                isTrialActive: false,
                daysRemaining: 0,
                trialEndDate: trialEndDate,
                expiringSoon: false,
                message: `Your trial has expired on ${trialEndDate.toDateString()}`,
            };
        }

        // TASK 6.3: Return expiringSoon flag (true if <= 3 days remaining)
        const expiringSoon = daysRemaining <= 3;

        return {
            isTrialActive: true,
            daysRemaining: Math.max(0, daysRemaining),
            trialEndDate: trialEndDate,
            expiringSoon: expiringSoon,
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
     * CHECK TRIAL ELIGIBILITY
     * Determines if a user can start a free trial
     * Rules:
     * 1. Must be on Free plan (not Basic or Premium)
     * 2. Must not have used trial before (one trial per user lifetime)
     */
    async checkTrialEligibility(userId: number): Promise<{
        eligible: boolean;
        reason: string;
        currentPlan: string | null;
        hadTrialBefore: boolean;
    }> {
        // Check current subscription
        const currentSub = await this.getMainSubscription(userId);
        const currentPlan = currentSub ? currentSub.subscription.name : null;

        // Rule 1: Can't start trial if already on paid plan
        if (currentSub && currentSub.subscription.name !== 'free') {
            return {
                eligible: false,
                reason: `You are currently on the ${currentSub.subscription.name} plan. Free trials are only available for users on the Free plan.`,
                currentPlan: currentPlan,
                hadTrialBefore: false, // Don't need to check if already ineligible
            };
        }

        // Rule 2: Can't start trial if already had one before
        const hadTrialBefore = await this.userSubscriptionRepo.findOne({
            where: { user_id: userId, trial_active: true }
        });

        if (hadTrialBefore) {
            return {
                eligible: false,
                reason: 'You have already used your free trial. Please upgrade to a paid plan to access premium features.',
                currentPlan: currentPlan,
                hadTrialBefore: true,
            };
        }

        // User is eligible!
        return {
            eligible: true,
            reason: 'You are eligible to start a free trial!',
            currentPlan: currentPlan,
            hadTrialBefore: false,
        };
    }

    /**
     * ENFORCE TRIAL RESTRICTIONS
     * Block premium features if trial has expired
     */
    async enforceTrialRestrictions(userId: number): Promise<{ allowed: boolean; message?: string }> {
        const activeSub = await this.getMainSubscription(userId);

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
        const activeSub = await this.getMainSubscription(userId);

        if (!activeSub || !activeSub.trial_active) {
            throw new BadRequestException('User does not have an active trial to extend');
        }

        const currentTrialEndDate = new Date(activeSub.trial_end_date || new Date());
        const newTrialEndDate = new Date(currentTrialEndDate.getTime() + additionalDays * 24 * 60 * 60 * 1000);

        activeSub.trial_end_date = newTrialEndDate;
        activeSub.end_date = newTrialEndDate;

        const updated = await this.userSubscriptionRepo.save(activeSub);
        console.log(`[Subscriptions] Extended trial for user ${userId} by ${additionalDays} days, new end date: ${newTrialEndDate.toISOString()}`);
        return updated;
    }

    /**
     * TASK 16: Create trial upgrade endpoint
     * Allow users on trial to upgrade to paid plan early
     */
    async upgradeFromTrial(userId: number, planId: number, origin?: string) {
        console.log(`[SubscriptionsService] Starting trial upgrade for user ${userId}, plan ${planId}`);

        // Get current subscription and verify it's a trial
        const currentSub = await this.getMainSubscription(userId);
        if (!currentSub || !currentSub.trial_active) {
            throw new BadRequestException('User does not have an active trial subscription');
        }

        const plan = await this.subscriptionRepo.findOne({ where: { id: planId } });
        if (!plan) {
            throw new NotFoundException('Plan not found');
        }

        // Validate that the target plan is not a trial or addon
        if (plan.is_trial) {
            throw new BadRequestException('Cannot upgrade from trial to another trial plan');
        }
        if (plan.is_addon) {
            throw new BadRequestException('Cannot upgrade from trial to an add-on plan');
        }

        const user = await this.userSubscriptionRepo.manager.findOne(User, {
            where: { id: userId },
            select: ['id', 'email'],
        });

        // TASK 16.4: Charge full plan price
        const amountToPay = Number(plan.price);
        console.log(`[SubscriptionsService] Trial upgrade: charging full price ${amountToPay} for ${plan.name}`);

        // TASK 16.5: Apply Payment_Mode or Config_Mode based on configuration
        const upgradeMode = await this.readUpgradeMode();
        console.log(`[SubscriptionsService] Trial upgrade mode: ${upgradeMode}`);

        try {
            const provider = await this.paymentGatewayFactory.getActiveProvider();
            const result = await provider.createCheckoutSession(
                amountToPay,
                'USD',
                planId,
                origin || '',
                user?.email || undefined,
            );

            console.log(`[SubscriptionsService] ${provider.getProviderName()} trial upgrade order created: ${result.orderId}`);

            return {
                provider: provider.getProviderName(),
                orderId: result.orderId,
                redirectUrl: result.redirectUrl,
                amount: amountToPay,
                currency: 'USD',
                isTrialUpgrade: true,
                upgradeMode: upgradeMode,
            };
        } catch (error: any) {
            console.error('[SubscriptionsService] Trial upgrade payment order error:', error);
            throw new BadRequestException(error.message || 'Could not create trial upgrade payment order');
        }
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

        const activeSub = await this.getMainSubscription(userId);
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
     * TASK 14: Consume usage limit with add-on support
     * Decrements limits from subscriptions expiring soonest first
     * 
     * CRITICAL: For 'resume' action, resume_origin determines which limit to decrement:
     * - 'user_builder' → remaining_resumes_downloaded (normal resume downloads)
     * - 'ai_generated' → remaining_job_tailored (job-tailored resumes)
     */
    async consumeLimit(
        userId: number,
        action: 'resume' | 'cover_letter' | 'ats' | 'match' | 'apply' | 'tailor' | 'build',
        resumeOrigin?: 'user_builder' | 'ai_generated' | 'user_upload' | 'system_placeholder'
    ): Promise<{ success: boolean; message?: string }> {
        console.log(`[Subscriptions] consumeLimit called for user ${userId}, action: ${action}, resumeOrigin: ${resumeOrigin}`);

        // TASK 14.2: Get all active subscriptions sorted by end_date ASC (expire soonest first)
        const activeSubs = await this.getActiveSubscriptions(userId);

        if (activeSubs.length === 0) {
            return {
                success: false,
                message: 'No active subscription found. Please upgrade your plan.'
            };
        }

        // Map action to field names
        let remainingField: keyof UserSubscription;
        let actionName: string;

        switch (action) {
            case 'resume':
                // ALL resume downloads use the same download limit
                // regardless of resume_origin (user_builder, ai_generated, etc.)
                remainingField = 'remaining_resumes_download';
                actionName = 'resume downloads';
                console.log(`[Subscriptions] Consuming resume download - User: ${userId}, Origin: ${resumeOrigin}`);
                break;
            case 'cover_letter':
                remainingField = 'remaining_cover_letters_download';
                actionName = 'cover letter downloads';
                break;
            case 'ats':
                remainingField = 'remaining_ats_checks';
                actionName = 'ATS checks';
                break;
            case 'match':
                remainingField = 'remaining_job_match';
                actionName = 'job matches';
                break;
            case 'apply':
                remainingField = 'remaining_jobs_apply';
                actionName = 'job applications';
                break;
            case 'tailor':
                remainingField = 'remaining_jobs_tailor';
                actionName = 'job tailoring';
                break;
            case 'build':
                remainingField = 'remaining_resumes_build';
                actionName = 'resume builds';
                break;
            default:
                return { success: false, message: 'Invalid action type' };
        }

        // TASK 14.3: Decrement remaining limit from first subscription with available quota
        for (const sub of activeSubs) {
            const remaining = sub[remainingField] as number;

            if (remaining > 0) {
                // TASK 14.5: Update database atomically to prevent race conditions
                try {
                    const updateResult = await this.userSubscriptionRepo
                        .createQueryBuilder()
                        .update(UserSubscription)
                        .set({ [remainingField]: () => `${remainingField} - 1` })
                        .where('id = :id', { id: sub.id })
                        .andWhere(`${remainingField} > 0`) // Ensure we don't go negative
                        .execute();

                    if (updateResult.affected && updateResult.affected > 0) {
                        console.log(
                            `[Subscriptions] Consumed 1 ${actionName} from subscription ${sub.id} ` +
                            `(${sub.subscription.name}, is_addon: ${sub.is_addon}, resume_origin: ${resumeOrigin}). ` +
                            `Remaining: ${remaining - 1}`
                        );
                        return { success: true };
                    } else {
                        // Race condition: another request consumed the last quota
                        console.warn(
                            `[Subscriptions] Race condition detected for subscription ${sub.id}. ` +
                            `Trying next subscription.`
                        );
                        // TASK 14.4: If first subscription reaches 0, move to next subscription
                        continue;
                    }
                } catch (error) {
                    console.error(
                        `[Subscriptions] Error consuming limit from subscription ${sub.id}:`,
                        error instanceof Error ? error.message : String(error)
                    );
                    // Try next subscription on error
                    continue;
                }
            }
        }

        // TASK 14.6: Return error if all subscriptions have remaining=0
        return {
            success: false,
            message: `You have used all your ${actionName}. Please upgrade your plan or purchase an add-on.`
        };
    }
}
