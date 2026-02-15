import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Skill } from '../entities/skill.entity';
import { ProfileSkill } from '../entities/profile-skill.entity';
import { CreateProfileSkillDto } from '../dto/skill/create-profile-skill.dto';

@Injectable()
export class SkillsService {
    constructor(
        @InjectRepository(Skill)
        private skillsRepository: Repository<Skill>,
        @InjectRepository(ProfileSkill)
        private profileSkillsRepository: Repository<ProfileSkill>,
    ) { }

    async findAll() {
        return this.skillsRepository.find({ order: { name: 'ASC' } });
    }

    async searchSkills(query: string) {
        return this.skillsRepository.createQueryBuilder('skill')
            .where('skill.name ILIKE :query', { query: `%${query}%` })
            .orderBy('skill.name', 'ASC')
            .limit(20)
            .getMany();
    }

    async addSkillToResume(resumeId: number, createProfileSkillDto: CreateProfileSkillDto) {
        const { skillId, proficiency, yearsExperience, lastUsedYear } = createProfileSkillDto;

        // Check if skill already exists for this resume
        const existing = await this.profileSkillsRepository.findOne({
            where: { resume_id: resumeId, skill_id: skillId }
        });

        if (existing) {
            // Update existing
            existing.proficiency = proficiency ?? null;
            existing.years_experience = yearsExperience ?? null;
            existing.last_used_year = lastUsedYear ?? null;
            return this.profileSkillsRepository.save(existing);
        }

        const profileSkill = this.profileSkillsRepository.create({
            resume_id: resumeId,
            skill_id: skillId,
            proficiency: proficiency ?? null,
            years_experience: yearsExperience ?? null,
            last_used_year: lastUsedYear ?? null
        });

        return this.profileSkillsRepository.save(profileSkill);
    }

    async getSkillsForResume(resumeId: number) {
        return this.profileSkillsRepository.find({
            where: { resume_id: resumeId },
            relations: ['skill']
        });
    }

    async removeSkillFromResume(resumeId: number, skillId: number) {
        return this.profileSkillsRepository.delete({ skill_id: skillId, resume_id: resumeId });
    }
}
