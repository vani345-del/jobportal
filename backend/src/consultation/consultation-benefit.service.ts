import { Injectable, Logger, NotFoundException, ConflictException, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource } from 'typeorm';
import { UserSubscription, SubscriptionStatus } from '../users/entities/user-subscription.entity';
import { UserConsultation } from './entities/user-consultation.entity';
import { ConsultationService as ConsultationServiceEntity } from './entities/consultation-service.entity';
import { ServiceCategory } from './entities/service-category.entity';
import { CreditTrackingService } from '../subscriptions/credit-tracking.service';
import {
  EligibilityResult,
  AppliedBenefit,
  DiscountDetails,
  UserBenefitDetails,
  AggregatedBenefits,
  SubscriptionBenefitSnapshot,
} from './dto/consultation-benefit.dto';

@Injectable()
export class ConsultationBenefitService {
  private readonly logger = new Logger(ConsultationBenefitService.name);

  constructor(
    @InjectRepository(UserSubscription)
    private readonly userSubscriptionRepo: Repository<UserSubscription>,
    
    @InjectRepository(UserConsultation)
    private readonly userConsultationRepo: Repository<UserConsultation>,
    
    @InjectRepository(ConsultationServiceEntity)
    private readonly consultationServiceRepo: Repository<ConsultationServiceEntity>,
    
    @InjectRepository(ServiceCategory)
    private readonly serviceCategoryRepo: Repository<ServiceCategory>,
    
    private readonly dataSource: DataSource,
    
    private readonly creditTrackingService: CreditTrackingService,
  ) {}

  /**
   * Parse service IDs from text format (comma-separated)
   */
  private parseServiceIds(serviceIdsText: string | null): number[] {
    if (!serviceIdsText) return [];
    
    try {
      // Handle comma-separated format: "1,2,3"
      return serviceIdsText
        .split(',')
        .map(id => parseInt(id.trim()))
        .filter(id => !isNaN(id));
    } catch (error) {
      this.logger.warn(`Failed to parse service IDs: ${serviceIdsText}`, error);
      return [];
    }
  }

  /**
   * Check if a user is eligible for free consultation or discount
   */
  async checkEligibility(userId: number, serviceId: number): Promise<EligibilityResult> {
    // Ensure serviceId is a number
    const normalizedServiceId = Number(serviceId);
    
    // 1. Get all active subscriptions for user
    const activeSubscriptions = await this.getActiveSubscriptionsWithBenefits(userId);
    
    if (activeSubscriptions.length === 0) {
      return {
        eligible: false,
        benefitType: 'NONE',
        restrictionReason: 'No active subscription',
      };
    }
    
    // 2. Get service details including category
    const service = await this.consultationServiceRepo.findOne({
      where: { id: normalizedServiceId },
      relations: ['category'],
    });
    
    if (!service) {
      throw new NotFoundException('Consultation service not found');
    }
    
    // 3. Check if service is eligible for free consultation
    for (const sub of activeSubscriptions) {
      if (sub.remaining_free_consultant > 0) {
        // Check category restriction
        if (sub.consultant_category_id && sub.consultant_category_id.length > 0) {
          const normalizedCategoryIds = sub.consultant_category_id.map(Number);
          if (!normalizedCategoryIds.includes(Number(service.category_id))) {
            this.logger.debug(
              `Subscription ${sub.id}: Service category ${service.category_id} does not match restricted categories ${normalizedCategoryIds}`,
            );
            continue; // This subscription's free consultations don't apply to this service
          }
        }
        
        // Check service ID restriction
        if (sub.consult_services_ids) {
          const allowedServiceIds = this.parseServiceIds(sub.consult_services_ids);
          if (allowedServiceIds.length > 0) {
            const isServiceAllowed = allowedServiceIds.includes(normalizedServiceId);
            this.logger.debug(
              `Subscription ${sub.id}: Checking service ${normalizedServiceId} against allowed list [${allowedServiceIds.join(', ')}] => ${isServiceAllowed ? 'ALLOWED' : 'NOT ALLOWED'}`,
            );
            if (!isServiceAllowed) {
              continue; // This subscription's free consultations don't apply to this service
            }
          }
        }
        
        // Found eligible subscription with remaining free consultations
        this.logger.log(
          `User ${userId} eligible for FREE consultation: subscription ${sub.id}, remaining ${sub.remaining_free_consultant}`,
        );
        return {
          eligible: true,
          benefitType: 'FREE',
          remainingFreeConsultations: sub.remaining_free_consultant,
          subscriptionId: sub.id,
        };
      }
    }
    
    // 4. No free consultations available, check for discount
    const aggregated = await this.aggregateSubscriptionBenefits(userId);
    
    if (aggregated.maxDiscountPercentage > 0) {
      this.logger.log(
        `User ${userId} eligible for DISCOUNT: ${aggregated.maxDiscountPercentage}%`,
      );
      return {
        eligible: true,
        benefitType: 'DISCOUNT',
        discountPercentage: aggregated.maxDiscountPercentage,
        subscriptionId: aggregated.subscriptions[0]?.id,
      };
    }
    
    // 5. No benefits available
    return {
      eligible: false,
      benefitType: 'NONE',
      restrictionReason: 'No benefits available',
    };
  }

