import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, JoinColumn, CreateDateColumn, UpdateDateColumn } from 'typeorm';
import { Resume } from './resume.entity';

@Entity({ name: 'certifications', schema: 'cp' })
export class Certification {
    @PrimaryGeneratedColumn({ type: 'bigint' })
    id: number;

    @Column({ name: 'resume_id', type: 'bigint' })
    resume_id: number;

    @ManyToOne(() => Resume, (resume) => resume.certifications)
    @JoinColumn({ name: 'resume_id' })
    resume: Resume;

    @Column({ name: 'name', type: 'varchar', nullable: false })
    name: string;

    @Column({ name: 'issuer', type: 'varchar', nullable: false })
    issuer: string;

    @Column({ name: 'issue_date', type: 'date', nullable: false })
    issue_date: Date;

    @Column({ name: 'expiry_date', type: 'date', nullable: true })
    expiry_date: Date;

    @Column({ name: 'credential_id', type: 'varchar', nullable: true })
    credential_id: string;

    @Column({ name: 'credential_url', type: 'text', nullable: true })
    credential_url: string;

    @Column({ name: 'pdf_url', type: 'text', nullable: true })
    pdf_url: string | null;

    @Column({ name: 'description', type: 'text', nullable: true })
    description: string;


    @CreateDateColumn({ name: 'created_on', type: 'timestamp without time zone' })
    created_on: Date;

    @UpdateDateColumn({ name: 'updated_on', type: 'timestamp without time zone', nullable: true })
    updated_on: Date;
}
