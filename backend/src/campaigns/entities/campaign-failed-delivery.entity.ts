import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
  CreateDateColumn,
  Index,
} from 'typeorm';
import { Campaign } from './campaign.entity';

/**
 * Failure category enum
 * Categorizes the reason for email delivery failure
 */
export enum FailureCategory {
  INVALID_ADDRESS = 'invalid_address',
  MAILBOX_FULL = 'mailbox_full',
  SERVER_TIMEOUT = 'server_timeout',
  RATE_LIMITED = 'rate_limited',
  BOUNCED = 'bounced',
  SPAM_REPORTED = 'spam_reported',
  OTHER = 'other',
}

/**
 * CampaignFailedDelivery entity
 * 
 * Records detailed information about failed email deliveries
 * for debugging and reporting purposes.
 */
@Entity({ name: 'campaign_failed_deliveries', schema: 'cp' })
@Index(['campaign_id', 'failure_category'])
@Index(['created_at'])
export class CampaignFailedDelivery {
  @PrimaryGeneratedColumn({ type: 'bigint' })
  id: number;

  @Column({ type: 'bigint' })
  campaign_id: number;

  @Column({ type: 'varchar', length: 255 })
  recipient_email: string;

  @Column({ type: 'text' })
  failure_reason: string;

  @Column({ type: 'varchar', length: 50 })
  failure_category: FailureCategory;

  @Column({ type: 'varchar', length: 50, nullable: true })
  error_code: string | null;

  @Column({ type: 'jsonb', nullable: true })
  raw_error: Record<string, unknown> | null;

  @CreateDateColumn({
    type: 'timestamp',
    default: () => 'CURRENT_TIMESTAMP',
  })
  created_at: Date;

  // ============================================================================
  // Relations
  // ============================================================================

  @ManyToOne(() => Campaign, (campaign) => campaign.failedDeliveries, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'campaign_id' })
  campaign: Campaign;

  // ============================================================================
  // Static Helper Methods
  // ============================================================================

  /**
   * Map SendGrid error code to failure category
   */
  static categorizeError(errorCode: string | number | null, errorMessage?: string): FailureCategory {
    const code = String(errorCode || '').toLowerCase();
    const message = (errorMessage || '').toLowerCase();

    // Invalid email address
    if (
      code === '550' ||
      code === '551' ||
      code === '552' ||
      code === '553' ||
      message.includes('invalid') ||
      message.includes('does not exist') ||
      message.includes('user unknown') ||
      message.includes('no such user')
    ) {
      return FailureCategory.INVALID_ADDRESS;
    }

    // Mailbox full
    if (
      code === '452' ||
      code === '552' ||
      message.includes('mailbox full') ||
      message.includes('over quota') ||
      message.includes('storage')
    ) {
      return FailureCategory.MAILBOX_FULL;
    }

    // Server timeout
    if (
      code === '421' ||
      code === '450' ||
      message.includes('timeout') ||
      message.includes('timed out') ||
      message.includes('connection')
    ) {
      return FailureCategory.SERVER_TIMEOUT;
    }

    // Rate limited
    if (
      code === '429' ||
      message.includes('rate limit') ||
      message.includes('too many')
    ) {
      return FailureCategory.RATE_LIMITED;
    }

    // Bounced (blocked)
    if (
      code === '550' ||
      code === '571' ||
      message.includes('blocked') ||
      message.includes('rejected') ||
      message.includes('bounce')
    ) {
      return FailureCategory.BOUNCED;
    }

    // Spam reported
    if (
      message.includes('spam') ||
      message.includes('junk') ||
      message.includes('abuse')
    ) {
      return FailureCategory.SPAM_REPORTED;
    }

    return FailureCategory.OTHER;
  }

  /**
   * Map SendGrid webhook event to failure category
   */
  static categorizeWebhookEvent(
    event: string,
    bounceType?: string,
    reason?: string
  ): FailureCategory {
    const eventLower = event.toLowerCase();
    const typeLower = (bounceType || '').toLowerCase();
    const reasonLower = (reason || '').toLowerCase();

    if (eventLower === 'spamreport') {
      return FailureCategory.SPAM_REPORTED;
    }

    if (eventLower === 'bounce') {
      if (typeLower === 'invalid' || typeLower === 'hard') {
        return FailureCategory.INVALID_ADDRESS;
      }
      if (typeLower === 'full') {
        return FailureCategory.MAILBOX_FULL;
      }
      if (typeLower === 'blocked') {
        return FailureCategory.BOUNCED;
      }
    }

    if (eventLower === 'dropped') {
      if (reasonLower.includes('timeout')) {
        return FailureCategory.SERVER_TIMEOUT;
      }
      if (reasonLower.includes('rate')) {
        return FailureCategory.RATE_LIMITED;
      }
    }

    return FailureCategory.OTHER;
  }
}