  /**
   * Apply free consultation benefit (atomically decrement remaining count)
   * Also tracks credit usage in plan_credits_tracking table
   */
  async applyFreeConsultation(
    userId: number,
    serviceId: number,
    consultationId?: number,
  ): Promise<AppliedBenefit> {
    // Ensure serviceId is a number
    const normalizedServiceId = Number(serviceId);
    
    // 1. Check eligibility first
    const eligibility = await this.checkEligibility(userId, normalizedServiceId);
    
    if (!eligibility.eligible || eligibility.benefitType !== 'FREE') {
      throw new BadRequestException('Not eligible for free consultation');
    }
    
    const userSubscriptionId = eligibility.subscriptionId!;
    
    // 2. Get subscription details for tracking
    const subscription = await this.userSubscriptionRepo.findOne({
      where: { id: userSubscriptionId },
    });
    
    if (!subscription) {
      throw new NotFoundException('Subscription not found');
    }
    
    // 3. Atomically decrement remain_free_consult using database-level operation
    // This prevents race conditions when multiple bookings happen simultaneously
    const result = await this.dataSource.query(
      `
      UPDATE cp.user_subscriptions
      SET remain_free_consult = remain_free_consult - 1
      WHERE id = $1
        AND remain_free_consult > 0
        AND status = $2
      RETURNING 
        id,
        remain_free_consult + 1 as previous_remaining,
        remain_free_consult as new_remaining
      `,
      [userSubscriptionId, SubscriptionStatus.ACTIVE],
    );
    
    // 4. Check if update succeeded
    if (result.length === 0) {
      throw new ConflictException(
        'Free consultation credit already consumed by concurrent booking',
      );
    }
    
    const updated = result[0];
    
    // 5. Track credit usage (non-blocking)
    if (consultationId) {
      await this.creditTrackingService.trackCreditUsage({
        userId,
        subscriptionId: subscription.subscription_id,
        userSubscriptionId,
        creditType: 'consultation_free',
        consultationId,
        createdBy: userId,
      });
    }
    
    // 6. Log the benefit application for audit trail
    this.logger.log({
      event: 'free_consultation_applied',
      userId,
      userSubscriptionId,
      serviceId,
      consultationId,
      previousRemaining: updated.previous_remaining,
      newRemaining: updated.new_remaining,
      timestamp: new Date().toISOString(),
    });
    
    return {
      success: true,
      subscriptionId: userSubscriptionId,
      previousRemaining: parseInt(updated.previous_remaining),
      newRemaining: parseInt(updated.new_remaining),
      appliedAt: new Date(),
    };
  }

  /**
   * Calculate discount amount for a consultation
   */
  async calculateDiscount(
    userId: number,
    serviceId: number,
    originalPrice: number,
  ): Promise<DiscountDetails> {
    // Get active subscriptions with max_discount
    const aggregated = await this.aggregateSubscriptionBenefits(userId);
    
    if (aggregated.maxDiscountPercentage === 0) {
      // No discount available
      return {
        originalPrice,
        discountPercentage: 0,
        discountAmount: 0,
        finalPrice: originalPrice,
        subscriptionId: aggregated.subscriptions[0]?.id || 0,
      };
    }
    
    // Calculate discount amount
    const discountAmount = originalPrice * (aggregated.maxDiscountPercentage / 100);
    const finalPrice = originalPrice - discountAmount;
    
    this.logger.log({
      event: 'discount_calculated',
      userId,
      serviceId,
      originalPrice,
      discountPercentage: aggregated.maxDiscountPercentage,
      discountAmount,
      finalPrice,
      timestamp: new Date().toISOString(),
    });
    
    return {
      originalPrice,
      discountPercentage: aggregated.maxDiscountPercentage,
      discountAmount,
      finalPrice,
      subscriptionId: aggregated.subscriptions[0]?.id || 0,
    };
  }

