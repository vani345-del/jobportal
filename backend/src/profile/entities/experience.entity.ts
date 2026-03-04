import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToMany,
  JoinTable,
} from 'typeorm';
import { Resume } from './resume.entity';
import { Skill } from './skill.entity';
import { JobRole } from './job-role.entity';

@Entity({ name: 'experiences', schema: 'cp' })
export class Experience {
  @PrimaryGeneratedColumn({ type: 'bigint' })
  id: number;

  @Column({ name: 'resume_id', type: 'bigint', nullable: true })
  resume_id: number;

  @ManyToOne(() => Resume, (resume) => resume.experiences)
  @JoinColumn({ name: 'resume_id' })
  resume: Resume;

  @Column({ name: 'job_role_id', type: 'int', nullable: true })
  job_role_id: number;

  @ManyToOne(() => JobRole)
  @JoinColumn({ name: 'job_role_id' })
  job_role: JobRole;

  @Column({ name: 'company_name' })
  company_name: string;

  @Column({ name: 'company_id', type: 'bigint', nullable: true })
  company_id: number;

  @Column({ name: 'location', nullable: true })
  location: string;

  @Column({ name: 'start_date', type: 'date' })
  start_date: Date;

  @Column({ name: 'end_date', type: 'date', nullable: true })
  end_date: Date;

  @Column({ name: 'is_current', default: false })
  is_current: boolean;

  @Column({ name: 'description', type: 'text', nullable: true })
  description: string;

  @CreateDateColumn({ name: 'created_on' })
  created_on: Date;

  @UpdateDateColumn({ name: 'updated_on' })
  updated_on: Date;

  @ManyToMany(() => Skill)
  @JoinTable({
    name: 'experience_skills',
    joinColumn: { name: 'experience_id', referencedColumnName: 'id' },
    inverseJoinColumn: { name: 'skill_id', referencedColumnName: 'id' },
    schema: 'cp',
  })
  skills: Skill[];
}
