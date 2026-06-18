import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ConfigModule } from '@nestjs/config';

// Import UsersModule for authentication
import { UsersModule } from '../users/users.module';
import { SubscriptionsModule } from '../subscriptions/subscriptions.module';
import { NotificationModule } from '../notifications/notification.module';
import { CoverLettersModule } from '../cover-letters/cover-letters.module';

// Entities
import { ResumeTemplate } from './entities/resume-template.entity';
import { Resume } from '../profile/entities/resume.entity';
import { AtsRun } from '../profile/entities/ats-run.entity';
import { Experience } from '../profile/entities/experience.entity';
import { Education } from '../profile/entities/education.entity';
import { Project } from '../profile/entities/project.entity';
import { Certification } from '../profile/entities/certification.entity';
import { Publication } from '../profile/entities/publication.entity';
import { ProfileSkill } from '../profile/entities/profile-skill.entity';
import { Skill } from '../profile/entities/skill.entity';
import { User } from '../users/entities/user.entity';
import { JobRole } from '../master-data/entities/job-role.entity';
import { FieldOfStudy } from '../profile/entities/field-of-study.entity';
import { AgentAssignment } from '../self-marketing/entities/agent-assignment.entity';
import { JobMatchResult } from '../job-match/entities/job-match-result.entity';

// Controllers
import { ResumeTemplatesController } from './controllers/resume-templates.controller';
import { ResumeBuilderController } from './controllers/resume-builder.controller';
import { JobOptimizerController } from './controllers/job-optimizer.controller';
import { AiResumeController } from './controllers/ai-resume.controller';
import { AtsScannerController } from './controllers/ats-scanner.controller';

// Services
import { ResumeBuilderService } from './services/resume-builder.service';
import { TemplateRendererService } from './services/template-renderer.service';
import { DownloadService } from './services/download.service';
import { CompletenessService } from './services/completeness.service';
import { AIOptimizerService } from './services/ai-optimizer.service';
import { AiSummaryService } from './services/ai-summary.service';
import { AtsScannerService } from './services/ats-scanner.service';
import { OpenAIAssistantService } from './services/openai-assistant.service';
import { AtsOptimizerService } from './services/ats-optimizer.service';
import { EmailModule } from '../email/email.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      ResumeTemplate,
      Resume,
      AtsRun,
      Experience,
      Education,
      Project,
      Certification,
      Publication,
      ProfileSkill,
      Skill,
      User,
      JobRole,
      FieldOfStudy,
      AgentAssignment,
      JobMatchResult,
    ]),
    ConfigModule,
    UsersModule,
    SubscriptionsModule,
    NotificationModule,
    EmailModule,
    CoverLettersModule,
  ],
  controllers: [
    ResumeTemplatesController,
    ResumeBuilderController,
    JobOptimizerController,
    AiResumeController,
    AtsScannerController,
  ],
  providers: [
    ResumeBuilderService,
    TemplateRendererService,
    DownloadService,
    CompletenessService,
    AIOptimizerService,
    AiSummaryService,
    OpenAIAssistantService,
    AtsScannerService,
    AtsOptimizerService,
  ],
  exports: [ResumeBuilderService, CompletenessService],
})
export class ResumeBuilderModule {}
