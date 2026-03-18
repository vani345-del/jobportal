import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { Company } from './company.entity';
import { Industry } from '../../../profile/entities/industry.entity';
import { PublicIdMixin } from '../../../common/mixins/public-id.mixin';

const RawJobBase = PublicIdMixin(class { });

@Entity('raw_jobs', { schema: 'api' })
export class RawJob extends RawJobBase {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'api_job_id', type: 'varchar', nullable: true })
  api_job_id: string;

  @Column({ name: 'job_link', type: 'text', nullable: true })
  job_link: string;

  @Column({ name: 'api_company_id', type: 'varchar', nullable: true })
  api_company_id: string;

  @Column({ name: 'job_title', type: 'text' })
  job_title: string;

  @Column({ name: 'job_description', type: 'text', nullable: true })
  job_description: string;

  @Column({
    name: 'easy_apply',
    type: 'boolean',
    default: false,
    nullable: true,
  })
  easy_apply: boolean;

  @Column({ name: 'job_apply_grad', type: 'varchar', nullable: true })
  job_apply_grad: string;

  @Column({ name: 'job_benefits', type: 'text', nullable: true })
  job_benefits: string;

  @Column({ name: 'our_company_id', type: 'integer' })
  our_company_id: number;

  @Column({ name: 'job_domain', type: 'text', nullable: true })
  job_domain: string;

  @Column({ name: 'job_sub_domain', type: 'text', nullable: true })
  job_sub_domain: string;

  @Column({ name: 'education_qualification', type: 'text', nullable: true })
  education_qualification: string;

  @Column({ name: 'experience_years', type: 'smallint', nullable: true })
  experience_years: number;

  @Column({ name: 'industry_id', type: 'bigint', nullable: true })
  industry_id: number;

  @ManyToOne(() => Industry)
  @JoinColumn({ name: 'industry_id' })
  industry: Industry;

  @Column({ name: 'post_date', type: 'timestamp', nullable: true })
  post_date: Date;

  @Column({ name: 'last_date', type: 'timestamp', nullable: true })
  last_date: Date;

  @Column({ name: 'role', type: 'varchar', nullable: true })
  role: string;

  @Column({ name: 'job_level', type: 'varchar', nullable: true })
  job_level: string;

  @Column({ name: 'city', type: 'varchar', nullable: true })
  city: string;

  @Column({ name: 'state', type: 'varchar', nullable: true })
  state: string;

  @Column({ name: 'country', type: 'varchar', nullable: true })
  country: string;

  @Column({ name: 'salary_max', type: 'numeric', nullable: true })
  salary_max: number;

  @Column({ name: 'salary_min', type: 'numeric', nullable: true })
  salary_min: number;

  @Column({ name: 'salary_type', type: 'varchar', nullable: true })
  salary_type: string;

  @Column({ name: 'security_clearance', type: 'text', nullable: true })
  security_clearance: string;

  @Column({ name: 'shift_schedule', type: 'text', nullable: true })
  shift_schedule: string;

  @Column({ name: 'sponsorship', type: 'text', nullable: true })
  sponsorship: string;

  @Column({ name: 'requirements', type: 'text', nullable: true })
  requirements: string;

  @Column({ name: 'responsibilities', type: 'text', nullable: true })
  responsibilities: string;

  @Column({ name: 'skills', type: 'text', array: true, nullable: true })
  skills: string[];

  @Column({ name: 'travel_requirement', type: 'varchar', nullable: true })
  travel_requirement: string;

  @Column({ name: 'job_work_mode', type: 'text', nullable: true })
  job_work_mode: string;

  @Column({ name: 'status', type: 'boolean', default: true, nullable: true })
  status: boolean;

  @UpdateDateColumn({
    name: 'updated_on',
    type: 'timestamp',
    nullable: true,
  })
  updated_on: Date;

  @CreateDateColumn({
    name: 'created_on',
    type: 'timestamp',
    default: () => "CURRENT_TIMESTAMP AT TIME ZONE 'UTC'",
  })
  created_on: Date;

  @Column({ name: 'technical', type: 'boolean', nullable: true })
  technical: boolean;

  @Column({ name: 'job_role_id', type: 'integer', nullable: true })
  job_category_id: number;

  @Column({ name: 'salary_currency', type: 'varchar', nullable: true })
  salary_currency: string;

  @Column({ name: 'work_authorization', type: 'text', nullable: true })
  work_authorization: string;

  // Relationship with Company
  @ManyToOne(() => Company, (company) => company.jobs)
  @JoinColumn({ name: 'our_company_id', referencedColumnName: 'id' })
  company: Company;
}
