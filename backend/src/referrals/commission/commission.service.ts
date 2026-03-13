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

    async calculateCommission(referralId: number, subscriptionPrice: number, paymentId: string, _subscriptionId?: number) {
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

        // Use commission_percentage from user or default to 10%
        const percentage = Number(referral.referrer.commission_percentage) || 10;
        const commissionAmt = (subscriptionPrice * percentage) / 100;

        console.log(`[CommissionService] Calculated commission: ${commissionAmt} (${percentage}% of ${subscriptionPrice})`);

        // DEFERRED PAYOUT MODEL: Only update commission_balance, don't create payout transactions yet
        // Payout transactions (Admin DEBIT, Referrer CREDIT) will be created when user requests withdrawal
        console.log(`[CommissionService] Using deferred payout model - commission earned but not yet paid out`);

        // Update referral - DON'T update subscription_id (already set during signup with correct plan ID)
        const oldCommissionAmount = referral.commission_amount;
        const oldStatus = referral.status;

        // referral.subscription_id is already set correctly during signup - don't overwrite it
        referral.commission_amount = Number(referral.commission_amount) + commissionAmt;
        referral.status = ReferralStatus.ACTIVE;

        console.log(`[CommissionService] Updating referral ${referralId}:`);
        console.log(`  - subscription_id: ${referral.subscription_id} (unchanged - already set during signup)`);
        console.log(`  - commission_amount: ${oldCommissionAmount} → ${referral.commission_amount}`);
        console.log(`  - status: ${oldStatus} → ${referral.status} (ACTIVE)`);

        // Update Referrer Balance (Available Balance in Figma design)
        const oldBalance = referral.referrer.commission_balance;
        referral.referrer.commission_balance = Number(referral.referrer.commission_balance) + commissionAmt;
        console.log(`[CommissionService] Updating referrer ${referral.referrer.id} balance: ${oldBalance} → ${referral.referrer.commission_balance}`);

        // Optional: Bonus logic (e.g. 50 active referrals unlocked an extra 5% forever)
        const activeReferrals = await this.referralRepo.count({
            where: { referrer_id: referral.referrer.id, status: ReferralStatus.ACTIVE }
        });

        if (activeReferrals >= 50 && Number(referral.referrer.commission_percentage) < 15) {
            referral.referrer.commission_percentage = 15; // Bump percentage
            console.log(`[CommissionService] Bonus unlocked! Referrer ${referral.referrer.id} now has 15% commission`);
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
