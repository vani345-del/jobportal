import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
} from 'typeorm';

/**
 * Country entity — maps to existing md.countries table
 *
 * Columns: id, code, name, description, currency, created_on, updated_on, is_active
 */
@Entity({ name: 'countries', schema: 'md' })
export class Country {
  @PrimaryGeneratedColumn({ type: 'int' })
  id: number;

  @Column({ type: 'varchar', nullable: true })
  code: string | null;

  @Column({ type: 'varchar' })
  name: string;

  @Column({ type: 'text', nullable: true })
  description: string | null;

  @Column({ type: 'varchar', nullable: true })
  currency: string | null;

  @Column({ type: 'boolean', default: true })
  is_active: boolean;

  @CreateDateColumn({
    type: 'timestamp',
    default: () => "(now() AT TIME ZONE 'UTC'::text)",
  })
  created_on: Date;

  @UpdateDateColumn({
    type: 'timestamp',
    default: () => "(now() AT TIME ZONE 'UTC'::text)",
  })
  updated_on: Date;
}
