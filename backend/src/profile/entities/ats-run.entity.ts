import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, JoinColumn, CreateDateColumn } from 'typeorm';
import { User } from '../../users/entities/user.entity';
import { Resume } from './resume.entity';

/**
 * AtsRun Entity
 * 
 * Stores ATS (Applicant Tracking System) analysis results for resumes.
 * This is the PRIMARY and ONLY storage for ATS scores and reports.
 * 
 * Note: cp.resumes table still has ats_score, ats_report, ats_last_scanned_on columns
 * but they are NOT used by this code. They can be safely deleted after verification.
 */
@Entity({ name: 'ats_runs', schema: 'cp' })
export class AtsRun {
    @PrimaryGeneratedColumn({ type: 'bigint' })
    id: number;

    @Column({ name: 'user_id', type: 'bigint' })
    user_id: number;

    @ManyToOne(() => User)
    @JoinColumn({ name: 'user_id' })
    user: User;

    @Column({ name: 'resume_id', type: 'bigint', nullable: true })
    resume_id: number | null;

    @ManyToOne(() => Resume, { onDelete: 'SET NULL' })
    @JoinColumn({ name: 'resume_id' })
    resume: Resume | null;

    @Column({ name: 'snapshot_version', type: 'integer', nullable: true })
    snapshot_version: number | null;

    @Column({ name: 'score', type: 'integer' })
    score: number;

    @Column({ name: 'score_band', type: 'varchar', length: 20, nullable: true })
    score_band: string | null;

    @Column({ name: 'result_json', type: 'jsonb' })
    result_json: any;

    @Column({ name: 'source', type: 'varchar', length: 20, default: 'builder' })
    source: string;

    @CreateDateColumn({ name: 'created_on', type: 'timestamp without time zone' })
    created_on: Date;
}
