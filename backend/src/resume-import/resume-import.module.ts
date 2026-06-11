import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ConfigModule } from '@nestjs/config';

// Entities
import { Resume } from '../profile/entities/resume.entity';

// Controllers
import { ResumeImportController } from './resume-import.controller';

// Services
import { ResumeImportService } from './resume-import.service';

// Dependent modules
import { UsersModule } from '../users/users.module';
import { CoverLettersModule } from '../cover-letters/cover-letters.module';
import { ResumeBuilderModule } from '../resume-builder/resume-builder.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([Resume]),
    ConfigModule,
    UsersModule,
    CoverLettersModule,       // exports ResumeParserService
    ResumeBuilderModule,      // exports ResumeBuilderService
  ],
  controllers: [ResumeImportController],
  providers: [ResumeImportService],
  exports: [ResumeImportService],
})
export class ResumeImportModule {}
