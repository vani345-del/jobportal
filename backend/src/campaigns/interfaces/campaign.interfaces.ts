/**
 * Campaign Interfaces
 *
 * Core interfaces for the campaign system including metrics,
 * validation results, batch processing, and pagination.
 */

/**
 * Campaign metrics for tracking delivery performance
 * Used for individual campaign statistics display
 *
 * @property deliveryRate - Percentage of emails successfully delivered (0-100)
 * @property failureRate - Percentage of emails that failed (0-100)
 * @property openRate - Percentage of delivered emails that were opened (0-100)
 * @property clickRate - Percentage of opened emails that had clicks (0-100)
 * @property sentCount - Total number of emails sent
 * @property deliveredCount - Number of emails successfully delivered
 * @property failedCount - Number of emails that failed to deliver
 * @property openedCount - Number of emails that were opened
 * @property clickedCount - Number of emails with link clicks
 */
export interface CampaignMetrics {
  deliveryRate: number;
  failureRate: number;
  openRate: number;
  clickRate: number;
  sentCount: number;
  deliveredCount: number;
  failedCount: number;
  openedCount: number;
  clickedCount: number;
}

/**
 * Dashboard metrics for aggregated campaign statistics
 * Used for the admin dashboard overview
 *
 * @property totalCampaigns - Total number of campaigns
 * @property activeCampaigns - Number of currently active campaigns (in_progress)
 * @property totalSent - Total emails sent across all campaigns
 * @property totalDelivered - Total emails delivered across all campaigns
 * @property totalFailed - Total failed deliveries across all campaigns
 * @property averageDeliveryRate - Average delivery rate across campaigns (0-100)
 * @property averageOpenRate - Average open rate across campaigns (0-100)
 */
export interface DashboardMetrics {
  totalCampaigns: number;
  activeCampaigns: number;
  totalSent: number;
  totalDelivered: number;
  totalFailed: number;
  averageDeliveryRate: number;
  averageOpenRate: number;
}

/**
 * Validation result for campaign launch validation
 *
 * @property isValid - Whether the campaign passes all validation checks
 * @property errors - Array of validation error messages
 */
export interface ValidationResult {
  isValid: boolean;
  errors: string[];
}

/**
 * Result of processing a batch of recipients
 *
 * @property batchNumber - The batch number that was processed
 * @property processed - Number of recipients successfully processed in this batch
 * @property failed - Number of recipients that failed in this batch
 * @property hasMore - Whether there are more batches to process
 */
export interface BatchResult {
  batchNumber: number;
  processed: number;
  failed: number;
  /**
   * Recipients that were skipped (e.g., duplicate idempotency key responses).
   * These are neither counted as processed nor failed.
   */
  skipped?: number;
  hasMore: boolean;
}

/**
 * Result of processing a single recipient
 *
 * @property success - Whether the email was sent successfully
 * @property recipientId - The ID of the recipient that was processed
 * @property messageId - The SendGrid message ID (only present on success)
 * @property error - Error message (only present on failure)
 */
export interface RecipientResult {
  success: boolean;
  /**
   * True when the send was deliberately skipped (e.g., duplicate idempotency
   * key response from the email queue). Skipped results MUST NOT increment
   * `sent_count` and are tracked separately from successes and failures.
   */
  skipped?: boolean;
  recipientId: number;
  messageId?: string;
  error?: string;
}

/**
 * Generic paginated result for internal service use
 *
 * @template T - The type of items in the data array
 * @property data - Array of items for the current page
 * @property total - Total number of items across all pages
 * @property page - Current page number (1-indexed)
 * @property limit - Number of items per page
 * @property totalPages - Total number of pages
 */
export interface PaginatedResult<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

/**
 * Generic paginated response for API responses
 * Separates data from pagination metadata
 *
 * @template T - The type of items in the data array
 * @property data - Array of items for the current page
 * @property meta - Pagination metadata
 */
export interface PaginatedResponse<T> {
  data: T[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}
