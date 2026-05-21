import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { User } from '../../users/entities/user.entity';
import { ConsultantService } from './consultant-service.entity';
import { ConsultantAvailability } from './consultant-availability.entity';
import { UserConsultation } from './user-consultation.entity';
import { ConsultationFeedback } from './consultation-feedback.entity';

export type ConsultantCommissionType = 'service' | 'consultant_profile';

@Entity({ name: 'consultant_profiles', schema: 'cp' })
export class ConsultantProfile {
  @PrimaryGeneratedColumn('increment', { type: 'bigint' })
  id: number;

  @ManyToOne(() => User)
  @JoinColumn({ name: 'consultant_id' })
  consultant: User;

  @Column({ type: 'bigint' })
  consultant_id: number;

  @Column({ type: 'text', nullable: true })
  about_me: string;

  @Column({ type: 'json', nullable: true })
  carrer_journey: any;

  @Column({ type: 'boolean', default: false })
  journey_through_resume: boolean;

  @Column({ type: 'boolean', default: false })
  is_available: boolean;

  @Column('decimal', { precision: 5, scale: 2, nullable: true })
  rating: number;

  @Column({
    type: 'text',
    default: 'service',
    select: false,
  })
  commission_type: ConsultantCommissionType;

  @Column('decimal', {
    precision: 5,
    scale: 2,
    nullable: true,
    select: false,
  })
  consultant_profile_commission_percentage: number | null;

  @Column({ type: 'boolean', default: false })
  is_top_consultant: boolean;

  @Column({ type: 'int', nullable: true })
  top_consultant_sort_order: number | null;

  @Column({ type: 'boolean', default: false })
  is_top_consultant: boolean;

  @Column({ type: 'int', nullable: true })
  top_consultant_sort_order: number | null;

  /**
   * Google OAuth refresh token for this consultant.
   * Stored encrypted-at-rest if the DB supports it; treated as sensitive.
   * NULL means the consultant has NOT connected their Google Calendar.
   */
  @Column({ type: 'text', nullable: true, select: false })
  google_refresh_token: string | null;

  @CreateDateColumn()
  created_on: Date;

  @UpdateDateColumn()
  updated_on: Date;

  @OneToMany(() => ConsultantService, (cs) => cs.consultant)
  services: ConsultantService[];

  @OneToMany(() => ConsultantAvailability, (avail) => avail.consultant)
  availability: ConsultantAvailability[];

  @OneToMany(() => UserConsultation, (uc) => uc.consultant)
  consultations: UserConsultation[];

  @OneToMany(() => ConsultationFeedback, (fb) => fb.consultant)
  feedback: ConsultationFeedback[];
}
