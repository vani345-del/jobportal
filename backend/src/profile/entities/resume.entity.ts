import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, OneToMany, JoinColumn, CreateDateColumn, UpdateDateColumn } from 'typeorm';
import { User } from '../../users/entities/user.entity';
import { Experience } from './experience.entity';
import { Project } from './project.entity';
import { Education } from './education.entity';
import { Certification } from './certification.entity';
import { Publication } from './publication.entity';
import { ProfileSkill } from './profile-skill.entity';

const stringArrayTextTransformer = {
    to: (value: string | string[] | null) => {
        if (value == null) return null;
        return Array.isArray(value) ? JSON.stringify(value) : value;
    },
    from: (value: string | null) => value,
};

@Entity({ name: 'resumes', schema: 'cp' })
export class Resume {
    @PrimaryGeneratedColumn({ type: 'bigint' })
    id: number;

    @Column({ name: 'user_id', type: 'bigint' })
    user_id: number;

    @ManyToOne(() => User, (user) => user.resumes)
    @JoinColumn({ name: 'user_id' })
    user: User;

    // Personal info columns (stored per-resume, mapped from cp.resumes table)
    @Column({ type: 'varchar', nullable: true })
    first_name: string | null;

    @Column({ type: 'varchar', nullable: true })
    last_name: string | null;

    @Column({ type: 'varchar', nullable: true })
    country_code: string | null;

    @Column({ type: 'varchar', nullable: true })
    mobile_no: string | null;

    @Column({ type: 'varchar', nullable: true })
    email: string | null;

    @Column({ type: 'varchar', nullable: true })
    linkedin_url: string | null;

    @Column({ type: 'varchar', nullable: true })
    website_url: string | null;

    @Column({ type: 'varchar', nullable: true })
    github_url: string | null;

    @Column({ type: 'varchar', nullable: true })
    city: string | null;

    @Column({ type: 'varchar', nullable: true })
    state: string | null;

    @Column({ type: 'varchar', nullable: true })
    country: string | null;

    @Column({ name: 'headline', nullable: true })
    headline: string;

    @Column({ name: 'about', type: 'text', nullable: true })
    about: string;

    @Column({ name: 'completeness_percent', type: 'integer', default: 0 })
    completeness_percent: number;

    @Column({ name: 'is_default', default: false })
    is_default: boolean;

    @Column({ name: 'version', type: 'integer', default: 1 })
    version: number;

    @Column({ name: 'template_id', type: 'bigint', nullable: true })
    template_id: number;

    @Column({ name: 'job_id', type: 'bigint', nullable: true })
    job_id: number | null;

    @Column({ name: 'file_name', nullable: true })
    file_name: string;

    @Column({ name: 'pdf_path', nullable: true })
    pdf_path: string;

    @Column({ name: 'parsed_text', type: 'text', nullable: true })
    parsed_text: string;

    @Column({ name: 'is_manual', default: false })
    is_manual: boolean;

    @Column({ name: 'parsing_failed', default: false, nullable: true })
    parsing_failed: boolean;

    // Resume origin marker: system_placeholder | user_builder | user_upload | ai_generated
    // Determines eligibility for default selection and UI rendering rules
    @Column({ name: 'resume_origin', type: 'varchar', length: 50, default: 'user_builder' })
    resume_origin: 'system_placeholder' | 'user_builder' | 'user_upload' | 'ai_generated';

    // Version control columns
    @Column({ name: 'is_version', type: 'boolean', default: false })
    is_version: boolean;

    @Column({ name: 'parent_resume_id', type: 'bigint', nullable: true })
    parent_resume_id: number | null;

    @Column({ name: 'version_name', type: 'varchar', length: 150, nullable: true })
    version_name: string | null;

    @Column({ name: 'version_description', type: 'text', nullable: true })
    version_description: string | null;

    // Latest ATS analysis score for this resume (0-100). Optional.
    @Column({ name: 'ats_score', type: 'integer', nullable: true })
    ats_score: number | null;

    // Resume lifecycle status: draft | downloaded
    @Column({ name: 'status', type: 'varchar', length: 20, default: 'draft' })
    status: string;

    // Selected font for resume editor (persisted so the editor restores it on reload)
    @Column({ name: 'font_name', type: 'varchar', length: 100, nullable: true })
    font_name: string | null;

    // User-customized section order stored as a JSON array string (e.g. '["experiences","educations","skills","projects"]').
    // NULL means no user customization — the editor derives order from the template HTML.
    @Column({ name: 'section_order', type: 'text', nullable: true, transformer: stringArrayTextTransformer })
    section_order: string | null;

    // User-customized skills category order stored as a JSON array string (e.g. '["Frontend","Backend"]').
    // NULL means no custom ordering — the renderer derives order from the skills list.
    @Column({ name: 'skills_category_order', type: 'text', nullable: true, transformer: stringArrayTextTransformer })
    skills_category_order: string | null;

    // Full ATS analysis report stored as JSON string. Optional.
    @Column({ name: 'ats_report', type: 'text', nullable: true })
    ats_report: string | null;

    @Column({ name: 'acted_by_agent_id', type: 'bigint', nullable: true })
    acted_by_agent_id: number | null;

    // When this resume was last scanned by the ATS evaluator.
    @CreateDateColumn({ name: 'ats_last_scanned_on', nullable: true })
    ats_last_scanned_on: Date | null;

    @OneToMany(() => Experience, (experience) => experience.resume)
    experiences: Experience[];

    @OneToMany(() => Project, (project) => project.resume)
    projects: Project[];

    @OneToMany(() => Education, (education) => education.resume)
    educations: Education[];

    @OneToMany(() => Certification, (certification) => certification.resume)
    certifications: Certification[];

    @OneToMany(() => Publication, (publication) => publication.resume)
    publications: Publication[];

    @OneToMany(() => ProfileSkill, (profileSkill) => profileSkill.resume)
    profile_skills: ProfileSkill[];

    @CreateDateColumn({ name: 'created_on' })
    created_on: Date;

    @UpdateDateColumn({ name: 'updated_on' })
    updated_on: Date;
}
