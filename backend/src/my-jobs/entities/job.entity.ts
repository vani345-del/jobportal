import {
    Entity,
    Column,
    PrimaryGeneratedColumn,
    CreateDateColumn,
    UpdateDateColumn,
} from 'typeorm';

@Entity('jobs', { schema: 'cp' })
export class Job {
    @PrimaryGeneratedColumn({ name: 'id' })
    id: number;

    @Column({ name: 'api_job_id', type: 'varchar', length: 100, nullable: true })
    apiJobId: string;

    @Column({ name: 'raw_job_public_id', type: 'varchar', length: 36, nullable: true })
    rawJobPublicId: string | null;

    @Column({ name: 'user_id', type: 'bigint', nullable: true })
    userId: number;

    @Column({ name: 'job_link', type: 'text', nullable: true })
    jobLink: string;

    @Column({ name: 'company_name', type: 'varchar', length: 200 })
    companyName: string;

    @Column({ name: 'company_id', type: 'bigint', nullable: true })
    companyId: number;

    @Column({ name: 'job_title', type: 'varchar', length: 200 })
    jobTitle: string;

    @Column({ name: 'job_description', type: 'text', nullable: true })
    jobDescription: string | null;

    @Column({ name: 'easy_apply', type: 'boolean', default: false, nullable: true })
    easyApply: boolean | null;

    @Column({ name: 'job_apply_grad', type: 'varchar', length: 50, nullable: true })
    jobApplyGrad: string | null;

    @Column({ name: 'job_benefits', type: 'text', nullable: true })
    jobBenefits: string | null;

    @Column({ name: 'our_company_id', type: 'bigint', nullable: true })
    ourCompanyId: number | null;

    @Column({ name: 'job_domain', type: 'varchar', length: 100, nullable: true })
    jobDomain: string | null;

    @Column({ name: 'job_sub_domain', type: 'varchar', length: 100, nullable: true })
    jobSubDomain: string | null;

    @Column({ name: 'education_qualification', type: 'text', nullable: true })
    educationQualification: string | null;

    @Column({ name: 'industry', type: 'text', nullable: true })
    industry: string | null;

    @Column({ name: 'post_date', type: 'timestamp', nullable: true })
    postDate: Date | null;

    @Column({ name: 'last_date', type: 'timestamp', nullable: true })
    lastDate: Date | null;

    @Column({ name: 'role', type: 'varchar', length: 100, nullable: true })
    role: string | null;

    @Column({ name: 'job_level', type: 'varchar', length: 50, nullable: true })
    jobLevel: string | null;

    @Column({ name: 'city', type: 'varchar', length: 50, nullable: true })
    city: string | null;

    @Column({ name: 'state', type: 'varchar', length: 50, nullable: true })
    state: string | null;

    @Column({ name: 'country', type: 'varchar', length: 50, nullable: true })
    country: string | null;

    @Column({ name: 'salary_max', type: 'numeric', precision: 18, scale: 2, nullable: true })
    salaryMax: number | null;

    @Column({ name: 'salary_min', type: 'numeric', precision: 18, scale: 2, nullable: true })
    salaryMin: number | null;

    @Column({ name: 'salary_type', type: 'varchar', length: 20, nullable: true })
    salaryType: string | null;

    @Column({ name: 'security_clearance', type: 'text', nullable: true })
    securityClearance: string | null;

    @Column({ name: 'shift_schedule', type: 'text', nullable: true })
    shiftSchedule: string | null;

    @Column({ name: 'sponsorship', type: 'text', nullable: true })
    sponsorship: string | null;

    @Column({ name: 'requirements', type: 'text', nullable: true })
    requirements: string | null;

    @Column({ name: 'responsibilities', type: 'text', nullable: true })
    responsibilities: string | null;

    @Column({ name: 'skills', type: 'text', array: true, nullable: true })
    skills: string[] | null;

    @Column({ name: 'travel_requirement', type: 'varchar', length: 50, nullable: true })
    travelRequirement: string | null;

    @Column({ name: 'work_mode', type: 'varchar', length: 50, nullable: true })
    workMode: string | null;

    @Column({ name: 'status', type: 'boolean', default: true, nullable: true })
    status: boolean | null;

    @Column({ name: 'technical', type: 'boolean', nullable: true })
    technical: boolean | null;

    @Column({ name: 'job_category_id', type: 'integer', nullable: true })
    jobCategoryId: number | null;

    @Column({ name: 'salary_currency', type: 'varchar', length: 10, nullable: true })
    salaryCurrency: string | null;

    @Column({ name: 'work_authorization', type: 'varchar', length: 100, nullable: true })
    workAuthorization: string | null;

    @Column({ name: 'job_mode', type: 'varchar', length: 50, nullable: true })
    jobMode: string | null;

    @Column({ name: 'experience_years', type: 'smallint', nullable: true })
    experienceYears: number | null;

    @Column({ name: 'company_logo_url', type: 'text', nullable: true })
    companyLogoUrl: string | null;

    @Column({ name: 'interviewed', type: 'boolean', default: false, nullable: true })
    interviewed: boolean | null;

    @Column({ name: 'offered', type: 'boolean', default: false, nullable: true })
    offered: boolean | null;

    @Column({ name: 'rejected', type: 'boolean', default: false, nullable: true })
    rejected: boolean | null;

    @Column({ name: 'job_role_id', type: 'integer', nullable: true })
    jobRoleId: number | null;

    @Column({ name: 'industry_id', type: 'integer', nullable: true })
    industryId: number | null;

    @Column({ name: 'saved', type: 'boolean', default: false, nullable: true })
    saved: boolean | null;

    @Column({ name: 'saved_date', type: 'timestamp', nullable: true })
    savedDate: Date | null;

    @Column({ name: 'applied', type: 'boolean', default: false, nullable: true })
    applied: boolean | null;

    @Column({ name: 'applied_date', type: 'timestamp', nullable: true })
    appliedDate: Date | null;

    @Column({ name: 'viewed', type: 'boolean', default: false, nullable: true })
    viewed: boolean | null;

    @Column({ name: 'last_viewed_date', type: 'timestamp', nullable: true })
    lastViewedDate: Date | null;

    @Column({ name: 'updated_on', type: 'timestamp', nullable: true })
    updatedOn: Date | null;

    @CreateDateColumn({
        name: 'created_on',
        type: 'timestamp',
        default: () => 'CURRENT_TIMESTAMP',
    })
    createdOn: Date;
}
