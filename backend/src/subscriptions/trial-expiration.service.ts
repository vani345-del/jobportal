import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, LessThanOrEqual } from 'typeorm';
import { UserSubscription, SubscriptionStatus } from '../users/entities/user-subscription.entity';
import { Subscription } from '../users/entities/subscription.entity';
import { User } from '../users/entities/user.entity';
import { Transaction, TransactionType } from '../billing/entities/transaction.entity';
import { SubscriptionsService } from './subscriptions.service';
import { PaymentGatewayFactory } from './payment-gateway.factory';
import { CommissionService } from '../referrals/commission/commission.service';
import { EmailNotificationService } from '../email/email-notification.service';
import { EmailCustomTags } from '../email/email-custom-tags';

/**
 * TASK 7: Trial Expiration Cron Job
 * Runs daily at 00:00 UTC to process expired trials
 */
@Injectable()
export class TrialExpirationService {
    private readonly logger = new Logger(TrialExpirationService.name);

    constructor(
        @InjectRepository(UserSubscription)
        private userSubscriptionRepo: Repository<UserSubscription>,
        @InjectRepository(Subscription)
        private subscriptionRepo: Repository<Subscription>,
        @InjectRepository(User)
        private userRepo: Repository<User>,
        @InjectRepository(Transaction)
        private transactionRepo: Repository<Transaction>,
        private subscriptionsService: SubscriptionsService,
        private paymentGatewayFactory: PaymentGatewayFactory,
        private commissionService: CommissionService,
        private emailNotificationService: EmailNotificationService,
    ) {}

    /**
     * TASK 7.2: Schedule to run daily at 00:00 UTC
     */
    @Cron(CronExpression.EVERY_DAY_AT_MIDNIGHT, {
        name: 'trial-expiration-check',
        timeZone: 'UTC',
    })
    async handleTrialExpiration() {
        this.logger.log('[TrialExpiration] Starting daily trial expiration check at 00:00 UTC');

        try {
            const now = new Date();
            
            // TASK 7.3: Query all subscriptions where trial_active=true AND trial_end_date <= now
            const expiredTrials = await this.userSubscriptionRepo.find({
                where: {
                    trial_active: true,
                    trial_end_date: LessThanOrEqual(now),
                    status: SubscriptionStatus.ACTIVE,
                },
                relations: ['subscription', 'user'],
            });

            this.logger.log(`[TrialExpiration] Found ${expiredTrials.length} expired trial(s) to process`);

            if (expiredTrials.length === 0) {
                this.logger.log('[TrialExpiration] No expired trials found. Job complete.');
                return;
            }

            // TASK 7.4: Process in batches of 100 to avoid memory issues
            const BATCH_SIZE = 100;
            let processedCount = 0;
            let successCount = 0;
            let failureCount = 0;

            for (let i = 0; i < expiredTrials.length; i += BATCH_SIZE) {
                const batch = expiredTrials.slice(i, i + BATCH_SIZE);
                this.logger.log(`[TrialExpiration] Processing batch ${Math.floor(i / BATCH_SIZE) + 1}: ${batch.length} trials`);

                // TASK 7.5: For each expired trial, call processTrialExpiration(userSubscription)
                for (const trial of batch) {
                    try {
                        this.logger.log(`[TrialExpiration] Processing trial for user ${trial.user_id}, subscription ${trial.id}`);
                        await this.processTrialExpiration(trial);
                        successCount++;
                        processedCount++;
                    } catch (error) {
                        // TASK 7.6: Add comprehensive logging for monitoring
                        this.logger.error(
                            `[TrialExpiration] Failed to process trial for user ${trial.user_id}, subscription ${trial.id}`,
                            error instanceof Error ? error.stack : String(error)
                        );
                        failureCount++;
                        processedCount++;
                        // Continue processing remaining trials even if one fails
                    }
                }

                // Small delay between batches to avoid overwhelming the database
                if (i + BATCH_SIZE < expiredTrials.length) {
                    await new Promise(resolve => setTimeout(resolve, 1000));
                }
            }

            // TASK 7.6: Comprehensive logging for monitoring
            this.logger.log(
                `[TrialExpiration] Job complete. Processed: ${processedCount}, Success: ${successCount}, Failed: ${failureCount}`
            );
        } catch (error) {
            this.logger.error(
                '[TrialExpiration] Critical error in trial expiration job',
                error instanceof Error ? error.stack : String(error)
            );
        }
    }

