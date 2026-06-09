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

  private normalizeCompanyName(name?: string | null): string {
    return String(name || '')
      .trim()
      .toLowerCase();
  }

  private async getCompanyLogoMapByNames(
    names: string[],
  ): Promise<Map<string, string>> {
    const cleaned = Array.from(
      new Set(
        names
          .map((n) => this.normalizeCompanyName(n))
          .filter((n) => n.length > 0),
      ),
    );

    if (cleaned.length === 0) return new Map();

    const rows = await this.dataSource.query(
      `
        SELECT company_name, logo_url
        FROM api.companies
        WHERE company_name IS NOT NULL
          AND logo_url IS NOT NULL
          AND TRIM(logo_url) <> ''
          AND LOWER(company_name) = ANY($1)
      `,
      [cleaned],
    );

    const map = new Map<string, string>();
    for (const row of rows) {
      const key = this.normalizeCompanyName(row.company_name);
      if (key && row.logo_url && !map.has(key)) {
        map.set(key, String(row.logo_url));
      }
    }

    return map;
  }

  private async getCompanyLogoMapByIds(
    ids: number[],
  ): Promise<Map<number, string>> {
    const cleanedIds = Array.from(
      new Set(ids.filter((id) => Number.isFinite(id) && id > 0)),
    );

    if (cleanedIds.length === 0) return new Map();

    const rows = await this.dataSource.query(
      `
        SELECT id, logo_url
        FROM api.companies
        WHERE id = ANY($1)
          AND logo_url IS NOT NULL
          AND TRIM(logo_url) <> ''
      `,
      [cleanedIds],
    );

    const map = new Map<number, string>();
    for (const row of rows) {
      const id = Number(row.id);
      if (id > 0 && row.logo_url && !map.has(id)) {
        map.set(id, String(row.logo_url));
      }
    }

    return map;
  }

  private async enrichMissingLogosInJobs(jobs: any[]): Promise<void> {
    if (!jobs?.length) return;

    const missingLogoCompanyNames: string[] = [];
    const missingLogoCompanyIds: number[] = [];

    for (const job of jobs) {
      const companyName =
        job?.company?.companyName ||
        job?.company?.company_name ||
        job?.company_name ||
        '';
      const companyId = Number(job?.company?.id || job?.company_id || 0);
      const currentLogo =
        job?.company?.logoUrl ||
        job?.company?.logo_url ||
        job?.companyLogoUrl ||
        job?.company_logo_url ||
        '';

      if (companyName && !currentLogo) {
        missingLogoCompanyNames.push(companyName);
      }
      if (companyId > 0 && !currentLogo) {
        missingLogoCompanyIds.push(companyId);
      }
    }

    if (
      missingLogoCompanyNames.length === 0 &&
      missingLogoCompanyIds.length === 0
    )
      return;

    const logoMapById = await this.getCompanyLogoMapByIds(
      missingLogoCompanyIds,
    );
    const logoMap = await this.getCompanyLogoMapByNames(
      missingLogoCompanyNames,
    );
    if (logoMapById.size === 0 && logoMap.size === 0) return;

    for (const job of jobs) {
      const companyName =
        job?.company?.companyName ||
        job?.company?.company_name ||
        job?.company_name ||
        '';
      const companyId = Number(job?.company?.id || job?.company_id || 0);
      const key = this.normalizeCompanyName(companyName);
      const fallbackLogo =
        (companyId > 0 ? logoMapById.get(companyId) : undefined) ||
        (key ? logoMap.get(key) : undefined);
      if (!fallbackLogo) continue;

      if (!job.company) job.company = {};
      if (!job.company.logoUrl) job.company.logoUrl = fallbackLogo;
      if (!job.company.logo_url) job.company.logo_url = fallbackLogo;
      if (!job.companyLogoUrl) job.companyLogoUrl = fallbackLogo;
      if (!job.company_logo_url) job.company_logo_url = fallbackLogo;
    }
  }

  /**
   * Enrich job search results with optimizedResumeId and coverLetterId
   * by looking up the user's tracked jobs (cp.jobs) and their linked resumes/cover letters.
   */
  private async enrichJobsWithArtifactIds(
    jobs: any[],
    userId: number,
  ): Promise<void> {
    try {
      // Collect all api_job_ids from the search results
      const apiJobIds = jobs
        .map((j) => j.apiJobId)
        .filter((id): id is string => !!id);

      if (apiJobIds.length === 0) return;

      // Single query: get tracked job IDs + latest resume ID + latest cover letter ID
      // for each api_job_id belonging to this user
      const rows = await this.dataSource.query(
        `
        SELECT
          tj.api_job_id,
          tj.id AS tracked_job_id,
          (
            SELECT r.id FROM cp.resumes r
            WHERE r.job_id = tj.id AND r.is_version = false AND r.is_manual = false
            ORDER BY r.updated_on DESC LIMIT 1
          ) AS optimized_resume_id,
          (
            SELECT cl.id FROM cp.cover_letters cl
            WHERE cl.job_id = tj.id AND cl.status IN ('draft','saved','completed','downloaded')
            ORDER BY cl.updated_on DESC LIMIT 1
          ) AS cover_letter_id
        FROM cp.jobs tj
        WHERE tj.user_id = $1
          AND tj.api_job_id = ANY($2)
      `,
        [userId, apiJobIds],
      );

      if (!rows?.length) return;

      // Build lookup map: api_job_id → { optimizedResumeId, coverLetterId }
      const artifactMap = new Map<
        string,
        { optimizedResumeId: number | null; coverLetterId: number | null }
      >();
      for (const row of rows) {
        if (row.api_job_id && !artifactMap.has(row.api_job_id)) {
          artifactMap.set(row.api_job_id, {
            optimizedResumeId: row.optimized_resume_id
              ? Number(row.optimized_resume_id)
              : null,
            coverLetterId: row.cover_letter_id
              ? Number(row.cover_letter_id)
              : null,
          });
        }
      }

      // Attach to jobs
      for (const job of jobs) {
        const artifacts = job.apiJobId
          ? artifactMap.get(job.apiJobId)
          : undefined;
        job.optimizedResumeId = artifacts?.optimizedResumeId || null;
        job.coverLetterId = artifacts?.coverLetterId || null;
      }
    } catch (error) {
      this.logger.warn(
        'Failed to enrich jobs with artifact IDs:',
        error.message,
      );
      // Non-critical — don't break the search results
    }
  }

  constructor(
    @InjectRepository(Company)
    private companyRepository: Repository<Company>,
    @InjectRepository(RawJob)
    private jobRepository: Repository<RawJob>,
    private apifyService: ApifyService,
    private transformerService: JobTransformerService,
    private dataSource: DataSource,
  ) {}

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
      if (queryRunner.isTransactionActive) {
        await queryRunner.rollbackTransaction();
      }
      throw error;
    } finally {
      if (!queryRunner.isReleased) {
        await queryRunner.release();
      }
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

    this.logger.log(
      `Found ${jobs.length} raw jobs for company ID: ${companyId}`,
    );

    // Deduplicate based on title and location
    const uniqueJobsResult: RawJob[] = [];
    const seen = new Set<string>();

    for (const job of jobs) {
      // Create a unique key for the job
      const location = [job.city, job.state, job.country]
        .filter(Boolean)
        .join(', ');
      const key = `${job.job_title?.toLowerCase().trim()}|${location?.toLowerCase().trim()}`;

      if (!seen.has(key)) {
        seen.add(key);
        uniqueJobsResult.push(job);
      }

      if (uniqueJobsResult.length >= limit) break;
    }

    this.logger.log(
      `Returning ${uniqueJobsResult.length} unique jobs after deduplication`,
    );

    // Transform to frontend EntityCard format
    return uniqueJobsResult.map((job) => ({
      id: job.id,
      role: job.job_title,
      job_title: job.job_title,
      job_link: job.job_link,
      company: job.company?.company_name || 'Unknown Company',
      logo: job.company?.logo_url || '',
      location:
        [job.city, job.state, job.country].filter(Boolean).join(', ') ||
        'Remote',
      type: job.job_work_mode || 'Full Time',
      salary:
        job.salary_min && job.salary_max
          ? `$${job.salary_min.toLocaleString()} - $${job.salary_max.toLocaleString()}`
          : 'Salary not specified',
      experience: job.experience_years
        ? `${job.experience_years} Yrs Exp`
        : 'Exp. not specified',
      job_description: job.job_description,
      posted: new Date(job.created_on).toLocaleDateString(),
      tags: job.skills || [],
      featured: false, // Default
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
   * Get optimizedResumeId and coverLetterId for a job by api_job_id and user
   */
  async getJobArtifactsByApiJobId(
    userId: number,
    apiJobId: string,
  ): Promise<{
    optimizedResumeId: number | null;
    coverLetterId: number | null;
  }> {
    try {
      const row = await this.dataSource.query(
        `
        SELECT
          (
            SELECT r.id FROM cp.resumes r
            JOIN cp.jobs tj ON r.job_id = tj.id
            WHERE tj.user_id = $1 AND tj.api_job_id = $2
              AND r.is_version = false AND r.is_manual = false
            ORDER BY r.updated_on DESC LIMIT 1
          ) AS optimized_resume_id,
          (
            SELECT cl.id FROM cp.cover_letters cl
            JOIN cp.jobs tj ON cl.job_id = tj.id
            WHERE tj.user_id = $1 AND tj.api_job_id = $2
              AND cl.status IN ('draft','saved','completed','downloaded')
            ORDER BY cl.updated_on DESC LIMIT 1
          ) AS cover_letter_id
      `,
        [userId, apiJobId],
      );

      return {
        optimizedResumeId: row?.[0]?.optimized_resume_id
          ? Number(row[0].optimized_resume_id)
          : null,
        coverLetterId: row?.[0]?.cover_letter_id
          ? Number(row[0].cover_letter_id)
          : null,
      };
    } catch (error) {
      this.logger.warn('Failed to get job artifacts:', error.message);
      return { optimizedResumeId: null, coverLetterId: null };
    }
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

      if (
        job &&
        (!job.company?.logo_url ||
          String(job.company.logo_url).trim() === '') &&
        job.our_company_id
      ) {
        try {
          const logoRow = await this.dataSource.query(
            `SELECT logo_url FROM api.companies WHERE id = $1 LIMIT 1`,
            [job.our_company_id],
          );
          const logo = logoRow?.[0]?.logo_url;
          if (logo) {
            if (!job.company) {
              (job as any).company = { logo_url: logo };
            } else {
              job.company.logo_url = logo;
            }
          }
        } catch {
          // Ignore fallback failures and return job as-is
        }
      }

      if (job) {
        const wrapped = [
          {
            company_name: job.company?.company_name,
            company: {
              companyName: job.company?.company_name,
              logoUrl: job.company?.logo_url,
              logo_url: job.company?.logo_url,
            },
          },
        ];
        await this.enrichMissingLogosInJobs(wrapped);
        const enrichedLogo =
          wrapped[0]?.company?.logoUrl || wrapped[0]?.company?.logo_url;
        if (enrichedLogo && job.company && !job.company.logo_url) {
          job.company.logo_url = enrichedLogo;
        }
      }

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
      classifications?: string[];
      salaryMin?: number;
      salaryMax?: number;
      workAuth?: string[];
      skills?: string[];
      industries?: number[];
      companies?: number[];
      experienceMin?: number;
      experienceMax?: number;
      companySizeMin?: number;
      companySizeMax?: number;
      jobRoles?: number[];
      jobLevels?: string[];
      postedWithinDays?: number;
      p_hours?: number;
      investmentStage?: string[];
      employmentType?: string[];
      responsive?: boolean;
      jobCategory?: number[];
    },
    userId: number,
  ): Promise<{
    rows: any[];
    totalCount: number;
    statusId: number;
    statusRemarks: string;
  }> {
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
        p_classifications    => $13,
        p_salary_min         => $14,
        p_salary_max         => $15,
        p_work_auth          => $16,
        p_skills             => $17,
        p_industries         => $18,
        p_experience_min     => $19,
        p_experience_max     => $20,
        p_company_size_min   => $21,
        p_company_size_max   => $22,
        p_job_roles          => $23,
        p_job_levels         => $24,
        p_companies          => $25,
        p_posted_within_days => $26,
        p_investment_stage   => $27,
        p_job_mode           => $28,
        p_responsive         => $29,
        p_job_category       => $30,
        p_hours              => $31,
        p_result_io          => $32
      );
    `;

    const fetchQuery = `FETCH ALL FROM p_result_io;`;

    const callValues = [
      0, // $1  - p_total_count_op (OUT)
      null, // $2  - p_status_id_op (OUT)
      null, // $3  - p_status_remarks_op (OUT)
      userId, // $4  - p_user_id
      0, // $5  - p_client_id
      params.searchString || '', // $6  - p_search_string
      params.sortColumn || 'post_date', // $7  - p_sort_column
      params.sortOrder || 'DESC', // $8  - p_sort_order
      params.pageNo ?? 1, // $9  - p_page_no
      params.pageSize ?? 20, // $10 - p_page_size
      params.jobMode ?? null, // $11 - p_work_modes
      params.locations ?? null, // $12 - p_locations
      params.classifications ?? null, // $13 - p_classifications
      params.salaryMin ?? null, // $14 - p_salary_min
      params.salaryMax ?? null, // $15 - p_salary_max
      params.workAuth ?? null, // $16 - p_work_auth
      params.skills ?? null, // $17 - p_skills (text[])
      params.industries ?? null, // $18 - p_industries
      params.experienceMin ?? null, // $19 - p_experience_min
      params.experienceMax ?? null, // $20 - p_experience_max
      params.companySizeMin ?? null, // $21 - p_company_size_min
      params.companySizeMax ?? null, // $22 - p_company_size_max
      params.jobRoles ?? null, // $23 - p_job_roles
      params.jobLevels ?? null, // $24 - p_job_levels
      params.companies ?? null, // $25 - p_companies
      params.postedWithinDays ?? null, // $26 - p_posted_within_days
      params.investmentStage ?? null, // $27 - p_investment_stage
      params.employmentType ?? null, // $28 - p_job_mode (text[])
      params.responsive ?? null, // $29 - p_responsive (boolean)
      params.jobCategory ?? null, // $30 - p_job_category
      params.p_hours ?? null, // $31 - p_hours
      'p_result_io', // $32 - p_result_io (refcursor)
    ];

    const MAX_RETRIES = 3;
    const isTransientError = (err: any): boolean => {
      const msg = String(err?.message || '').toLowerCase();
      const code = err?.code || '';
      return (
        code === 'ECONNREFUSED' ||
        code === 'ECONNRESET' ||
        code === 'ETIMEDOUT' ||
        code === 'EPIPE' ||
        msg.includes('connection terminated') ||
        msg.includes('connection refused') ||
        msg.includes('connection reset') ||
        msg.includes('could not connect') ||
        msg.includes('timeout') ||
        msg.includes('the server closed the connection') ||
        msg.includes('connection is not allowed') ||
        msg.includes('too many clients') ||
        msg.includes('remaining connection slots') ||
        msg.includes('ssl connection has been closed') ||
        msg.includes('client has encountered a connection error')
      );
    };

    for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
      try {
        this.logger.log(
          `Calling api.get_jobs stored procedure for user ${userId}${attempt > 1 ? ` (retry ${attempt}/${MAX_RETRIES})` : ''}`,
        );
        if (attempt === 1) {
          this.logger.log(
            `[DEBUG] postedWithinDays filter: ${params.postedWithinDays ?? 'NULL'}`,
          );
        }

        const queryRunner = this.dataSource.createQueryRunner();

        try {
          const t0 = Date.now();
          await queryRunner.connect();
          await queryRunner.startTransaction();
          this.logger.log(`[PERF] DB connect + begin txn: ${Date.now() - t0}ms`);

          // CRITICAL: Set statement_timeout INSIDE the transaction.
          // Railway's PgBouncer ignores pool-level SET commands because it can
          // assign different server connections across sessions. SET LOCAL only
          // applies to the current transaction, which PgBouncer respects because
          // it pins the server connection for the transaction duration.
          // Without this, PgBouncer's default ~15s timeout kills the SP query.
          await queryRunner.query(`SET LOCAL statement_timeout = '120000'`);
          await queryRunner.query(`SET LOCAL lock_timeout = '30000'`);

          // Execute CALL statement within transaction
          const t1 = Date.now();
          const callResult = await queryRunner.query(callQuery, callValues);
          this.logger.log(`[PERF] SP CALL took: ${Date.now() - t1}ms`);

          // Execute FETCH statement within the same transaction
          const t2 = Date.now();
          const result = await queryRunner.query(fetchQuery);
          this.logger.log(`[PERF] FETCH ALL took: ${Date.now() - t2}ms, rows: ${result?.length ?? 0}`);

          // Commit the transaction
          await queryRunner.commitTransaction();

          // Get total count from OUT parameter (p_total_count_op)
          // Note: For Postgres CALL with OUT params, TypeORM returns an array where the first element contains the OUT params
          const totalCountFromProcedure =
            parseInt(callResult[0]?.p_total_count_op) || result?.length || 0;

          this.logger.log(
            `Stored procedure returned ${result?.length || 0} rows, Total count: ${totalCountFromProcedure}`,
          );

          return {
            rows: result,
            totalCount: totalCountFromProcedure,
            statusId: 0,
            statusRemarks: 'Success',
          };
        } catch (procedureError) {
          if (queryRunner.isTransactionActive) {
            await queryRunner.rollbackTransaction();
          }
          throw procedureError;
        } finally {
          if (!queryRunner.isReleased) {
            await queryRunner.release();
          }
        }
      } catch (error) {
        if (isTransientError(error) && attempt < MAX_RETRIES) {
          const delayMs = Math.min(1000 * Math.pow(2, attempt - 1), 4000);
          this.logger.warn(
            `Transient DB error on attempt ${attempt}/${MAX_RETRIES}: ${error.message}. Retrying in ${delayMs}ms...`,
          );
          await new Promise((resolve) => setTimeout(resolve, delayMs));
          continue;
        }

        this.logger.error(
          'Error calling api.get_jobs stored procedure:',
          error.stack || error.message || error,
        );
        throw error;
      }
    }

    // Should never reach here, but TypeScript needs a return
    throw new Error('Exhausted all retry attempts for api.get_jobs');
  }

  /**
   * Fetch a map of industry id → industry name from md.industries
   */
  private async getIndustryMap(): Promise<Map<number, string>> {
    const rows = await this.dataSource.query(
      `SELECT id, name FROM md.industries`,
    );
    const map = new Map<number, string>();
    for (const r of rows) map.set(Number(r.id), r.name);
    return map;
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
    industryMap?: Map<number, string>,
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
    if (cursorRows && cursorRows.length > 0) {
      this.logger.log(`[DEBUG] Row keys: ${Object.keys(cursorRows[0]).join(', ')}`);
      this.logger.log(`[DEBUG] Row tags value: ${cursorRows[0].tags}, Row tag value: ${cursorRows[0].tag}`);
    }
    const jobs = cursorRows.map((row) => {
      const resolvedLogoUrl =
        row.logo_url ||
        row.logoUrl ||
        row.company_logo_url ||
        row.companyLogoUrl ||
        row.company_logo ||
        null;

      return {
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

        is_h1b_sponsored: row.is_h1b_sponsored,
        is_sponsored: row.is_sponsored,
        is_opt_cpt: row.is_opt_cpt,
        is_tn_visa: row.is_tn_visa,
        is_e3_visa: row.is_e3_visa,
        is_j1_visa: row.is_j1_visa,
        is_green_card: row.is_green_card,

        // Role and industry from stored procedure
        role: row.role,
        industry: (() => {
          const raw = row.industry ?? row.industry_id ?? '';
          if (industryMap && raw !== '') {
            const asNum = Number(raw);
            if (!isNaN(asNum) && industryMap.has(asNum))
              return industryMap.get(asNum)!;
          }
          return String(raw);
        })(),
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
        matchScore: row.match_score
          ? parseFloat(String(row.match_score).replace('%', ''))
          : null,
        matchBand: row.match_band,

        // Status and timestamps
        status: row.status,
        featured: row.featured,
        updatedOn: row.updated_on,
        createdOn: row.created_on,
        tag: row.tags || row.tag || null,
        companyLogoUrl: resolvedLogoUrl,
        company_logo_url: resolvedLogoUrl,

        // Nested company object
        company: {
          id: row.company_id,
          companyName: row.company_name,
          logoUrl: resolvedLogoUrl,
          logo_url: resolvedLogoUrl,
          companySize: row.company_size?.toString() || '',
          companyIndustry: row.company_industry,
          website: row.website,
          description: row.about_company || '',
        },
      };
    });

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
      classifications?: string[];
      salaryMin?: number;
      salaryMax?: number;
      workAuth?: string[];
      skills?: string[];
      industries?: number[];
      companies?: number[];
      experienceMin?: number;
      experienceMax?: number;
      companySizeMin?: number;
      companySizeMax?: number;
      jobRoles?: number[];
      jobLevels?: string[];
      postedWithinDays?: number;
      p_hours?: number;
      investmentStage?: string[];
      employmentType?: string[];
      responsive?: boolean;
      jobCategory?: number[];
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
    // Validate sort column if provided (throws BadRequestException for invalid values)
    if (params.sortColumn) {
      this.validateSortColumn(params.sortColumn);
    }

    try {
      const totalStart = Date.now();
      this.logger.log(
        `🔍 searchJobs called via SP for user ${userId}, industries: ${params.industries?.join(',') || 'none'}`,
      );

      const pageNo = params.pageNo || 1;
      const pageSize = params.pageSize || 20;

      // ─── NEW: Call api.get_jobs stored procedure ───────────────────────────
      const spResult = await this.callGetJobsProcedure(params, userId);
      this.logger.log(`[PERF] Total SP call: ${Date.now() - totalStart}ms`);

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

      const tEnrich = Date.now();
      await this.enrichMissingLogosInJobs(response.jobs);
      this.logger.log(`[PERF] enrichMissingLogos: ${Date.now() - tEnrich}ms`);

      // Enrich jobs with optimizedResumeId and coverLetterId for the authenticated user
      if (userId && response.jobs.length > 0) {
        const tArtifact = Date.now();
        await this.enrichJobsWithArtifactIds(response.jobs, userId);
        this.logger.log(`[PERF] enrichArtifactIds: ${Date.now() - tArtifact}ms`);
      }

      this.logger.log(`[PERF] ✅ Total searchJobs: ${Date.now() - totalStart}ms (${spResult.rows.length} rows)`);

      return {
        success: true,
        ...response,
        status: { code: 200, message: 'Success' },
      };
      // ─── END: Stored procedure call ────────────────────────────────────────
    } catch (error) {
      // Re-throw BadRequestException for validation errors
      if (error instanceof BadRequestException) {
        throw error;
      }

      this.logger.error('Error in searchJobs (SP call):', error.stack || error);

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
  async getJobRoles(
    industryId?: number,
  ): Promise<Array<{ id: number; role_name: string }>> {
    try {
      const result = await this.dataSource.query(
        `SELECT id, name as role_name FROM md.job_roles ORDER BY name ASC`,
      );
      return result;
    } catch (error) {
      this.logger.error('Error fetching job roles:', error);
      throw error;
    }
  }

  /**
   * Validate sort column against allowed list to prevent SQL injection
   * Throws BadRequestException if sort column is invalid
   */
  validateSortColumn(sortColumn: string): string {
    const ALLOWED_SORT_COLUMNS = [
      'post_date',
      'salary_max',
      'experience_years',
      'job_title',
    ];
    if (!ALLOWED_SORT_COLUMNS.includes(sortColumn)) {
      throw new BadRequestException(
        `Invalid sort column: ${sortColumn}. Allowed columns are: ${ALLOWED_SORT_COLUMNS.join(', ')}`,
      );
    }
    return sortColumn;
  }

  /**
   * Applies filter logic to query builder with OR within categories and AND across categories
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
    },
  ): void {
    if (params.jobMode?.length) {
      qb.andWhere('job.job_work_mode IN (:...jobModes)', {
        jobModes: params.jobMode,
      });
    }
    if (params.locations?.length) {
      const locConditions = params.locations
        .map((_, i) => `(job.city ILIKE :loc${i} OR job.state ILIKE :loc${i})`)
        .join(' OR ');
      const locParams: Record<string, string> = {};
      params.locations.forEach((loc, i) => {
        locParams[`loc${i}`] = `%${loc}%`;
      });
      qb.andWhere(`(${locConditions})`, locParams);
    }
    if (params.workAuth?.length) {
      qb.andWhere('job.work_authorization IN (:...workAuth)', {
        workAuth: params.workAuth,
      });
    }
    if (params.skills?.length) {
      qb.andWhere('job.skills && :skills', {
        skills: params.skills.map(String),
      });
    }
    if (params.industries?.length) {
      qb.andWhere(
        '(job.industry_id IN (:...industries) OR company.industry_id IN (:...industries))',
        { industries: params.industries },
      );
    }
    if (params.companies?.length) {
      qb.andWhere('job.our_company_id IN (:...companies)', {
        companies: params.companies,
      });
    }
    if (params.jobRoles?.length) {
      qb.andWhere('job.role IN (:...jobRoles)', {
        jobRoles: params.jobRoles.map(String),
      });
    }
    if (params.jobLevels?.length) {
      qb.andWhere('job.job_level IN (:...jobLevels)', {
        jobLevels: params.jobLevels,
      });
    }
    if (params.investmentStage?.length) {
      qb.andWhere('company.company_type IN (:...investmentStage)', {
        investmentStage: params.investmentStage,
      });
    }
    if (params.salaryMin != null) {
      qb.andWhere('job.salary_max >= :salaryMin', {
        salaryMin: params.salaryMin,
      });
    }
    if (params.salaryMax != null) {
      qb.andWhere('job.salary_min <= :salaryMax', {
        salaryMax: params.salaryMax,
      });
    }
    if (params.experienceMin != null) {
      qb.andWhere('job.experience_years >= :expMin', {
        expMin: params.experienceMin,
      });
    }
    if (params.experienceMax != null) {
      qb.andWhere('job.experience_years <= :expMax', {
        expMax: params.experienceMax,
      });
    }
    if (params.companySizeMin != null) {
      qb.andWhere('company.company_size >= :sizeMin', {
        sizeMin: params.companySizeMin,
      });
    }
    if (params.companySizeMax != null) {
      qb.andWhere('company.company_size <= :sizeMax', {
        sizeMax: params.companySizeMax,
      });
    }
    if (params.postedWithinDays != null) {
      const cutoffDate = new Date();
      cutoffDate.setDate(cutoffDate.getDate() - params.postedWithinDays);
      qb.andWhere('job.post_date >= :cutoffDate', { cutoffDate });
    }
    if (params.searchString?.trim()) {
      qb.andWhere(
        '(job.job_title ILIKE :search OR job.job_description ILIKE :search)',
        { search: `%${params.searchString.trim()}%` },
      );
    }
  }
}
