import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  CreateDateColumn,
  JoinColumn,
} from 'typeorm';
import { User } from './user.entity';
import { Subscription } from './subscription.entity';

export enum SubscriptionStatus {
  ACTIVE = 'active',
  EXPIRED = 'expired',
  CANCELLED = 'cancelled',
}

@Entity({ name: 'user_subscriptions', schema: 'cp' })
export class UserSubscription {
  @PrimaryGeneratedColumn()
  id: number;

  @ManyToOne(() => User, (user) => user.subscriptions)
  @JoinColumn({ name: 'user_id' })
  user: User;

  @Column({ nullable: true })
  user_id: number;

  @ManyToOne(
    () => Subscription,
    (subscription) => subscription.userSubscriptions,
  )
  @JoinColumn({ name: 'subscription_id' })
  subscription: Subscription;

  @Column()
  subscription_id: number;

  // CRITICAL: start_date MUST use database CURRENT_TIMESTAMP default
  // DO NOT manually assign start_date in service code using JavaScript new Date()
  //
  // WHY: Cover letters use database CURRENT_TIMESTAMP for created_on timestamps.
  // If subscription start_date uses JavaScript new Date(), timezone conversions
  // create a temporal mismatch where cover letters appear to be created BEFORE
  // the subscription started, causing subscription limit checks to fail.
  //
  // CORRECT: Let database set start_date automatically using @CreateDateColumn
  // INCORRECT: userSub.start_date = new Date() // DO NOT DO THIS
  //
  // See: .kiro/specs/subscription-timing-fix/design.md for full details
  @CreateDateColumn({ name: 'start_date', type: 'timestamp' })
  start_date: Date;

  @Column({ type: 'timestamp', nullable: true })
  end_date: Date | null;

  @Column({
    type: 'enum',
    enum: SubscriptionStatus,
    default: SubscriptionStatus.ACTIVE,
  })
  status: SubscriptionStatus;

  @Column({ type: 'text', nullable: true })
  invoice_url: string;

  @Column({ name: 'referrer_id', type: 'varchar', nullable: true })
  referrer_id: string;

  @Column({
    name: 'referral_amount',
    type: 'decimal',
    precision: 10,
    scale: 2,
    nullable: true,
  })
  referral_amount: number;

  @Column({
    name: 'paid_amount',
    type: 'decimal',
    precision: 10,
    scale: 2,
    nullable: true,
  })
  paid_amount: number;

  @Column({ name: 'transaction_id', type: 'varchar', nullable: true })
  transaction_id: string;

  @Column({ name: 'trial_active', type: 'boolean', default: false })
  trial_active: boolean;

  @Column({ name: 'trial_end_date', type: 'timestamp', nullable: true })
  trial_end_date: Date | null;

  @Column({ name: 'is_upgraded', type: 'boolean', default: false })
  is_upgraded: boolean;

  @Column({ name: 'upgraded_type', type: 'varchar', nullable: true })
  upgraded_type: string | null;

  @Column({ name: 'is_addon', type: 'boolean', default: false })
  is_addon: boolean;

  // Limit Snapshot (copied from md.subscriptions at purchase)
  @Column({ name: 'max_resumes_download', type: 'integer', default: 0 })
  max_resumes_download: number;

  @Column({ name: 'max_cover_letters_download', type: 'integer', default: 0 })
  max_cover_letters_download: number;

  @Column({ name: 'max_jobs_apply', type: 'integer', default: 0 })
  max_jobs_apply: number;

  @Column({ name: 'max_jobs_tailor', type: 'integer', default: 0 })
  max_jobs_tailor: number;

  @Column({ name: 'max_ats_checks', type: 'integer', default: 0 })
  max_ats_checks: number;

  @Column({ name: 'max_job_match', type: 'integer', default: 0 })
  max_job_match: number;

  @Column({ name: 'max_resumes_build', type: 'integer', default: 0 })
  max_resumes_build: number;

  // Remaining Limits (decremented on use)
  @Column({ name: 'remaining_resumes_download', type: 'integer', default: 0 })
  remaining_resumes_download: number;

  @Column({
    name: 'remaining_cover_letters_download',
    type: 'integer',
    default: 0,
  })
  remaining_cover_letters_download: number;

  @Column({ name: 'remaining_jobs_apply', type: 'integer', default: 0 })
  remaining_jobs_apply: number;

  @Column({ name: 'remaining_jobs_tailor', type: 'integer', default: 0 })
  remaining_jobs_tailor: number;

  @Column({ name: 'remaining_ats_checks', type: 'integer', default: 0 })
  remaining_ats_checks: number;

  @Column({ name: 'remaining_job_match', type: 'integer', default: 0 })
  remaining_job_match: number;

  @Column({ name: 'remaining_resumes_build', type: 'integer', default: 0 })
  remaining_resumes_build: number;

  // Consultation Benefits (added for subscription-consultation integration)
  @Column({ name: 'max_free_consult', type: 'smallint', default: 0 })
  max_free_consultant: number;

  @Column({ name: 'remain_free_consult', type: 'smallint', default: 0 })
  remaining_free_consultant: number;

  @Column({
    name: 'consult_category_ids',
    type: 'int',
    array: true,
    nullable: true,
  })
  consultant_category_id: number[] | null;

  @Column({ name: 'consult_service_ids', type: 'text', nullable: true })
  consult_services_ids: string | null;

  @Column({ name: 'max_discount_consult', type: 'smallint', default: 0 })
  max_discount: number;

  @CreateDateColumn({
    type: 'timestamp',
    default: () => 'CURRENT_TIMESTAMP',
  })
  created_at: Date;
}
