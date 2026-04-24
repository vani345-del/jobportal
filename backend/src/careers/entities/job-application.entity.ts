import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { CareerJob } from './career-job.entity';

@Entity({ schema: 'cp', name: 'job_applications' })
export class JobApplication {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'job_id' })
  jobId: number;

  @ManyToOne(() => CareerJob, { eager: true })
  @JoinColumn({ name: 'job_id' })
  job: CareerJob;

  @Column({ name: 'applicant_name', length: 255 })
  applicantName: string;

  @Column({ name: 'applicant_email', length: 255 })
  applicantEmail: string;

  @Column({ name: 'applicant_phone', length: 50, nullable: true })
  applicantPhone: string;

  @Column({ name: 'applicant_linkedin', length: 500, nullable: true })
  applicantLinkedin: string;

  @Column({ name: 'resume_url', length: 1000, nullable: true })
  resumeUrl: string;

  @Column({ name: 'cover_letter_url', length: 1000, nullable: true })
  coverLetterUrl: string;

  @Column({ name: 'cover_letter_text', type: 'text', nullable: true })
  coverLetterText: string;

  @Column({
    type: 'varchar',
    length: 50,
    default: 'pending',
  })
  status: 'pending' | 'shortlisted' | 'rejected';

  @CreateDateColumn({ name: 'created_at', type: 'timestamp' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamp' })
  updatedAt: Date;
}
