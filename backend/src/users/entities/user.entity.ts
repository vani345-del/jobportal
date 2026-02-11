import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, OneToMany, JoinColumn, CreateDateColumn, UpdateDateColumn } from 'typeorm';
import { Role } from './role.entity';
import { UserSubscription } from './user-subscription.entity';

@Entity({ name: 'users', schema: 'cp' })
export class User {
    @PrimaryGeneratedColumn('increment', { type: 'bigint' })
    id: number;

    @Column({ unique: true })
    clerk_user_id: string;

    @Column()
    name: string;

    @Column({ unique: true })
    email: string;

    @Column({ nullable: true })
    contact_number: string;

    @ManyToOne(() => Role, (role) => role.users)
    @JoinColumn({ name: 'role_id' })
    role: Role;

    @Column({ nullable: true })
    role_id: number;

    @Column({ nullable: true })
    default_template_id: number;

    @CreateDateColumn({ name: 'created_on' })
    created_on: Date;

    @UpdateDateColumn({ name: 'updated_on', nullable: true })
    updated_on: Date;

    // Referral System
    @Column({ nullable: true })
    referral_code: string;

    @Column({ type: 'decimal', nullable: true })
    commission_balance: number;

    @Column({ type: 'decimal', nullable: true })
    commission_percentage: number;

    @Column({ type: 'bigint', nullable: true })
    referral_click_count: number;

    // Job Preferences
    @Column({ nullable: true })
    open_remote: boolean;

    @Column({ nullable: true })
    is_actively_lookling: boolean; // Note: Typo in database, keeping it to match

    @Column({ nullable: true })
    open_shifts: boolean;

    // Social Links
    @Column({ type: 'text', nullable: true })
    linkedin_url: string;

    @Column({ type: 'text', nullable: true })
    website_url: string;

    @Column({ type: 'text', nullable: true })
    github_url: string;

    // Personal Information
    @Column({ nullable: true })
    pronoun: string;

    @Column({ nullable: true })
    first_name: string;

    @Column({ nullable: true })
    last_name: string;

    @Column({ nullable: true })
    gender: string;

    @Column({ nullable: true })
    date_of_birth: string;

    @Column({ nullable: true })
    password: string; // For custom auth (if migrating from Clerk)

    @Column({ default: false })
    onboarding_completed: boolean;

    // Professional Information
    @Column({ nullable: true })
    university: string;

    @Column({ nullable: true })
    industry: string;

    @Column({ nullable: true })
    current_position: string;

    @Column({ nullable: true })
    current_company: string;

    @Column({ nullable: true })
    current_company_location: string;

    // Location
    @Column({ nullable: true })
    city: string;

    @Column({ nullable: true })
    state: string;

    @Column({ nullable: true })
    country: string;

    @OneToMany(() => UserSubscription, (userSubscription) => userSubscription.user)
    subscriptions: UserSubscription[];
}
