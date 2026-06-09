import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { Industry } from './industry.entity';

/**
 * Job Role entity
 *
 * Represents job titles/roles (Software Engineer, Data Analyst, etc.)
 * Child of Industry - each job role belongs to an industry
 * Used as master data for job postings and user profiles
 */
@Entity({ name: 'job_roles', schema: 'md' })
export class JobRole {
  @PrimaryGeneratedColumn({ type: 'bigint' })
  id: number;

  @Column({ type: 'integer', nullable: true })
  industry_id: number | null;

  @Column({ type: 'varchar', length: 100, unique: true })
  slug: string;

  @Column({ type: 'varchar', length: 100 })
  name: string;

  @Column({ type: 'varchar', length: 500, nullable: true })
  description: string | null;

  @Column({ type: 'varchar', length: 20, default: 'approved' })
  status: string;

  @Column({ type: 'integer', nullable: true })
  submitted_by: number | null;

  @Column({ type: 'varchar', length: 500, nullable: true })
  reference_link: string | null;

  @CreateDateColumn({
    type: 'timestamp',
    default: () => "(now() AT TIME ZONE 'UTC'::text)",
  })
  created_on: Date;

  // ============================================================================
  // Relations
  // ============================================================================

  @ManyToOne(() => Industry, (industry) => industry.jobRoles, {
    onDelete: 'RESTRICT',
  })
  @JoinColumn({ name: 'industry_id' })
  industry: Industry | null;
}
