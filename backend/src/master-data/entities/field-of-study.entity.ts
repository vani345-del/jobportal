import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { Degree } from './degree.entity';

/**
 * Field of Study entity
 *
 * Represents academic fields/majors (Computer Science, Engineering, etc.)
 * Child of Degree - each field of study belongs to a degree type
 * Used as master data for user profiles and job postings
 */
@Entity({ name: 'field_of_study', schema: 'md' })
export class FieldOfStudy {
  @PrimaryGeneratedColumn({ type: 'bigint' })
  id: number;

  @Column({ type: 'integer', nullable: true })
  degree_id: number | null;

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

  @ManyToOne(() => Degree, (degree) => degree.fieldsOfStudy, {
    onDelete: 'RESTRICT',
  })
  @JoinColumn({ name: 'degree_id' })
  degree: Degree | null;
}
