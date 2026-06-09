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
  Country,
} from './entities';

import { ConfigKey } from '../config/entities/config-key.entity';

// Services
import { MasterDataService, UploadService, CountriesService } from './services';

// Controllers
import { MasterDataController } from './master-data.controller';
import { UserMasterDataController } from './user-master-data.controller';
import { UploadController } from './upload.controller';
import { CountriesController } from './countries.controller';
import { CountriesUploadController } from './countries-upload.controller';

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
      Country,
      ConfigKey,
    ]),

    // Import UsersModule for RolesGuard dependency
    UsersModule,
  ],
  controllers: [
    CountriesController,
    CountriesUploadController,
    MasterDataController,
    UserMasterDataController,
    UploadController,
  ],
  providers: [MasterDataService, UploadService, CountriesService],
  exports: [
    // Export services that might be needed by other modules
    MasterDataService,
  ],
})
export class MasterDataModule {}
