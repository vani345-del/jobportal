import {
    Entity,
    Column,
    PrimaryGeneratedColumn,
    CreateDateColumn,
    UpdateDateColumn,
    ManyToOne,
    JoinColumn,
} from 'typeorm';
import { Resume } from '../../profile/entities/resume.entity';
import { Job } from '../../my-jobs/entities/job.entity';

@Entity('job_match_results', { schema: 'cp' })
export class JobMatchResult {
    @PrimaryGeneratedColumn({ name: 'id', type: 'bigint' })
    id: number;

    @Column({ name: 'user_id', type: 'bigint' })
    userId: number;

    @Column({ name: 'resume_id', type: 'bigint', nullable: true })
    resumeId: number | null;

    @ManyToOne(() => Resume, { nullable: true })
    @JoinColumn({ name: 'resume_id' })
    resume: Resume;

    @Column({ name: 'job_id', type: 'bigint', nullable: true })
    jobId: number | null;

    @ManyToOne(() => Job, { nullable: true })
    @JoinColumn({ name: 'job_id' })
    job: Job;

    @Column({ name: 'job_title', type: 'varchar', length: 300, nullable: true })
    jobTitle: string | null;

    @Column({ name: 'jd_text', type: 'text', nullable: true })
    jobDescription: string | null;

    // 0 = manual, 1 = saved_job
    @Column({ name: 'jd_source', type: 'smallint', default: 0 })
    jobDescriptionSource: number;

    @Column({ name: 'job_score', type: 'integer', nullable: true })
    matchScore: number | null;

    @Column({ name: 'result_json', type: 'jsonb', nullable: true })
    aiAnalysis: Record<string, any> | null;

    @Column({
        name: 'status',
        type: 'varchar',
        length: 20,
        default: 'pending',
    })
    status: 'pending' | 'processing' | 'complete' | 'failed';

    @Column({ name: 'viewed', type: 'boolean', default: false, nullable: true })
    isViewed: boolean;

    @Column({ name: 'saved', type: 'boolean', default: false, nullable: true })
    isSaved: boolean;

    @Column({ name: 'applied', type: 'boolean', default: false, nullable: true })
    isApplied: boolean;

    @Column({ name: 'shared', type: 'boolean', default: false, nullable: true })
    isShared: boolean;

    @CreateDateColumn({
        name: 'created_on',
        type: 'timestamp',
        default: () => "(now() AT TIME ZONE 'UTC')",
    })
    createdOn: Date;

    @UpdateDateColumn({
        name: 'updated_on',
        type: 'timestamp',
        nullable: true,
    })
    updatedOn: Date;
}
