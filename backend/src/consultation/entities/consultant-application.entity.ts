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

export enum ConsultantApplicationStatus {
  PENDING = 'PENDING',
  APPROVED = 'APPROVED',
  REJECTED = 'REJECTED',
}

@Entity({ name: 'consultant_applications', schema: 'cp' })
export class ConsultantApplication {
  @PrimaryGeneratedColumn('increment', { type: 'bigint' })
  id: number;

  @ManyToOne(() => User)
  @JoinColumn({ name: 'user_id' })
  user: User;

  @Column({ type: 'bigint' })
  user_id: number;

  @Column({
    type: 'enum',
    enum: ConsultantApplicationStatus,
    default: ConsultantApplicationStatus.PENDING,
  })
  status: ConsultantApplicationStatus;

  @Column({ type: 'text', nullable: true })
  experience: string;

  @Column({ type: 'text', nullable: true })
  credentials: string;

  @Column({ nullable: true })
  linkedin_url: string;

  @Column({ nullable: true })
  portfolio_url: string;

  @Column({ type: 'text', nullable: true })
  admin_remarks: string;

  @CreateDateColumn()
  created_at: Date;

  @UpdateDateColumn()
  updated_at: Date;
}
