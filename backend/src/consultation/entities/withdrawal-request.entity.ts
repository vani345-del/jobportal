import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { User } from '../../users/entities/user.entity';

export enum WithdrawalType {
  CONSULTANT = 1,
  REFERRAL = 2,
}

export enum WithdrawalStatus {
  PENDING = 1,
  APPROVED = 2,
  REJECTED = 3,
  PROCESSING = 4,
  PAID = 5,
  FAILED = 6,
}

@Entity({ name: 'withdrawal_requests', schema: 'cp' })
export class WithdrawalRequest {
  @PrimaryGeneratedColumn('increment', { type: 'bigint' })
  id: number;

  @ManyToOne(() => User)
  @JoinColumn({ name: 'requested_user_id' })
  requested_user: User;

  @Column({ type: 'bigint' })
  requested_user_id: number;

  @Column({ type: 'smallint' })
  withdrawal_type: WithdrawalType;

  @Column({ type: 'smallint' })
  status: WithdrawalStatus;

  @ManyToOne(() => User, { nullable: true })
  @JoinColumn({ name: 'reviewed_by' })
  reviewed_by_user: User | null;

  @Column({ type: 'bigint', nullable: true })
  reviewed_by: number | null;

  @Column('decimal', { precision: 10, scale: 2 })
  current_amount: number;

  @Column('decimal', { precision: 10, scale: 2 })
  withdrawal_amount: number;

  @Column({ length: 10, nullable: true })
  currency: string;

  @Column({ length: 10, nullable: true })
  timezone: string;

  @Column({ type: 'varchar', length: 100, nullable: true })
  stripe_transfer_id: string | null;

  @Column({ type: 'text', nullable: true })
  failure_reason: string | null;

  @CreateDateColumn()
  created_on: Date;

  @UpdateDateColumn()
  updated_on: Date;
}

