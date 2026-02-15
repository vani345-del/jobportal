import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, JoinColumn, CreateDateColumn, UpdateDateColumn } from 'typeorm';
import { Resume } from './resume.entity';

@Entity({ name: 'publications', schema: 'cp' })
export class Publication {
    @PrimaryGeneratedColumn({ type: 'bigint' })
    id: number;

    @Column({ name: 'resume_id', type: 'bigint' })
    resume_id: number;

    @ManyToOne(() => Resume, (resume) => resume.publications)
    @JoinColumn({ name: 'resume_id' })
    resume: Resume;

    @Column({ name: 'type', type: 'varchar', nullable: false })
    type: string;

    @Column({ name: 'title', type: 'varchar', nullable: false })
    title: string;

    @Column({ name: 'authors', type: 'text', nullable: true })
    authors: string;

    @Column({ name: 'journal', type: 'varchar', nullable: true })
    journal: string;

    @Column({ name: 'volume', type: 'varchar', nullable: true })
    volume: string;

    @Column({ name: 'issue', type: 'varchar', nullable: true })
    issue: string;

    @Column({ name: 'issue_date', type: 'date', nullable: true })
    issue_date: Date;

    @Column({ name: 'url', type: 'text', nullable: true })
    url: string;

    @Column({ name: 'abstract', type: 'text', nullable: true })
    abstract: string;

    @CreateDateColumn({ name: 'created_on', type: 'timestamp without time zone' })
    created_on: Date;

    @UpdateDateColumn({ name: 'updated_on', type: 'timestamp without time zone' })
    updated_on: Date;
}
