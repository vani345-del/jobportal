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
import { UserConsultation } from './user-consultation.entity';
import { Transaction } from '../../billing/entities/transaction.entity';

export enum RefundRequestStatus {
  PENDING = 1,
  APPROVED = 2,
  REJECTED = 3,
  RESCHEDULED = 4,
}

@Entity({ name: 'refund_requests', schema: 'cp' })
export class RefundRequest {
  @PrimaryGeneratedColumn('increment', { type: 'bigint' })
  id: number;

  @ManyToOne(() => UserConsultation, { nullable: true })
  @JoinColumn({ name: 'consultation_booking_id' })
  consultation_booking: UserConsultation | null;

  @Column({ type: 'bigint', nullable: true })
  consultation_booking_id: number | null;

  @Column({ type: 'bigint', nullable: true })
  user_subscription_id: number | null;

  @ManyToOne(() => Transaction, { nullable: true })
  @JoinColumn({ name: 'transaction_id' })
  transaction: Transaction | null;

  @Column({ type: 'bigint', nullable: true })
  transaction_id: number | null;

  @ManyToOne(() => User)
  @JoinColumn({ name: 'requested_by' })
  requested_by_user: User;

  @Column({ type: 'bigint' })
  requested_by: number;

  @Column({ type: 'text', nullable: true })
  refund_reason: string;

  @Column({ type: 'bigint' })
  status: RefundRequestStatus;

  @Column({ type: 'timestamptz', nullable: true })
  requested_on: Date;

  @ManyToOne(() => User, { nullable: true })
  @JoinColumn({ name: 'refunded_by' })
  refunded_by_user: User | null;

  @Column({ type: 'bigint', nullable: true })
  refunded_by: number | null;

  @Column({ length: 50, nullable: true })
  refund_type: string;

  @CreateDateColumn()
  created_on: Date;

  @UpdateDateColumn()
  updated_on: Date;
}

