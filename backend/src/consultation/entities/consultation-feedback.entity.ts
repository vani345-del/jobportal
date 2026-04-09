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
import { UserConsultation } from './user-consultation.entity';

@Entity({ name: 'consultation_feedback', schema: 'cp' })
export class ConsultationFeedback {
  @PrimaryGeneratedColumn('increment', { type: 'bigint' })
  id: number;

  @ManyToOne(() => UserConsultation)
  @JoinColumn({ name: 'user_consultation_id' })
  consultation: UserConsultation;

  @Column({ type: 'bigint' })
  user_consultation_id: number;

  @ManyToOne(() => User)
  @JoinColumn({ name: 'user_id' })
  user: User;

  @Column({ type: 'bigint' })
  user_id: number;

  @ManyToOne(() => ConsultantProfile, (consultant) => consultant.feedback)
  @JoinColumn({ name: 'consultant_id' })
  consultant: ConsultantProfile;

  @Column({ type: 'bigint' })
  consultant_id: number;

  @Column('decimal', { precision: 5, scale: 2 })
  rating: number;

  @Column({ type: 'text', nullable: true })
  feedback: string;

  @Column({ type: 'text', nullable: true })
  response: string;

  @Column({ type: 'timestamp', nullable: true })
  responded_on: Date;

  @CreateDateColumn()
  created_on: Date;

  @UpdateDateColumn()
  updated_on: Date;
}

