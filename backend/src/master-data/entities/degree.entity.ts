import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  OneToMany,
} from 'typeorm';
import { FieldOfStudy } from './field-of-study.entity';

/**
 * Degree entity
 *
 * Represents academic degree types (Bachelor's, Master's, PhD, etc.)
 * Used as master data for user profiles and job postings
 */
@Entity({ name: 'degree', schema: 'md' })
export class Degree {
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

  @OneToMany(() => FieldOfStudy, (fieldOfStudy) => fieldOfStudy.degree)
  fieldsOfStudy: FieldOfStudy[];
}
