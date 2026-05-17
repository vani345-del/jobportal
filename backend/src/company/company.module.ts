import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CompaniesController } from './controllers/companies.controller';
import { CompaniesService } from './services/companies.service';
import { Company } from '../schedulingjobs/jobs/entities/company.entity'; // Will fix path later if moved
import { RawJob } from '../schedulingjobs/jobs/entities/raw-job.entity'; // Will fix path later if moved

import { CompanyReview } from '../schedulingjobs/jobs/entities/company-review.entity';
import { BenefitsSubmission } from './entities/benefits-submission.entity';

import { CompanySalary } from '../company/entities/company-salary.entity';

// We might need to move entities too, but let's just reference them for now to minimize risk
// Actually, let's keep entities where they are unless user asked to move them too. "create a seperate folder for company... contollerd,services"

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Company,
      RawJob,
      CompanyReview,
      BenefitsSubmission,
      CompanySalary,
    ]), // Importing entities needed by service
  ],
  controllers: [CompaniesController],
  providers: [CompaniesService],
  exports: [CompaniesService],
})
export class CompanyModule {}
