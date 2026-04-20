import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  OneToMany,
  CreateDateColumn,
} from 'typeorm';
import { UserSubscription } from './user-subscription.entity';
import { SubscriptionConfiguration } from './subscription-configuration.entity';

@Entity({ name: 'subscriptions', schema: 'md' })
export class Subscription {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ unique: true })
  name: string; // free, basic, premium

  @Column('decimal', { precision: 10, scale: 2 })
  price: number;

  @Column()
  duration_days: number;

  @Column('jsonb', { nullable: true })
  features: any;

  @Column({ name: 'is_trial', type: 'boolean', default: false })
  is_trial: boolean;

  @Column({ name: 'trial_duration_days', type: 'integer', default: 0 })
  trial_duration_days: number;

  @CreateDateColumn()
  created_at: Date;

  @OneToMany(
    () => UserSubscription,
    (userSubscription) => userSubscription.subscription,
  )
  userSubscriptions: UserSubscription[];

  @OneToMany(
    () => SubscriptionConfiguration,
    (config) => config.subscription,
  )
  configurations: SubscriptionConfiguration[];
}
