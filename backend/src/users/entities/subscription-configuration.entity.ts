import {
    Entity,
    PrimaryGeneratedColumn,
    Column,
    ManyToOne,
    JoinColumn,
    CreateDateColumn,
    UpdateDateColumn,
} from 'typeorm';
import { Subscription } from './subscription.entity';

@Entity({ name: 'subscription_configurations', schema: 'md' })
export class SubscriptionConfiguration {
    @PrimaryGeneratedColumn({ type: 'bigint' })
    id: string;

    @ManyToOne(() => Subscription)
    @JoinColumn({ name: 'subscription_id' })
    subscription: Subscription;

    @Column({ name: 'subscription_id' })
    subscription_id: number;

    @Column({ type: 'integer', default: 0 })
    max_resumes_per_day: number;

    @Column({ type: 'integer', default: 0 })
    max_resumes_per_week: number;

    @Column({ type: 'integer', default: 0 })
    max_resumes_per_month: number;

    @Column({ type: 'integer', default: 0 })
    max_cover_letters_per_month: number;

    @Column({ type: 'integer', default: 0 })
    max_cover_letters_per_day: number;

    @Column({ type: 'integer', default: 0 })
    max_cover_letters_per_week: number;

    @Column({ type: 'integer', default: 0 })
    max_ats_runs_per_day: number;

    @Column({ type: 'integer', default: 0 })
    max_ats_runs_per_week: number;

    @Column({ type: 'integer', default: 0 })
    max_ats_runs_per_month: number;

    @Column({ type: 'integer', default: 0 })
    max_job_matches_per_day: number;

    @Column({ type: 'integer', default: 0 })
    max_job_matches_per_week: number;

    @Column({ type: 'integer', default: 0 })
    max_job_matches_per_month: number;

    @Column({ type: 'integer', default: 0 })
    max_job_applies_per_day: number;

    @Column({ type: 'integer', default: 0 })
    max_job_applies_per_week: number;

    @Column({ type: 'integer', default: 0 })
    max_job_applies_per_month: number;

    @CreateDateColumn({ name: 'created_on' })
    created_on: Date;

    @UpdateDateColumn({ name: 'updated_on' })
    updated_on: Date;
}
