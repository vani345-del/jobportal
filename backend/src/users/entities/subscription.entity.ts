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
