import {
  Column,
  CreateDateColumn,
  Entity,
  OneToMany,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { ConsultationService } from './consultation-service.entity';

@Entity({ name: 'service_categories', schema: 'md' })
export class ServiceCategory {
  @PrimaryGeneratedColumn('increment', { type: 'bigint' })
  id: number;

  @Column({ length: 50, nullable: true })
  category: string;

  @Column({ type: 'text', nullable: true })
  description: string;

  @Column({ length: 50, nullable: true })
  category_type: string; // e.g. 'consultation'

  @Column({ type: 'text', nullable: true })
  icon: string;

  @Column({ type: 'text', nullable: true })
  image: string;

  @CreateDateColumn()
  created_on: Date;

  @OneToMany(() => ConsultationService, (service) => service.category)
  services: ConsultationService[];
}
