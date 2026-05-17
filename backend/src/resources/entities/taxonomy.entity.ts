import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  OneToMany,
  CreateDateColumn,
} from 'typeorm';
import { Term } from './term.entity';

// DB table: cp.taxonomies — columns: id, code, created_on
@Entity('taxonomies', { schema: 'cp' })
export class Taxonomy {
  @PrimaryGeneratedColumn({ name: 'id' })
  id: number;

  @Column({ name: 'code', type: 'varchar', length: 64 })
  code: string;

  @OneToMany(() => Term, (t) => t.taxonomy)
  terms: Term[];

  @CreateDateColumn({ name: 'created_on', type: 'timestamp' })
  createdOn: Date;
}