    /**
     * TASK 9.7: Send "Trial Expiring Soon" reminders (3 days before)
     * Runs daily at 09:00 UTC
     */
    @Cron(CronExpression.EVERY_DAY_AT_9AM, {
        name: 'trial-expiring-soon-reminders',
        timeZone: 'UTC',
    })
    async sendTrialExpiringReminders() {
        this.logger.log('[TrialExpiration] Starting trial expiring soon reminder check at 09:00 UTC');

        try {
            const now = new Date();
            const threeDaysFromNow = new Date(now.getTime() + 3 * 24 * 60 * 60 * 1000);
            const fourDaysFromNow = new Date(now.getTime() + 4 * 24 * 60 * 60 * 1000);

            // Find trials expiring in 3 days (between 3 and 4 days from now)
            const expiringTrials = await this.userSubscriptionRepo
                .createQueryBuilder('us')
                .leftJoinAndSelect('us.subscription', 'subscription')
                .where('us.trial_active = :active', { active: true })
                .andWhere('us.status = :status', { status: SubscriptionStatus.ACTIVE })
                .andWhere('us.trial_end_date >= :threeDays', { threeDays: threeDaysFromNow })
                .andWhere('us.trial_end_date < :fourDays', { fourDays: fourDaysFromNow })
                .getMany();

            this.logger.log(`[TrialExpiration] Found ${expiringTrials.length} trial(s) expiring in 3 days`);

            for (const trial of expiringTrials) {
                try {
                    const daysRemaining = Math.ceil(
                        (new Date(trial.trial_end_date!).getTime() - now.getTime()) / (1000 * 60 * 60 * 24)
                    );

                    await this.emailNotificationService.sendToUserByTag({
                        userId: trial.user_id,
                        customTag: EmailCustomTags.STUDENT_TRIAL_EXPIRING_SOON,
                        role: 'STUDENT',
                        variables: {
                            plan_name: trial.subscription.name,
                            days_remaining: daysRemaining,
                            trial_end_date: trial.trial_end_date?.toDateString() || 'N/A',
                            plan_price: trial.subscription.price,
                        },
                        eventName: 'trial_expiring_soon',
                        entityId: `${trial.id}`,
                        featureFlagKey: 'EMAIL_FEATURE_SUBSCRIPTIONS_ENABLED',
                    });

                    this.logger.log(`[TrialExpiration] Sent expiring soon reminder to user ${trial.user_id}`);
                } catch (error) {
                    this.logger.error(
                        `[TrialExpiration] Failed to send expiring reminder to user ${trial.user_id}`,
                        error instanceof Error ? error.stack : String(error)
                    );
                }
            }

            this.logger.log(`[TrialExpiration] Expiring soon reminders complete. Sent ${expiringTrials.length} emails.`);
        } catch (error) {
            this.logger.error(
                '[TrialExpiration] Critical error in trial expiring reminders job',
                error instanceof Error ? error.stack : String(error)
            );
        }
    }

