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

    @Column({ name: 'pdf_path', type: 'text', nullable: true })
    pdf_path: string;

    @Column({ name: 'is_manual', type: 'boolean', nullable: true })
    is_manual: boolean;

    @Column({ name: 'parsed_text', type: 'text', nullable: true })
    parsed_text: string;

    @Column({ name: 'file_name', type: 'varchar', length: 255, nullable: true })
    file_name: string;

    @Column({ name: 'parsing_failed', type: 'boolean', default: false, nullable: true })
    parsing_failed: boolean;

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
