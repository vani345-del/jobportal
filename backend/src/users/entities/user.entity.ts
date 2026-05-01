import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, OneToMany, JoinColumn, CreateDateColumn } from 'typeorm';
import { Role } from './role.entity';
import { UserSubscription } from './user-subscription.entity';
import { Resume } from '../../profile/entities/resume.entity';
import { Referral } from './referral.entity';

@Entity({ name: 'users', schema: 'cp' })
export class User {
    @PrimaryGeneratedColumn()
    id: number;

    @Column({ unique: true, nullable: true })
    clerk_user_id: string;

    @Column({ nullable: true })
    first_name: string;

    @Column({ nullable: true })
    last_name: string;


    @Column({ nullable: true })
    preferred_name: string;

    @Column({ nullable: true })
    pronoun: string;

    @Column({ nullable: true })
    current_position: string;

    @Column({ nullable: true })
    current_company: string;

    @Column({ nullable: true })
    current_company_start_date: string; // Or Date, depending on DB. Assuming string based on previous interactions or default to string for flexibility.

    @Column({ nullable: true })
    university: string;

    @Column({ name: 'industry_id', nullable: true })
    industry_id: number;

    @Column({ nullable: true })
    location: string;

    @Column({ nullable: true })
    city: string;

    @Column({ nullable: true })
    state: string;

    @Column({ nullable: true })
    country: string;

    @Column({ nullable: true })
    currently_active_on: string;

    @Column({ nullable: true })
    website_url: string;

    @Column({ nullable: true })
    website_label: string;

    @Column({ nullable: true })
    github_url: string;

    @Column({ nullable: true })
    linkedin_url: string;

    @Column({ nullable: true })
    avatar: string;

    @Column({ unique: true })
    email: string;

    @Column({ nullable: true })
    contact_number: string;

    @Column({ default: false })
    is_google: boolean;

    @Column({ default: false })
    is_linkedin: boolean;

    @Column({ default: false })
    is_agent: boolean;

    @Column({ name: 'default_resume_template_id', type: 'integer', nullable: true })
    default_resume_template_id: number | null;

    @Column({ name: 'default_clt_id', type: 'integer', nullable: true })
    default_clt_id: number | null;

    @Column({ default: false })
    onboarding_completed: boolean;

    @Column({ default: true })
    is_active: boolean;

    @Column({ nullable: true, unique: true })
    referral_code: string;

    @Column('decimal', { precision: 5, scale: 2, default: 10.00 })
    commission_percentage: number;

    @Column('decimal', { precision: 10, scale: 2, default: 0.00 })
    commission_balance: number;

    @Column({ default: 0 })
    referral_click_count: number;

    @Column({ type: 'text', nullable: true })
    about: string;

    @Column({ type: 'varchar', length: 100, nullable: true })
    stripe_account_id: string | null;

    @Column({ type: 'varchar', length: 30, default: 'not_connected' })
    stripe_account_status: string;

    @CreateDateColumn({ 
        type: 'timestamp',
        default: () => "CURRENT_TIMESTAMP"
    })
    created_at: Date;

    @ManyToOne(() => Role, (role) => role.users)
    @JoinColumn({ name: 'role_id' })
    role: Role;

    @Column({ nullable: true })
    role_id: number;

    @OneToMany(() => UserSubscription, (userSubscription) => userSubscription.user)
    subscriptions: UserSubscription[];

    @OneToMany(() => Resume, (resume) => resume.user)
    resumes: Resume[];

    @OneToMany(() => Referral, (referral) => referral.referrer)
    referrals: Referral[];
}
