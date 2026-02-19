import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ProfileController } from './controllers/profile.controller';
import { ExperienceService } from './services/experience.service';
import { ProjectService } from './services/project.service';
import { EducationService } from './services/education.service';
import { CertificationService } from './services/certification.service';
import { PublicationService } from './services/publication.service';
import { Experience } from './entities/experience.entity';
import { Project } from './entities/project.entity';
import { Education } from './entities/education.entity';
import { Resume } from './entities/resume.entity';
import { Certification } from './entities/certification.entity';
import { Publication } from './entities/publication.entity';
import { Skill } from './entities/skill.entity';
import { ProfileSkill } from './entities/profile-skill.entity';
import { Industry } from './entities/industry.entity';
import { SkillsService } from './services/skills.service';
import { IndustryService } from './services/industry.service';
import { UsersModule } from '../users/users.module';

@Module({
    imports: [
        TypeOrmModule.forFeature([Experience, Project, Education, Certification, Publication, Resume, Skill, ProfileSkill, Industry]),
        UsersModule,
    ],
    controllers: [ProfileController],
    providers: [ExperienceService, ProjectService, EducationService, CertificationService, PublicationService, SkillsService, IndustryService],
    exports: [ExperienceService, ProjectService, EducationService, CertificationService, PublicationService, SkillsService, IndustryService],
})
export class ProfileModule { }
