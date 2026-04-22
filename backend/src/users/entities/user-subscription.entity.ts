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

  @Column({ name: 'referral_amount', type: 'decimal', precision: 10, scale: 2, nullable: true })
  referral_amount: number;

  @Column({ name: 'paid_amount', type: 'decimal', precision: 10, scale: 2, nullable: true })
  paid_amount: number;

  @Column({ name: 'transaction_id', type: 'varchar', nullable: true })
  transaction_id: string;

  @Column({ name: 'trial_active', type: 'boolean', default: false })
  trial_active: boolean;

  @Column({ name: 'trial_end_date', type: 'timestamp', nullable: true })
  trial_end_date: Date | null;

  @CreateDateColumn({ 
    type: 'timestamp',
    default: () => "CURRENT_TIMESTAMP"
  })
  created_at: Date;
}
