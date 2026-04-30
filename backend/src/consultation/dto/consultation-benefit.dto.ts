import { ServiceCategory } from '../entities/service-category.entity';
import { ConsultationService } from '../entities/consultation-service.entity';

export type BenefitType = 'FREE' | 'DISCOUNT' | 'NONE';

export interface EligibilityResult {
  eligible: boolean;
  benefitType: BenefitType;
  discountPercentage?: number;
  remainingFreeConsultations?: number;
  restrictionReason?: string;
  subscriptionId?: number;
}

export interface AppliedBenefit {
  success: boolean;
  subscriptionId: number;
  previousRemaining: number;
  newRemaining: number;
  appliedAt: Date;
}

export interface DiscountDetails {
  originalPrice: number;
  discountPercentage: number;
  discountAmount: number;
  finalPrice: number;
  subscriptionId: number;
}

export interface SubscriptionBenefitSnapshot {
  subscriptionId: number;
  subscriptionName: string;
  maxFreeConsultations: number;
  remainingFreeConsultations: number;
  maxDiscount: number;
  categoryId?: number;
  categoryName?: string;
  serviceIds?: number[];
  serviceNames?: string[];
  startDate: Date;
  endDate: Date | null;
  isAddon: boolean;
}

export interface UserBenefitDetails {
  totalFreeConsultations: number;
  remainingFreeConsultations: number;
  maxDiscount: number;
  eligibleCategories: ServiceCategory[];
  eligibleServices: ConsultationService[];
  activeSubscriptions: SubscriptionBenefitSnapshot[];
}

export interface AggregatedBenefits {
  totalRemainingFree: number;
  maxDiscountPercentage: number;
  eligibleCategoryIds: number[];
  eligibleServiceIds: number[];
  subscriptions: Array<{
    id: number;
    name: string;
    remainingFree: number;
    discount: number;
    expiresAt: Date | null;
  }>;
}
