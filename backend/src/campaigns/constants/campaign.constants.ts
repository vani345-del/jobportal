/**
 * Campaign Module Constants
 * 
 * Defines queue names, job names, and default configuration values
 * for the campaign processing system.
 */

// ============================================================================
// Queue Configuration
// ============================================================================

/**
 * BullMQ queue name for campaign processing jobs
 */
export const CAMPAIGN_QUEUE_NAME = 'campaign-queue';

/**
 * Job name for processing a campaign
 */
export const CAMPAIGN_JOB_NAME = 'process-campaign';

/**
 * Job name for the scheduler that checks for due campaigns
 */
export const CAMPAIGN_SCHEDULER_JOB_NAME = 'check-scheduled-campaigns';

/**
 * Job name for processing campaign batches
 */
export const CAMPAIGN_BATCH_JOB_NAME = 'process-campaign-batch';

/**
 * Default queue options for campaign jobs
 */
export const CAMPAIGN_QUEUE_OPTIONS = {
  defaultJobOptions: {
    attempts: 3,
    backoff: {
      type: 'exponential' as const,
      delay: 5000,
    },
    removeOnComplete: true,
    removeOnFail: false,
  },
};

// ============================================================================
// Processing Configuration
// ============================================================================

/**
 * Default number of recipients to process per batch
 */
export const DEFAULT_BATCH_SIZE = 100;

/**
 * Default rate limit: emails per second
 * Set to 50 to stay within SendGrid's 100/second limit with safety margin
 */
export const DEFAULT_RATE_LIMIT = 50;

/**
 * Default circuit breaker failure threshold percentage
 * Campaign will be marked as failed if failure rate exceeds this
 */
export const DEFAULT_CIRCUIT_BREAKER_THRESHOLD = 20;

/**
 * Circuit breaker window size (number of emails to track)
 */
export const CIRCUIT_BREAKER_WINDOW_SIZE = 100;

/**
 * Circuit breaker reset timeout in milliseconds (60 seconds)
 */
export const CIRCUIT_BREAKER_RESET_TIMEOUT = 60000;

/**
 * Rate limit pause duration in milliseconds when 429 is received
 */
export const RATE_LIMIT_PAUSE_DURATION = 60000;

/**
 * Rate limiter burst size (extra tokens allowed)
 */
export const RATE_LIMITER_BURST_SIZE = 10;

// ============================================================================
// Database Configuration Keys
// ============================================================================

/**
 * Configuration keys stored in md.config_keys table
 */
export const CAMPAIGN_CONFIG_KEYS = {
  batchSize: 'CAMPAIGN_BATCH_SIZE',
  rateLimit: 'CAMPAIGN_RATE_LIMIT',
  circuitBreakerThreshold: 'CAMPAIGN_CIRCUIT_BREAKER_THRESHOLD',
  senderEmail: 'CAMPAIGN_SENDER_EMAIL',
  senderName: 'CAMPAIGN_SENDER_NAME',
  featureEnabled: 'CAMPAIGN_FEATURE_ENABLED',
} as const;

// ============================================================================
// Scheduler Configuration
// ============================================================================

/**
 * Interval for checking scheduled campaigns (in milliseconds)
 * Default: 60 seconds
 */
export const SCHEDULER_CHECK_INTERVAL = 60000;

/**
 * Cron expression for scheduled campaign checker
 * Runs every minute
 */
export const SCHEDULER_CRON_EXPRESSION = '* * * * *';

// ============================================================================
// Data Retention
// ============================================================================

/**
 * Failed delivery log retention period in days
 */
export const FAILED_DELIVERY_RETENTION_DAYS = 90;

/**
 * Audit log retention period in days
 */
export const AUDIT_LOG_RETENTION_DAYS = 365;

// ============================================================================
// Location Cache
// ============================================================================

/**
 * Location data cache TTL in seconds
 */
export const LOCATION_CACHE_TTL_SECONDS = 300; // 5 minutes

// ============================================================================
// Validation Constants
// ============================================================================

/**
 * Campaign name constraints
 */
export const CAMPAIGN_NAME_MIN_LENGTH = 3;
export const CAMPAIGN_NAME_MAX_LENGTH = 100;

/**
 * Email subject constraints
 */
export const SUBJECT_MIN_LENGTH = 5;
export const SUBJECT_MAX_LENGTH = 150;
export const SUBJECT_RECOMMENDED_MIN = 30;
export const SUBJECT_RECOMMENDED_MAX = 50;

/**
 * Rate limiting for campaign creation
 * Maximum campaigns per hour per admin
 */
export const MAX_CAMPAIGNS_PER_HOUR = 10;

// ============================================================================
// Custom Args for SendGrid
// ============================================================================

/**
 * Custom argument keys for SendGrid emails
 * Used to track campaign emails in webhooks
 */
export const SENDGRID_CUSTOM_ARGS = {
  campaignId: 'campaign_id',
  userId: 'user_id',
  recipientId: 'recipient_id',
  batchNumber: 'batch_number',
} as const;

// ============================================================================
// Event Names
// ============================================================================

/**
 * Event names emitted during campaign processing
 */
export const CAMPAIGN_EVENTS = {
  started: 'campaign.started',
  batchCompleted: 'campaign.batch_completed',
  completed: 'campaign.completed',
  failed: 'campaign.failed',
  paused: 'campaign.paused',
  resumed: 'campaign.resumed',
  cancelled: 'campaign.cancelled',
} as const;

// ============================================================================
// Template Configuration
// ============================================================================

/**
 * Template role for campaign emails
 */
export const CAMPAIGN_TEMPLATE_ROLE = 'CAMPAIGN';

/**
 * Custom tag for campaign emails
 */
export const CAMPAIGN_CUSTOM_TAG = 'CAMPAIGN_EMAIL';
