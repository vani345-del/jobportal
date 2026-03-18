import {
    Entity,
    PrimaryGeneratedColumn,
    Column,
    CreateDateColumn,
} from 'typeorm';

@Entity({ schema: 'cp', name: 'report_job' })
export class ReportJob {
    @PrimaryGeneratedColumn({ type: 'bigint' })
    id: number;

    @Column({ name: 'user_id', type: 'bigint' })
    userId: number;

    @Column({ name: 'job_id', type: 'bigint' })
    jobId: number;

    @Column({ name: 'report_reason', type: 'text', nullable: true })
    reportReason: string | null;

    @CreateDateColumn({ name: 'reported_on', type: 'timestamp' })
    reportedOn: Date;

    @Column({ name: 'reviewed_on', type: 'timestamp', nullable: true })
    reviewedOn: Date | null;

    @Column({ name: 'reviewed_by', type: 'bigint', nullable: true })
    reviewedBy: number | null;
}
