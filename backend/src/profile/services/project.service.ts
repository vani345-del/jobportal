import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Project } from '../entities/project.entity';
import { Skill } from '../entities/skill.entity';
import { CreateProjectDto } from '../dto/project/create-project.dto';
import { UpdateProjectDto } from '../dto/project/update-project.dto';
import { In } from 'typeorm';

@Injectable()
export class ProjectService {
    constructor(
        @InjectRepository(Project)
        private projectsRepository: Repository<Project>,
        @InjectRepository(Skill)
        private skillsRepository: Repository<Skill>,
    ) { }

    async create(resumeId: number, createProjectDto: CreateProjectDto): Promise<Project> {
        const { skill_ids, ...projectData } = createProjectDto;
        const project = this.projectsRepository.create({
            ...projectData,
            resume_id: resumeId,
        });

        if (skill_ids && skill_ids.length > 0) {
            project.skills = await this.skillsRepository.findBy({
                id: In(skill_ids)
            });
        }

        return this.projectsRepository.save(project);
    }

    async findAllByResume(resumeId: number): Promise<Project[]> {
        return this.projectsRepository.find({
            where: { resume_id: resumeId },
            relations: ['skills'],
            order: { start_date: 'DESC' },
        });
    }

    async findOne(id: number, resumeId: number): Promise<Project | null> {
        return this.projectsRepository.findOne({
            where: { id, resume_id: resumeId },
        });
    }

    async update(id: number, resumeId: number, updateProjectDto: UpdateProjectDto): Promise<Project> {
        const { skill_ids, ...projectData } = updateProjectDto;
        const project = await this.projectsRepository.findOne({
            where: { id, resume_id: resumeId },
            relations: ['skills'],
        });

        if (!project) {
            throw new Error('Project not found');
        }

        Object.assign(project, projectData);

        if (skill_ids !== undefined) {
            if (skill_ids.length > 0) {
                project.skills = await this.skillsRepository.findBy({
                    id: In(skill_ids)
                });
            } else {
                project.skills = [];
            }
        }

        return this.projectsRepository.save(project);
    }

    async remove(id: number, resumeId: number): Promise<void> {
        const project = await this.findOne(id, resumeId);
        if (!project) {
            throw new Error('Project not found');
        }
        await this.projectsRepository.remove(project);
    }
}
