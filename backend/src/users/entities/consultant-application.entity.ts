import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
  CreateDateColumn,
  UpdateDateColumn,
} from 'typeorm';
import { User } from './user.entity';

export enum ConsultantApplicationStatus {
  PENDING = 'PENDING',
  APPROVED = 'APPROVED',
  REJECTED = 'REJECTED',
}

@Entity({ name: 'consultant_applications', schema: 'cp' })
export class ConsultantApplication {
  @PrimaryGeneratedColumn('increment', { type: 'bigint' })
  id!: number;

  @Column({ type: 'bigint', name: 'user_id' })
  user_id!: number;

  @Column({
    type: 'enum',
    enum: ConsultantApplicationStatus,
    enumName: 'consultant_application_status',
    default: ConsultantApplicationStatus.PENDING,
  })
  status!: ConsultantApplicationStatus;

  @Column({ type: 'text', nullable: true })
  experience!: string | null;

  @Column({ type: 'text', nullable: true })
  credentials!: string | null;

  @Column({ type: 'varchar', nullable: true })
  linkedin_url!: string | null;

  @Column({ type: 'varchar', nullable: true })
  portfolio_url!: string | null;

  @Column({ type: 'text', nullable: true })
  admin_remarks!: string | null;

  @CreateDateColumn({ name: 'created_at' })
  created_at!: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updated_at!: Date;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user!: User;
}