    /**
     * TASK 13.5: Send "Add-on Expiring Soon" reminders (3 days before)
     * Runs daily at 10:00 UTC
     */
    @Cron(CronExpression.EVERY_DAY_AT_10AM, {
        name: 'addon-expiring-soon-reminders',
        timeZone: 'UTC',
    })
    async sendAddonExpiringReminders() {
        this.logger.log('[AddonExpiration] Starting add-on expiring soon reminder check at 10:00 UTC');

        try {
            const now = new Date();
            const threeDaysFromNow = new Date(now.getTime() + 3 * 24 * 60 * 60 * 1000);
            const fourDaysFromNow = new Date(now.getTime() + 4 * 24 * 60 * 60 * 1000);

            // Find add-ons expiring in 3 days (between 3 and 4 days from now)
            const expiringAddons = await this.userSubscriptionRepo
                .createQueryBuilder('us')
                .leftJoinAndSelect('us.subscription', 'subscription')
                .where('us.is_addon = :isAddon', { isAddon: true })
                .andWhere('us.status = :status', { status: SubscriptionStatus.ACTIVE })
                .andWhere('us.end_date >= :threeDays', { threeDays: threeDaysFromNow })
                .andWhere('us.end_date < :fourDays', { fourDays: fourDaysFromNow })
                .getMany();

            this.logger.log(`[AddonExpiration] Found ${expiringAddons.length} add-on(s) expiring in 3 days`);

            for (const addon of expiringAddons) {
                try {
                    const endDate = addon.end_date ? new Date(addon.end_date) : new Date();
                    const daysRemaining = Math.ceil(
                        (endDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)
                    );

                    await this.emailNotificationService.sendToUserByTag({
                        userId: addon.user_id,
                        customTag: EmailCustomTags.STUDENT_ADDON_EXPIRING_SOON,
                        role: 'STUDENT',
                        variables: {
                            addon_name: addon.subscription.name,
                            days_remaining: daysRemaining,
                            expiration_date: endDate.toDateString(),
                            addon_price: addon.subscription.price,
                        },
                        eventName: 'addon_expiring_soon',
                        entityId: `${addon.id}`,
                        featureFlagKey: 'EMAIL_FEATURE_SUBSCRIPTIONS_ENABLED',
                    });

                    this.logger.log(`[AddonExpiration] Sent expiring soon reminder to user ${addon.user_id} for add-on ${addon.subscription.name}`);
                } catch (error) {
                    this.logger.error(
                        `[AddonExpiration] Failed to send expiring reminder to user ${addon.user_id}`,
                        error instanceof Error ? error.stack : String(error)
                    );
                }
            }

            this.logger.log(`[AddonExpiration] Expiring soon reminders complete. Sent ${expiringAddons.length} emails.`);
        } catch (error) {
            this.logger.error(
                '[AddonExpiration] Critical error in add-on expiring reminders job',
                error instanceof Error ? error.stack : String(error)
            );
        }
    }

    /**
     * TASK 3.2: Send "Regular Subscription Expiring Soon" reminders (3 days before)
     * Runs daily at 11:00 UTC
     */
    @Cron(CronExpression.EVERY_DAY_AT_11AM, {
        name: 'regular-subscription-expiring-soon-reminders',
        timeZone: 'UTC',
    })
    async sendRegularSubscriptionExpiringReminders() {
        this.logger.log('[RegularExpiringReminder] Starting regular subscription expiring soon reminder check at 11:00 UTC');

        try {
            const now = new Date();
            const threeDaysFromNow = new Date(now.getTime() + 3 * 24 * 60 * 60 * 1000);
            const fourDaysFromNow = new Date(now.getTime() + 4 * 24 * 60 * 60 * 1000);

            // Find regular subscriptions expiring in 3 days (between 3 and 4 days from now)
            const expiringRegularSubscriptions = await this.userSubscriptionRepo
                .createQueryBuilder('us')
                .leftJoinAndSelect('us.subscription', 'subscription')
                .where('us.trial_active = :trialActive', { trialActive: false })
                .andWhere('us.is_addon = :isAddon', { isAddon: false })
                .andWhere('us.status = :status', { status: SubscriptionStatus.ACTIVE })
                .andWhere('us.end_date >= :threeDays', { threeDays: threeDaysFromNow })
                .andWhere('us.end_date < :fourDays', { fourDays: fourDaysFromNow })
                .getMany();

            this.logger.log(`[RegularExpiringReminder] Found ${expiringRegularSubscriptions.length} regular subscription(s) expiring in 3 days`);

            for (const subscription of expiringRegularSubscriptions) {
                try {
                    const endDate = subscription.end_date ? new Date(subscription.end_date) : new Date();
                    const daysRemaining = Math.ceil(
                        (endDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)
                    );

                    await this.emailNotificationService.sendToUserByTag({
                        userId: subscription.user_id,
                        customTag: EmailCustomTags.STUDENT_PLAN_EXPIRY_3D,
                        role: 'STUDENT',
                        variables: {
                            plan_name: subscription.subscription.name,
                            expiration_date: endDate.toDateString(),
                            days_remaining: daysRemaining,
                        },
                        eventName: 'regular_subscription_expiring_soon',
                        entityId: `${subscription.id}`,
                        featureFlagKey: 'EMAIL_FEATURE_SUBSCRIPTIONS_ENABLED',
                    });

                    this.logger.log(`[RegularExpiringReminder] Sent expiring soon reminder to user ${subscription.user_id} for plan ${subscription.subscription.name}`);
                } catch (error) {
                    this.logger.error(
                        `[RegularExpiringReminder] Failed to send expiring reminder to user ${subscription.user_id}`,
                        error instanceof Error ? error.stack : String(error)
                    );
                }
            }

            this.logger.log(`[RegularExpiringReminder] Expiring soon reminders complete. Sent ${expiringRegularSubscriptions.length} emails.`);
        } catch (error) {
            this.logger.error(
                '[RegularExpiringReminder] Critical error in regular subscription expiring reminders job',
                error instanceof Error ? error.stack : String(error)
            );
        }
    }

