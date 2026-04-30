import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { User } from '../../users/entities/user.entity';
import { Subscription } from '../../users/entities/subscription.entity';
import { UserSubscription } from '../../users/entities/user-subscription.entity';

/**
 * Plan Credit Tracking Entity
 * 
 * Tracks every credit/limit usage from active subscriptions.
 * Provides complete audit trail of subscription benefit consumption.
 * 
 * Credit Types:
 * - resume_download: User downloaded a resume
 * - resume_build: User created a new resume
 * - job_tailor: User created AI-generated/tailored resume
 * - job_apply: User applied to a job
 * - cover_letter_download: User downloaded a cover letter
 * - ats_check: User ran ATS scanner
 * - job_match: User ran job match analysis
 * - consultation_free: User booked FREE consultation
 * - consultation_discount: User booked consultation with discount
 */
@Entity({ name: 'plan_credits_tracking', schema: 'cp' })
export class PlanCreditTracking {
  @PrimaryGeneratedColumn('increment', { type: 'bigint' })
  id: number;

  @Column({ type: 'bigint' })
  user_id: number;

  @ManyToOne(() => User)
  @JoinColumn({ name: 'user_id' })
  user: User;

  @Column({ type: 'bigint' })
  subscription_id: number;

  @ManyToOne(() => Subscription)
  @JoinColumn({ name: 'subscription_id' })
  subscription: Subscription;

  @Column({ type: 'bigint' })
  user_subscription_id: number;

  @ManyToOne(() => UserSubscription)
  @JoinColumn({ name: 'user_subscription_id' })
  userSubscription: UserSubscription;

  @Column({ type: 'bigint', nullable: true })
  resume_id: number | null;

  @Column({ type: 'bigint', nullable: true })
  consultation_id: number | null;

  @Column({ type: 'varchar', length: 50 })
  credit_type: string;

  @CreateDateColumn({ type: 'timestamp' })
  created_date: Date;

  @UpdateDateColumn({ type: 'timestamp' })
  updated_date: Date;

  @Column({ type: 'bigint', nullable: true })
  created_by: number | null;

  @Column({ type: 'bigint', nullable: true })
  updated_by: number | null;
}

