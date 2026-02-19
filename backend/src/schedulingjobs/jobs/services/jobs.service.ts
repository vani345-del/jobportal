import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource } from 'typeorm';
import { Company } from '../entities/company.entity';
import { RawJob } from '../entities/raw-job.entity';
import { ApifyService, ApifyJobData } from './apify.service';
import { JobTransformerService } from './job-transformer.service';

export interface JobFetchResult {
  totalJobs: number;
  newJobs: number;
  updatedJobs: number;
  newCompanies: number;
  errors: string[];
  startTime: Date;
  endTime: Date | null;
}

@Injectable()
export class JobsService {
  private readonly logger = new Logger(JobsService.name);

  constructor(
    @InjectRepository(Company)
    private companyRepository: Repository<Company>,
    @InjectRepository(RawJob)
    private jobRepository: Repository<RawJob>,
    private apifyService: ApifyService,
    private transformerService: JobTransformerService,
    private dataSource: DataSource,

  ) { }

  /**
   * Main method to fetch and store jobs from Apify
   */
  async fetchAndStoreJobs(params?: {
    searchQueries?: string[];
    locations?: string[];
    maxResults?: number;
  }): Promise<JobFetchResult> {
    const startTime = new Date();
    const result: JobFetchResult = {
      totalJobs: 0,
      newJobs: 0,
      updatedJobs: 0,
      newCompanies: 0,
      errors: [],
      startTime,
      endTime: null,
    };

    try {
      // Fetch jobs from Apify
      this.logger.log('Fetching jobs from Apify...');
      const apifyJobs = await this.apifyService.fetchJobs(params || {});
      result.totalJobs = apifyJobs.length;

      this.logger.log(`Received ${apifyJobs.length} jobs from Apify`);

      // Process jobs in batches
      const batchSize = 10;
      for (let i = 0; i < apifyJobs.length; i += batchSize) {
        const batch = apifyJobs.slice(i, i + batchSize);

        await Promise.all(
          batch.map(async (apifyJob) => {
            try {
              await this.processJob(apifyJob, result);
            } catch (error) {
              this.logger.error(`Error processing job ${apifyJob.id}:`, error);
              result.errors.push(`Job ${apifyJob.id}: ${error.message}`);
            }
          }),
        );

        this.logger.log(
          `Processed ${Math.min(i + batchSize, apifyJobs.length)}/${apifyJobs.length} jobs`,
        );
      }
    } catch (error) {
      this.logger.error('Fatal error during job fetch:', error);
      result.errors.push(`Fatal error: ${error.message}`);
    } finally {
      result.endTime = new Date();
      const duration =
        (result.endTime.getTime() - result.startTime.getTime()) / 1000;
      this.logger.log(
        `Job fetch completed in ${duration}s. New jobs: ${result.newJobs}, Updated: ${result.updatedJobs}, New companies: ${result.newCompanies}`,
      );
    }

    return result;
  }

