import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Experience } from '../entities/experience.entity';
import { Skill } from '../entities/skill.entity';
import { CreateExperienceDto } from '../dto/experience/create-experience.dto';
import { UpdateExperienceDto } from '../dto/experience/update-experience.dto';
import { In } from 'typeorm';

@Injectable()
export class ExperienceService {
    constructor(
        @InjectRepository(Experience)
        private experiencesRepository: Repository<Experience>,
        @InjectRepository(Skill)
        private skillsRepository: Repository<Skill>,
    ) { }

    async create(resumeId: number, createExperienceDto: CreateExperienceDto): Promise<Experience> {
        const { skill_ids, ...experienceData } = createExperienceDto;
        const experience = this.experiencesRepository.create({
            ...experienceData,
            resume_id: resumeId,
        });

        if (skill_ids && skill_ids.length > 0) {
            experience.skills = await this.skillsRepository.findBy({
                id: In(skill_ids)
            });
        }

        return this.experiencesRepository.save(experience);
    }

    async findAllByResume(resumeId: number): Promise<Experience[]> {
        return this.experiencesRepository.find({
            where: { resume_id: resumeId },
            relations: ['skills'],
            order: { start_date: 'DESC' },
        });
    }

    async findOne(id: number, resumeId: number): Promise<Experience | null> {
        return this.experiencesRepository.findOne({
            where: { id, resume_id: resumeId },
        });
    }

    async update(id: number, resumeId: number, updateExperienceDto: UpdateExperienceDto): Promise<Experience> {
        const { skill_ids, ...experienceData } = updateExperienceDto;
        const experience = await this.experiencesRepository.findOne({
            where: { id, resume_id: resumeId },
            relations: ['skills'],
        });

        if (!experience) {
            throw new Error('Experience not found');
        }

        Object.assign(experience, experienceData);

        if (skill_ids !== undefined) {
            if (skill_ids.length > 0) {
                experience.skills = await this.skillsRepository.findBy({
                    id: In(skill_ids)
                });
            } else {
                experience.skills = [];
            }
        }

        return this.experiencesRepository.save(experience);
    }

    async remove(id: number, resumeId: number): Promise<void> {
        const experience = await this.findOne(id, resumeId);
        if (!experience) {
            throw new Error('Experience not found');
        }
        await this.experiencesRepository.remove(experience);
    }
}
