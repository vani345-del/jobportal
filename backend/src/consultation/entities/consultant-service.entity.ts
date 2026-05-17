import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { ConsultantProfile } from './consultant-profile.entity';
import { ServiceCategory } from './service-category.entity';
import { ConsultationService } from './consultation-service.entity';

export type ConsultantServiceStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

@Entity({ name: 'consultant_service', schema: 'cp' })
export class ConsultantService {
  @PrimaryGeneratedColumn('increment', { type: 'bigint' })
  id: number;

  @ManyToOne(() => ConsultantProfile, (consultant) => consultant.services)
  @JoinColumn({ name: 'consultant_id' })
  consultant: ConsultantProfile;

  @Column({ type: 'bigint' })
  consultant_id: number;

  @ManyToOne(() => ServiceCategory)
  @JoinColumn({ name: 'category_id' })
  category: ServiceCategory;

  @Column({ type: 'bigint' })
  category_id: number;

  @ManyToOne(
    () => ConsultationService,
    (service) => service.consultant_services,
  )
  @JoinColumn({ name: 'service_id' })
  service: ConsultationService;

  @Column({ type: 'bigint' })
  service_id: number;

  @Column({ type: 'text', nullable: true })
  title: string;

  @Column({ type: 'text' })
  description: string;

  @Column('decimal', { precision: 10, scale: 2 })
  pricing: number;

  @Column({ type: 'text' })
  currency: string;

  @Column({ type: 'int', default: 45 })
  duration_min: number;

  @Column({ type: 'int', default: 10 })
  buffer_min: number;

  @Column('decimal', { precision: 5, scale: 2 })
  commision_percentage: number;

  @Column({ type: 'boolean', default: false })
  is_active: boolean;

  @Column({ type: 'text', default: 'PENDING' })
  status: ConsultantServiceStatus;

  @Column({ type: 'boolean', default: false })
  is_popular: boolean;

  @CreateDateColumn()
  created_on: Date;

  @UpdateDateColumn()
  updated_on: Date;
}
