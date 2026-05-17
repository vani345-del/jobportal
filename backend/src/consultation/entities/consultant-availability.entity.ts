import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { ConsultantProfile } from './consultant-profile.entity';

@Entity({ name: 'consultant_availability', schema: 'cp' })
export class ConsultantAvailability {
  @PrimaryGeneratedColumn('increment', { type: 'bigint' })
  id: number;

  @ManyToOne(() => ConsultantProfile, (consultant) => consultant.availability)
  @JoinColumn({ name: 'consultant_id' })
  consultant: ConsultantProfile;

  @Column({ type: 'bigint' })
  consultant_id: number;

  @Column({ type: 'date', nullable: true })
  consultation_date: string;

  @Column({ type: 'timestamptz', nullable: true })
  start_time: Date;

  @Column({ type: 'timestamptz', nullable: true })
  end_time: Date;

  @Column({ length: 20, nullable: true })
  time_zone: string;
}
