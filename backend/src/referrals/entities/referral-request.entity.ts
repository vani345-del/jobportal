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

export enum ReferralRequestStatus {
  PENDING = 'pending',
  ELIGIBLE = 'eligible',
  SHORTLISTED = 'shortlisted',
  PLACED = 'placed',
  REJECTED = 'rejected',
}

@Entity({ name: 'referrals_requests', schema: 'cp' })
export class ReferralRequest {
  @PrimaryGeneratedColumn('increment', { type: 'bigint' })
  id!: number;

  @Column({ type: 'bigint', name: 'user_id', nullable: true })
  user_id!: number | null;

  @Column({ type: 'varchar', nullable: true })
  name!: string | null;

  @Column({ type: 'varchar', nullable: true })
  email!: string | null;

  @Column({ type: 'varchar', name: 'mobile_no', nullable: true })
  mobile_no!: string | null;

  @Column({ type: 'varchar', nullable: true })
  city!: string | null;

  @Column({ type: 'varchar', nullable: true })
  state!: string | null;

  @Column({ type: 'varchar', nullable: true })
  country!: string | null;

  @Column({ type: 'varchar', name: 'appling_position', nullable: true })
  appling_position!: string | null;

  @Column({ type: 'varchar', name: 'target_companies', nullable: true })
  target_companies!: string | null;

  @Column({ type: 'text', name: 'job_link', nullable: true })
  job_link!: string | null;

  @Column({ type: 'text', name: 'linkedin_url', nullable: true })
  linkedin_url!: string | null;

  @Column({ type: 'text', name: 'git_hub_url', nullable: true })
  git_hub_url!: string | null;

  @Column({ type: 'text', nullable: true })
  resume!: string | null;

  @Column({ type: 'text', array: true, nullable: true })
  skills!: string[] | null;

  @Column({ type: 'text', name: 'extra_details', nullable: true })
  extra_details!: string | null;

  @Column({ type: 'boolean', name: 'currently_working', nullable: true })
  currently_working!: boolean | null;

  @Column({ type: 'varchar', name: 'current_company', nullable: true })
  current_company!: string | null;

  @Column({ type: 'varchar', name: 'current_role_name', nullable: true })
  current_role_name!: string | null;

  @Column({ type: 'numeric', name: 'current_salary', nullable: true })
  current_salary!: string | null;

  @Column({ type: 'varchar', name: 'y_refer', nullable: true })
  y_refer!: string | null;

  @Column({ type: 'boolean', name: 'terms_aggree', nullable: true })
  terms_aggree!: boolean | null;

  @Column({ type: 'boolean', name: 'previously_applied', nullable: true })
  previously_applied!: boolean | null;

  @Column({ type: 'smallint', name: 'notice_period', nullable: true })
  notice_period!: number | null;

  @Column({ type: 'boolean', name: 'is_placed', nullable: true })
  is_placed!: boolean | null;

  @Column({ type: 'varchar', name: 'placed_company', nullable: true })
  placed_company!: string | null;

  @Column({ type: 'numeric', name: 'placed_salary', nullable: true })
  placed_salary!: string | null;

  @Column({ type: 'varchar', name: 'refered_by', nullable: true })
  refered_by!: string | null;

  @Column({ type: 'varchar', name: 'handled_by', nullable: true })
  handled_by!: string | null;

  @Column({ type: 'numeric', name: 'expected_salary', nullable: true })
  expected_salary!: string | null;

  @Column({ type: 'numeric', name: 'commission_percentage', nullable: true })
  commission_percentage!: string | null;

  @Column({ type: 'numeric', name: 'commission_amount', nullable: true })
  commission_amount!: string | null;

  @Column({ type: 'text', name: 'rejection_reason', nullable: true })
  rejection_reason!: string | null;

  @Column({
    type: 'smallint',
    name: 'referral_attempt_number',
    nullable: true,
    default: 1,
  })
  referral_attempt_number!: number | null;

  @Column({
    type: 'varchar',
    nullable: true,
    default: ReferralRequestStatus.PENDING,
  })
  status!: ReferralRequestStatus | null;

  @CreateDateColumn({ type: 'timestamptz', name: 'created_at' })
  created_at!: Date;

  @UpdateDateColumn({ type: 'timestamptz', name: 'updated_at' })
  updated_at!: Date;

  @ManyToOne(() => User, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'user_id' })
  user!: User | null;
}
