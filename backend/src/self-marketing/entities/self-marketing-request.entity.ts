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

@Entity({ name: 'self_marketing_requests', schema: 'cp' })
export class SelfMarketingRequest {
  @PrimaryGeneratedColumn('increment', { type: 'bigint' })
  id: number;

  @Column({ type: 'bigint' })
  user_id: number;

  @ManyToOne(() => User)
  @JoinColumn({ name: 'user_id' })
  user: User;

  @Column({ nullable: true })
  resume_url: string;

  @Column({ nullable: true })
  cover_letter: string;

  @Column({ nullable: true })
  linkedin: string;

  @Column({ nullable: true })
  github: string;

  @Column({ nullable: true })
  plan: string;

  @Column({ nullable: true, type: 'bigint' })
  transaction_id: number;

  @Column({ type: 'decimal', precision: 10, scale: 2, nullable: true })
  payment_amount: number;

  @Column({ nullable: true, length: 50 })
  payment_status: string;

  @Column({ nullable: true })
  stripe_payment_id: string;

  @Column({ nullable: true })
  invoice_url: string;

  @Column({ nullable: true })
  invoice_no: string;

  @Column({ nullable: true, length: 50 })
  payment_method: string;

  @Column({ type: 'timestamptz', nullable: true })
  payment_date: Date;

  @Column({ default: false })
  auto_renewal_opted: boolean;

  /**
   * Workflow status — separate from payment_status.
   * Values: pending_assignment | assigned | active | completed | cancelled
   */
  @Column({ length: 50, default: 'pending_assignment' })
  request_status: string;

  @Column({ nullable: true, type: 'bigint' })
  assigned_agent: number | null;

  @ManyToOne(() => User)
  @JoinColumn({ name: 'assigned_agent' })
  agentUser: User;

  @Column({ nullable: true, type: 'bigint' })
  assigned_by: number | null;

  @Column({ nullable: true, type: 'text' })
  admin_notes: string;

  @Column({ type: 'timestamptz', nullable: true })
  subscription_start_date: Date;

  @Column({ type: 'timestamptz', nullable: true })
  subscription_end_date: Date;

  @CreateDateColumn({ type: 'timestamptz' })
  created_at: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updated_at: Date;
}
