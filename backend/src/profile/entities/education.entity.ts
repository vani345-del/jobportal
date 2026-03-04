import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, JoinColumn, CreateDateColumn, UpdateDateColumn } from 'typeorm';
import { Resume } from './resume.entity';
import { FieldOfStudy } from './field-of-study.entity';

@Entity({ name: 'educations', schema: 'cp' })
export class Education {
    @PrimaryGeneratedColumn({ type: 'bigint' })
    id: number;

    @Column({ name: 'resume_id', type: 'bigint', nullable: true })
    resume_id: number;

    @ManyToOne(() => Resume, (resume) => resume.educations)
    @JoinColumn({ name: 'resume_id' })
    resume: Resume;

    @Column({ name: 'school_name', nullable: true })
    school_name: string;

    @Column({ name: 'degree', nullable: true })
    degree: string;

    @Column({ name: 'field_of_study_id', type: 'bigint', nullable: true })
    field_of_study_id: number;

    @ManyToOne(() => FieldOfStudy, { eager: false })
    @JoinColumn({ name: 'field_of_study_id' })
    field_of_study: FieldOfStudy;

    @Column({ name: 'start_date', type: 'date', nullable: true })
    start_date: Date;

    @Column({ name: 'end_date', type: 'date', nullable: true })
    end_date: Date;

    @Column({ name: 'gpa', type: 'numeric', precision: 3, scale: 2, nullable: true })
    gpa: number;

    @Column({ name: 'location', nullable: true })
    location: string;



    @Column({ name: 'description', type: 'text', nullable: true })
    description: string;

    @CreateDateColumn({ name: 'created_on' })
    created_on: Date;

    @UpdateDateColumn({ name: 'updated_on', nullable: true })
    updated_on: Date;
}
