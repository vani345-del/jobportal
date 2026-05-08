import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ConfigModule } from '@nestjs/config';

// Entities
import { CoverLetter } from './entities/cover-letter.entity';
import { CoverLetterTemplate } from './entities/cover-letter-template.entity';
import { Resume } from '../profile/entities/resume.entity';

// Controllers
import { CoverLettersController } from './controllers/cover-letters.controller';
import { TemplatesController } from './controllers/templates.controller';
import { ResumesController } from './controllers/resumes.controller';

// Services
import { CoverLettersService } from './services/cover-letters.service';
import { AiOrchestratorService } from './services/ai-orchestrator.service';
import { ResumeParserService } from './services/resume-parser.service';
import { TemplateRendererService } from './services/template-renderer.service';
import { DownloadService } from './services/download.service';

// Import UsersModule for authentication
import { UsersModule } from '../users/users.module';
import { SubscriptionsModule } from '../subscriptions/subscriptions.module';
import { AgentAssignment } from '../self-marketing/entities/agent-assignment.entity';
import { EmailModule } from '../email/email.module';

@Module({
    imports: [
        TypeOrmModule.forFeature([CoverLetter, CoverLetterTemplate, Resume, AgentAssignment]),
        ConfigModule,
        UsersModule,
        SubscriptionsModule,
        EmailModule,
    ],
    controllers: [TemplatesController, ResumesController, CoverLettersController],
    providers: [
        CoverLettersService,
        AiOrchestratorService,
        ResumeParserService,
        TemplateRendererService,
        DownloadService,
    ],
    exports: [CoverLettersService, ResumeParserService],
})
export class CoverLettersModule { }
