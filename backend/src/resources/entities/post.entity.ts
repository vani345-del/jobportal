import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  OneToMany,
  JoinColumn,
} from 'typeorm';
import { User } from '../../users/entities/user.entity';
import { PostTerm } from './post-term.entity';
import { Like } from './like.entity';
import { Comment } from './comment.entity';
import { ListPost } from './list-post.entity';

export type PostType = 'article' | 'ranking' | 'interview';
export type PostStatus = 'draft' | 'published' | 'archived' | 'Draft' | 'Published';
export type PostSubscriptionPlan = 'free' | 'basic' | 'pro';
export type PostReviewStatus = 'none' | 'in_review' | 'approved' | 'rejected';

@Entity('posts', { schema: 'cp' })
export class Post {
  @PrimaryGeneratedColumn({ name: 'id' })
  id: number;

  @Column({ name: 'author_id', type: 'bigint' })
  authorId: number;

  @ManyToOne(() => User)
  @JoinColumn({ name: 'author_id' })
  author: User;

  @Column({ name: 'title', type: 'varchar', length: 220, nullable: true })
  title: string;

  @Column({ name: 'slug', type: 'varchar', length: 160, nullable: true })
  slug: string;

  @Column({ name: 'excerpt', type: 'text', nullable: true })
  excerpt: string | null;

  // DB column is hero_image_url — kept as thumbnailUrl in TS for API compatibility
  @Column({ name: 'hero_image_url', type: 'text', nullable: true })
  thumbnailUrl: string | null;

  @Column({ name: 'content_html', type: 'text', nullable: true })
  contentHtml: string | null;

  @Column({ name: 'content_json', type: 'jsonb', nullable: true })
  contentJson: Record<string, any> | null;

  @Column({ name: 'post_type', type: 'varchar', length: 30, nullable: true, default: 'article' })
  postType: string;

  @Column({ name: 'status', type: 'varchar', length: 20, default: 'Draft' })
  status: string;

  @Column({ name: 'review_status', type: 'varchar', length: 20, default: 'none' })
  reviewStatus: PostReviewStatus;

  @Column({ name: 'is_approved', type: 'boolean', default: false })
  isApproved: boolean;

  @Column({ name: 'review_submitted_at', type: 'timestamp', nullable: true })
  reviewSubmittedAt: Date | null;

  @Column({ name: 'reviewed_by_id', type: 'bigint', nullable: true })
  reviewedById: number | null;

  @ManyToOne(() => User, { nullable: true })
  @JoinColumn({ name: 'reviewed_by_id' })
  reviewedBy: User | null;

  @Column({ name: 'reviewed_at', type: 'timestamp', nullable: true })
  reviewedAt: Date | null;

  @Column({ name: 'review_notes', type: 'text', nullable: true })
  reviewNotes: string | null;

  // DB column is allow_comments — kept as enableComments in TS for API compatibility
  @Column({ name: 'allow_comments', type: 'boolean', default: true, nullable: true })
  enableComments: boolean;

  @Column({ name: 'is_featured', type: 'boolean', default: false, nullable: true })
  isFeatured: boolean;

  @Column({ name: 'pin_weight', type: 'integer', default: 0, nullable: true })
  pinWeight: number;

  @Column({ name: 'share_count', type: 'bigint', default: 0, nullable: true })
  shareCount: number;

  @Column({ name: 'subscription_plan', type: 'varchar', length: 20, nullable: true, default: 'free' })
  subscriptionPlan: PostSubscriptionPlan | null;

  @Column({ name: 'access_level_id', type: 'integer', nullable: true })
  accessLevelId: number | null;

  @Column({ name: 'access_role_id', type: 'integer', nullable: true })
  accessRoleId: number | null;

  @Column({ name: 'view_count', type: 'bigint', default: 0, nullable: true })
  viewCount: number;

  @Column({ name: 'like_count', type: 'bigint', default: 0, nullable: true })
  likeCount: number;

  @Column({ name: 'comment_count', type: 'bigint', default: 0, nullable: true })
  commentCount: number;

  @Column({ name: 'read_time_minutes', type: 'integer', nullable: true })
  readTimeMinutes: number | null;

  @Column({ name: 'published_at', type: 'timestamp', nullable: true })
  publishedAt: Date | null;

  @Column({ name: 'pdf_url', type: 'text', nullable: true })
  pdfUrl: string | null;

  @Column({ name: 'pdf_label', type: 'varchar', length: 255, nullable: true })
  pdfLabel: string | null;

  @CreateDateColumn({ name: 'created_on', type: 'timestamp' })
  createdOn: Date;

  @UpdateDateColumn({ name: 'updated_on', type: 'timestamp', nullable: true })
  updatedOn: Date;

  @OneToMany(() => PostTerm, (pt) => pt.post)
  postTerms: PostTerm[];

  @OneToMany(() => Like, (l) => l.post)
  likes: Like[];

  @OneToMany(() => Comment, (c) => c.post)
  comments: Comment[];

  @OneToMany(() => ListPost, (lp) => lp.post)
  listPosts: ListPost[];
}
