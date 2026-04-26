/**
 * Master Data Module
 *
 * Main module for the admin master tables management feature.
 * Registers all entities, services, and controllers for managing
 * master data tables (degrees, fields of study, industries, job roles, skills).
 *
 * @requirements All backend requirements
 */

import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

// Entities
import {
  Degree,
  FieldOfStudy,
  Industry,
  JobRole,
  Skill,
  MasterDataAuditLog,
} from './entities';

// Services
import {
  MasterDataService,
  AuditLogService,
  UploadService,
} from './services';

// Controllers
import { MasterDataController } from './master-data.controller';
import { UploadController } from './upload.controller';

// External modules
import { UsersModule } from '../users/users.module';

@Module({
  imports: [
    // Register entities with TypeORM
    TypeOrmModule.forFeature([
      Degree,
      FieldOfStudy,
      Industry,
      JobRole,
      Skill,
      MasterDataAuditLog,
    ]),

    // Import UsersModule for RolesGuard dependency
    UsersModule,
  ],
  controllers: [
    MasterDataController,
    UploadController,
  ],
  providers: [
    MasterDataService,
    AuditLogService,
    UploadService,
  ],
  exports: [
    // Export services that might be needed by other modules
    MasterDataService,
    AuditLogService,
  ],
})
export class MasterDataModule {}
