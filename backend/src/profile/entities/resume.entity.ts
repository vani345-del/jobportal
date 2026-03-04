import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, OneToMany, JoinColumn, CreateDateColumn, UpdateDateColumn } from 'typeorm';
import { User } from '../../users/entities/user.entity';
import { Experience } from './experience.entity';
import { Project } from './project.entity';
import { Education } from './education.entity';
import { Certification } from './certification.entity';
import { Publication } from './publication.entity';
import { ProfileSkill } from './profile-skill.entity';

@Entity({ name: 'resumes', schema: 'cp' })
export class Resume {
    @PrimaryGeneratedColumn({ type: 'bigint' })
    id: number;

    @Column({ name: 'user_id', type: 'bigint' })
    user_id: number;

    @ManyToOne(() => User, (user) => user.resumes)
    @JoinColumn({ name: 'user_id' })
    user: User;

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

    // Latest ATS analysis score for this resume (0-100). Optional.
    @Column({ name: 'ats_score', type: 'integer', nullable: true })
    ats_score: number | null;

    // Full ATS analysis report stored as JSON string. Optional.
    @Column({ name: 'ats_report', type: 'text', nullable: true })
    ats_report: string | null;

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