    /**
     * TASK 3.1: Handle regular subscription expiration
     * Runs daily at 02:00 UTC to check for expired regular subscriptions
     */
    @Cron(CronExpression.EVERY_DAY_AT_2AM, {
        name: 'regular-subscription-expiration-check',
        timeZone: 'UTC',
    })
    async handleRegularSubscriptionExpiration() {
        this.logger.log('[RegularExpiration] Starting daily regular subscription expiration check at 02:00 UTC');

        try {
            const now = new Date();
            
            // TASK 3.1: Query all regular subscriptions where trial_active=false AND is_addon=false AND status='active' AND end_date <= now
            const expiredRegularSubscriptions = await this.userSubscriptionRepo
                .createQueryBuilder('us')
                .leftJoinAndSelect('us.subscription', 'subscription')
                .where('us.trial_active = :trialActive', { trialActive: false })
                .andWhere('us.is_addon = :isAddon', { isAddon: false })
                .andWhere('us.status = :status', { status: SubscriptionStatus.ACTIVE })
                .andWhere('us.end_date <= :now', { now })
                .getMany();

            this.logger.log(`[RegularExpiration] Found ${expiredRegularSubscriptions.length} expired regular subscription(s) to process`);

            if (expiredRegularSubscriptions.length === 0) {
                this.logger.log('[RegularExpiration] No expired regular subscriptions found. Job complete.');
                return;
            }

            // TASK 3.1: Process in batches of 100 to avoid memory issues
            const BATCH_SIZE = 100;
            let processedCount = 0;
            let successCount = 0;
            let failureCount = 0;

            for (let i = 0; i < expiredRegularSubscriptions.length; i += BATCH_SIZE) {
                const batch = expiredRegularSubscriptions.slice(i, i + BATCH_SIZE);
                this.logger.log(`[RegularExpiration] Processing batch ${Math.floor(i / BATCH_SIZE) + 1}: ${batch.length} subscriptions`);

                // TASK 3.1: For each expired subscription, set status='expired' and send expiration email
                for (const subscription of batch) {
                    try {
                        this.logger.log(`[RegularExpiration] Processing regular subscription for user ${subscription.user_id}, subscription ${subscription.id}`);
                        
                        // Set status to expired
                        subscription.status = SubscriptionStatus.EXPIRED;
                        await this.userSubscriptionRepo.save(subscription);
                        
                        // Send expiration email using STUDENT_PLAN_EXPIRED tag
                        try {
                            const endDate = subscription.end_date ? new Date(subscription.end_date) : new Date();
                            await this.emailNotificationService.sendToUserByTag({
                                userId: subscription.user_id,
                                customTag: EmailCustomTags.STUDENT_PLAN_EXPIRED,
                                role: 'STUDENT',
                                variables: {
                                    plan_name: subscription.subscription.name,
                                    expiration_date: endDate.toDateString(),
                                },
                                eventName: 'regular_subscription_expired',
                                entityId: `${subscription.id}`,
                                featureFlagKey: 'EMAIL_FEATURE_SUBSCRIPTIONS_ENABLED',
                            });
                            this.logger.log(`[RegularExpiration] Sent expiration email to user ${subscription.user_id}`);
                        } catch (emailError) {
                            // TASK 3.1: Log email failures as warnings (non-blocking)
                            this.logger.warn(
                                `[RegularExpiration] Failed to send expiration email to user ${subscription.user_id}`,
                                emailError instanceof Error ? emailError.message : String(emailError)
                            );
                        }
                        
                        successCount++;
                        processedCount++;
                    } catch (error) {
                        // TASK 3.1: Continue processing remaining subscriptions on individual failures
                        this.logger.error(
                            `[RegularExpiration] Failed to process regular subscription for user ${subscription.user_id}, subscription ${subscription.id}`,
                            error instanceof Error ? error.stack : String(error)
                        );
                        failureCount++;
                        processedCount++;
                    }
                }

                // TASK 3.1: Add 1-second delay between batches
                if (i + BATCH_SIZE < expiredRegularSubscriptions.length) {
                    await new Promise(resolve => setTimeout(resolve, 1000));
                }
            }

            // TASK 3.1: Comprehensive logging for monitoring
            this.logger.log(
                `[RegularExpiration] Job complete. Processed: ${processedCount}, Success: ${successCount}, Failed: ${failureCount}`
            );
        } catch (error) {
            // TASK 3.1: Wrap entire cron job in try-catch with critical error logging
            this.logger.error(
                '[RegularExpiration] Critical error in regular subscription expiration job',
                error instanceof Error ? error.stack : String(error)
            );
        }
    }

