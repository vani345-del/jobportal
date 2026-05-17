import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  OneToMany,
  JoinColumn,
  CreateDateColumn,
} from 'typeorm';
import { Taxonomy } from './taxonomy.entity';
import { PostTerm } from './post-term.entity';

@Entity('terms', { schema: 'cp' })
export class Term {
  @PrimaryGeneratedColumn({ name: 'id' })
  id: number;

  @Column({ name: 'name', type: 'varchar', length: 160 })
  name: string;

  @Column({ name: 'slug', type: 'varchar', length: 160, unique: true })
  slug: string;

  @Column({ name: 'taxonomy_id', type: 'bigint' })
  taxonomyId: number;

  @ManyToOne(() => Taxonomy, (tx) => tx.terms)
  @JoinColumn({ name: 'taxonomy_id' })
  taxonomy: Taxonomy;

  @OneToMany(() => PostTerm, (pt) => pt.term)
  postTerms: PostTerm[];

  @CreateDateColumn({ name: 'created_on', type: 'timestamp' })
  createdOn: Date;
}