  /**
   * Track discount usage for consultation
   * Call this after consultation is successfully booked with discount
   */
  async trackDiscountUsage(
    userId: number,
    consultationId: number,
  ): Promise<void> {
    // Get active subscriptions to find which one provided the discount
    const activeSubscriptions = await this.getActiveSubscriptionsWithBenefits(userId);
    
    // Find subscription with max discount
    let maxDiscountSub: UserSubscription | null = null;
    let maxDiscount = 0;
    
    for (const sub of activeSubscriptions) {
      if (sub.max_discount > maxDiscount) {
        maxDiscount = sub.max_discount;
        maxDiscountSub = sub;
      }
    }
    
    if (maxDiscountSub && maxDiscount > 0) {
      // Track the discount usage (non-blocking)
      await this.creditTrackingService.trackCreditUsage({
        userId,
        subscriptionId: maxDiscountSub.subscription_id,
        userSubscriptionId: maxDiscountSub.id,
        creditType: 'consultation_discount',
        consultationId,
        createdBy: userId,
      });
      
      this.logger.log({
        event: 'discount_tracked',
        userId,
        consultationId,
        userSubscriptionId: maxDiscountSub.id,
        discountPercentage: maxDiscount,
        timestamp: new Date().toISOString(),
      });
    }
  }

  /**
   * Restore free consultation credit on cancellation/refund
   */
  async restoreFreeConsultation(consultationId: number): Promise<void> {
    // 1. Get consultation details
    const consultation = await this.userConsultationRepo.findOne({
      where: { id: consultationId },
    });
    
    if (!consultation) {
      throw new NotFoundException('Consultation not found');
    }
    
    // 2. Only restore if it was a free consultation
    if (!consultation.is_free_consultation) {
      this.logger.log(
        `Consultation ${consultationId} was not free, no restoration needed`,
      );
      return;
    }
    
    // 3. Find the subscription that provided the free consultation
    // Use scheduled_at to find subscription active at booking time
    const subscription = await this.userSubscriptionRepo
      .createQueryBuilder('sub')
      .where('sub.user_id = :userId', { userId: consultation.user_id })
      .andWhere('sub.start_date <= :scheduledAt', { scheduledAt: consultation.scheduled_at })
      .andWhere('(sub.end_date IS NULL OR sub.end_date >= :scheduledAt)', { 
        scheduledAt: consultation.scheduled_at 
      })
      .andWhere('sub.status = :status', { status: SubscriptionStatus.ACTIVE })
      .orderBy('sub.end_date', 'ASC', 'NULLS LAST') // Prioritize subscription expiring soonest
      .getOne();
    
    if (!subscription) {
      this.logger.warn(
        `No active subscription found for user ${consultation.user_id} at booking time`,
      );
      return;
    }
    
    // 4. Atomically increment remaining_free_consultant
    const result = await this.dataSource.query(
      `
      UPDATE cp.user_subscriptions
      SET remain_free_consult = remain_free_consult + 1
      WHERE id = $1
        AND remain_free_consult < max_free_consult
      RETURNING 
        id,
        remain_free_consult - 1 as previous_remaining,
        remain_free_consult as new_remaining
      `,
      [subscription.id],
    );
    
    if (result.length === 0) {
      this.logger.warn(
        `Could not restore free consultation for subscription ${subscription.id} (already at max)`,
      );
      return;
    }
    
    const updated = result[0];
    
    // 5. Log the restoration for audit trail
    this.logger.log({
      event: 'free_consultation_restored',
      userId: consultation.user_id,
      subscriptionId: subscription.id,
      consultationId,
      previousRemaining: updated.previous_remaining,
      newRemaining: updated.new_remaining,
      timestamp: new Date().toISOString(),
    });
  }

