import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  OneToMany,
} from 'typeorm';
import { JobRole } from './job-role.entity';

/**
 * Industry entity
 *
 * Represents industry sectors (Technology, Healthcare, Finance, etc.)
 * Used as master data for company profiles and job postings
 */
@Entity({ name: 'industries', schema: 'md' })
export class Industry {
  @PrimaryGeneratedColumn({ type: 'bigint' })
  id: number;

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

  @OneToMany(() => JobRole, (jobRole) => jobRole.industry)
  jobRoles: JobRole[];
}
