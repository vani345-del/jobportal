import { Injectable, Logger, BadRequestException } from '@nestjs/common';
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

  /**
   * Get a single job by ID with company information
   */
  async getJobById(id: number): Promise<RawJob | null> {
    try {
      const job = await this.jobRepository.findOne({
        where: { id, status: true },
        relations: ['company'],
      });

      return job;
    } catch (error) {
      this.logger.error(`Error fetching job ${id}:`, error);
      throw error;
    }
  }

  /**
   * Get similar jobs based on title, skills, or company
   */
  async getSimilarJobs(
    jobId: number,
    limit: number = 6,
    criteria: string[] = ['title', 'skills', 'company'],
  ): Promise<RawJob[]> {
    try {
      // Get the source job
      const sourceJob = await this.jobRepository.findOne({
        where: { id: jobId },
        relations: ['company'],
      });

      if (!sourceJob) {
        return [];
      }

      const queryBuilder = this.jobRepository
        .createQueryBuilder('job')
        .leftJoinAndSelect('job.company', 'company')
        .where('job.id != :jobId', { jobId })
        .andWhere('job.status = :status', { status: true });

      // Build OR conditions based on criteria
      const orConditions: string[] = [];
      const parameters: any = {};

      if (criteria.includes('title') && sourceJob.job_title) {
        orConditions.push('job.job_title ILIKE :title');
        parameters.title = `%${sourceJob.job_title}%`;
      }

      if (criteria.includes('company') && sourceJob.our_company_id) {
        orConditions.push('job.our_company_id = :companyId');
        parameters.companyId = sourceJob.our_company_id;
      }

      if (criteria.includes('skills') && sourceJob.skills?.length > 0) {
        orConditions.push('job.skills && :skills');
        parameters.skills = sourceJob.skills;
      }

      if (orConditions.length > 0) {
        queryBuilder.andWhere(`(${orConditions.join(' OR ')})`, parameters);
      }

      const jobs = await queryBuilder
        .orderBy('job.created_on', 'DESC')
        .take(limit)
        .getMany();

      return jobs;
    } catch (error) {
      this.logger.error(`Error fetching similar jobs for ${jobId}:`, error);
      throw error;
    }
  }

  /**
   * Get recommended jobs (trending/recent jobs for now)
   */
  async getRecommendedJobs(limit: number = 5): Promise<RawJob[]> {
    try {
      // For now, return recent jobs with good data quality
      // In the future, this could be personalized based on user preferences
      const jobs = await this.jobRepository.find({
        where: { status: true },
        relations: ['company'],
        order: { created_on: 'DESC' },
        take: limit,
      });

      return jobs;
    } catch (error) {
      this.logger.error('Error fetching recommended jobs:', error);
      throw error;
    }
  }

  /**
   * Validate sort column against whitelist
   * Throws BadRequestException if sort column is invalid
   */
  validateSortColumn(sortColumn: string): string {
    const ALLOWED_SORT_COLUMNS = ['post_date', 'salary_max', 'experience_years', 'job_title'];

    if (!ALLOWED_SORT_COLUMNS.includes(sortColumn)) {
      throw new BadRequestException(`Invalid sort column: ${sortColumn}. Allowed columns are: ${ALLOWED_SORT_COLUMNS.join(', ')}`);
    }

    return sortColumn;
  }

  /**
   * Applies filter logic to query builder with OR within categories and AND across categories
   * Empty arrays and null values are treated as no restriction
   * 
   * @param qb - TypeORM SelectQueryBuilder instance
   * @param params - Filter parameters from SearchJobsDto
   */
  private applyFilters(
    qb: any,
    params: {
      jobMode?: string[];
      locations?: string[];
      salaryMin?: number;
      salaryMax?: number;
      workAuth?: string[];
      skills?: number[];
      industries?: number[];
      companies?: number[];
      jobRoles?: number[];
      jobLevels?: string[];
      experienceMin?: number;
      experienceMax?: number;
      companySizeMin?: number;
      companySizeMax?: number;
      postedWithinDays?: number;
      investmentStage?: string[];
      searchString?: string;
    }
  ): void {
    // Job Mode filter (OR within category)
    if (params.jobMode && params.jobMode.length > 0) {
      qb.andWhere('job.job_work_mode IN (:...jobModes)', {
        jobModes: params.jobMode
      });
    }

    // Locations filter (OR within category) - matches city OR state
    if (params.locations && params.locations.length > 0) {
      const locationConditions = params.locations.map((_, idx) =>
        `(job.city ILIKE :loc${idx} OR job.state ILIKE :loc${idx})`
      ).join(' OR ');

      const locationParams = params.locations.reduce((acc, loc, idx) => {
        acc[`loc${idx}`] = `%${loc}%`;
        return acc;
      }, {} as Record<string, string>);

      qb.andWhere(`(${locationConditions})`, locationParams);
    }

    // Salary range filter (AND across min/max)
    if (params.salaryMin !== undefined && params.salaryMin !== null) {
      if (params.salaryMin === 0) {
        qb.andWhere('(job.salary_max >= :salaryMin OR job.salary_max IS NULL)', {
          salaryMin: params.salaryMin
        });
      } else {
        qb.andWhere('job.salary_max >= :salaryMin', {
          salaryMin: params.salaryMin
        });
      }
    }
    if (params.salaryMax !== undefined && params.salaryMax !== null) {
      qb.andWhere('(job.salary_min <= :salaryMax OR job.salary_min IS NULL)', {
        salaryMax: params.salaryMax
      });
    }

    // Work Authorization filter (OR within category)
    if (params.workAuth && params.workAuth.length > 0) {
      qb.andWhere('job.work_authorization IN (:...workAuth)', {
        workAuth: params.workAuth
      });
    }

    // Skills filter (OR within category) - array overlap operator
    if (params.skills && params.skills.length > 0) {
      qb.andWhere('job.skills && :skills', {
        skills: params.skills.map(String)
      });
    }

    // Industries filter (OR within category) - check job industry only
    if (params.industries && params.industries.length > 0) {
      this.logger.log(`🔍 Applying industry filter: ${params.industries.join(',')}`);
      qb.andWhere(
        'job.industry_id IN (:...industries)',
        { industries: params.industries }
      );
      this.logger.log(`✅ Industry filter applied: job.industry_id IN (${params.industries.join(',')})`);
    }

    // Companies filter (OR within category)
    if (params.companies && params.companies.length > 0) {
      qb.andWhere('job.our_company_id IN (:...companies)', {
        companies: params.companies
      });
    }

    // Job Roles filter (OR within category)
    if (params.jobRoles && params.jobRoles.length > 0) {
      qb.andWhere('job.job_category_id IN (:...jobRoles)', {
        jobRoles: params.jobRoles
      });
    }

    // Job Levels filter (OR within category)
    if (params.jobLevels && params.jobLevels.length > 0) {
      qb.andWhere('job.job_level IN (:...jobLevels)', {
        jobLevels: params.jobLevels
      });
    }

    // Experience range filter (AND across min/max)
    if (params.experienceMin !== undefined && params.experienceMin !== null) {
      if (params.experienceMin === 0) {
        qb.andWhere('(job.experience_years >= :expMin OR job.experience_years IS NULL)', {
          expMin: params.experienceMin
        });
      } else {
        qb.andWhere('job.experience_years >= :expMin', {
          expMin: params.experienceMin
        });
      }
    }
    if (params.experienceMax !== undefined && params.experienceMax !== null) {
      qb.andWhere('(job.experience_years <= :expMax OR job.experience_years IS NULL)', {
        expMax: params.experienceMax
      });
    }

    // Company size range filter (AND across min/max)
    if (params.companySizeMin !== undefined && params.companySizeMin !== null) {
      if (params.companySizeMin === 0 || params.companySizeMin === 1) {
        qb.andWhere('(company.company_size >= :sizeMin OR company.company_size IS NULL)', {
          sizeMin: params.companySizeMin
        });
      } else {
        qb.andWhere('company.company_size >= :sizeMin', {
          sizeMin: params.companySizeMin
        });
      }
    }
    if (params.companySizeMax !== undefined && params.companySizeMax !== null) {
      qb.andWhere('(company.company_size <= :sizeMax OR company.company_size IS NULL)', {
        sizeMax: params.companySizeMax
      });
    }

    // Posted within days filter
    if (params.postedWithinDays !== undefined && params.postedWithinDays !== null) {
      const cutoffDate = new Date();
      cutoffDate.setDate(cutoffDate.getDate() - params.postedWithinDays);
      qb.andWhere('job.post_date >= :cutoffDate', { cutoffDate });
    }

    // Investment stage filter (OR within category) - maps to company_type
    if (params.investmentStage && params.investmentStage.length > 0) {
      qb.andWhere('company.company_type IN (:...investmentStage)', {
        investmentStage: params.investmentStage
      });
    }

    // Search string filter - searches in job title and description
    if (params.searchString && params.searchString.trim() !== '') {
      qb.andWhere(
        '(job.job_title ILIKE :search OR job.job_description ILIKE :search)',
        { search: `%${params.searchString}%` }
      );
    }
  }

  /**
   * Applies sorting to the query builder
   * @param qb - TypeORM query builder
   * @param params - Sort parameters (sortColumn, sortOrder)
   */
  private applySorting(
    qb: any,
    params: { sortColumn?: string; sortOrder?: string }
  ): void {
    const columnMap: Record<string, string> = {
      post_date: 'job.post_date',
      salary_max: 'job.salary_max',
      experience_years: 'job.experience_years',
      job_title: 'job.job_title'
    };

    const column = columnMap[params.sortColumn || 'post_date'] || 'job.post_date';
    const order = params.sortOrder === 'ASC' ? 'ASC' : 'DESC';
    qb.orderBy(column, order);
  }

  /**
   * Call the api.get_jobs stored procedure with all parameters
   * CRITICAL: Parameter order must match the client's stored procedure specification exactly
   * 
   * Returns: { rows: any[], totalCount: number, statusId: number, statusRemarks: string }
   */
  async callGetJobsProcedure(
    params: {
      searchString?: string;
      sortColumn?: string;
      sortOrder?: string;
      pageNo?: number;
      pageSize?: number;
      jobMode?: string[];
      locations?: string[];
      salaryMin?: number;
      salaryMax?: number;
      workAuth?: string[];
      skills?: number[];
      industries?: number[];
      companies?: number[];
      experienceMin?: number;
      experienceMax?: number;
      companySizeMin?: number;
      companySizeMax?: number;
      jobRoles?: number[];
      jobLevels?: string[];
      postedWithinDays?: number;
      investmentStage?: string[];
      remoteCulture?: number;
      responsive?: number;
    },
    userId: number,
  ): Promise<{ rows: any[], totalCount: number, statusId: number, statusRemarks: string }> {
    const callQuery = `
      CALL api.get_jobs(
        p_total_count_op     => $1,
        p_status_id_op       => $2,
        p_status_remarks_op  => $3,
        p_user_id            => $4,
        p_client_id          => $5,
        p_search_string      => $6,
        p_sort_column        => $7,
        p_sort_order         => $8,
        p_page_no            => $9,
        p_page_size          => $10,
        p_work_modes         => $11,
        p_locations          => $12,
        p_salary_min         => $13,
        p_salary_max         => $14,
        p_work_auth          => $15,
        p_skills             => $16,
        p_industries         => $17,
        p_experience_min     => $18,
        p_experience_max     => $19,
        p_company_size_min   => $20,
        p_company_size_max   => $21,
        p_job_roles          => $22,
        p_job_levels         => $23,
        p_companies          => $24,
        p_posted_within_days => $25,
        p_investment_stage   => $26,
        p_job_mode           => $27,
        p_responsive         => $28,
        p_job_category       => $29,
        p_result_io          => $30
      );
    `;

    const fetchQuery = `FETCH ALL FROM p_result_io;`;

    const callValues = [
      0,                                // $1  - p_total_count_op (OUT)
      null,                             // $2  - p_status_id_op (OUT)
      null,                             // $3  - p_status_remarks_op (OUT)
      userId,                           // $4  - p_user_id
      0,                                // $5  - p_client_id
      params.searchString || '',        // $6  - p_search_string
      params.sortColumn || 'post_date', // $7  - p_sort_column
      params.sortOrder || 'DESC',       // $8  - p_sort_order
      params.pageNo || 1,               // $9  - p_page_no
      params.pageSize || 20,            // $10 - p_page_size
      params.jobMode || null,           // $11 - p_work_modes
      params.locations || null,         // $12 - p_locations
      params.salaryMin || null,         // $13 - p_salary_min
      params.salaryMax || null,         // $14 - p_salary_max
      params.workAuth as string[] || null,          // $15 - p_work_auth
      params.skills as number[] || null,            // $16 - p_skills
      params.industries as number[] || null,        // $17 - p_industries
      params.experienceMin || null,     // $18 - p_experience_min
      params.experienceMax || null,     // $19 - p_experience_max
      params.companySizeMin || null,    // $20 - p_company_size_min
      params.companySizeMax || null,    // $21 - p_company_size_max
      params.jobRoles as number[] || null,          // $22 - p_job_roles
      params.jobLevels as string[] || null,         // $23 - p_job_levels
      params.companies as number[] || null,         // $24 - p_companies
      params.postedWithinDays || null,  // $25 - p_posted_within_days
      params.investmentStage as string[] || null,   // $26 - p_investment_stage
      params.remoteCulture || null,  // $27 - p_job_mode
      params.responsive || null,  // $28 - p_responsive
      null,                             // $29 - p_job_category
      'p_result_io'                     // $30 - p_result_io
    ];

    try {
      this.logger.log(`Calling api.get_jobs stored procedure for user ${userId}`);

      const queryRunner = this.dataSource.createQueryRunner();

      try {
        await queryRunner.connect();
        await queryRunner.startTransaction();

        // Execute CALL statement within transaction
        const callResult = await queryRunner.query(callQuery, callValues);

        // Execute FETCH statement within the same transaction
        const result = await queryRunner.query(fetchQuery);

        // Commit the transaction
        await queryRunner.commitTransaction();

        // Get total count from OUT parameter (p_total_count_op)
        // Note: For Postgres CALL with OUT params, TypeORM returns an array where the first element contains the OUT params
        const totalCountFromProcedure = parseInt(callResult[0]?.p_total_count_op) || result?.length || 0;

        this.logger.log(`Stored procedure returned ${result?.length || 0} rows, Total count: ${totalCountFromProcedure}`);

        return {
          rows: result,
          totalCount: totalCountFromProcedure,
          statusId: 0,
          statusRemarks: 'Success'
        };
      } catch (procedureError) {
        await queryRunner.rollbackTransaction();
        throw procedureError;
      } finally {
        await queryRunner.release();
      }
    } catch (error) {
      this.logger.error(
        'Error calling api.get_jobs stored procedure:',
        error.stack || error.message || error,
      );
      throw error;
    }
  }

  /**
   * Transform cursor result from stored procedure to JobWithCompany objects
   * Maps snake_case database fields to camelCase TypeScript properties
   * Nests company data within each job object
   * 
   * Expected fields from stored procedure cursor:
   * job_id, raw_job_pk, api_job_id, job_link, job_title, company_id, company_name, logo_url, website,
   * company_industry, company_size, featured, city, state, country, post_date, last_date, job_level,
   * role, experience_years, job_work_mode, job_domain, job_sub_domain, education_qualification,
   * shift_schedule, security_clearance, travel_requirement, salary_min, salary_max, salary_currency,
   * salary_type, work_authorization, sponsorship, industry_id, industry, job_category_id, job_role_id,
   * viewed, saved, applied, last_viewed_date, saved_date, applied_date, status, updated_on, created_on,
   * technical, match_score, match_band, liked
   */
  transformCursorToJobsResponse(
    cursorRows: any[],
    totalCount: number,
    pageNo: number,
    pageSize: number,
  ): {
    jobs: any[];
    pagination: {
      page: number;
      pageSize: number;
      total: number;
      totalPages: number;
    };
  } {
    // Transform each row to JobWithCompany format
    const jobs = cursorRows.map((row) => ({
      // Job fields - map snake_case to camelCase
      // Prioritize raw_job_pk (serial ID) or id from the table
      id: row.raw_job_pk || row.id || row.job_id,
      rawJobPk: row.raw_job_pk,
      apiJobId: row.api_job_id,
      jobLink: row.job_link,
      jobTitle: row.job_title,
      jobDescription: row.job_description,
      experienceYears: row.experience_years,
      postDate: row.post_date,
      lastDate: row.last_date,
      city: row.city,
      state: row.state,
      country: row.country,
      salaryMin: row.salary_min,
      salaryMax: row.salary_max,
      salaryCurrency: row.salary_currency,
      salaryType: row.salary_type,
      skills: row.skills || [],
      jobWorkMode: row.job_work_mode,
      jobLevel: row.job_level,
      jobDomain: row.job_domain,
      jobSubDomain: row.job_sub_domain,
      workAuthorization: row.work_authorization,
      sponsorship: row.sponsorship,
      easyApply: row.easy_apply,
      jobBenefits: row.job_benefits,
      requirements: row.requirements,
      responsibilities: row.responsibilities,
      educationQualification: row.education_qualification,
      shiftSchedule: row.shift_schedule,
      securityClearance: row.security_clearance,
      travelRequirement: row.travel_requirement,

      // Role and industry from stored procedure
      role: row.role,
      industry: row.industry,
      industryId: row.industry_id,
      jobCategoryId: row.job_category_id,
      jobRoleId: row.job_role_id,

      // User interaction fields
      viewed: row.viewed,
      saved: row.saved,
      applied: row.applied,
      liked: row.liked,
      lastViewedDate: row.last_viewed_date,
      savedDate: row.saved_date,
      appliedDate: row.applied_date,

      // Matching fields
      technical: row.technical,
      matchScore: row.match_score ? parseFloat(String(row.match_score).replace('%', '')) : null,
      matchBand: row.match_band,

      // Status and timestamps
      status: row.status,
      featured: row.featured,
      updatedOn: row.updated_on,
      createdOn: row.created_on,

      // Nested company object
      company: {
        id: row.company_id,
        companyName: row.company_name,
        logoUrl: row.logo_url,
        companySize: row.company_size?.toString() || '',
        companyIndustry: row.company_industry,
        website: row.website,
        description: row.about_company || '',
      },
    }));

    // Calculate pagination metadata
    const totalPages = Math.ceil(totalCount / pageSize);

    return {
      jobs,
      pagination: {
        page: pageNo,
        pageSize,
        total: totalCount,
        totalPages,
      },
    };
  }

  /**
   * Search jobs using the api.get_jobs stored procedure with comprehensive error handling
   * Handles database connection errors, procedure errors, and returns user-friendly messages
   */
  async searchJobs(
    params: {
      searchString?: string;
      sortColumn?: string;
      sortOrder?: string;
      pageNo?: number;
      pageSize?: number;
      jobMode?: string[];
      locations?: string[];
      salaryMin?: number;
      salaryMax?: number;
      workAuth?: string[];
      skills?: number[];
      industries?: number[];
      experienceMin?: number;
      experienceMax?: number;
      companySizeMin?: number;
      companySizeMax?: number;
      jobRoles?: number[];
      jobLevels?: string[];
      postedWithinDays?: number;
      investmentStage?: string[];
      remoteCulture?: number;
      responsive?: number;
    },
    userId: number,
  ): Promise<{
    success: boolean;
    jobs: any[];
    pagination: {
      page: number;
      pageSize: number;
      total: number;
      totalPages: number;
    };
    status: {
      code: number;
      message: string;
    };
  }> {
    try {
      this.logger.log(`🔍 searchJobs called via SP for user ${userId}, industries: ${params.industries?.join(',') || 'none'}`);

      const pageNo = params.pageNo || 1;
      const pageSize = params.pageSize || 20;

      // ─── NEW: Call api.get_jobs stored procedure ───────────────────────────
      const spResult = await this.callGetJobsProcedure(params, userId);

      if (!spResult.rows || spResult.rows.length === 0) {
        this.logger.warn('SP returned no results');
        return {
          success: true,
          jobs: [],
          pagination: { page: pageNo, pageSize, total: 0, totalPages: 0 },
          status: { code: 200, message: 'Success' },
        };
      }

      const response = this.transformCursorToJobsResponse(
        spResult.rows,
        spResult.totalCount,
        pageNo,
        pageSize,
      );

      return {
        success: true,
        ...response,
        status: { code: 200, message: 'Success' },
      };
      // ─── END: Stored procedure call ────────────────────────────────────────

      /* OLD TypeORM QueryBuilder implementation – commented out
      // Validate sort column if provided
      if (params.sortColumn) {
        params.sortColumn = this.validateSortColumn(params.sortColumn);
      }

      // Build query with TypeORM QueryBuilder
      const qb = this.jobRepository
        .createQueryBuilder('job')
        .leftJoinAndSelect('job.company', 'company');

      // Apply filters using the new method
      this.applyFilters(qb, params);

      // Apply sorting
      this.applySorting(qb, params);

      // Execute with pagination
      const [jobs, total] = await qb
        .skip((pageNo - 1) * pageSize)
        .take(pageSize)
        .getManyAndCount();

      // Check if result is empty
      if (!jobs || jobs.length === 0) {
        this.logger.warn('Query returned no results');
        return {
          success: true,
          jobs: [],
          pagination: { page: pageNo, pageSize, total: 0, totalPages: 0 },
          status: { code: 200, message: 'Success' },
        };
      }

      // Transform TypeORM results to flat format for transformCursorToJobsResponse
      const flatRows = jobs.map(job => ({
        job_id: job.id, id: job.id,
        api_job_id: job.api_job_id, job_link: job.job_link, job_title: job.job_title,
        job_description: job.job_description, experience_years: job.experience_years,
        post_date: job.post_date, last_date: job.last_date,
        city: job.city, state: job.state, country: job.country,
        salary_min: job.salary_min, salary_max: job.salary_max,
        salary_currency: job.salary_currency, salary_type: job.salary_type,
        skills: job.skills || [], job_work_mode: job.job_work_mode, job_level: job.job_level,
        job_domain: job.job_domain, job_sub_domain: job.job_sub_domain,
        work_authorization: job.work_authorization, sponsorship: job.sponsorship,
        easy_apply: job.easy_apply, job_benefits: job.job_benefits,
        requirements: job.requirements, responsibilities: job.responsibilities,
        education_qualification: job.education_qualification, shift_schedule: job.shift_schedule,
        security_clearance: job.security_clearance, travel_requirement: job.travel_requirement,
        role: job.role, industry_id: job.industry_id, job_category_id: job.job_category_id,
        technical: job.technical, status: job.status, updated_on: job.updated_on,
        created_on: job.created_on,
        company_id: job.company?.id, company_name: job.company?.company_name,
        logo_url: job.company?.logo_url, company_size: job.company?.company_size,
        company_industry: job.company?.company_type, website: job.company?.website,
        about_company: job.company?.about_company,
      }));

      const response = this.transformCursorToJobsResponse(flatRows, total, pageNo, pageSize);
      return { success: true, ...response, status: { code: 200, message: 'Success' } };
      END OLD TypeORM implementation */

    } catch (error) {
      // Re-throw BadRequestException for validation errors
      if (error instanceof BadRequestException) {
        throw error;
      }

      this.logger.error(
        'Error in searchJobs (SP call):',
        error.stack || error,
      );

      return {
        success: false,
        jobs: [],
        pagination: {
          page: params.pageNo || 1,
          pageSize: params.pageSize || 20,
          total: 0,
          totalPages: 0,
        },
        status: {
          code: 503,
          message: 'Service temporarily unavailable. Please try again.',
        },
      };
    }
  }



  /**
   * Get all skills from md.skills table
   * Returns array of {id, skill_name} objects
   */
  async getSkills(): Promise<Array<{ id: number; skill_name: string }>> {
    try {
      const result = await this.dataSource.query(
        `SELECT id, name as skill_name FROM md.skills ORDER BY name ASC`,
      );
      return result;
    } catch (error) {
      this.logger.error('Error fetching skills:', error);
      throw error;
    }
  }

  /**
   * Get all industries from md.industries table
   * Returns array of {id, industry_name} objects
   */
  async getIndustries(): Promise<Array<{ id: number; industry_name: string }>> {
    try {
      const result = await this.dataSource.query(
        `SELECT id, name as industry_name FROM md.industries ORDER BY name ASC`,
      );
      return result;
    } catch (error) {
      this.logger.error('Error fetching industries:', error);
      throw error;
    }
  }

  /**
   * Get all job roles from md.job_roles table
   * Returns array of {id, role_name} objects
   */
  async getJobRoles(industryId?: number): Promise<Array<{ id: number; role_name: string }>> {
    try {
      let query = `SELECT DISTINCT id, name as role_name FROM md.job_roles`;
      const params: any[] = [];

      if (industryId) {
        query = `
          SELECT DISTINCT jr.id, jr.name as role_name 
          FROM md.job_roles jr
          JOIN api.raw_jobs j ON j.job_category_id = jr.id
          WHERE j.industry_id = $1
        `;
        params.push(industryId);
      }

      const result = await this.dataSource.query(`${query} ORDER BY role_name ASC`, params);
      return result;
    } catch (error) {
      this.logger.error('Error fetching job roles:', error);
      throw error;
    }
  }

  /**
   * Get companies, optionally filtered by industry
   */
  async getCompanies(industryId?: number): Promise<Array<{ id: number; company_name: string }>> {
    try {
      let query = `SELECT id, company_name FROM api.companies`;
      const params: any[] = [];

      if (industryId) {
        query += ` WHERE industry_id = $1`;
        params.push(industryId);
      }

      return await this.dataSource.query(`${query} ORDER BY company_name ASC`, params);
    } catch (error) {
      this.logger.error('Error fetching companies:', error);
      throw error;
    }
  }

  /**
   * Get roles available for a specific company
   */
  async getRolesByCompany(companyId: number): Promise<Array<{ id: number; role_name: string }>> {
    try {
      const result = await this.dataSource.query(
        `SELECT DISTINCT jr.id, jr.name as role_name 
         FROM md.job_roles jr
         JOIN api.raw_jobs j ON j.job_category_id = jr.id
         WHERE j.our_company_id = $1
         ORDER BY role_name ASC`,
        [companyId],
      );
      return result;
    } catch (error) {
      this.logger.error('Error fetching roles by company:', error);
      throw error;
    }
  }


}
