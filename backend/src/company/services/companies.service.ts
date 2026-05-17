import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource } from 'typeorm';
import axios from 'axios';
import { Company } from '../../schedulingjobs/jobs/entities/company.entity';
import { RawJob } from '../../schedulingjobs/jobs/entities/raw-job.entity';
import { CompanyReview } from '../../schedulingjobs/jobs/entities/company-review.entity';
import { CreateReviewDto } from '../../schedulingjobs/jobs/dto/create-review.dto';
import { BenefitsSubmission } from '../entities/benefits-submission.entity';
import { CreateBenefitsSubmissionDto } from '../dto/create-benefits-submission.dto';
import { CompanySalary } from '../entities/company-salary.entity';
import { CreateCompanySalaryDto } from '../dto/create-company-salary.dto';

export interface CompanyResponse {
  id: number;
  company_name: string;
  logo_url: string;
  industry: string;
  company_type: string;
  about_company: string;
  website: string;
  career_page: string;
  company_size: number;
  featured: boolean;
  job_count?: number;
  created_on: Date;
  job_categories?: { name: string; count: number }[];
  image_urls?: string[];
}

@Injectable()
export class CompaniesService {
  private readonly logger = new Logger(CompaniesService.name);

  async fetchLogoBinary(
    url: string,
  ): Promise<{ buffer: Buffer; contentType: string }> {
    const parsed = new URL(url);
    if (!['http:', 'https:'].includes(parsed.protocol)) {
      throw new Error('Invalid logo URL protocol');
    }

    const response = await axios.get<ArrayBuffer>(url, {
      responseType: 'arraybuffer',
      timeout: 10000,
      // Some providers (e.g. LinkedIn CDN) can be strict without browser-like headers.
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
        Referer: 'https://www.linkedin.com/',
        Accept: 'image/avif,image/webp,image/apng,image/*,*/*;q=0.8',
      },
      validateStatus: (status) => status >= 200 && status < 400,
    });

