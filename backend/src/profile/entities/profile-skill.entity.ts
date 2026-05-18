import { Entity, PrimaryColumn, Column, ManyToOne, JoinColumn } from 'typeorm';
import { Resume } from './resume.entity';
import { Skill } from './skill.entity';

@Entity({ name: 'profile_skills', schema: 'cp' })
export class ProfileSkill {
  @PrimaryColumn({ name: 'resume_id', type: 'bigint' })
  resume_id: number;

  @PrimaryColumn({ name: 'skill_id', type: 'bigint' })
  skill_id: number;

  @ManyToOne(() => Resume, (resume) => resume.profile_skills)
  @JoinColumn({ name: 'resume_id' })
  resume: Resume;

  @ManyToOne(() => Skill)
  @JoinColumn({ name: 'skill_id' })
  skill: Skill;

  @Column({ name: 'proficiency', type: 'smallint', nullable: true })
  proficiency: number | null;

  @Column({ name: 'years_experience', type: 'numeric', nullable: true })
  years_experience: number | null;

  @Column({ name: 'last_used_year', type: 'integer', nullable: true })
  last_used_year: number | null;

  @Column({
    name: 'resume_category',
    type: 'varchar',
    length: 255,
    nullable: true,
  })
  resume_category: string | null;

}
