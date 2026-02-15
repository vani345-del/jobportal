import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, JoinColumn, CreateDateColumn, UpdateDateColumn, ManyToMany, JoinTable } from 'typeorm';
import { Resume } from './resume.entity';
import { Skill } from './skill.entity';

@Entity({ name: 'projects', schema: 'cp' })
export class Project {
    @PrimaryGeneratedColumn({ type: 'bigint' })
    id: number;

    @Column({ name: 'resume_id', type: 'bigint', nullable: true })
    resume_id: number;

    @ManyToOne(() => Resume, (resume) => resume.projects)
    @JoinColumn({ name: 'resume_id' })
    resume: Resume;

    @Column({ name: 'title' })
    title: string;

    @Column({ name: 'description', type: 'text', nullable: true })
    description: string;

    @Column({ name: 'project_url', nullable: true })
    project_url: string;

    @Column({ name: 'start_date', type: 'date' })
    start_date: Date;

    @Column({ name: 'end_date', type: 'date', nullable: true })
    end_date: Date;

    @Column({ name: 'technologies', nullable: true })
    technologies: string;


    @CreateDateColumn({ name: 'created_on' })
    created_on: Date;

    @UpdateDateColumn({ name: 'updated_on' })
    updated_on: Date;

    @ManyToMany(() => Skill)
    @JoinTable({
        name: 'project_skills',
        joinColumn: { name: 'project_id', referencedColumnName: 'id' },
        inverseJoinColumn: { name: 'skill_id', referencedColumnName: 'id' },
        schema: 'cp',
    })
    skills: Skill[];
}
