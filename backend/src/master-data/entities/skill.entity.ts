import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
} from 'typeorm';

/**
 * Skill entity
 *
 * Represents professional skills (JavaScript, Project Management, etc.)
 * Includes optional category for grouping (Programming Language, Soft Skill, etc.)
 * Used as master data for user profiles and job postings
 *
 * Note: Skills table does NOT have a description column
 */
@Entity({ name: 'skills', schema: 'md' })
export class Skill {
  @PrimaryGeneratedColumn({ type: 'bigint' })
  id: number;

  @Column({ type: 'varchar', length: 100, unique: true })
  slug: string;

  @Column({ type: 'varchar', length: 100 })
  name: string;

  @Column({ type: 'varchar', length: 100, nullable: true })
  category: string | null;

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
}
