import axios from 'axios';
import { getApiUrl } from '../config/api';

export interface ConsultationBenefits {
  hasActivePlan: boolean;
  remainingFreeConsultations: number;
  eligibleCategoryId: number | null;
  eligibleServiceIds: number[] | null;
  maxDiscount: number;
  planName?: string;
}

/**
 * Fetch user's consultation benefits from active subscription
 * @param token - Auth token
 * @returns Consultation benefits data
 */
export const fetchConsultationBenefits = async (
  token: string
): Promise<ConsultationBenefits> => {
  try {
    const response = await axios.get(
      getApiUrl('/api/subscriptions/consultation-benefits'),
      {
        headers: { Authorization: `Bearer ${token}` },
      }
    );

    return response.data;
  } catch (error: any) {
    // If user has no active subscription, return default values
    if (error?.response?.status === 404) {
      return {
        hasActivePlan: false,
        remainingFreeConsultations: 0,
        eligibleCategoryId: null,
        eligibleServiceIds: null,
        maxDiscount: 0,
      };
    }
    throw error;
  }
};

/**
 * Check if a service is eligible for free consultation
 * @param serviceId - Service ID to check
 * @param serviceCategoryId - Category ID of the service
 * @param benefits - User's consultation benefits
 * @returns true if service is eligible for free consultation
 */
export const isServiceEligibleForFree = (
  serviceId: number,
  serviceCategoryId: number | null,
  benefits: ConsultationBenefits
): boolean => {
  // No active plan or no remaining free consultations
  if (!benefits.hasActivePlan || benefits.remainingFreeConsultations <= 0) {
    return false;
  }

  // Check category restriction
  if (benefits.eligibleCategoryId !== null) {
    if (serviceCategoryId !== benefits.eligibleCategoryId) {
      return false;
    }
  }

  // Check service restriction
  if (benefits.eligibleServiceIds !== null && benefits.eligibleServiceIds.length > 0) {
    if (!benefits.eligibleServiceIds.includes(serviceId)) {
      return false;
    }
  }

  return true;
};
