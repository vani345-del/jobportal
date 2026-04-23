import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  OneToMany,
  JoinColumn,
  CreateDateColumn,
  UpdateDateColumn,
} from 'typeorm';
import { User } from '../../users/entities/user.entity';
import { CampaignRecipient } from './campaign-recipient.entity';
import { CampaignFailedDelivery } from './campaign-failed-delivery.entity';
import { CampaignAuditLog } from './campaign-audit-log.entity';

/**
 * Campaign status enum
 * Represents the lifecycle state of a campaign
 * Note: These are stored as numeric values in the database (bigint column)
 */
export enum CampaignStatus {
  DRAFT = 'draft',
  SCHEDULED = 'scheduled',
  IN_PROGRESS = 'in_progress',
  PAUSED = 'paused',
  COMPLETED = 'completed',
  FAILED = 'failed',
  CANCELLED = 'cancelled',
}

/**
 * Numeric status values for database storage
 * The status column is bigint, so we use these numeric values
 */
export const CampaignStatusNumeric = {
  DRAFT: 1,
  SCHEDULED: 2,
  IN_PROGRESS: 3,
  PAUSED: 4,
  COMPLETED: 5,
  FAILED: 6,
  CANCELLED: 7,
} as const;

/**
 * Campaign type enum
 * Categorizes the purpose of the campaign
 */
export enum CampaignType {
  WELCOME_EMAIL = 'welcome_email',
  NEWSLETTER = 'newsletter',
  PROMOTION = 'promotion',
  RE_ENGAGEMENT = 're_engagement',
}

/**
 * Target audience enum
 * Defines the user segment for targeting
 */
export enum TargetAudience {
  ALL_USERS = 'all_users',
  ACTIVE_SUBSCRIBERS = 'active_subscribers',
  INACTIVE_USERS = 'inactive_users',
}

/**
 * Campaign entity
 * 
 * Represents an email campaign that can be created, scheduled,
 * and sent to targeted user segments.
 */
@Entity({ name: 'campaigns', schema: 'cp' })
export class Campaign {
  @PrimaryGeneratedColumn({ type: 'bigint' })
  id: number;

  @Column({ type: 'varchar', length: 100, nullable: true })
  name: string;

  @Column({ type: 'varchar', length: 50, nullable: true })
  campaign_type: CampaignType | null;

  @Column({ type: 'varchar', length: 150, nullable: true })
  subject: string | null;

  @Column({ type: 'text', nullable: true })
  body_content: string | null;

  @Column({ type: 'varchar', length: 50, nullable: true })
  target_audience: TargetAudience | null;

  @Column({ type: 'jsonb', nullable: true })
  location_filter: string[] | null;

  @Column({ type: 'bigint', nullable: true })
  status: CampaignStatus | number | null;

  @Column({ type: 'timestamp', nullable: true })
  scheduled_at: Date | null;

  @Column({ type: 'timestamp', nullable: true })
  started_at: Date | null;

  @Column({ type: 'timestamp', nullable: true })
  completed_at: Date | null;

  @Column({ type: 'timestamp', nullable: true })
  paused_at: Date | null;

  @Column({ type: 'timestamp', nullable: true })
  cancelled_at: Date | null;

  @Column({ type: 'bigint', nullable: true })
  cancelled_by: number | null;

  @Column({ type: 'int', default: 0 })
  sent_count: number;

  @Column({ type: 'int', default: 0 })
  delivered_count: number;

  @Column({ type: 'int', default: 0 })
  failed_count: number;

  @Column({ type: 'int', default: 0 })
  opened_count: number;

  @Column({ type: 'int', default: 0 })
  clicked_count: number;

  @Column({ type: 'bigint', nullable: true })
  user_count: number | null;

  @Column({ type: 'bigint', nullable: true })
  template_id: number | null;

  @Column({ type: 'bigint' })
  created_by: number;

  @CreateDateColumn({
    type: 'timestamp',
    default: () => "(now() AT TIME ZONE 'UTC'::text)",
  })
  created_on: Date;

  @UpdateDateColumn({
    type: 'timestamp',
    nullable: true,
  })
  updated_on: Date | null;

  // ============================================================================
  // Relations
  // ============================================================================

  @ManyToOne(() => User)
  @JoinColumn({ name: 'created_by' })
  creator: User;

  @ManyToOne(() => User)
  @JoinColumn({ name: 'cancelled_by' })
  canceller: User | null;

  @OneToMany(() => CampaignRecipient, (recipient) => recipient.campaign)
  recipients: CampaignRecipient[];

  @OneToMany(() => CampaignFailedDelivery, (failure) => failure.campaign)
  failedDeliveries: CampaignFailedDelivery[];

  @OneToMany(() => CampaignAuditLog, (log) => log.campaign)
  auditLogs: CampaignAuditLog[];

  // ============================================================================
  // Computed Properties (not stored in DB)
  // ============================================================================

  /**
   * Calculate delivery rate as percentage
   */
  get deliveryRate(): number {
    if (this.sent_count === 0) return 0;
    return Math.round((this.delivered_count / this.sent_count) * 10000) / 100;
  }

  /**
   * Calculate failure rate as percentage
   */
  get failureRate(): number {
    if (this.sent_count === 0) return 0;
    return Math.round((this.failed_count / this.sent_count) * 10000) / 100;
  }

  /**
   * Calculate open rate as percentage (based on delivered)
   */
  get openRate(): number {
    if (this.delivered_count === 0) return 0;
    return Math.round((this.opened_count / this.delivered_count) * 10000) / 100;
  }

  /**
   * Calculate click rate as percentage (based on delivered)
   */
  get clickRate(): number {
    if (this.delivered_count === 0) return 0;
    return Math.round((this.clicked_count / this.delivered_count) * 10000) / 100;
  }

  /**
   * Get campaign status as string enum value
   * Handles both numeric (legacy) and string status values
   */
  get statusString(): CampaignStatus {
    if (typeof this.status === 'string') {
      return this.status as CampaignStatus;
    }
    // Map numeric status to string if needed (for legacy data)
    return CampaignStatus.DRAFT;
  }
}