    /**
     * TASK 13.1-13.3: Handle add-on expiration
     * Runs daily at 01:00 UTC to check for expired add-ons
     */
    @Cron(CronExpression.EVERY_DAY_AT_1AM, {
        name: 'addon-expiration-check',
        timeZone: 'UTC',
    })
    async handleAddonExpiration() {
        this.logger.log('[AddonExpiration] Starting daily add-on expiration check at 01:00 UTC');

        try {
            const now = new Date();
            
            // TASK 13.1: Query all add-on subscriptions where end_date <= now
            const expiredAddons = await this.userSubscriptionRepo.find({
                where: {
                    is_addon: true,
                    status: SubscriptionStatus.ACTIVE,
                },
                relations: ['subscription', 'user'],
            });

            // Filter for actually expired add-ons
            const actuallyExpired = expiredAddons.filter(addon => {
                const endDate = addon.end_date ? new Date(addon.end_date) : new Date(0);
                return endDate <= now;
            });

            this.logger.log(`[AddonExpiration] Found ${actuallyExpired.length} expired add-on(s) to process`);

            if (actuallyExpired.length === 0) {
                this.logger.log('[AddonExpiration] No expired add-ons found. Job complete.');
                return;
            }

            let processedCount = 0;
            let successCount = 0;
            let failureCount = 0;

            for (const addon of actuallyExpired) {
                try {
                    this.logger.log(`[AddonExpiration] Processing expired add-on for user ${addon.user_id}, subscription ${addon.id}`);
                    
                    // TASK 13.2: Expire add-on independently from main plan
                    addon.status = SubscriptionStatus.EXPIRED;
                    await this.userSubscriptionRepo.save(addon);
                    
                    // TASK 13.3: Send "Add-on Expired" email notification
                    try {
                        const endDate = addon.end_date ? new Date(addon.end_date) : new Date();
                        await this.emailNotificationService.sendToUserByTag({
                            userId: addon.user_id,
                            customTag: EmailCustomTags.STUDENT_ADDON_EXPIRED,
                            role: 'STUDENT',
                            variables: {
                                addon_name: addon.subscription.name,
                                expiration_date: endDate.toDateString(),
                            },
                            eventName: 'addon_expired',
                            entityId: `${addon.id}`,
                            featureFlagKey: 'EMAIL_FEATURE_SUBSCRIPTIONS_ENABLED',
                        });
                        this.logger.log(`[AddonExpiration] Sent expiration email to user ${addon.user_id}`);
                    } catch (emailError) {
                        this.logger.warn(
                            `[AddonExpiration] Failed to send expiration email to user ${addon.user_id}`,
                            emailError instanceof Error ? emailError.message : String(emailError)
                        );
                    }
                    
                    successCount++;
                    processedCount++;
                } catch (error) {
                    this.logger.error(
                        `[AddonExpiration] Failed to process expired add-on for user ${addon.user_id}, subscription ${addon.id}`,
                        error instanceof Error ? error.stack : String(error)
                    );
                    failureCount++;
                    processedCount++;
                }
            }

            this.logger.log(
                `[AddonExpiration] Job complete. Processed: ${processedCount}, Success: ${successCount}, Failed: ${failureCount}`
            );
        } catch (error) {
            this.logger.error(
                '[AddonExpiration] Critical error in add-on expiration job',
                error instanceof Error ? error.stack : String(error)
            );
        }
    }

