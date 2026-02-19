import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, JoinColumn, CreateDateColumn, UpdateDateColumn } from 'typeorm';
import { User } from '../../users/entities/user.entity';
import { Company } from '../../schedulingjobs/jobs/entities/company.entity';

@Entity('company_salaries', { schema: 'cp' })
export class CompanySalary {
    @PrimaryGeneratedColumn({ type: 'bigint' })
    id: number;

    @Column({ name: 'user_id', type: 'bigint' })
    userId: number;

    @Column({ name: 'company_id', type: 'bigint' })
    companyId: number;

    @ManyToOne(() => User, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'user_id' })
    user: User;

    @ManyToOne(() => Company, (company) => company.salaries, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'company_id' })
    company: Company;

    @Column({ name: 'job_role_id', type: 'bigint', nullable: true })
    jobRoleId: number;

    @Column({ name: 'job_title', length: 160 })
    jobTitle: string;

    @Column({ length: 120, nullable: true })
    department: string;

    @Column({ name: 'office_location', length: 160, nullable: true })
    officeLocation: string;


    @Column({ name: 'total_experience_years', type: 'numeric', precision: 4, scale: 1, nullable: true })
    totalExperienceYears: number;

    @Column({ name: 'total_company_experience', type: 'numeric', precision: 4, scale: 1, nullable: true })
    totalCompanyExperience: number;

    @Column({ name: 'employment_type', length: 50, nullable: true })
    employmentType: string;

    @Column({ name: 'is_current_employee', default: true })
    isCurrentEmployee: boolean;

    @Column({ length: 20, nullable: true }) // New from Figma
    gender: string;

    // Fixed Compensation
    @Column({ name: 'fixed_amount', type: 'numeric', precision: 12, scale: 2, nullable: true })
    fixedAmount: number;

    @Column({ name: 'fixed_period', length: 16, nullable: true })
    fixedPeriod: string;

    @Column({ name: 'fixed_currency', length: 3, nullable: true })
    fixedCurrency: string;

    // Variable Compensation
    @Column({ name: 'variable_amount', type: 'numeric', precision: 12, scale: 2, nullable: true })
    variableAmount: number;

    @Column({ name: 'variable_period', length: 16, nullable: true })
    variablePeriod: string;

    @Column({ name: 'variable_currency', length: 3, nullable: true })
    variableCurrency: string;

    // Additional Compensation (JSON String)
    @Column({ name: 'additional_pay', type: 'text', nullable: true })
    additionalPay: string;

    // Working Period
    @Column({ name: 'working_period_start', type: 'timestamp', nullable: true })
    workingPeriodStart: Date;

    @Column({ name: 'working_period_end', type: 'timestamp', nullable: true })
    workingPeriodEnd: Date;



    @Column({ name: 'is_anonymous', type: 'boolean', default: true })
    isAnonymous: boolean;

    // Display Preference (New from Figma)
    @Column({ name: 'display_preference', type: 'smallint', nullable: true })
    displayPreference: number; // 1 = total_value, 2 = breakdown

    @Column({ name: 'total_annual_comp', type: 'numeric', precision: 12, scale: 2, nullable: true })
    totalAnnualComp: number;

    @Column({ length: 20, default: 'draft' })
    status: string;

    @Column({ name: 'is_consent', type: 'boolean', default: false })
    isConsent: boolean;

    // Moderation fields (optional, for admin review)
    @Column({ name: 'moderated_by', type: 'bigint', nullable: true })
    moderatedBy: number;

    @Column({ name: 'moderated_on', type: 'timestamp', nullable: true })
    moderatedOn: Date;

    @Column({ name: 'moderation_notes', type: 'text', nullable: true })
    moderationNotes: string;

    @CreateDateColumn({ name: 'created_on' })
    createdOn: Date;

    @UpdateDateColumn({ name: 'updated_on', nullable: true })
    updatedOn: Date;
}
