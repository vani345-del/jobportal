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

  @Column({ type: 'timestamp' })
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

  @CreateDateColumn()
  created_at: Date;
}
