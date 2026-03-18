import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  UpdateDateColumn,
  OneToMany,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { RawJob } from './raw-job.entity';
import { CompanyReview } from './company-review.entity';
import { Industry } from '../../../profile/entities/industry.entity';
import { PublicIdMixin } from '../../../common/mixins/public-id.mixin';

const CompanyBase = PublicIdMixin(class { });

@Entity('companies', { schema: 'api' })
export class Company extends CompanyBase {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({
    name: 'api_company_id',
    type: 'varchar',
    nullable: true,
    unique: true,
  })
  api_company_id: string;

  @Column({ name: 'company_size', type: 'integer', nullable: true })
  company_size: number;

  @Column({ name: 'company_name', type: 'varchar' })
  company_name: string;

  @Column({ name: 'featured', type: 'boolean', default: false, nullable: true })
  featured: boolean;

  @Column({ name: 'industry_id', type: 'bigint', nullable: true })
  industry_id: number;

  @ManyToOne(() => Industry)
  @JoinColumn({ name: 'industry_id' })
  industry: Industry;

  @Column({ name: 'about_company', type: 'text', nullable: true })
  about_company: string;

  @Column({ name: 'website', type: 'text', nullable: true })
  website: string;

  @Column({ name: 'career_page', type: 'text', nullable: true })
  career_page: string;

  @Column({ name: 'logo_url', type: 'text', nullable: true })
  logo_url: string;

  @Column({ name: 'company_type', type: 'varchar', nullable: true })
  company_type: string;

  @Column({ name: 'image_urls', type: 'text', array: true, nullable: true })
  image_urls: string[];

  @CreateDateColumn({
    name: 'created_on',
    type: 'timestamp',
    default: () => "CURRENT_TIMESTAMP AT TIME ZONE 'UTC'",
  })
  created_on: Date;

  @UpdateDateColumn({
    name: 'updated_on',
    type: 'timestamp',
    nullable: true,
  })
  updated_on: Date;

  // Relationship with raw_jobs
  @OneToMany(() => RawJob, (rawJob) => rawJob.company)
  jobs: RawJob[];

  @OneToMany(() => CompanyReview, (review) => review.company)
  reviews: CompanyReview[];

  @OneToMany('CompanySalary', (salary: any) => salary.company)
  salaries: any[];
}
