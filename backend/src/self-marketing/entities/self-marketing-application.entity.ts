import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
  CreateDateColumn,
  UpdateDateColumn,
} from 'typeorm';
import { User } from '../../users/entities/user.entity';
import { SelfMarketingRequest } from './self-marketing-request.entity';

export type ApplicationStatus =
  | 'applied'
  | 'screening'
  | 'interview'
  | 'offer'
  | 'rejected'
  | 'withdrawn';

@Entity({ name: 'self_marketing_applications', schema: 'cp' })
export class SelfMarketingApplication {
  @PrimaryGeneratedColumn('increment', { type: 'bigint' })
  id: number;

  @Column({ type: 'bigint' })
  request_id: number;

  @ManyToOne(() => SelfMarketingRequest)
  @JoinColumn({ name: 'request_id' })
  request: SelfMarketingRequest;

  @Column({ type: 'bigint' })
  user_id: number;

  @ManyToOne(() => User)
  @JoinColumn({ name: 'user_id' })
  user: User;

  /**
   * Null when user applied themselves; always set when an agent applied — audit trail.
   */
  @Column({ type: 'bigint', nullable: true })
  acted_by_agent_id: number | null;

  @ManyToOne(() => User, { nullable: true })
  @JoinColumn({ name: 'acted_by_agent_id' })
  actedByAgent: User;

  @Column({ length: 255 })
  company: string;

  @Column({ length: 255 })
  role_title: string;

  @Column({ nullable: true, type: 'text' })
  job_url: string;

  @Column({ length: 50, default: 'applied' })
  application_status: ApplicationStatus;

  @Column({ nullable: true, type: 'text' })
  notes: string;

  @CreateDateColumn({ type: 'timestamptz', name: 'applied_at' })
  applied_at: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updated_at: Date;
}
