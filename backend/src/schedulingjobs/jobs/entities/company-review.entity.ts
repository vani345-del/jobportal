import { Entity, Column, PrimaryGeneratedColumn, CreateDateColumn, UpdateDateColumn, ManyToOne, JoinColumn } from 'typeorm';
import { Company } from './company.entity';
import { User } from '../../../users/entities/user.entity';

@Entity('company_reviews', { schema: 'cp' })
export class CompanyReview {
    @PrimaryGeneratedColumn({ type: 'bigint' })
    id: number;

    @Column({ type: 'bigint', name: 'user_id' })
    user_id: number;

    @Column({ type: 'bigint', name: 'company_id' })
    company_id: number;

    @Column({ type: 'varchar', nullable: true })
    review_title: string;

    @Column({ type: 'varchar' })
    employment_status: string;

    @Column({ type: 'int', nullable: true })
    tenure_months: number;

    @Column({ type: 'numeric', nullable: true })
    experience_years: number;

    @Column({ type: 'numeric' })
    overall_rating: number;

    @Column({ type: 'numeric', nullable: true })
    rating_culture: number;

    @Column({ type: 'numeric', nullable: true })
    rating_compensation_benefits: number;

    @Column({ type: 'numeric', nullable: true })
    rating_work_life_balance: number;

    @Column({ type: 'numeric', nullable: true })
    rating_management: number;

    @Column({ type: 'numeric', nullable: true })
    rating_career_growth: number;

    @Column({ type: 'numeric', nullable: true })
    rating_job_security: number;

    @Column({ type: 'numeric', nullable: true })
    diversity_inclusion: number;

    @Column({ type: 'text', nullable: true })
    pros: string;

    @Column({ type: 'text', nullable: true })
    cons: string;

    @Column({ type: 'text', nullable: true })
    advice_to_management: string;

    @Column({ type: 'smallint', nullable: true })
    recommend_company: number;

    @Column({ type: 'boolean', default: true })
    is_anonymous: boolean;

    @Column({ type: 'varchar', default: 'draft' })
    status: string;

    @Column({ type: 'bigint', nullable: true })
    moderated_by: number;

    @Column({ type: 'timestamp', nullable: true })
    moderated_on: Date;

    @Column({ type: 'text', nullable: true })
    moderation_notes: string;

    @Column({ type: 'int', default: 0 })
    helpful_count: number;

    @Column({ type: 'int', default: 0 })
    not_helpful_count: number;

    @Column({ type: 'int', default: 0 })
    comment_count: number;

    @Column({ type: 'boolean', default: false })
    is_consent: boolean;

    @CreateDateColumn({ type: 'timestamp' })
    created_on: Date;

    @UpdateDateColumn({ type: 'timestamp', nullable: true })
    updated_on: Date;

    @Column({ type: 'smallint', nullable: true })
    employment_type: number;

    @Column({ type: 'bigint', nullable: true })
    job_role_id: number;

    @Column({ type: 'varchar', nullable: true })
    work_location: string;

    @Column({ type: 'numeric', nullable: true })
    total_company_experience: number;

    @Column({ type: 'timestamp', nullable: true })
    working_period_start: Date;

    @Column({ type: 'timestamp', nullable: true })
    working_period_end: Date;

    @Column({ type: 'text', nullable: true })
    image_urls: string;

    @ManyToOne(() => Company, (company) => company.reviews)
    @JoinColumn({ name: 'company_id' })
    company: Company;

    @ManyToOne(() => User)
    @JoinColumn({ name: 'user_id' })
    user: User;
}
