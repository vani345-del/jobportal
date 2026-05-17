import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
  CreateDateColumn,
} from 'typeorm';
import { ListPost } from './list-post.entity';

// DB table: cp.list_items — columns: id, post_id, position, company_id, label, subtitle, url, snapshot, metrics, created_on, job_id
@Entity('list_items', { schema: 'cp' })
export class ListItem {
  @PrimaryGeneratedColumn({ name: 'id' })
  id: number;

  // FK to cp.list_posts.post_id — DB column name is post_id (NOT list_post_id)
  @Column({ name: 'post_id', type: 'bigint' })
  listPostId: number;

  @Column({ name: 'position', type: 'integer' })
  position: number;

  @Column({ name: 'company_id', type: 'bigint', nullable: true })
  companyId: number | null;

  @Column({ name: 'label', type: 'varchar', length: 200, nullable: true })
  label: string | null;

  @Column({ name: 'subtitle', type: 'varchar', length: 240, nullable: true })
  subtitle: string | null;

  @Column({ name: 'url', type: 'varchar', length: 300, nullable: true })
  url: string | null;

  @Column({ name: 'snapshot', type: 'jsonb', nullable: true })
  snapshot: Record<string, any> | null;

  @Column({ name: 'metrics', type: 'jsonb', nullable: true })
  metrics: Record<string, any> | null;

  @Column({ name: 'job_id', type: 'integer', nullable: true })
  jobId: number | null;

  @ManyToOne(() => ListPost, (lp) => lp.items)
  @JoinColumn({ name: 'post_id' })
  listPost: ListPost;

  @CreateDateColumn({ name: 'created_on', type: 'timestamp' })
  createdOn: Date;
}
