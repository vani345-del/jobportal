import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Referral, ReferralStatus, ReferralStatusLabel } from '../users/entities/referral.entity';
import { User } from '../users/entities/user.entity';

@Injectable()
export class ReferralsService {
    constructor(
        @InjectRepository(Referral)
        private referralRepo: Repository<Referral>,
        @InjectRepository(User)
        private userRepo: Repository<User>,
    ) { }

    async getReferralLink(userId: number) {
        let user = await this.userRepo.findOne({
            where: { id: userId }
        });

        if (!user) throw new NotFoundException('User not found');

        if (!user.referral_code) {
            user.referral_code = 'REF-' + Math.random().toString(36).substring(2, 8).toUpperCase() + '-' + userId;
            user = await this.userRepo.save(user);
            console.log('[Referral] Generated new referral code:', user.referral_code, 'for user:', userId);
        }

        const result = {
            code: user.referral_code,
            link: `${process.env.FRONTEND_URL || 'https://careerpanda.com'}/register?ref=${user.referral_code}`
        };
        console.log('[Referral] Returning link data:', JSON.stringify(result));
        return result;
    }

    async getAnalytics(userId: number) {
        const user = await this.userRepo.findOne({ where: { id: userId } });
        if (!user) throw new NotFoundException('User not found');
        const referrals = await this.referralRepo.find({ where: { referrer_id: userId } });

        // UI "Active Referrals" should reflect referred users tracked in cp.referrals
        // (both trialing and subscribed, excluding explicitly inactive entries).
        const activeReferrals = referrals.filter(
            (r) => r.status !== ReferralStatus.INACTIVE,
        ).length;
        const subscribedReferrals = referrals.filter(
            (r) => r.status === ReferralStatus.ACTIVE,
        ).length;

        // Use referral_click_count from users table instead of referral_clicks table
        const clicks = user.referral_click_count || 0;

        // Conversion Rate = (Active Referrals / Total Clicks) × 100
        // Conversion uses subscribed referrals only.
        const conversionRate = clicks > 0 ? (subscribedReferrals / clicks) * 100 : 0;
        const bonusTierProgress = activeReferrals % 50;
        const nextBonusAt = 50 - bonusTierProgress;

        return {
            totalEarnings: Number(user.commission_balance) || 0,
            activeReferrals,
            conversionRate: Number(conversionRate.toFixed(1)),
            bonusTierProgress,
            nextBonusAt,
            totalClicks: clicks
        };
    }

    async getHistory(userId: number) {
        const referrals = await this.referralRepo.find({
            where: { referrer_id: userId },
            relations: ['referred_user'],
            order: { created_on: 'DESC' }
        });

        // Map status enum to string labels for frontend
        return referrals.map(ref => ({
            ...ref,
            status: ReferralStatusLabel[ref.status] || 'unknown',
            commission_amount: Number(ref.commission_amount) || 0,
            subscription_id: ref.subscription_id ?? null,
        }));
    }

    // Referral click tracking removed - using referral_click_count in users table instead
    // Click count is incremented when user successfully completes registration (in createReferralAttribution)
    async trackClick(refCode: string, ip: string, userAgent: string) {
        // This endpoint is deprecated - cp.referral_clicks table has been removed
        // Click tracking now happens automatically during user registration
        return { success: true, message: 'Click tracking deprecated - handled during registration' };
    }
}
