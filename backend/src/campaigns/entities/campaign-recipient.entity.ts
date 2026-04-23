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
import { User } from '../../users/entities/user.entity';

/**
 * Recipient status enum
 * Tracks the delivery status of an individual campaign email
 */
export enum RecipientStatus {
  PENDING = 'pending',
  QUEUED = 'queued',
  SENT = 'sent',
  DELIVERED = 'delivered',
  FAILED = 'failed',
  BOUNCED = 'bounced',
  OPENED = 'opened',
  CLICKED = 'clicked',
}

/**
 * CampaignRecipient entity
 * 
 * Tracks individual recipients for a campaign and their delivery status.
 * Each record represents one email to be sent as part of a campaign.
 */
@Entity({ name: 'campaign_recipients', schema: 'cp' })
@Index(['campaign_id', 'status'])
@Index(['campaign_id', 'batch_number'])
export class CampaignRecipient {
  @PrimaryGeneratedColumn({ type: 'bigint' })
  id: number;

  @Column({ type: 'bigint' })
  campaign_id: number;

  @Column({ type: 'bigint', nullable: true })
  user_id: number | null;

  @Column({ type: 'varchar', length: 255 })
  email: string;

  @Column({
    type: 'varchar',
    length: 20,
    default: RecipientStatus.PENDING,
  })
  status: RecipientStatus;

  @Column({ type: 'timestamp', nullable: true })
  queued_at: Date | null;

  @Column({ type: 'timestamp', nullable: true })
  sent_at: Date | null;

  @Column({ type: 'timestamp', nullable: true })
  delivered_at: Date | null;

  @Column({ type: 'timestamp', nullable: true })
  opened_at: Date | null;

  @Column({ type: 'timestamp', nullable: true })
  clicked_at: Date | null;

  @Column({ type: 'varchar', length: 100, nullable: true })
  @Index()
  sendgrid_message_id: string | null;

  @Column({ type: 'int', nullable: true })
  batch_number: number | null;

  @CreateDateColumn({
    type: 'timestamp',
    default: () => 'CURRENT_TIMESTAMP',
  })
  created_at: Date;

  // ============================================================================
  // Relations
  // ============================================================================

  @ManyToOne(() => Campaign, (campaign) => campaign.recipients, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'campaign_id' })
  campaign: Campaign;

  @ManyToOne(() => User, {
    onDelete: 'SET NULL',
  })
  @JoinColumn({ name: 'user_id' })
  user: User | null;

  // ============================================================================
  // Helper Methods
  // ============================================================================

  /**
   * Check if the recipient has been processed (sent or failed)
   */
  get isProcessed(): boolean {
    return ![RecipientStatus.PENDING, RecipientStatus.QUEUED].includes(this.status);
  }

  /**
   * Check if the recipient delivery was successful
   */
  get isSuccessful(): boolean {
    return [
      RecipientStatus.SENT,
      RecipientStatus.DELIVERED,
      RecipientStatus.OPENED,
      RecipientStatus.CLICKED,
    ].includes(this.status);
  }

  /**
   * Check if the recipient delivery failed
   */
  get isFailed(): boolean {
    return [RecipientStatus.FAILED, RecipientStatus.BOUNCED].includes(this.status);
  }
}
