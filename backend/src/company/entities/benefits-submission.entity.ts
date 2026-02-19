import {
    Entity,
    PrimaryGeneratedColumn,
    Column,
    ManyToOne,
    JoinColumn,
    CreateDateColumn,
    UpdateDateColumn,
} from 'typeorm';
import { User } from '../../users/entities/user.entity';
import { Company } from '../../schedulingjobs/jobs/entities/company.entity';

@Entity('benefits_submissions', { schema: 'cp' })
export class BenefitsSubmission {
    @PrimaryGeneratedColumn({ type: 'bigint' })
    id: number;

    @Column({ name: 'user_id', type: 'bigint' })
    userId: number;

    @Column({ name: 'company_id', type: 'bigint' })
    companyId: number;

    @ManyToOne(() => User, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'user_id' })
    user: User;

    @ManyToOne(() => Company, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'company_id' })
    company: Company;

    // --- Role Details ---
    @Column({ name: 'job_role_id', type: 'bigint', nullable: true })
    jobRoleId: number;

    @Column({ type: 'varchar', nullable: true })
    department: string;

    @Column({ name: 'office_location', type: 'varchar', nullable: true })
    officeLocation: string;

    @Column({ name: 'total_experience_years', type: 'numeric', nullable: true })
    totalExperienceYears: number;

    @Column({ name: 'total_company_experience', type: 'numeric', nullable: true })
    totalCompanyExperience: number;

    @Column({ type: 'varchar', nullable: true })
    gender: string;

    @Column({ name: 'employment_type', type: 'varchar', nullable: true })
    employmentType: string;

    @Column({ name: 'is_current_employee', type: 'boolean', nullable: true })
    isCurrentEmployee: boolean;

    @Column({ name: 'working_period_start', type: 'timestamp', nullable: true })
    workingPeriodStart: Date;

    @Column({ name: 'working_period_end', type: 'timestamp', nullable: true })
    workingPeriodEnd: Date;

    // --- Benefits Rating ---
    @Column({ name: 'overall_benefits_rating', type: 'numeric' })
    overallBenefitsRating: number;

    @Column({ name: 'experience_text', type: 'text', nullable: true })
    experienceText: string;

    @Column({ name: 'is_anonymous', type: 'boolean', default: true })
    isAnonymous: boolean;

    // --- Individual Benefits (smallint: 1=Yes, 0=No, 2=Not Sure, null=Not answered) ---
    // Office Perks
    @Column({ name: 'ben_child_care_facility', type: 'smallint', nullable: true })
    benChildCareFacility: number;

    @Column({ name: 'ben_office_cab_shuttle', type: 'smallint', nullable: true })
    benOfficeCabShuttle: number;

    @Column({ name: 'ben_cafeteria', type: 'smallint', nullable: true })
    benCafeteria: number;

    @Column({ name: 'ben_festival_gifts', type: 'smallint', nullable: true })
    benFestivalGifts: number;

    @Column({ name: 'ben_office_gym', type: 'smallint', nullable: true })
    benOfficeGym: number;

    // Financial Benefits
    @Column({ name: 'ben_performance_bonus', type: 'smallint', nullable: true })
    benPerformanceBonus: number;

    @Column({ name: 'ben_mobile_bill_reimb', type: 'smallint', nullable: true })
    benMobileBillReimb: number;

    @Column({ name: 'ben_annual_health_check', type: 'smallint', nullable: true })
    benAnnualHealthCheck: number;

    // Health & Insurance
    @Column({ name: 'ben_life_insurance', type: 'smallint', nullable: true })
    benLifeInsurance: number;

    @Column({ name: 'ben_health_insurance', type: 'smallint', nullable: true })
    benHealthInsurance: number;

    @Column({ name: 'ben_gym_membership', type: 'smallint', nullable: true })
    benGymMembership: number;

    // Professional Support & Learning
    @Column({ name: 'ben_international_onsite', type: 'smallint', nullable: true })
    benInternationalOnsite: number;

    @Column({ name: 'ben_softskill_training', type: 'smallint', nullable: true })
    benSoftskillTraining: number;

    @Column({ name: 'ben_rewards_recognition', type: 'smallint', nullable: true })
    benRewardsRecognition: number;

    @Column({ name: 'ben_prof_degree_assist', type: 'smallint', nullable: true })
    benProfDegreeAssist: number;

    // --- Consent & Status ---
    @Column({ name: 'is_consent', type: 'boolean', default: false })
    isConsent: boolean;

    @Column({ type: 'varchar', default: 'draft' })
    status: string;

    @Column({ name: 'moderated_by', type: 'bigint', nullable: true })
    moderatedBy: number;

    @Column({ name: 'moderated_on', type: 'timestamp', nullable: true })
    moderatedOn: Date;

    @Column({ name: 'moderation_notes', type: 'text', nullable: true })
    moderationNotes: string;

    @CreateDateColumn({ name: 'created_on', type: 'timestamp' })
    createdOn: Date;

    @UpdateDateColumn({ name: 'updated_on', type: 'timestamp', nullable: true })
    updatedOn: Date;
}
