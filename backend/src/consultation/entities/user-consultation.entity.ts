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
import { ConsultantProfile } from './consultant-profile.entity';
import { ConsultationService } from './consultation-service.entity';
import { Transaction } from '../../billing/entities/transaction.entity';

export enum ConsultationStatus {
  PENDING = 1,
  ACCEPTED = 2,
  REJECTED = 3,
  CANCELLED = 4,
  RESCHEDULED = 5,
  COMPLETED = 6,
  REFUND_REQUESTED = 7,
  RESCHEDULE_REQUESTED = 8,
}

@Entity({ name: 'user_consultations', schema: 'cp' })
export class UserConsultation {
  @PrimaryGeneratedColumn('increment', { type: 'bigint' })
  id: number;

  @ManyToOne(() => User)
  @JoinColumn({ name: 'user_id' })
  user: User;

  @Column({ type: 'bigint' })
  user_id: number;

  @ManyToOne(() => ConsultantProfile, (consultant) => consultant.consultations)
  @JoinColumn({ name: 'consultant_id' })
  consultant: ConsultantProfile;

  @Column({ type: 'bigint' })
  consultant_id: number;

  @ManyToOne(() => ConsultationService)
  @JoinColumn({ name: 'service_id' })
  service: ConsultationService;

  @Column({ type: 'bigint' })
  service_id: number;

  @ManyToOne(() => Transaction, { nullable: true })
  @JoinColumn({ name: 'transaction_id' })
  transaction: Transaction;

  @Column({ type: 'bigint', nullable: true })
  transaction_id: number | null;

  @Column({ length: 100, nullable: true })
  invoice_url: string;

  @Column({ type: 'timestamptz' })
  scheduled_at: Date;

  @Column({ type: 'int' })
  duration_min: number;

  @Column('decimal', { precision: 10, scale: 2 })
  paid_amount: number;

  // Consultation Benefits (added for subscription-consultation integration)
  @Column({ name: 'is_free_consultation', type: 'boolean', default: false })
  is_free_consultation: boolean;

  @Column({
    name: 'discount_applied',
    type: 'decimal',
    precision: 5,
    scale: 2,
    default: 0,
  })
  discount_applied: number;

  @Column({ name: 'category_id', type: 'bigint', nullable: true })
  category_id: number | null;

  @Column({ length: 20, nullable: true })
  time_zone: string;

  @Column({ length: 20, nullable: true })
  currency: string;

  @Column({ type: 'int' })
  status: ConsultationStatus;

  @Column({ type: 'text', nullable: true })
  meeting_link: string;

  @Column({
    type: 'text',
    nullable: true,
    select: false,
    insert: false,
    update: false,
  })
  event_id: string | null;

  @Column({ type: 'text', nullable: true })
  notes_from_user: string;

  @Column({ type: 'text', nullable: true })
  notes_for_consultant: string;

  @Column({ type: 'timestamptz', default: () => "(NOW() AT TIME ZONE 'UTC')" })
  requested_on: Date;

  @Column({ type: 'timestamptz', nullable: true })
  accepted_on: Date;

  @Column({ type: 'timestamptz', nullable: true })
  rejected_on: Date;

  @Column({ type: 'timestamptz', nullable: true })
  cancelled_on: Date;

  @Column({ type: 'timestamptz', nullable: true })
  rescheduled_on: Date;

  @Column({ type: 'timestamptz', nullable: true })
  completed_on: Date;

  @ManyToOne(() => User, { nullable: true })
  @JoinColumn({ name: 'cancelled_by' })
  cancelled_by_user: User;

  @Column({ type: 'bigint', nullable: true })
  cancelled_by: number | null;

  @Column({ type: 'text', nullable: true })
  cancelled_reason: string;

  @Column({ type: 'text', nullable: true })
  rescheduled_reason: string;

  @Column({ type: 'bigint', nullable: true })
  rescheduled_id: number | null;

  @Column({
    type: 'text',
    nullable: true,
    select: false,
    insert: false,
    update: false,
  })
  resume_url: string | null;

  @Column({
    type: 'text',
    nullable: true,
    select: false,
    insert: false,
    update: false,
  })
  consultant_message: string | null;

  @Column({
    type: 'text',
    nullable: true,
    select: false,
    insert: false,
    update: false,
  })
  user_admin_request: string | null;

  @CreateDateColumn()
  created_on: Date;

  @UpdateDateColumn()
  updated_on: Date;
}