    /**
     * TASK 8: Process individual trial expiration
     * Attempts to charge user for full plan price, or downgrades to free plan on failure
     */
    private async processTrialExpiration(userSubscription: UserSubscription): Promise<void> {
        this.logger.log(`[TrialExpiration] Processing trial expiration for user ${userSubscription.user_id}, subscription ${userSubscription.id}`);

        try {
            // TASK 8.2: Get user's payment method from payment provider
            // NOTE: Current system doesn't store payment methods. 
            // For production, this would require:
            // 1. Storing stripe_customer_id/paypal_customer_id in User entity
            // 2. Storing default_payment_method_id in User entity
            // 3. Implementing payment method retrieval from provider
            
            // For now, we'll implement the failure path (downgrade to free)
            // In production, you would attempt to charge here using stored payment method
            
            const plan = userSubscription.subscription;
            const fullPrice = Number(plan.price);
            
            this.logger.warn(
                `[TrialExpiration] Payment method storage not implemented. ` +
                `Would attempt to charge user ${userSubscription.user_id} $${fullPrice} for ${plan.name} plan. ` +
                `Proceeding with downgrade to free plan.`
            );

            // TASK 8.5: If payment fails: set status='expired', create free plan subscription
            await this.handleTrialPaymentFailure(userSubscription);

        } catch (error) {
            // TASK 23.5: Log all errors with context for debugging
            this.logger.error(
                `[TrialExpiration] Error processing trial expiration for user ${userSubscription.user_id}`,
                error instanceof Error ? error.stack : String(error)
            );
            
            // TASK 23.6: Send admin alerts for critical errors
            await this.sendAdminAlert(
                'Trial Expiration Processing Failed',
                `Failed to process trial expiration for user ${userSubscription.user_id}, subscription ${userSubscription.id}. Error: ${error instanceof Error ? error.message : String(error)}`
            );
            
            throw error;
        }
    }

    /**
     * TASK 8.4: Handle successful trial payment
     * Sets trial_active=false, updates paid_amount, creates transactions
     */
    private async handleTrialPaymentSuccess(
        userSubscription: UserSubscription,
        paymentId: string,
        capturedAmount: number
    ): Promise<void> {
        this.logger.log(`[TrialExpiration] Processing successful trial payment for user ${userSubscription.user_id}`);

        await this.userSubscriptionRepo.manager.transaction(async (transactionalManager) => {
            // TASK 8.4: Set trial_active=false, update paid_amount
            userSubscription.trial_active = false;
            userSubscription.paid_amount = capturedAmount;
            userSubscription.transaction_id = paymentId;
            await transactionalManager.save(UserSubscription, userSubscription);

            // TASK 8.4: Create transaction records
            // User DEBIT transaction
            const userTransaction = transactionalManager.create(Transaction, {
                user_id: userSubscription.user_id,
                payment_id: paymentId,
                transaction_type: TransactionType.DEBIT,
                service_type: 'subscription',
                payment_mode: 'auto-charge',
                payment_amount: capturedAmount,
                currency: 'USD',
                time_zone: 'UTC',
            });
            await transactionalManager.save(Transaction, userTransaction);

            // Admin CREDIT transaction
            const adminUser = await transactionalManager.findOne(User, {
                where: { role_id: 3 }
            });

            if (adminUser) {
                const adminTransaction = transactionalManager.create(Transaction, {
                    user_id: adminUser.id,
                    payment_id: paymentId,
                    transaction_type: TransactionType.CREDIT,
                    service_type: 'subscription',
                    payment_mode: 'auto-charge',
                    payment_amount: capturedAmount,
                    currency: 'USD',
                    time_zone: 'UTC',
                });
                await transactionalManager.save(Transaction, adminTransaction);
            }

            this.logger.log(`[TrialExpiration] Transaction records created for payment ${paymentId}`);
        });

        // TASK 8.6: Invoke CommissionService for successful conversions
        // Note: CommissionService expects referralId, not userId
        // We would need to look up the referral record first
        this.logger.log(`[TrialExpiration] Trial converted to paid for user ${userSubscription.user_id}`);

        // TASK 8.7: Send email notification for success
        try {
            await this.emailNotificationService.sendToUserByTag({
                userId: userSubscription.user_id,
                customTag: EmailCustomTags.STUDENT_TRIAL_CONVERTED,
                role: 'STUDENT',
                variables: {
                    plan_name: userSubscription.subscription.name,
                    amount: capturedAmount,
                },
                eventName: 'trial_converted_to_paid',
                entityId: `${userSubscription.id}`,
                featureFlagKey: 'EMAIL_FEATURE_SUBSCRIPTIONS_ENABLED',
            });
        } catch (error) {
            this.logger.warn(
                `[TrialExpiration] Failed to send trial conversion email to user ${userSubscription.user_id}`,
                error instanceof Error ? error.message : String(error)
            );
        }
    }