  /**
   * Process a single job: create/update company and job
   */
  private async processJob(
    apifyJob: ApifyJobData,
    result: JobFetchResult,
  ): Promise<void> {
    const queryRunner = this.dataSource.createQueryRunner();

    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      // First, handle the company
      let company = await queryRunner.manager.findOne(Company, {
        where: { api_company_id: apifyJob.company.id },
      });

      if (!company) {
        // Create new company
        const companyDto =
          this.transformerService.transformToCompanyDto(apifyJob);
        company = queryRunner.manager.create(Company, companyDto);
        company = await queryRunner.manager.save(Company, company);
        result.newCompanies++;
        this.logger.log(`Created new company: ${company.company_name}`);
      } else {
        // Update existing company if needed
        const companyDto =
          this.transformerService.transformToCompanyDto(apifyJob);

        // Only update fields that might have changed
        if (companyDto.about_company && !company.about_company) {
          company.about_company = companyDto.about_company;
        }
        if (companyDto.website && !company.website) {
          company.website = companyDto.website;
        }
        if (companyDto.logo_url && !company.logo_url) {
          company.logo_url = companyDto.logo_url;
        }
        if (companyDto.company_size && !company.company_size) {
          company.company_size = companyDto.company_size;
        }

        company = await queryRunner.manager.save(Company, company);
      }

      // Now handle the job
      let job = await queryRunner.manager.findOne(RawJob, {
        where: { api_job_id: apifyJob.id },
      });

      const jobDto = this.transformerService.transformToJobDto(
        apifyJob,
        company.id,
      );

      if (!job) {
        // Create new job
        job = queryRunner.manager.create(RawJob, jobDto);
        await queryRunner.manager.save(RawJob, job);
        result.newJobs++;
        this.logger.log(
          `Created new job: ${job.job_title} at ${company.company_name}`,
        );
      } else {
        // Update existing job
        Object.assign(job, jobDto);
        job.updated_on = new Date();
        await queryRunner.manager.save(RawJob, job);
        result.updatedJobs++;
        this.logger.log(
          `Updated job: ${job.job_title} at ${company.company_name}`,
        );
      }

      await queryRunner.commitTransaction();
    } catch (error) {
      await queryRunner.rollbackTransaction();
      throw error;
    } finally {
      await queryRunner.release();
    }
  }

  /**
   * Get job fetch statistics
   */
  async getJobStatistics(): Promise<{
    totalJobs: number;
    totalCompanies: number;
    jobsByStatus: { active: number; inactive: number };
    jobsByWorkMode: Record<string, number>;
    recentJobs: number;
  }> {
    const totalJobs = await this.jobRepository.count();
    const totalCompanies = await this.companyRepository.count();

    const activeJobs = await this.jobRepository.count({
      where: { status: true },
    });
    const inactiveJobs = await this.jobRepository.count({
      where: { status: false },
    });

    // Get jobs by work mode
    const jobsByWorkMode = await this.jobRepository
      .createQueryBuilder('job')
      .select('job.job_work_mode', 'mode')
      .addSelect('COUNT(*)', 'count')
      .groupBy('job.job_work_mode')
      .getRawMany();

    // Get jobs posted in last 7 days
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

    const recentJobs = await this.jobRepository
      .createQueryBuilder('job')
      .where('job.post_date >= :date', { date: sevenDaysAgo })
      .getCount();

    const workModeMap = jobsByWorkMode.reduce(
      (acc, item) => {
        acc[item.mode || 'Unknown'] = parseInt(item.count);
        return acc;
      },
      {} as Record<string, number>,
    );

    return {
      totalJobs,
      totalCompanies,
      jobsByStatus: { active: activeJobs, inactive: inactiveJobs },
      jobsByWorkMode: workModeMap,
      recentJobs,
    };
  }

  /**
   * Get recent jobs with pagination
   */
  async getRecentJobs(
    limit: number = 10,
    offset: number = 0,
  ): Promise<RawJob[]> {
    return this.jobRepository.find({
      relations: ['company'],
      order: { created_on: 'DESC' },
      take: limit,
      skip: offset,
    });
  }

  /**
   * Get jobs by company ID
   */
  async getJobsByCompany(
    companyId: number,
    limit: number = 10,
    offset: number = 0,
  ): Promise<any[]> {
    this.logger.log(`Fetching jobs for company ID: ${companyId}`);

    // Fetch more than limit to allow for deduplication
    const jobs = await this.jobRepository.find({
      where: { company: { id: companyId } },
      relations: ['company'],
      order: { created_on: 'DESC' },
      take: limit * 5, // Fetch extra to handle duplicates
      skip: offset,
    });

    this.logger.log(`Found ${jobs.length} raw jobs for company ID: ${companyId}`);

    // Deduplicate based on title and location
    const uniqueJobsResult: RawJob[] = [];
    const seen = new Set<string>();

    for (const job of jobs) {
      // Create a unique key for the job
      const location = [job.city, job.state, job.country].filter(Boolean).join(', ');
      const key = `${job.job_title?.toLowerCase().trim()}|${location?.toLowerCase().trim()}`;

      if (!seen.has(key)) {
        seen.add(key);
        uniqueJobsResult.push(job);
      }

      if (uniqueJobsResult.length >= limit) break;
    }

    this.logger.log(`Returning ${uniqueJobsResult.length} unique jobs after deduplication`);

    // Transform to frontend EntityCard format
    return uniqueJobsResult.map(job => ({
      id: job.id,
      role: job.job_title,
      company: job.company?.company_name || 'Unknown Company',
      logo: job.company?.logo_url || '',
      location: [job.city, job.state, job.country].filter(Boolean).join(', ') || 'Remote',
      type: job.job_work_mode || 'Full Time',
      salary: job.salary_min && job.salary_max
        ? `$${job.salary_min.toLocaleString()} - $${job.salary_max.toLocaleString()}`
        : 'Salary not specified',
      experience: job.experience_years ? `${job.experience_years} Yrs Exp` : 'Exp. not specified',
      posted: new Date(job.created_on).toLocaleDateString(),
      tags: job.skills || [],
      featured: false // Default
    }));
  }

  /**
   * Clean up old jobs (older than specified days)
   */
  async cleanupOldJobs(daysOld: number = 90): Promise<number> {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - daysOld);

    const result = await this.jobRepository
      .createQueryBuilder()
      .update(RawJob)
      .set({ status: false })
      .where('post_date < :cutoffDate', { cutoffDate })
      .andWhere('status = true')
      .execute();

    this.logger.log(
      `Marked ${result.affected || 0} jobs as inactive (older than ${daysOld} days)`,
    );
    return result.affected || 0;
  }
}
