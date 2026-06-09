import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Experience } from '../entities/experience.entity';
import { Skill } from '../entities/skill.entity';
import { CreateExperienceDto } from '../dto/experience/create-experience.dto';
import { UpdateExperienceDto } from '../dto/experience/update-experience.dto';
import { JobRole } from '../../master-data/entities/job-role.entity';
import { In } from 'typeorm';

@Injectable()
export class ExperienceService {
  constructor(
    @InjectRepository(Experience)
    private experiencesRepository: Repository<Experience>,
    @InjectRepository(Skill)
    private skillsRepository: Repository<Skill>,
    @InjectRepository(JobRole)
    private jobRoleRepository: Repository<JobRole>,
  ) {}

  private async getOrCreateJobRole(jobRoleId?: number, title?: string): Promise<number> {
    if (jobRoleId) {
      return jobRoleId;
    }
    if (title) {
      let jobRole = await this.jobRoleRepository.createQueryBuilder('role')
        .where('LOWER(role.name) = LOWER(:title)', { title })
        .getOne();
        
      if (jobRole) {
        return jobRole.id;
      }
      
      const baseSlug = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') || 'role';
      let slug = baseSlug;
      let counter = 1;
      
      while (await this.jobRoleRepository.findOne({ where: { slug } })) {
        slug = `${baseSlug}-${counter}`;
        counter++;
      }
      
      const newRole = this.jobRoleRepository.create({
        name: title,
        slug,
      });
      const savedRole = await this.jobRoleRepository.save(newRole);
      return savedRole.id;
    }
    
    throw new Error('Either job_role_id or title must be provided');
  }

  async create(
    resumeId: number,
    createExperienceDto: CreateExperienceDto,
  ): Promise<Experience> {
    const { skill_ids, title, ...experienceData } = createExperienceDto;
    
    const job_role_id = await this.getOrCreateJobRole(experienceData.job_role_id, title);
    
    const experience = this.experiencesRepository.create({
      ...experienceData,
      job_role_id,
      resume_id: resumeId,
    });

    if (skill_ids && skill_ids.length > 0) {
      experience.skills = await this.skillsRepository.findBy({
        id: In(skill_ids),
      });
    }

    const savedExperience = await this.experiencesRepository.save(experience);

    // Reload with job_role relation
    const reloadedExperience = await this.experiencesRepository.findOne({
      where: { id: savedExperience.id },
      relations: ['skills', 'job_role'],
    });

    if (!reloadedExperience) {
      throw new Error('Failed to reload experience');
    }

    return reloadedExperience;
  }

  async findAllByResume(resumeId: number): Promise<Experience[]> {
    return this.experiencesRepository.find({
      where: { resume_id: resumeId },
      relations: ['skills', 'job_role'],
      order: { start_date: 'DESC' },
    });
  }

  async findOne(id: number, resumeId: number): Promise<Experience | null> {
    return this.experiencesRepository.findOne({
      where: { id, resume_id: resumeId },
    });
  }

  async update(
    id: number,
    resumeId: number,
    updateExperienceDto: UpdateExperienceDto,
  ): Promise<Experience> {
    const { skill_ids, title, ...experienceData } = updateExperienceDto;
    const experience = await this.experiencesRepository.findOne({
      where: { id, resume_id: resumeId },
      relations: ['skills'],
    });

    if (!experience) {
      throw new Error('Experience not found');
    }

    if (experienceData.job_role_id || title) {
      experienceData.job_role_id = await this.getOrCreateJobRole(experienceData.job_role_id, title);
    }

    Object.assign(experience, experienceData);

    if (skill_ids !== undefined) {
      if (skill_ids.length > 0) {
        experience.skills = await this.skillsRepository.findBy({
          id: In(skill_ids),
        });
      } else {
        experience.skills = [];
      }
    }

    await this.experiencesRepository.save(experience);

    // Reload with job_role relation
    const reloadedExperience = await this.experiencesRepository.findOne({
      where: { id },
      relations: ['skills', 'job_role'],
    });

    if (!reloadedExperience) {
      throw new Error('Failed to reload experience');
    }

    return reloadedExperience;
  }

  async remove(id: number, resumeId: number): Promise<void> {
    const experience = await this.findOne(id, resumeId);
    if (!experience) {
      throw new Error('Experience not found');
    }
    await this.experiencesRepository.remove(experience);
  }
}