    /**
     * TASK 8.5: Handle trial payment failure
     * Sets status='expired', creates free plan subscription
     */
    private async handleTrialPaymentFailure(userSubscription: UserSubscription): Promise<void> {
        this.logger.log(`[TrialExpiration] Processing trial payment failure for user ${userSubscription.user_id}`);

        await this.userSubscriptionRepo.manager.transaction(async (transactionalManager) => {
            // TASK 8.5: Set status='expired'
            userSubscription.status = SubscriptionStatus.EXPIRED;
            userSubscription.trial_active = false;
            await transactionalManager.save(UserSubscription, userSubscription);

            // TASK 8.5: Create free plan subscription
            const freePlan = await transactionalManager.findOne(Subscription, {
                where: { id: 1 } // Free plan is always ID 1
            });

            if (!freePlan) {
                this.logger.error('[TrialExpiration] CRITICAL: Free plan (id=1) not found!');
                throw new Error('Free plan not found');
            }

            const freeEndDate = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000); // 365 days

            const freeSubscription = transactionalManager.create(UserSubscription, {
                user_id: userSubscription.user_id,
                subscription_id: freePlan.id,
                // start_date will be set automatically by database default
                end_date: freeEndDate,
                status: SubscriptionStatus.ACTIVE,
                trial_active: false,
                trial_end_date: null,
                is_addon: false,
                paid_amount: 0,
                // Copy limits from free plan
                max_resumes_download: freePlan.max_resumes_download,
                max_cover_letters_download: freePlan.max_cover_letters_download,
                max_jobs_apply: freePlan.max_jobs_apply,
                max_jobs_tailor: freePlan.max_jobs_tailor,
                max_ats_checks: freePlan.max_ats_checks,
                max_job_match: freePlan.max_job_match,
                max_resumes_build: freePlan.max_resumes_build,
                remaining_resumes_download: freePlan.max_resumes_download,
                remaining_cover_letters_download: freePlan.max_cover_letters_download,
                remaining_jobs_apply: freePlan.max_jobs_apply,
                remaining_jobs_tailor: freePlan.max_jobs_tailor,
                remaining_ats_checks: freePlan.max_ats_checks,
                remaining_job_match: freePlan.max_job_match,
                remaining_resumes_build: freePlan.max_resumes_build,
            } as any);

            await transactionalManager.save(UserSubscription, freeSubscription);
            this.logger.log(`[TrialExpiration] Downgraded user ${userSubscription.user_id} to free plan`);
        });

        // TASK 8.7: Send email notification for failure
        try {
            await this.emailNotificationService.sendToUserByTag({
                userId: userSubscription.user_id,
                customTag: EmailCustomTags.STUDENT_TRIAL_PAYMENT_FAILED,
                role: 'STUDENT',
                variables: {
                    plan_name: userSubscription.subscription.name,
                    trial_end_date: userSubscription.trial_end_date?.toDateString() || 'N/A',
                },
                eventName: 'trial_payment_failed',
                entityId: `${userSubscription.id}`,
                featureFlagKey: 'EMAIL_FEATURE_SUBSCRIPTIONS_ENABLED',
            });
        } catch (error) {
            this.logger.warn(
                `[TrialExpiration] Failed to send trial failure email to user ${userSubscription.user_id}`,
                error instanceof Error ? error.message : String(error)
            );
        }
    }

    /**
     * TASK 23.6: Send admin alerts for critical errors
     * Sends email notification to all admin users
     */
    private async sendAdminAlert(subject: string, message: string): Promise<void> {
        try {
            this.logger.log(`[TrialExpiration] Sending admin alert: ${subject}`);
            
            // Send email to all admins using the email notification service
            await this.emailNotificationService.sendToAdminsByTag({
                customTag: EmailCustomTags.ADMIN_SYSTEM_ALERT,
                role: 'ADMIN',
                variables: {
                    alert_subject: subject,
                    alert_message: message,
                    timestamp: new Date().toISOString(),
                },
                eventName: 'trial_system_alert',
                entityId: `alert_${Date.now()}`,
                featureFlagKey: 'EMAIL_FEATURE_SUBSCRIPTIONS_ENABLED',
            });
            
            this.logger.log(`[TrialExpiration] Admin alert sent successfully`);
        } catch (error) {
            this.logger.error(
                `[TrialExpiration] Failed to send admin alert: ${subject}`,
                error instanceof Error ? error.stack : String(error)
            );
            // Don't throw - admin alerts should not break the main flow
        }
    }
}

