import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ProfileController } from './controllers/profile.controller';
import { ExperienceService } from './services/experience.service';
import { ProjectService } from './services/project.service';
import { EducationService } from './services/education.service';
import { CertificationService } from './services/certification.service';
import { PublicationService } from './services/publication.service';
import { WorkAuthorizationService } from './services/work-authorization.service';
import { Experience } from './entities/experience.entity';
import { Project } from './entities/project.entity';
import { Education } from './entities/education.entity';
import { Resume } from './entities/resume.entity';
import { Certification } from './entities/certification.entity';
import { Publication } from './entities/publication.entity';
import { Skill } from './entities/skill.entity';
import { ProfileSkill } from './entities/profile-skill.entity';
import { Industry } from './entities/industry.entity';
import { Degree } from './entities/degree.entity';
import { FieldOfStudy } from './entities/field-of-study.entity';
import { JobRole } from '../master-data/entities/job-role.entity';
import { WorkAuthorizationType } from './entities/work-authorization-type.entity';
import { UserWorkAuthorization } from './entities/user-work-authorization.entity';
import { UserWorkAuthSummary } from './entities/user-work-auth-summary.entity';
import { UserTargetRole } from './entities/user-target-role.entity';
import { UserTargetCompany } from './entities/user-target-company.entity';
import { SkillsService } from './services/skills.service';
import { IndustryService } from './services/industry.service';
import { DegreeService } from './services/degree.service';
import { FieldOfStudyService } from './services/field-of-study.service';
import { JobRoleService } from './services/job-role.service';
import { UsersModule } from '../users/users.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Experience,
      Project,
      Education,
      Certification,
      Publication,
      Resume,
      Skill,
      ProfileSkill,
      Industry,
      Degree,
      FieldOfStudy,
      JobRole,
      WorkAuthorizationType,
      UserWorkAuthorization,
      UserWorkAuthSummary,
      UserTargetRole,
      UserTargetCompany,
    ]),
    UsersModule,
  ],
  controllers: [ProfileController],
  providers: [
    ExperienceService,
    ProjectService,
    EducationService,
    CertificationService,
    PublicationService,
    SkillsService,
    IndustryService,
    DegreeService,
    FieldOfStudyService,
    JobRoleService,
    WorkAuthorizationService,
  ],
  exports: [
    ExperienceService,
    ProjectService,
    EducationService,
    CertificationService,
    PublicationService,
    SkillsService,
    IndustryService,
    DegreeService,
    FieldOfStudyService,
    JobRoleService,
    WorkAuthorizationService,
  ],
})
export class ProfileModule {}