  /**
   * Get consultation benefits for authenticated user
   */
  async getUserBenefits(userId: number): Promise<UserBenefitDetails> {
    // 1. Get active subscriptions with benefits
    const activeSubscriptions = await this.getActiveSubscriptionsWithBenefits(userId);
    
    if (activeSubscriptions.length === 0) {
      throw new NotFoundException('No active subscription found');
    }
    
    // 2. Aggregate benefits across subscriptions
    const aggregated = await this.aggregateSubscriptionBenefits(userId);
    
    // 3. Get eligible categories
    const eligibleCategories: ServiceCategory[] = [];
    if (aggregated.eligibleCategoryIds.length > 0) {
      const categories = await this.serviceCategoryRepo.find({
        where: aggregated.eligibleCategoryIds.map(id => ({ id })),
      });
      eligibleCategories.push(...categories);
    }
    
    // 4. Get eligible services
    const eligibleServices: ConsultationServiceEntity[] = [];
    if (aggregated.eligibleServiceIds.length > 0) {
      const services = await this.consultationServiceRepo.find({
        where: aggregated.eligibleServiceIds.map(id => ({ id })),
        relations: ['category'],
      });
      eligibleServices.push(...services);
    } else if (aggregated.eligibleCategoryIds.length > 0) {
      // If no specific services but categories are restricted, get all services in those categories
      const services = await this.consultationServiceRepo.find({
        where: aggregated.eligibleCategoryIds.map(categoryId => ({ category_id: categoryId })),
        relations: ['category'],
      });
      eligibleServices.push(...services);
    } else {
      // No restrictions - all services are eligible
      const services = await this.consultationServiceRepo.find({
        relations: ['category'],
      });
      eligibleServices.push(...services);
    }
    
    // 5. Build subscription snapshots
    const subscriptionSnapshots: SubscriptionBenefitSnapshot[] = [];
    for (const sub of activeSubscriptions) {
      let categoryName: string | undefined;
      if (sub.consultant_category_id && sub.consultant_category_id.length > 0) {
        const categories = await this.serviceCategoryRepo.find({
          where: sub.consultant_category_id.map(id => ({ id })),
        });
        categoryName = categories.map(c => c.category).join(', ');
      }
      
      let serviceNames: string[] | undefined;
      if (sub.consult_services_ids) {
        const serviceIds = this.parseServiceIds(sub.consult_services_ids);
        if (serviceIds.length > 0) {
          const services = await this.consultationServiceRepo.find({
            where: serviceIds.map(id => ({ id })),
          });
          serviceNames = services.map(s => s.service || 'Unknown');
        }
      }
      
      subscriptionSnapshots.push({
        subscriptionId: sub.id,
        subscriptionName: sub.subscription?.name || 'Unknown',
        maxFreeConsultations: sub.max_free_consultant || 0,
        remainingFreeConsultations: sub.remaining_free_consultant || 0,
        maxDiscount: sub.max_discount || 0,
        categoryId: sub.consultant_category_id?.[0] ?? undefined,
        categoryName,
        serviceIds: sub.consult_services_ids ? this.parseServiceIds(sub.consult_services_ids) : undefined,
        serviceNames,
        startDate: sub.start_date,
        endDate: sub.end_date,
        isAddon: sub.is_addon || false,
      });
    }
    
    // 6. Calculate totals
    const totalFreeConsultations = activeSubscriptions.reduce(
      (sum, sub) => sum + (sub.max_free_consultant || 0),
      0,
    );
    
    return {
      totalFreeConsultations,
      remainingFreeConsultations: aggregated.totalRemainingFree,
      maxDiscount: aggregated.maxDiscountPercentage,
      eligibleCategories,
      eligibleServices,
      activeSubscriptions: subscriptionSnapshots,
    };
  }

  /**
   * Aggregate benefits across multiple active subscriptions
   */
  async aggregateSubscriptionBenefits(userId: number): Promise<AggregatedBenefits> {
    const subscriptions = await this.getActiveSubscriptionsWithBenefits(userId);
    
    let totalRemainingFree = 0;
    let maxDiscountPercentage = 0;
    const eligibleCategoryIds: number[] = [];
    const eligibleServiceIds: number[] = [];
    
    const subscriptionDetails = subscriptions.map((sub) => {
      // Sum free consultations
      totalRemainingFree += sub.remaining_free_consultant || 0;
      
      // Find maximum discount
      if (sub.max_discount > maxDiscountPercentage) {
        maxDiscountPercentage = sub.max_discount;
      }
      
      // Union category restrictions
      if (sub.consultant_category_id && sub.consultant_category_id.length > 0) {
        sub.consultant_category_id.forEach((categoryId) => {
          if (!eligibleCategoryIds.includes(categoryId)) {
            eligibleCategoryIds.push(categoryId);
          }
        });
      }
      
      // Union service ID restrictions
      if (sub.consult_services_ids) {
        const serviceIds = this.parseServiceIds(sub.consult_services_ids);
        serviceIds.forEach((serviceId) => {
          if (!eligibleServiceIds.includes(serviceId)) {
            eligibleServiceIds.push(serviceId);
          }
        });
      }
      
      return {
        id: sub.id,
        name: sub.subscription?.name || 'Unknown',
        remainingFree: sub.remaining_free_consultant || 0,
        discount: sub.max_discount || 0,
        expiresAt: sub.end_date,
      };
    });
    
    return {
      totalRemainingFree,
      maxDiscountPercentage,
      eligibleCategoryIds,
      eligibleServiceIds,
      subscriptions: subscriptionDetails,
    };
  }

  /**
   * Get active subscriptions with consultation benefits for a user
   */
  async getActiveSubscriptionsWithBenefits(userId: number): Promise<UserSubscription[]> {
    const now = new Date();
    
    return await this.userSubscriptionRepo
      .createQueryBuilder('sub')
      .where('sub.user_id = :userId', { userId })
      .andWhere('sub.status = :status', { status: SubscriptionStatus.ACTIVE })
      .andWhere('sub.start_date <= :now', { now })
      .andWhere('(sub.end_date IS NULL OR sub.end_date >= :now)', { now })
      .orderBy('sub.end_date', 'ASC', 'NULLS LAST') // Prioritize expiring soonest
      .getMany();
  }
}
