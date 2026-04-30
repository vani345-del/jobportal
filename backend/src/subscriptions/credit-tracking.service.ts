import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { PlanCreditTracking } from './entities/plan-credit-tracking.entity';

export interface TrackCreditParams {
  userId: number;
  subscriptionId: number;
  userSubscriptionId: number;
  creditType: string;
  resumeId?: number;
  consultationId?: number;
  createdBy?: number;
}

export interface CreditUsageSummary {
  creditType: string;
  count: number;
  lastUsed: Date;
}

@Injectable()
export class CreditTrackingService {
  private readonly logger = new Logger(CreditTrackingService.name);

  constructor(
    @InjectRepository(PlanCreditTracking)
    private readonly creditTrackingRepo: Repository<PlanCreditTracking>,
  ) {}

  /**
   * Track credit usage
   * This method is non-blocking - if tracking fails, it logs the error but doesn't throw
   */
  async trackCreditUsage(params: TrackCreditParams): Promise<void> {
    try {
      this.logger.log({
        event: 'credit_tracking_start',
        userId: params.userId,
        creditType: params.creditType,
        userSubscriptionId: params.userSubscriptionId,
        resumeId: params.resumeId,
        consultationId: params.consultationId,
        timestamp: new Date().toISOString(),
      });

      const tracking = this.creditTrackingRepo.create({
        user_id: params.userId,
        subscription_id: params.subscriptionId,
        user_subscription_id: params.userSubscriptionId,
        credit_type: params.creditType,
        resume_id: params.resumeId || null,
        consultation_id: params.consultationId || null,
        created_by: params.createdBy || params.userId,
        updated_by: params.createdBy || params.userId,
      });

      const savedTracking = await this.creditTrackingRepo.save(tracking);

      this.logger.log({
        event: 'credit_tracked_success',
        trackingId: savedTracking.id,
        userId: params.userId,
        creditType: params.creditType,
        userSubscriptionId: params.userSubscriptionId,
        resumeId: params.resumeId,
        consultationId: params.consultationId,
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      // Non-blocking: log error but don't throw
      this.logger.error({
        event: 'credit_tracking_failed',
        error: error instanceof Error ? error.message : String(error),
        stack: error instanceof Error ? error.stack : undefined,
        params,
        timestamp: new Date().toISOString(),
      });
    }
  }

  /**
   * Get credit usage history for a user
   */
  async getCreditHistory(
    userId: number,
    options?: {
      creditType?: string;
      startDate?: Date;
      endDate?: Date;
      limit?: number;
    },
  ): Promise<PlanCreditTracking[]> {
    const query = this.creditTrackingRepo
      .createQueryBuilder('tracking')
      .where('tracking.user_id = :userId', { userId })
      .orderBy('tracking.created_date', 'DESC');

    if (options?.creditType) {
      query.andWhere('tracking.credit_type = :creditType', {
        creditType: options.creditType,
      });
    }

    if (options?.startDate) {
      query.andWhere('tracking.created_date >= :startDate', {
        startDate: options.startDate,
      });
    }

    if (options?.endDate) {
      query.andWhere('tracking.created_date <= :endDate', {
        endDate: options.endDate,
      });
    }

    if (options?.limit) {
      query.limit(options.limit);
    }

    return await query.getMany();
  }

  /**
   * Get credit usage summary for a user subscription
   */
  async getSubscriptionCreditUsage(
    userSubscriptionId: number,
  ): Promise<CreditUsageSummary[]> {
    const results = await this.creditTrackingRepo
      .createQueryBuilder('tracking')
      .select('tracking.credit_type', 'creditType')
      .addSelect('COUNT(*)', 'count')
      .addSelect('MAX(tracking.created_date)', 'lastUsed')
      .where('tracking.user_subscription_id = :userSubscriptionId', {
        userSubscriptionId,
      })
      .groupBy('tracking.credit_type')
      .orderBy('count', 'DESC')
      .getRawMany();

    return results.map((r) => ({
      creditType: r.creditType,
      count: parseInt(r.count),
      lastUsed: r.lastUsed,
    }));
  }

  /**
   * Get credit usage count for specific type
   */
  async getCreditUsageCount(
    userSubscriptionId: number,
    creditType: string,
  ): Promise<number> {
    return await this.creditTrackingRepo.count({
      where: {
        user_subscription_id: userSubscriptionId,
        credit_type: creditType,
      },
    });
  }

  /**
   * Get all credit usage for a user (admin view)
   */
  async getUserCreditTracking(
    userId: number,
    options?: {
      limit?: number;
      offset?: number;
    },
  ): Promise<{ data: PlanCreditTracking[]; total: number }> {
    const query = this.creditTrackingRepo
      .createQueryBuilder('tracking')
      .leftJoinAndSelect('tracking.subscription', 'subscription')
      .leftJoinAndSelect('tracking.userSubscription', 'userSubscription')
      .where('tracking.user_id = :userId', { userId })
      .orderBy('tracking.created_date', 'DESC');

    if (options?.limit) {
      query.limit(options.limit);
    }

    if (options?.offset) {
      query.offset(options.offset);
    }

    const [data, total] = await query.getManyAndCount();

    return { data, total };
  }

  /**
   * Get credit usage analytics (admin)
   */
  async getCreditUsageAnalytics(options?: {
    startDate?: Date;
    endDate?: Date;
  }): Promise<any> {
    const query = this.creditTrackingRepo
      .createQueryBuilder('tracking')
      .select('tracking.credit_type', 'creditType')
      .addSelect('COUNT(DISTINCT tracking.user_id)', 'uniqueUsers')
      .addSelect('COUNT(*)', 'totalUsage')
      .addSelect('MIN(tracking.created_date)', 'firstUsed')
      .addSelect('MAX(tracking.created_date)', 'lastUsed')
      .groupBy('tracking.credit_type')
      .orderBy('totalUsage', 'DESC');

    if (options?.startDate) {
      query.andWhere('tracking.created_date >= :startDate', {
        startDate: options.startDate,
      });
    }

    if (options?.endDate) {
      query.andWhere('tracking.created_date <= :endDate', {
        endDate: options.endDate,
      });
    }

    const results = await query.getRawMany();

    return results.map((r) => ({
      creditType: r.creditType,
      uniqueUsers: parseInt(r.uniqueUsers),
      totalUsage: parseInt(r.totalUsage),
      firstUsed: r.firstUsed,
      lastUsed: r.lastUsed,
    }));
  }

  /**
   * Delete credit tracking records (for refunds/cancellations)
   */
  async deleteCreditTracking(
    userSubscriptionId: number,
    creditType: string,
    resourceId: number,
    resourceType: 'resume' | 'consultation',
  ): Promise<void> {
    const whereCondition: any = {
      user_subscription_id: userSubscriptionId,
      credit_type: creditType,
    };

    if (resourceType === 'resume') {
      whereCondition.resume_id = resourceId;
    } else if (resourceType === 'consultation') {
      whereCondition.consultation_id = resourceId;
    }

    await this.creditTrackingRepo.delete(whereCondition);

    this.logger.log({
      event: 'credit_tracking_deleted',
      userSubscriptionId,
      creditType,
      resourceId,
      resourceType,
      timestamp: new Date().toISOString(),
    });
  }
}

