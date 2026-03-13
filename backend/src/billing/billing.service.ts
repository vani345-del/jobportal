import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { UserSubscription, SubscriptionStatus } from '../users/entities/user-subscription.entity';
import { SubscriptionsService } from '../subscriptions/subscriptions.service';

@Injectable()
export class BillingService {
    constructor(
        @InjectRepository(UserSubscription)
        private userSubscriptionRepo: Repository<UserSubscription>,
        private subscriptionsService: SubscriptionsService,
    ) { }

    async getCurrentPlan(userId: number) {
        console.log(`[BillingService] Getting current plan for user ${userId}`);
        const activeSub = await this.subscriptionsService.getActiveSubscription(userId);
        console.log(`[BillingService] Active subscription:`, activeSub);

        if (!activeSub) {
            console.log(`[BillingService] No active subscription found for user ${userId}`);
            return null;
        }

        const result = {
            ...activeSub.subscription,
            ...activeSub,
            id: activeSub.id,
            name: activeSub.subscription.name,
            price: activeSub.subscription.price,
            status: activeSub.status
        };

        console.log(`[BillingService] Returning plan data:`, result);
        return result;
    }

    async getInvoices(userId: number) {
        return this.userSubscriptionRepo.find({
            where: { user_id: userId },
            relations: ['subscription'],
            order: { created_at: 'DESC' }
        });
    }

    async getUsage(userId: number) {
        // For now, let's aggregate some basic usage stats
        const activeSub = await this.subscriptionsService.getActiveSubscription(userId);
        if (!activeSub) return null;

        const config = await this.subscriptionsService.canPerformAction(userId, 'resume'); // Just to get config? No, SubscriptionsService needs a helper to get usage

        // I'll call a new helper in SubscriptionsService to get the counts
        return this.subscriptionsService.getUsageStats(userId);
    }
}
