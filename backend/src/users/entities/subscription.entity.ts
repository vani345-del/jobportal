import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  OneToMany,
  CreateDateColumn,
} from 'typeorm';
import { UserSubscription } from './user-subscription.entity';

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

  @Column({ name: 'is_trial', type: 'boolean', default: false })
  is_trial: boolean;

  @Column({ name: 'trial_duration_days', type: 'integer', default: 0 })
  trial_duration_days: number;

  @Column({ name: 'is_addon', type: 'boolean', default: false })
  is_addon: boolean;

  // Limit definitions (copied to user_subscriptions at purchase)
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

  @CreateDateColumn()
  created_at: Date;

  @OneToMany(
    () => UserSubscription,
    (userSubscription) => userSubscription.subscription,
  )
  userSubscriptions: UserSubscription[];
}
