import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { User } from '../../users/entities/user.entity';

/**
 * Audit log action enum
 * Represents the type of operation performed on master data
 */
export enum AuditLogAction {
  CREATE = 'CREATE',
  UPDATE = 'UPDATE',
  DELETE = 'DELETE',
  BULK_INSERT = 'BULK_INSERT',
  BULK_DELETE = 'BULK_DELETE',
}

/**
 * Master Data Audit Log entity
 * 
 * Tracks all create, update, delete, and bulk operations
 * performed by administrators on master data tables
 * Provides accountability and troubleshooting capabilities
 */
@Entity({ name: 'master_data_audit_log', schema: 'cp' })
export class MasterDataAuditLog {
  @PrimaryGeneratedColumn({ type: 'bigint' })
  id: number;

  @Column({ type: 'integer' })
  admin_id: number;

  @Column({ type: 'varchar', length: 50 })
  action: AuditLogAction;

  @Column({ type: 'varchar', length: 50 })
  table_name: string;

  @Column({ type: 'bigint', nullable: true })
  record_id: number | null;

  @Column({ type: 'jsonb', nullable: true })
  payload: Record<string, any> | null;

  @CreateDateColumn({
    type: 'timestamp',
    default: () => "(now() AT TIME ZONE 'UTC'::text)",
  })
  created_at: Date;

  // ============================================================================
  // Relations
  // ============================================================================

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'admin_id' })
  admin: User;
}