    const contentType = String(response.headers['content-type'] || 'image/png');
    return {
      buffer: Buffer.from(response.data),
      contentType,
    };
  }

  constructor(
    @InjectRepository(Company)
    private companyRepository: Repository<Company>,
    @InjectRepository(CompanyReview)
    private reviewsRepository: Repository<CompanyReview>,
    @InjectRepository(BenefitsSubmission)
    private benefitsRepository: Repository<BenefitsSubmission>,
    @InjectRepository(CompanySalary)
    private salariesRepository: Repository<CompanySalary>,
    private dataSource: DataSource,
  ) {}

  /**
   * Search job roles from md.job_roles by name (ILIKE)
   */
  async searchJobRoles(
    query: string,
    limit = 10,
  ): Promise<{ id: number; name: string }[]> {
    if (!query || query.trim().length === 0) return [];
    const results = await this.dataSource.query(
      `SELECT id, name FROM md.job_roles WHERE name ILIKE $1 ORDER BY name LIMIT $2`,
      [`%${query.trim()}%`, limit],
    );
    return results;
  }

  async createReview(
    createReviewDto: CreateReviewDto,
    userId: number,
  ): Promise<CompanyReview> {
    const employmentTypeMap: Record<string, number> = {
      'Full-Time': 1,
      'Part-Time': 2,
      Contract: 3,
      Internship: 4,
    };

    // Handle employment_type mapping if it's a string
    let employmentType: any = createReviewDto.employment_type;
    if (typeof employmentType === 'string') {
      employmentType = employmentTypeMap[employmentType] || null;
    }

    const existingReview = await this.reviewsRepository.findOne({
      where: { user_id: userId, company_id: createReviewDto.company_id },
    });

    if (existingReview) {
      const updatedReview = this.reviewsRepository.merge(existingReview, {
        ...createReviewDto,
        employment_type: employmentType,
        status: 'published',
      } as any);

      const savedReview = await this.reviewsRepository.save(updatedReview);
      return Array.isArray(savedReview) ? savedReview[0] : savedReview;
    }

    const review = this.reviewsRepository.create({
      ...createReviewDto,
      employment_type: employmentType,
      user_id: userId,
      status: 'published',
    } as any);

    const savedReview = await this.reviewsRepository.save(review);
    return Array.isArray(savedReview) ? savedReview[0] : savedReview;
  }

  async getReviews(companyId: number): Promise<any[]> {
    const reviews = await this.reviewsRepository.find({
      where: { company_id: companyId, status: 'published' },
      relations: ['user'],
      order: { created_on: 'DESC' },
    });

    return reviews.map((review) => {
      const { user, ...reviewData } = review;
      return {
        ...reviewData,
        user: review.is_anonymous
          ? null
          : {
              first_name: user?.first_name,
              last_name: user?.last_name,
              avatar: user?.avatar,
            },
      };
    });
  }

  /**
   * Helper: call api.get_companies_listing SP inside a transaction
   * (CALL + FETCH must share the same connection/transaction for the cursor to be visible)
   */
  private async callCompaniesListingSP(params: {
    userId?: number | null;
    page?: number;
    pageSize?: number;
    search?: string;
    industry?: string;
    featured?: boolean | null;
    sortColumn?: string;
    sortOrder?: string;
    location?: string;
    jobTitle?: string;
    jobDomains?: string;
  }): Promise<{ rows: any[]; total: number }> {
    const {
      userId = 0,
      page = 1,
      pageSize = 12,
      search = '',
      industry = '',
      featured = null,
      sortColumn = 'created_on',
      sortOrder = 'DESC',
    } = params;

    const effectiveUserId = userId ?? 0;

    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      await queryRunner.query(
        `CALL api.get_companies_listing(
            p_total_count_op    => NULL,
            p_status_id_op      => NULL,
            p_status_remarks_op => NULL,
            p_user_id           => $1::bigint,
            p_page_no           => $2::int,
            p_page_size         => $3::int,
            p_search            => $4::text,
            p_industry          => $5::text,
            p_featured          => $6::boolean,
            p_sort_column       => $7::text,
            p_sort_order        => $8::text,
            p_result_io         => 'cur_companies'
          )`,
        [
          effectiveUserId,
          page,
          pageSize,
          search,
          industry,
          featured,
          sortColumn,
          sortOrder,
        ],
      );

      const rows = await queryRunner.query(`FETCH ALL FROM "cur_companies"`);
      await queryRunner.commitTransaction();

      // Get total count using same filter logic as the SP
      const countResult = await this.dataSource.query(
        `SELECT COUNT(*)::int AS total
           FROM api.companies c
           WHERE (COALESCE($1, '') = '' OR c.company_name ILIKE '%' || $1 || '%' OR c.about_company ILIKE '%' || $1 || '%' OR c.company_type ILIKE '%' || $1 || '%')
             AND (COALESCE($2, '') = '' OR c.industry_id::text ILIKE '%' || $2 || '%')
             AND ($3::boolean IS NULL OR c.featured = $3::boolean)`,
        [search || null, industry || null, featured],
      );
      const total = countResult[0]?.total ?? rows.length;

      return { rows, total };
    } catch (error) {
      await queryRunner.rollbackTransaction();
      this.logger.error('SP call failed:', error.message);
      throw error;
    } finally {
      await queryRunner.release();
    }
  }

  /**
   * Fetch a map of industry id → industry name from md.industries
   */
  private async getIndustryMap(): Promise<Map<number, string>> {
    const rows = await this.dataSource.query(
      `SELECT id, name FROM md.industries`,
    );
    const map = new Map<number, string>();
    for (const r of rows) {
      map.set(Number(r.id), r.name);
    }
    return map;
  }

  /**
   * Map a raw SP row to CompanyResponse shape.
   * Resolves industry_id → industry name using the provided lookup map.
   */
  private mapSpRowToCompanyResponse(
    row: any,
    industryMap?: Map<number, string>,
  ): CompanyResponse {
    // SP may return industry as a numeric id or already as a name string
    // Fallback direct query returns industry_id; SP may return industry or industry_id
    let industryName: string = row.industry ?? row.industry_id ?? '';
    if (industryMap && industryName) {
      const asNumber = Number(industryName);
      if (!isNaN(asNumber) && industryMap.has(asNumber)) {
        industryName = industryMap.get(asNumber)!;
      }
    }

    return {
      id: row.id ?? row.company_id,
      company_name: row.company_name,
      logo_url: row.logo_url,
      industry: industryName,
      company_type: row.company_type,
      about_company: row.about_company,
      website: row.website,
      career_page: row.career_page,
      company_size: row.company_size,
      featured: row.featured,
      job_count: parseInt(row.job_count ?? row.jobs_count ?? 0, 10),
      created_on: row.created_on,
      image_urls: row.image_urls || [],
    };
  }

  /**
   * Get all companies with pagination, filters, and sorting — via SP
   */
  async getAllCompanies(
    page: number = 1,
    limit: number = 12,
    search?: string,
    industry?: string,
    featured?: boolean,
    sortBy: 'name' | 'recent' | 'hiring' = 'recent',
    userId?: number,
    location?: string,
    jobTitle?: string,
    jobDomains?: string[],
  ): Promise<{
    data: CompanyResponse[];
    total: number;
    page: number;
    limit: number;
    pages: number;
  }> {
    try {
      const sortColumnMap: Record<string, string> = {
        name: 'company_name',
        recent: 'created_on',
        hiring: 'company_size',
      };
      const sortOrderMap: Record<string, string> = {
        name: 'ASC',
        recent: 'DESC',
        hiring: 'DESC',
      };

      // If jobTitle/location/jobDomains filters are active, bypass SP and query directly
      // because the SP doesn't support these filters natively
      const hasJobFilter = !!(jobTitle || location || jobDomains?.length);

      if (hasJobFilter) {
        const conditions: string[] = [
          'r.status IS TRUE',
          'r.our_company_id IS NOT NULL',
        ];
        const params: any[] = [];

        if (jobTitle) {
          params.push(`%${jobTitle}%`);
          conditions.push(`r.job_title ILIKE $${params.length}`);
        }
        if (location) {
          params.push(`%${location}%`);
          conditions.push(
            `(r.city ILIKE $${params.length} OR r.country ILIKE $${params.length})`,
          );
        }
        if (jobDomains?.length) {
          params.push(jobDomains);
          conditions.push(`r.job_domain = ANY($${params.length})`);
        }
        // Also apply company-level filters
        if (search) {
          params.push(`%${search}%`);
          conditions.push(
            `(c.company_name ILIKE $${params.length} OR c.about_company ILIKE $${params.length})`,
          );
        }
        if (industry) {
          params.push(`%${industry}%`);
          conditions.push(`c.industry_id::text ILIKE $${params.length}`);
        }
        if (featured !== undefined && featured !== null) {
          params.push(featured);
          conditions.push(`c.featured = $${params.length}`);
        }

        const whereClause = `WHERE ${conditions.join(' AND ')}`;
        const offset = (page - 1) * limit;

        const countResult = await this.dataSource.query(
          `SELECT COUNT(DISTINCT c.id)::int AS total
           FROM api.companies c
           JOIN api.raw_jobs r ON r.our_company_id = c.id
           ${whereClause}`,
          params,
        );
        const total = countResult[0]?.total ?? 0;

        const sortCol = sortColumnMap[sortBy] ?? 'created_on';
        const sortDir = sortOrderMap[sortBy] ?? 'DESC';

        const rows = await this.dataSource.query(
          `SELECT c.id, c.company_name, c.logo_url, c.industry_id::text AS industry,
                  c.company_type, c.about_company, c.website, c.career_page,
                  c.company_size, c.featured, c.created_on,
                  COUNT(r.id)::bigint AS job_count
           FROM api.companies c
           JOIN api.raw_jobs r ON r.our_company_id = c.id
           ${whereClause}
           GROUP BY c.id, c.company_name, c.logo_url, c.industry_id, c.company_type,
                    c.about_company, c.website, c.career_page, c.company_size, c.featured, c.created_on
           ORDER BY c.${sortCol} ${sortDir}
           LIMIT ${limit} OFFSET ${offset}`,
          params,
        );

        const industryMap = await this.getIndustryMap();
        const data = rows.map((r: any) =>
          this.mapSpRowToCompanyResponse(r, industryMap),
        );
        const pages = Math.ceil(total / limit);
        return { data, total, page, limit, pages };
      }

      // No job filters — use SP
      const { rows, total } = await this.callCompaniesListingSP({
        userId: userId ?? null,
        page,
        pageSize: limit,
        search: search ?? '',
        industry: industry ?? '',
        featured: featured ?? null,
        sortColumn: sortColumnMap[sortBy] ?? 'created_on',
        sortOrder: sortOrderMap[sortBy] ?? 'DESC',
      });

      const industryMap = await this.getIndustryMap();
      const data = rows.map((r) =>
        this.mapSpRowToCompanyResponse(r, industryMap),
      );
      const pages = Math.ceil(total / limit);
      return { data, total, page, limit, pages };
    } catch (error) {
      this.logger.error('Error fetching all companies via SP:', error);
      throw error;
    }
  }

  /**
   * Get featured companies — via SP (featured = true)
   */
  async getFeaturedCompanies(
    limit: number = 6,
    userId?: number,
  ): Promise<CompanyResponse[]> {
    try {
      const { rows } = await this.callCompaniesListingSP({
        userId: userId ?? null,
        page: 1,
        pageSize: limit,
        search: '',
        industry: '',
        featured: true,
        sortColumn: 'created_on',
        sortOrder: 'DESC',
      });

      const industryMap = await this.getIndustryMap();
      const companies = rows.map((r) =>
        this.mapSpRowToCompanyResponse(r, industryMap),
      );
      return companies;
    } catch (error) {
      this.logger.error('Error fetching featured companies via SP:', error);
      throw error;
    }
  }

  /**
   * Get companies by industry — via SP
   */
  async getCompaniesByIndustry(
    industry: string,
    page: number = 1,
    limit: number = 12,
    userId?: number,
  ): Promise<{
    data: CompanyResponse[];
    total: number;
    industry: string;
  }> {
    try {
      const { rows, total } = await this.callCompaniesListingSP({
        userId: userId ?? null,
        page,
        pageSize: limit,
        search: '',
        industry,
        featured: null,
        sortColumn: 'company_name',
        sortOrder: 'ASC',
      });

      const industryMap = await this.getIndustryMap();
      const companies = rows.map((r) =>
        this.mapSpRowToCompanyResponse(r, industryMap),
      );
      return {
        data: companies,
        total,
        industry,
      };
    } catch (error) {
      this.logger.error('Error fetching companies by industry via SP:', error);
      throw error;
    }
  }

  /**
   * Get company details — via SP (single company by id)
   * Calls the SP with a large pageSize to retrieve all companies, then finds by integer id.
   */
  async getCompanyDetails(
    companyId: number,
    userId?: number,
  ): Promise<{
    company: CompanyResponse;
    jobCount: number;
  }> {
    try {
      // 1. Direct query to api.companies for basic details
      const directRows = await this.dataSource.query(
        `SELECT id, company_name, logo_url, industry_id, company_type, about_company, website, career_page, company_size, featured, created_on, image_urls FROM api.companies WHERE id = $1`,
        [companyId],
      );

      if (!directRows || directRows.length === 0) {
        throw new NotFoundException('Company not found');
      }

      const directRow = directRows[0];
      const industryMap = await this.getIndustryMap();
      const company = this.mapSpRowToCompanyResponse(directRow, industryMap);

      // 2. Get job count separately
      const jobCountRows = await this.dataSource.query(
        `SELECT COUNT(*) as cnt FROM api.raw_jobs WHERE our_company_id = $1 AND COALESCE(status, true) = true`,
        [companyId],
      );
      const jobCount = Number(jobCountRows[0]?.cnt ?? 0);

      // 3. Optional: Map other fields from SP if they exist and are needed
      // For now, these basic details should be enough to stop the hang.

      return { company, jobCount };
    } catch (error) {
      this.logger.error(
        `Error fetching company details for ID ${companyId}:`,
        error,
      );
      if (error instanceof NotFoundException) throw error;
      throw error;
    }
  }

  /**
   * Typeahead: suggest company names matching q (ILIKE)
   */
  async suggestCompanyNames(
    q: string,
  ): Promise<{ id: number; company_name: string; logo_url?: string }[]> {
    if (q.length < 2) return [];
    const rows = await this.dataSource.query(
      `SELECT id, company_name, logo_url FROM api.companies WHERE company_name ILIKE $1 ORDER BY company_name LIMIT 10`,
      [`%${q}%`],
    );
    return rows;
  }

  /**
   * Typeahead: suggest locations (city, country) from raw_jobs matching q (ILIKE)
   */
  async suggestLocations(q: string): Promise<string[]> {
    if (q.length < 2) return [];
    const rows = await this.dataSource.query(
      `SELECT DISTINCT TRIM(city || ', ' || country) as location FROM api.raw_jobs WHERE (city ILIKE $1 OR country ILIKE $1) AND city IS NOT NULL LIMIT 10`,
      [`%${q}%`],
    );
    return rows.map((r: any) => r.location);
  }

  /**
   * Typeahead: suggest job titles from raw_jobs matching q (ILIKE)
   */
  async suggestJobTitles(q: string): Promise<string[]> {
    if (q.length < 2) return [];
    const rows = await this.dataSource.query(
      `SELECT DISTINCT job_title FROM api.raw_jobs WHERE job_title ILIKE $1 ORDER BY job_title LIMIT 10`,
      [`%${q}%`],
    );
    return rows.map((r: any) => r.job_title);
  }

  /**
   * Get all distinct job functions (job_domain) from raw_jobs
   */
  async getJobFunctions(): Promise<string[]> {
    const rows = await this.dataSource.query(
      `SELECT DISTINCT job_domain FROM api.raw_jobs WHERE job_domain IS NOT NULL ORDER BY job_domain`,
    );
    return rows.map((r: any) => r.job_domain);
  }

  /**
   * Get all unique industries
   */
  async getIndustries(): Promise<{ id: number; name: string }[]> {
    try {
      const results = await this.dataSource.query(
        `SELECT id, name FROM md.industries ORDER BY name ASC`,
      );
      return results
        .filter((r: any) => r.name)
        .map((r: any) => ({ id: Number(r.id), name: r.name }));
    } catch (error) {
      this.logger.error('Error fetching industries:', error);
      throw error;
    }
  }

  /**
   * Get company statistics
   */
  async getCompanyStatistics(): Promise<{
    totalCompanies: number;
    industryCount: number;
    averageJobsPerCompany: number;
    topIndustries: Array<{ industry: string; count: number }>;
  }> {
    try {
      const [totalResult, industries, jobStatsResult, topIndustriesResult] =
        await Promise.all([
          this.dataSource.query(
            `SELECT COUNT(*)::int AS total FROM api.companies`,
          ),
          this.getIndustries(),
          this.dataSource.query(
            `SELECT COUNT(*)::int AS total_jobs FROM api.raw_jobs WHERE COALESCE(status, true) = true`,
          ),
          this.dataSource.query(`
          SELECT i.name AS industry, COUNT(c.id)::int AS count
          FROM api.companies c
          JOIN md.industries i ON i.id = c.industry_id
          WHERE c.industry_id IS NOT NULL
          GROUP BY i.name
          ORDER BY count DESC
          LIMIT 5
        `),
        ]);

      const totalCompanies = totalResult[0]?.total ?? 0;
      const totalJobs = jobStatsResult[0]?.total_jobs ?? 0;
      const averageJobsPerCompany =
        totalCompanies > 0
          ? Math.round((totalJobs / totalCompanies) * 100) / 100
          : 0;

      return {
        totalCompanies,
        industryCount: industries.length,
        averageJobsPerCompany,
        topIndustries: topIndustriesResult.map((r: any) => ({
          industry: r.industry,
          count: r.count,
        })),
      };
    } catch (error) {
      this.logger.error('Error fetching company statistics:', error);
      throw error;
    }
  }

  /**
   * Search companies by keyword — via SP
   */
  async searchCompanies(
    keyword: string,
    page: number = 1,
    limit: number = 12,
    userId?: number,
  ): Promise<{
    data: CompanyResponse[];
    total: number;
  }> {
    try {
      const { rows, total } = await this.callCompaniesListingSP({
        userId: userId ?? null,
        page,
        pageSize: limit,
        search: keyword,
        industry: '',
        featured: null,
        sortColumn: 'company_name',
        sortOrder: 'ASC',
      });

      const industryMap = await this.getIndustryMap();
      return {
        data: rows.map((r) => this.mapSpRowToCompanyResponse(r, industryMap)),
        total,
      };
    } catch (error) {
      this.logger.error('Error searching companies via SP:', error);
      throw error;
    }
  }
  /**
   * Simple direct-query company name search (no SP dependency).
   * Returns id, company_name, logo_url, industry name for autocomplete.
   */
  async searchCompaniesSimple(
    keyword: string,
    limit: number = 8,
  ): Promise<any[]> {
    try {
      const results = await this.companyRepository
        .createQueryBuilder('c')
        .leftJoinAndSelect('c.industry', 'ind')
        .select([
          'c.id',
          'c.company_name',
          'c.logo_url',
          'c.company_type',
          'c.company_size',
          'ind.name',
        ])
        .where('LOWER(c.company_name) LIKE LOWER(:kw)', { kw: `%${keyword}%` })
        .orderBy('c.company_name', 'ASC')
        .limit(limit)
        .getMany();

      return results.map((r) => ({
        id: r.id,
        company_name: r.company_name,
        logo_url: r.logo_url || '',
        industry: r.industry?.name || '',
        company_type: r.company_type || '',
        company_size: r.company_size || 0,
      }));
    } catch (error) {
      this.logger.error('Simple company search failed:', error);
      return [];
    }
  }

  /**
   * Get company salary insights
   */
  async getCompanySalaries(companyId: number): Promise<{
    topPayingRoles: any[];
    allRoles: any[];
    userSubmitted: any[];
  }> {
    try {
      // 1. Aggregate salary data from RawJob (scraped jobs)
      const salaryStats = await this.companyRepository.manager
        .getRepository(RawJob)
        .createQueryBuilder('job')
        .select('job.job_title', 'title')
        .addSelect('MIN(job.salary_min)', 'min_salary')
        .addSelect('MAX(job.salary_max)', 'max_salary')
        .addSelect('AVG((job.salary_min + job.salary_max) / 2)', 'avg_salary')
        .addSelect('COUNT(job.id)', 'job_count')
        .addSelect('MAX(job.city)', 'location')
        .addSelect('MIN(job.experience_years)', 'min_exp')
        .addSelect('MAX(job.experience_years)', 'max_exp')
        .where('job.our_company_id = :companyId', { companyId })
        .andWhere('job.salary_min IS NOT NULL')
        .andWhere('job.salary_max IS NOT NULL')
        .groupBy('job.job_title')
        .having('COUNT(job.id) > 0')
        .orderBy('avg_salary', 'DESC')
        .getRawMany();

      const formattedRoles = salaryStats.map((stat) => ({
        id: stat.title,
        title: stat.title,
        salary: {
          min: parseFloat(stat.min_salary),
          max: parseFloat(stat.max_salary),
          avg: parseFloat(stat.avg_salary),
          currency: 'USD',
          period: 'yr',
        },
        experience: {
          min: stat.min_exp || 0,
          max: stat.max_exp || 5,
        },
        location: stat.location || 'Remote',
        jobCount: parseInt(stat.job_count, 10),
        openingsLink: `/companies/${companyId}/jobs?search=${encodeURIComponent(stat.title)}`,
      }));

      // 2. Fetch user-submitted salaries from cp.company_salaries
      const userSalaries = await this.salariesRepository.find({
        where: { companyId, status: 'published' },
        relations: ['user'],
        order: { createdOn: 'DESC' },
      });

      const userSubmitted = userSalaries.map((s) => {
        const fixedAmt = parseFloat(String(s.fixedAmount)) || 0;
        const variableAmt = parseFloat(String(s.variableAmount)) || 0;
        let additionalPayParsed: { type: string; amount: number }[] = [];
        try {
          additionalPayParsed = s.additionalPay
            ? JSON.parse(s.additionalPay)
            : [];
        } catch {
          /* ignore */
        }
        const additionalTotal = additionalPayParsed.reduce(
          (sum, p) => sum + (p.amount || 0),
          0,
        );
        const totalComp = fixedAmt + variableAmt + additionalTotal;

        return {
          id: s.id,
          title: s.jobTitle,
          department: s.department,
          location: s.officeLocation || 'Not specified',
          employmentType: s.employmentType,
          isCurrentEmployee: s.isCurrentEmployee,
          gender: s.gender,
          experience: s.totalCompanyExperience || 0,
          totalCompanyExperience: s.totalCompanyExperience || 0,
          workingPeriodStart: s.workingPeriodStart,
          workingPeriodEnd: s.workingPeriodEnd,
          salary: {
            fixed: fixedAmt,
            fixedPeriod: s.fixedPeriod || 'Year',
            fixedCurrency: s.fixedCurrency || 'USD',
            variable: variableAmt,
            variablePeriod: s.variablePeriod || 'Year',
            variableCurrency: s.variableCurrency || 'USD',
            total: totalComp,
          },
          additionalPay: additionalPayParsed,
          isAnonymous: s.isAnonymous,
          displayPreference: s.displayPreference,
          submittedAt: s.createdOn,
          source: 'user',
          user: s.isAnonymous
            ? null
            : {
                first_name: s.user?.first_name,
                last_name: s.user?.last_name,
                avatar: s.user?.avatar,
              },
        };
      });

      // 3. Merge user-submitted salaries into allRoles format for unified display
      // Group user salaries by job title to match the same card format
      const userSalaryByTitle = new Map<string, any[]>();
      userSalaries.forEach((s) => {
        const title = s.jobTitle;
        if (!userSalaryByTitle.has(title)) userSalaryByTitle.set(title, []);
        userSalaryByTitle.get(title)!.push(s);
      });

      const userAggregated = Array.from(userSalaryByTitle.entries()).map(
        ([title, entries]) => {
          const amounts = entries.map(
            (e) => parseFloat(String(e.fixedAmount)) || 0,
          );
          const minSalary = Math.min(...amounts);
          const maxSalary = Math.max(...amounts);
          const avgSalary = amounts.reduce((a, b) => a + b, 0) / amounts.length;
          const exps = entries.map(
            (e) => parseFloat(String(e.totalCompanyExperience)) || 0,
          );
          const location = entries[0].officeLocation || 'Not specified';

          return {
            id: `user-${title}`,
            title,
            salary: {
              min: minSalary,
              max: maxSalary,
              avg: avgSalary,
              currency: entries[0].fixedCurrency || 'USD',
              period: 'yr',
            },
            experience: {
              min: Math.min(...exps),
              max: Math.max(...exps),
            },
            location,
            jobCount: entries.length,
            openingsLink: `/companies/${companyId}/jobs?search=${encodeURIComponent(title)}`,
            source: 'user',
          };
        },
      );

      // Combine scraped roles + user-aggregated roles
      const allRoles = [...formattedRoles, ...userAggregated];
      // Sort by avg salary descending
      allRoles.sort((a, b) => (b.salary.avg || 0) - (a.salary.avg || 0));

      const topPayingRoles = allRoles.slice(0, 3);

      return {
        topPayingRoles,
        allRoles,
        userSubmitted,
      };
    } catch (error) {
      this.logger.error('Error fetching company salaries:', error);
      throw error;
    }
  }

  // ==================== Salary Submissions ====================

  async createSalary(
    createSalaryDto: CreateCompanySalaryDto,
    userId: number,
  ): Promise<CompanySalary> {
    const additionalPayJson = createSalaryDto.additional_pay
      ? JSON.stringify(createSalaryDto.additional_pay)
      : undefined;

    // Convert empty strings to null for date/timestamp fields
    const workingStart = createSalaryDto.working_period_start || null;
    const workingEnd = createSalaryDto.working_period_end || null;

    // @ts-ignore
    const salary = this.salariesRepository.create({
      userId,
      companyId: createSalaryDto.company_id,
      jobRoleId: createSalaryDto.job_role_id ?? null,
      jobTitle: createSalaryDto.job_title,
      department: createSalaryDto.department || null,
      officeLocation: createSalaryDto.office_location || null,

      totalCompanyExperience: createSalaryDto.total_company_experience ?? null,
      employmentType: createSalaryDto.employment_type || null,
      isCurrentEmployee: createSalaryDto.is_current_employee ?? true,
      gender: createSalaryDto.gender || null,

      fixedAmount: createSalaryDto.fixed_amount ?? null,
      fixedPeriod: createSalaryDto.fixed_period || null,
      fixedCurrency: createSalaryDto.fixed_currency || null,

      variableAmount: createSalaryDto.variable_amount ?? null,
      variablePeriod: createSalaryDto.variable_period || null,
      variableCurrency: createSalaryDto.variable_currency || null,

      additionalPay: additionalPayJson ?? null,

      workingPeriodStart: workingStart,
      workingPeriodEnd: workingEnd,

      isAnonymous: createSalaryDto.is_anonymous ?? true,
      displayPreference: createSalaryDto.display_preference ?? null,
      totalAnnualComp: createSalaryDto.total_annual_comp ?? null,
      status: createSalaryDto.status || 'published',
      isConsent: createSalaryDto.is_consent ?? false,
    } as any);

    const saved = await this.salariesRepository.save(salary);
    return Array.isArray(saved) ? saved[0] : saved;
  }

  async createBenefitsSubmission(
    dto: CreateBenefitsSubmissionDto,
    userId: number,
  ): Promise<BenefitsSubmission> {
    const submission = this.benefitsRepository.create({
      userId,
      companyId: dto.company_id,
      jobRoleId: dto.job_role_id,
      department: dto.department,
      officeLocation: dto.office_location,
      totalCompanyExperience: dto.total_company_experience,
      gender: dto.gender,
      employmentType: dto.employment_type,
      isCurrentEmployee: dto.is_current_employee,
      workingPeriodStart: dto.working_period_start || null,
      workingPeriodEnd: dto.working_period_end || null,
      overallBenefitsRating: dto.overall_benefits_rating,
      experienceText: dto.experience_text,
      isAnonymous: dto.is_anonymous ?? true,
      benChildCareFacility: dto.ben_child_care_facility,
      benOfficeCabShuttle: dto.ben_office_cab_shuttle,
      benCafeteria: dto.ben_cafeteria,
      benFestivalGifts: dto.ben_festival_gifts,
      benOfficeGym: dto.ben_office_gym,
      benPerformanceBonus: dto.ben_performance_bonus,
      benMobileBillReimb: dto.ben_mobile_bill_reimb,
      benAnnualHealthCheck: dto.ben_annual_health_check,
      benLifeInsurance: dto.ben_life_insurance,
      benHealthInsurance: dto.ben_health_insurance,
      benGymMembership: dto.ben_gym_membership,
      benInternationalOnsite: dto.ben_international_onsite,
      benSoftskillTraining: dto.ben_softskill_training,
      benRewardsRecognition: dto.ben_rewards_recognition,
      benProfDegreeAssist: dto.ben_prof_degree_assist,
      isConsent: dto.is_consent,
      status: 'published',
    } as any);

    const saved = await this.benefitsRepository.save(submission);
    return Array.isArray(saved) ? saved[0] : saved;
  }

  async getBenefitsSubmissions(companyId: number): Promise<{
    submissions: any[];
    summary: any;
  }> {
    const submissions = await this.benefitsRepository.find({
      where: { companyId, status: 'published' },
      relations: ['user'],
      order: { createdOn: 'DESC' },
    });

    // Resolve job role names from md.job_roles
    const roleIds = [
      ...new Set(submissions.map((s) => s.jobRoleId).filter(Boolean)),
    ];
    let roleMap: Record<number, string> = {};
    if (roleIds.length > 0) {
      const roles = await this.companyRepository.manager.query(
        `SELECT id, name FROM md.job_roles WHERE id = ANY($1)`,
        [roleIds],
      );
      roleMap = roles.reduce((m: Record<number, string>, r: any) => {
        m[r.id] = r.name;
        return m;
      }, {});
    }

    // Attach jobTitle (resolved name) to each submission for display
    const enrichedSubmissions = submissions.map((s) => ({
      ...s,
      jobTitle: roleMap[s.jobRoleId] || `Role #${s.jobRoleId}`,
      user: s.isAnonymous
        ? null
        : {
            first_name: s.user?.first_name,
            last_name: s.user?.last_name,
            avatar: s.user?.avatar,
          },
    }));

    // Build a summary: count of yes/no/not-sure per benefit, average rating
    const benefitKeys = [
      'benChildCareFacility',
      'benOfficeCabShuttle',
      'benCafeteria',
      'benFestivalGifts',
      'benOfficeGym',
      'benPerformanceBonus',
      'benMobileBillReimb',
      'benAnnualHealthCheck',
      'benLifeInsurance',
      'benHealthInsurance',
      'benGymMembership',
      'benInternationalOnsite',
      'benSoftskillTraining',
      'benRewardsRecognition',
      'benProfDegreeAssist',
    ] as const;

    const benefitSummary: Record<
      string,
      { yes: number; no: number; notSure: number; total: number }
    > = {};
    for (const key of benefitKeys) {
      benefitSummary[key] = { yes: 0, no: 0, notSure: 0, total: 0 };
    }

    let totalRating = 0;
    for (const sub of submissions) {
      totalRating += Number(sub.overallBenefitsRating) || 0;
      for (const key of benefitKeys) {
        const val = sub[key];
        if (val !== null && val !== undefined) {
          benefitSummary[key].total++;
          if (val === 1) benefitSummary[key].yes++;
          else if (val === 0) benefitSummary[key].no++;
          else if (val === 2) benefitSummary[key].notSure++;
        }
      }
    }

    const avgRating =
      submissions.length > 0 ? totalRating / submissions.length : 0;

    return {
      submissions: enrichedSubmissions,
      summary: {
        averageRating: Math.round(avgRating * 10) / 10,
        totalSubmissions: submissions.length,
        benefits: benefitSummary,
      },
    };
  }

  // ==================== Company Followers ====================

  async followCompany(
    companyId: number,
    userId: number,
  ): Promise<{ followed: boolean }> {
    try {
      await this.dataSource.query(
        `INSERT INTO cp.company_followers (company_id, user_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
        [companyId, userId],
      );
      return { followed: true };
    } catch (error) {
      this.logger.error(
        `Error following company ${companyId} for user ${userId}:`,
        error,
      );
      throw error;
    }
  }

  async unfollowCompany(
    companyId: number,
    userId: number,
  ): Promise<{ unfollowed: boolean }> {
    try {
      await this.dataSource.query(
        `DELETE FROM cp.company_followers WHERE company_id = $1 AND user_id = $2`,
        [companyId, userId],
      );
      return { unfollowed: true };
    } catch (error) {
      this.logger.error(
        `Error unfollowing company ${companyId} for user ${userId}:`,
        error,
      );
      throw error;
    }
  }

  async isFollowingCompany(
    companyId: number,
    userId: number,
  ): Promise<boolean> {
    try {
      const rows = await this.dataSource.query(
        `SELECT 1 FROM cp.company_followers WHERE company_id = $1 AND user_id = $2 LIMIT 1`,
        [companyId, userId],
      );
      return rows.length > 0;
    } catch (error) {
      this.logger.error(
        `Error checking follow status for company ${companyId}, user ${userId}:`,
        error,
      );
      return false;
    }
  }
}
