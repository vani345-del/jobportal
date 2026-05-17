import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { ServiceCategory } from './service-category.entity';
import { ConsultantService } from './consultant-service.entity';

@Entity({ name: 'consultation_services', schema: 'md' })
export class ConsultationService {
  @PrimaryGeneratedColumn('increment', { type: 'bigint' })
  id: number;

  @ManyToOne(() => ServiceCategory, (category) => category.services)
  @JoinColumn({ name: 'category_id' })
  category: ServiceCategory;

  @Column({ type: 'bigint', nullable: true })
  category_id: number;

  @Column({ length: 50, nullable: true })
  service: string;

  @Column({ type: 'text', nullable: true })
  description: string;

  @Column('decimal', {
    precision: 10,
    scale: 2,
    name: 'default_price',
    nullable: true,
  })
  default_price: number;

  @Column({ type: 'int', default: 50 })
  default_duration_minutes: number;

  @Column({ type: 'int', default: 10 })
  default_buffer_time: number;

  @Column('decimal', { precision: 5, scale: 2 })
  default_commision_percentage: number;

  @Column({ type: 'boolean', default: false })
  is_popular: boolean;

  @Column({ type: 'boolean', default: true })
  status: boolean;

  @Column({ type: 'text', nullable: true })
  icon: string;

  @Column({ type: 'text', nullable: true })
  image: string;

  @CreateDateColumn()
  created_on: Date;

  @OneToMany(() => ConsultantService, (cs) => cs.service)
  consultant_services: ConsultantService[];
}
