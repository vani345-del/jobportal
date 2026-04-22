import {
    Entity,
    Column,
    PrimaryGeneratedColumn,
    CreateDateColumn,
    UpdateDateColumn,
    ManyToOne,
    JoinColumn,
} from 'typeorm';
import { CoverLetterTemplate } from './cover-letter-template.entity';
import { Resume } from '../../profile/entities/resume.entity';

@Entity('cover_letters', { schema: 'cp' })
export class CoverLetter {
    @PrimaryGeneratedColumn({ name: 'id', type: 'bigint' })
    id: number;

    @Column({ name: 'user_id', type: 'bigint' })
    userId: number;

    @Column({ name: 'template_id', type: 'integer', nullable: true })
    templateId: number;

    @ManyToOne(() => CoverLetterTemplate)
    @JoinColumn({ name: 'template_id' })
    template: CoverLetterTemplate;

    @Column({ name: 'resume_id', type: 'bigint', nullable: true })
    resumeId: number;

    @ManyToOne(() => Resume)
    @JoinColumn({ name: 'resume_id' })
    resume: Resume;

    @Column({ name: 'title', type: 'varchar', length: 200, nullable: true })
    title: string;

    @Column({ name: 'company_name', type: 'varchar', length: 200, nullable: true })
    companyName: string;

    @Column({ name: 'job_id', type: 'bigint', nullable: true })
    jobId: number;

    @Column({ name: 'job_description', type: 'text', nullable: true })
    jobDescription: string;

    @Column({ name: 'acted_by_agent_id', type: 'bigint', nullable: true })
    actedByAgentId: number | null;

    @Column({ name: 'body_json', type: 'jsonb', nullable: true })
    bodyJson: Record<string, any>;

    @Column({ name: 'is_default', type: 'boolean', default: false, nullable: true })
    isDefault: boolean;

    @Column({
        name: 'status',
        type: 'varchar',
        length: 20,
        default: 'draft',
        nullable: true,
    })
    status: string;

    @CreateDateColumn({
        name: 'created_on',
        type: 'timestamp',
        default: () => "CURRENT_TIMESTAMP",
        // Force UTC timezone for all timestamp operations
        transformer: {
            to: (value: Date) => value,
            from: (value: string | Date) => {
                if (!value) return value;
                // Ensure all timestamps are treated as UTC
                const date = new Date(value);
                return new Date(date.getTime() + date.getTimezoneOffset() * 60000);
            }
        }
    })
    createdOn: Date;

    @UpdateDateColumn({
        name: 'updated_on',
        type: 'timestamp',
        default: () => "CURRENT_TIMESTAMP",
        nullable: true,
        // Force UTC timezone for all timestamp operations
        transformer: {
            to: (value: Date) => value,
            from: (value: string | Date) => {
                if (!value) return value;
                // Ensure all timestamps are treated as UTC
                const date = new Date(value);
                return new Date(date.getTime() + date.getTimezoneOffset() * 60000);
            }
        }
    })
    updatedOn: Date;
}
