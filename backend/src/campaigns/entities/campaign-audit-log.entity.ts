import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
  CreateDateColumn,
  Index,
} from 'typeorm';
import { Campaign, CampaignStatus } from './campaign.entity';
import { User } from '../../users/entities/user.entity';

/**
 * Audit action enum
 * Defines the types of actions that can be logged
 */
export enum AuditAction {
  CREATED = 'created',
  UPDATED = 'updated',
  LAUNCHED = 'launched',
  SCHEDULED = 'scheduled',
  PAUSED = 'paused',
  RESUMED = 'resumed',
  CANCELLED = 'cancelled',
  COMPLETED = 'completed',
  FAILED = 'failed',
}

/**
 * CampaignAuditLog entity
 * 
 * Records all actions taken on campaigns for accountability
 * and debugging purposes.
 */
@Entity({ name: 'campaign_audit_log', schema: 'cp' })
@Index(['campaign_id'])
@Index(['created_at'])
export class CampaignAuditLog {
  @PrimaryGeneratedColumn({ type: 'bigint' })
  id: number;

  @Column({ type: 'bigint' })
  campaign_id: number;

  @Column({ type: 'bigint' })
  admin_user_id: number;

  @Column({ type: 'varchar', length: 50 })
  action: AuditAction;

  @Column({ type: 'varchar', length: 20, nullable: true })
  previous_status: CampaignStatus | null;

  @Column({ type: 'varchar', length: 20, nullable: true })
  new_status: CampaignStatus | null;

  @Column({ type: 'jsonb', nullable: true })
  details: Record<string, unknown> | null;

  @CreateDateColumn({
    type: 'timestamp',
    default: () => 'CURRENT_TIMESTAMP',
  })
  created_at: Date;

  // ============================================================================
  // Relations
  // ============================================================================

  @ManyToOne(() => Campaign, (campaign) => campaign.auditLogs, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'campaign_id' })
  campaign: Campaign;

  @ManyToOne(() => User, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'admin_user_id' })
  admin: User;

  // ============================================================================
  // Static Factory Methods
  // ============================================================================

  /**
   * Create a new audit log entry for campaign creation
   */
  static createForCreation(
    campaignId: number,
    adminUserId: number,
    details?: Record<string, unknown>
  ): Partial<CampaignAuditLog> {
    return {
      campaign_id: campaignId,
      admin_user_id: adminUserId,
      action: AuditAction.CREATED,
      previous_status: null,
      new_status: CampaignStatus.DRAFT,
      details: details || null,
    };
  }

  /**
   * Create a new audit log entry for status change
   */
  static createForStatusChange(
    campaignId: number,
    adminUserId: number,
    action: AuditAction,
    previousStatus: CampaignStatus | null,
    newStatus: CampaignStatus,
    details?: Record<string, unknown>
  ): Partial<CampaignAuditLog> {
    return {
      campaign_id: campaignId,
      admin_user_id: adminUserId,
      action,
      previous_status: previousStatus,
      new_status: newStatus,
      details: details || null,
    };
  }

  /**
   * Create a new audit log entry for content update
   */
  static createForUpdate(
    campaignId: number,
    adminUserId: number,
    changedFields: string[],
    details?: Record<string, unknown>
  ): Partial<CampaignAuditLog> {
    return {
      campaign_id: campaignId,
      admin_user_id: adminUserId,
      action: AuditAction.UPDATED,
      previous_status: null,
      new_status: null,
      details: {
        changed_fields: changedFields,
        ...details,
      },
    };
  }

  /**
   * Create a new audit log entry for system-initiated status change
   * (e.g., scheduled campaign starting, circuit breaker triggering)
   */
  static createForSystemAction(
    campaignId: number,
    action: AuditAction,
    previousStatus: CampaignStatus | null,
    newStatus: CampaignStatus,
    reason: string,
    details?: Record<string, unknown>
  ): Partial<CampaignAuditLog> {
    return {
      campaign_id: campaignId,
      admin_user_id: 0, // System user ID
      action,
      previous_status: previousStatus,
      new_status: newStatus,
      details: {
        reason,
        system_initiated: true,
        ...details,
      },
    };
  }
}
