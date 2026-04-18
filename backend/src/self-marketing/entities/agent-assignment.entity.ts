import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
  CreateDateColumn,
  UpdateDateColumn,
} from 'typeorm';
import { User } from '../../users/entities/user.entity';
import { SelfMarketingRequest } from './self-marketing-request.entity';

export type AssignmentStatus = 'active' | 'paused' | 'completed' | 'revoked';

@Entity({ name: 'agent_assignments', schema: 'cp' })
export class AgentAssignment {
  @PrimaryGeneratedColumn('increment', { type: 'bigint' })
  id: number;

  @Column({ type: 'bigint' })
  request_id: number;

  @ManyToOne(() => SelfMarketingRequest)
  @JoinColumn({ name: 'request_id' })
  request: SelfMarketingRequest;

  @Column({ type: 'bigint' })
  agent_id: number;

  @ManyToOne(() => User)
  @JoinColumn({ name: 'agent_id' })
  agent: User;

  @Column({ type: 'bigint' })
  assigned_by_admin_id: number;

  @ManyToOne(() => User)
  @JoinColumn({ name: 'assigned_by_admin_id' })
  assignedByAdmin: User;

  /**
   * Scopes this agent is permitted to act on for this user.
   * Hardcoded allowed set enforced in service — blocked scopes can never appear here.
   */
  @Column({ type: 'text', array: true, default: '{}' })
  allowed_scopes: string[];

  @Column({ length: 30, default: 'active' })
  status: AssignmentStatus;

  @Column({ type: 'timestamptz', nullable: true })
  expires_at: Date | null;

  @CreateDateColumn({ type: 'timestamptz' })
  created_at: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updated_at: Date;
}
