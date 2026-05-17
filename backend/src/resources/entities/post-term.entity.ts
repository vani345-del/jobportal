import {
  Entity,
  PrimaryColumn,
  Column,
  CreateDateColumn,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { Post } from './post.entity';
import { Term } from './term.entity';

// DB table has composite PK (post_id, term_id) — no auto-increment id column
@Entity('post_terms', { schema: 'cp' })
export class PostTerm {
  @PrimaryColumn({ name: 'post_id', type: 'bigint' })
  postId: number;

  @PrimaryColumn({ name: 'term_id', type: 'bigint' })
  termId: number;

  @ManyToOne(() => Post, (p) => p.postTerms)
  @JoinColumn({ name: 'post_id' })
  post: Post;

  @ManyToOne(() => Term, (t) => t.postTerms)
  @JoinColumn({ name: 'term_id' })
  term: Term;

  @CreateDateColumn({ name: 'created_on', type: 'timestamp' })
  createdOn: Date;
}
