import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Referral, ReferralStatus } from '../../users/entities/referral.entity';
import { User } from '../../users/entities/user.entity';
import { Transaction, TransactionType } from '../../billing/entities/transaction.entity';

@Injectable()
export class CommissionService {
    constructor(
        @InjectRepository(Referral)
        private referralRepo: Repository<Referral>,
        @InjectRepository(User)
        private userRepo: Repository<User>,
        @InjectRepository(Transaction)
        private transactionRepo: Repository<Transaction>,
    ) { }

    async calculateCommission(referralId: number, subscriptionPrice: number, paymentId: string, subscriptionId?: number) {
        console.log(`[CommissionService] Starting commission calculation for referral ${referralId}`);

        const referral = await this.referralRepo.findOne({
            where: { id: referralId },
            relations: ['referrer']
        });

        if (!referral) {
            console.error(`[CommissionService] Referral ${referralId} not found`);
            return false;
        }

        console.log(`[CommissionService] Found referral: referrer_id=${referral.referrer_id}, referred_user_id=${referral.referred_user_id}, current_status=${referral.status}`);

        // Always use commission_percentage from cp.users for this referrer.
        let percentage = Number(referral.referrer.commission_percentage ?? 0);
        if (!Number.isFinite(percentage) || percentage <= 0) {
            percentage = 10;
            await this.userRepo
                .createQueryBuilder()
                .update(User)
                .set({ commission_percentage: percentage as any })
                .where('id = :id', { id: referral.referrer.id })
                .andWhere('(commission_percentage IS NULL OR commission_percentage <= 0)')
                .execute();
            referral.referrer.commission_percentage = percentage;
            console.warn(`[CommissionService] Referrer ${referral.referrer.id} had invalid commission_percentage; reset to default ${percentage}%`);
        }
        const paidAmount = Number(subscriptionPrice) || 0;
        const commissionAmt = (paidAmount * percentage) / 100;

        console.log(`[CommissionService] Calculated commission: ${commissionAmt} (${percentage}% of ${subscriptionPrice})`);

        // DEFERRED PAYOUT MODEL: Only update commission_balance, don't create payout transactions yet
        // Payout transactions (Admin DEBIT, Referrer CREDIT) will be created when user requests withdrawal
        console.log(`[CommissionService] Using deferred payout model - commission earned but not yet paid out`);

        // Update referral with the first eligible paid subscription linkage.
        const oldCommissionAmount = referral.commission_amount;
        const oldStatus = referral.status;
        const wasActiveBefore = oldStatus === ReferralStatus.ACTIVE;

        if (subscriptionId) {
            referral.subscription_id = subscriptionId;
        }
        referral.commission_amount = Number(referral.commission_amount || 0) + commissionAmt;
        referral.status = ReferralStatus.ACTIVE;

        console.log(`[CommissionService] Updating referral ${referralId}:`);
        console.log(`  - subscription_id: ${referral.subscription_id}`);
        console.log(`  - commission_amount: ${oldCommissionAmount} → ${referral.commission_amount}`);
        console.log(`  - status: ${oldStatus} → ${referral.status} (ACTIVE)`);

        // Update Referrer Balance (Available Balance in Figma design)
        const oldBalance = referral.referrer.commission_balance;
        referral.referrer.commission_balance = Number(referral.referrer.commission_balance) + commissionAmt;
        console.log(`[CommissionService] Updating referrer ${referral.referrer.id} balance: ${oldBalance} → ${referral.referrer.commission_balance}`);

        // Bonus tier: every 50 active referrals grants +5% commission for future payouts.
        const activeReferralsBefore = await this.referralRepo.count({
            where: { referrer_id: referral.referrer.id, status: ReferralStatus.ACTIVE }
        });
        const activeReferralsAfter = wasActiveBefore ? activeReferralsBefore : activeReferralsBefore + 1;
        const previousMilestone = Math.floor(activeReferralsBefore / 50);
        const currentMilestone = Math.floor(activeReferralsAfter / 50);

        if (currentMilestone > previousMilestone && activeReferralsAfter >= 50) {
            const oldPercentage = Number(referral.referrer.commission_percentage ?? 0);
            referral.referrer.commission_percentage = oldPercentage + 5;
            console.log(`[CommissionService] Bonus tier reached (${activeReferralsAfter} active referrals): commission_percentage ${oldPercentage}% -> ${referral.referrer.commission_percentage}%`);
        }

        await this.userRepo.save(referral.referrer);
        console.log(`[CommissionService] Referrer saved successfully`);

        const savedReferral = await this.referralRepo.save(referral);
        console.log(`[CommissionService] Referral saved successfully: id=${savedReferral.id}, subscription_id=${savedReferral.subscription_id}, status=${savedReferral.status}, commission_amount=${savedReferral.commission_amount}`);

        // Verify the update by querying it back
        const verifyReferral = await this.referralRepo.findOne({ where: { id: referralId } });
        console.log(`[CommissionService] Verification query: subscription_id=${verifyReferral?.subscription_id}, status=${verifyReferral?.status}, commission_amount=${verifyReferral?.commission_amount}`);

        console.log(`[CommissionService] Commission summary:`);
        console.log(`  1. User paid: $${subscriptionPrice}`);
        console.log(`  2. Commission earned: $${commissionAmt} (${percentage}%)`);
        console.log(`  3. Referrer balance updated: $${oldBalance} → $${referral.referrer.commission_balance}`);
        console.log(`  4. Payout transactions will be created when referrer requests withdrawal`);

        return true;
    }

}
