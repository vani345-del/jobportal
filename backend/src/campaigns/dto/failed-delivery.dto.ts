import { FailureCategory } from '../entities';

/**
 * Failed delivery DTO
 *
 * Contains information about a failed email delivery.
 */
export class FailedDeliveryDto {
  id: number;
  campaignId: number;
  recipientEmail: string;
  failureReason: string;
  failureCategory: FailureCategory;
  errorCode: string | null;
  createdAt: Date;
}

/**
 * Failed delivery summary DTO
 *
 * Aggregated failure statistics by category.
 */
export class FailedDeliverySummaryDto {
  totalFailed: number;
  byCategory: {
    category: FailureCategory;
    count: number;
    percentage: number;
  }[];
}
