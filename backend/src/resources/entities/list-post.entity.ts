import {
  Entity,
  PrimaryColumn,
  Column,
  ManyToOne,
  OneToMany,
  JoinColumn,
  CreateDateColumn,
} from 'typeorm';
import { Post } from './post.entity';
import { ListItem } from './list-item.entity';

// DB table: cp.list_posts — PK is post_id (no auto-increment id), columns: post_id, list_year, scope, created_on
@Entity('list_posts', { schema: 'cp' })
export class ListPost {
  @PrimaryColumn({ name: 'post_id', type: 'bigint' })
  postId: number;

  @Column({ name: 'list_year', type: 'integer', nullable: true })
  listYear: number | null;

  @Column({ name: 'scope', type: 'varchar', length: 120, nullable: true })
  scope: string | null;

  @ManyToOne(() => Post, (p) => p.listPosts)
  @JoinColumn({ name: 'post_id' })
  post: Post;

  @OneToMany(() => ListItem, (li) => li.listPost)
  items: ListItem[];

  @CreateDateColumn({ name: 'created_on', type: 'timestamp' })
  createdOn: Date;
}
