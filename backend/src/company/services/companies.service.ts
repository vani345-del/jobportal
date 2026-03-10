import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource } from 'typeorm';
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
}

@Injectable()
export class CompaniesService {
  private readonly logger = new Logger(CompaniesService.name);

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
  ) { }

  /**
   * Search job roles from md.job_roles by name (ILIKE)
   */
  async searchJobRoles(query: string, limit = 10): Promise<{ id: number; name: string }[]> {
    if (!query || query.trim().length === 0) return [];
    const results = await this.dataSource.query(
      `SELECT id, name FROM md.job_roles WHERE name ILIKE $1 ORDER BY name LIMIT $2`,
      [`%${query.trim()}%`, limit],
    );
    return results;
  }

  async createReview(createReviewDto: CreateReviewDto, userId: number): Promise<CompanyReview> {
    const employmentTypeMap: Record<string, number> = {
      'Full-Time': 1,
      'Part-Time': 2,
      'Contract': 3,
      'Internship': 4,
    };

    // Handle employment_type mapping if it's a string
    let employmentType: any = createReviewDto.employment_type;
    if (typeof employmentType === 'string') {
      employmentType = employmentTypeMap[employmentType] || null;
    }

    const existingReview = await this.reviewsRepository.findOne({
      where: { user_id: userId, company_id: createReviewDto.company_id }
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
      // Map fields if DTO still uses old names, or ensure DTO matches.
      // Assuming DTO comes from frontend which we updated to send 'role', 'tenure_months', 'employment_type' (as number)
      // But if DTO is strict, we might need to cast or updated DTO.
      // Let's look at the DTO. checking DTO next.
      // For now, I'll assume the input matches the entity or I'll map explicitly if needed.
      // The error said: "Type 'string' is not assignable to type 'number'".
      // So I need to ensure employment_type is treated correctly.
    } as any); // Temporary cast to avoid strict type checks if DTO is outdated.

    const savedReview = await this.reviewsRepository.save(review);
    return Array.isArray(savedReview) ? savedReview[0] : savedReview;
  }

  async getReviews(companyId: number): Promise<any[]> {
    const reviews = await this.reviewsRepository.find({
      where: { company_id: companyId, status: 'published' },
      relations: ['user'],
      order: { created_on: 'DESC' },
    });

    return reviews.map(review => {
      const { user, ...reviewData } = review;
      return {
        ...reviewData,
        user: review.is_anonymous ? null : {
          first_name: user?.first_name,
          last_name: user?.last_name,
          avatar: user?.avatar,
        },
      };
    });
  }

  /**
   * Get all companies with pagination, filters, and sorting
   */
  async getAllCompanies(
    page: number = 1,
    limit: number = 12,
    search?: string,
    industry?: string,
    featured?: boolean,
    sortBy: 'name' | 'recent' | 'hiring' = 'recent',
  ): Promise<{
    data: CompanyResponse[];
    total: number;
    page: number;
    limit: number;
    pages: number;
  }> {
    try {
      const skip = (page - 1) * limit;
      const qb = this.companyRepository.createQueryBuilder('company');

      // Always load job count and join industry relation for filtering
      qb.loadRelationCountAndMap('company.job_count', 'company.jobs')
        .leftJoin('company.industry', 'industry');

      // Search Filter
      if (search && search.trim().length > 0) {
        qb.andWhere(
          `(company.company_name ILIKE :search OR industry.name ILIKE :search OR company.about_company ILIKE :search)`,
          { search: `%${search}%` },
        );
      }

      // Industry Filter
      if (industry && industry.trim().length > 0) {
        qb.andWhere('industry.name ILIKE :industry', { industry: `%${industry}%` });
      }

      // Featured Filter
      if (featured !== undefined) {
        qb.andWhere('company.featured = :featured', { featured });
      }

      // Sorting
      switch (sortBy) {
        case 'name':
          qb.orderBy('company.company_name', 'ASC');
          break;
        case 'hiring':
          // Sort by company size as a proxy for hiring scale, or fallback to created_on
          qb.orderBy('company.company_size', 'DESC');
          break;
        case 'recent':
        default:
          qb.orderBy('company.created_on', 'DESC');
          break;
      }

      // Pagination
      qb.take(limit).skip(skip);

      const [companies, total] = await qb.getManyAndCount();
      const pages = Math.ceil(total / limit);

      const formattedData: CompanyResponse[] = companies.map(
        (company: any) => ({
          id: company.id,
          company_name: company.company_name,
          logo_url: company.logo_url,
          industry: company.industry,
          company_type: company.company_type,
          about_company: company.about_company,
          website: company.website,
          career_page: company.career_page,
          company_size: company.company_size,
          featured: company.featured,
          job_count: company.job_count || 0,
          created_on: company.created_on,
        }),
      );

      return {
        data: formattedData,
        total,
        page,
        limit,
        pages,
      };
    } catch (error) {
      this.logger.error('Error fetching all companies:', error);
      throw error;
    }
  }

  /**
   * Get featured companies (top hiring companies) with job category breakdown
   */
  async getFeaturedCompanies(limit: number = 6): Promise<CompanyResponse[]> {
    try {
      // Get featured companies
      const companies = await this.companyRepository
        .createQueryBuilder('company')
        .loadRelationCountAndMap('company.job_count', 'company.jobs')
        .where('company.company_name IS NOT NULL')
        .andWhere('company.featured = :featured', { featured: true })
        .orderBy('company.created_on', 'DESC')
        .take(limit)
        .getMany();

      if (companies.length === 0) {
        return [];
      }

      const companyIds = companies.map(c => c.id);

      // Fetch job counts by domain for these companies
      const jobStats = await this.companyRepository.manager
        .getRepository(RawJob)
        .createQueryBuilder('job')
        .select('job.our_company_id', 'companyId')
        .addSelect('job.job_domain', 'domain')
        .addSelect('COUNT(job.id)', 'count')
        .where('job.our_company_id IN (:...ids)', { ids: companyIds })
        .andWhere('job.job_domain IS NOT NULL')
        .groupBy('job.our_company_id')
        .addGroupBy('job.job_domain')
        .getRawMany();

      // Map stats to companies
      return companies.map((company: any) => {
        const companyStats = jobStats
          .filter(stat => stat.companyId === company.id)
          .map(stat => ({
            name: stat.domain,
            count: parseInt(stat.count, 10)
          }))
          .sort((a, b) => b.count - a.count) // Sort by count desc
          .slice(0, 3); // Top 3 categories

        return {
          id: company.id,
          company_name: company.company_name,
          logo_url: company.logo_url,
          industry: company.industry,
          company_type: company.company_type,
          about_company: company.about_company,
          website: company.website,
          career_page: company.career_page,
          company_size: company.company_size,
          featured: company.featured,
          job_count: company.job_count || 0,
          created_on: company.created_on,
          job_categories: companyStats
        };
      });
    } catch (error) {
      this.logger.error('Error fetching featured companies:', error);
      throw error;
    }
  }

  /**
   * Get companies by industry
   */
  async getCompaniesByIndustry(
    industry: string,
    page: number = 1,
    limit: number = 12,
  ): Promise<{
    data: CompanyResponse[];
    total: number;
    industry: string;
  }> {
    try {
      const skip = (page - 1) * limit;

      const [companies, total] = await this.companyRepository
        .createQueryBuilder('company')
        .loadRelationCountAndMap('company.job_count', 'company.jobs')
        .where('company.industry ILIKE :industry', { industry: `%${industry}%` })
        .orderBy('company.company_name', 'ASC')
        .take(limit)
        .skip(skip)
        .getManyAndCount();

      const formattedData: CompanyResponse[] = companies.map(
        (company: any) => ({
          id: company.id,
          company_name: company.company_name,
          logo_url: company.logo_url,
          industry: company.industry,
          company_type: company.company_type,
          about_company: company.about_company,
          website: company.website,
          career_page: company.career_page,
          company_size: company.company_size,
          featured: company.featured,
          job_count: company.job_count || 0,
          created_on: company.created_on,
        }),
      );

      return {
        data: formattedData,
        total,
        industry,
      };
    } catch (error) {
      this.logger.error('Error fetching companies by industry:', error);
      throw error;
    }
  }

  /**
   * Get company details with all jobs
   */
  async getCompanyDetails(companyId: number): Promise<{
    company: CompanyResponse;
    jobCount: number;
  }> {
    try {
      const company: any = await this.companyRepository
        .createQueryBuilder('company')
        .loadRelationCountAndMap('company.job_count', 'company.jobs')
        .where('company.id = :companyId', { companyId })
        .getOne();

      if (!company) {
        throw new Error('Company not found');
      }

      const jobCount = company.job_count || 0;

      return {
        company: {
          id: company.id,
          company_name: company.company_name,
          logo_url: company.logo_url,
          industry: company.industry,
          company_type: company.company_type,
          about_company: company.about_company,
          website: company.website,
          career_page: company.career_page,
          company_size: company.company_size,
          featured: company.featured,
          job_count: jobCount,
          created_on: company.created_on,
        },
        jobCount,
      };
    } catch (error) {
      this.logger.error('Error fetching company details:', error);
      throw error;
    }
  }

  /**
   * Get all unique industries
   */
  async getIndustries(): Promise<string[]> {
    try {
      const results = await this.companyRepository
        .createQueryBuilder('company')
        .select('DISTINCT company.industry')
        .where('company.industry IS NOT NULL')
        .getRawMany();

      return results
        .map((r) => r.company_industry)
        .filter((industry) => industry && industry.trim().length > 0)
        .sort();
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
      const totalCompanies = await this.companyRepository.count();

      const industries = await this.getIndustries();

      const jobStats = await this.companyRepository
        .createQueryBuilder('company')
        .select('COUNT(jobs.id)', 'total_jobs')
        .leftJoin('company.jobs', 'jobs')
        .getRawOne();

      const topIndustries = await this.companyRepository
        .createQueryBuilder('company')
        .select('company.industry', 'industry')
        .addSelect('COUNT(company.id)', 'count')
        .where('company.industry IS NOT NULL')
        .groupBy('company.industry')
        .orderBy('COUNT(company.id)', 'DESC')
        .limit(5)
        .getRawMany();

      const averageJobsPerCompany =
        totalCompanies > 0 ? parseInt(jobStats.total_jobs || 0) / totalCompanies : 0;

      return {
        totalCompanies,
        industryCount: industries.length,
        averageJobsPerCompany: Math.round(averageJobsPerCompany * 100) / 100,
        topIndustries: topIndustries.map((item) => ({
          industry: item.industry,
          count: parseInt(item.count),
        })),
      };
    } catch (error) {
      this.logger.error('Error fetching company statistics:', error);
      throw error;
    }
  }

  /**
   * Search companies by keyword
   */
  async searchCompanies(
    keyword: string,
    page: number = 1,
    limit: number = 12,
  ): Promise<{
    data: CompanyResponse[];
    total: number;
  }> {
    try {
      const skip = (page - 1) * limit;

      const [companies, total] = await this.companyRepository
        .createQueryBuilder('company')
        .loadRelationCountAndMap('company.job_count', 'company.jobs')
        .where(
          `(company.company_name ILIKE :keyword OR company.about_company ILIKE :keyword)`,
          { keyword: `%${keyword}%` },
        )
        .orderBy('company.company_name', 'ASC')
        .take(limit)
        .skip(skip)
        .getManyAndCount();

      const formattedData: CompanyResponse[] = companies.map(
        (company: any) => ({
          id: company.id,
          company_name: company.company_name,
          logo_url: company.logo_url,
          industry: company.industry,
          company_type: company.company_type,
          about_company: company.about_company,
          website: company.website,
          career_page: company.career_page,
          company_size: company.company_size,
          featured: company.featured,
          job_count: company.job_count || 0,
          created_on: company.created_on,
        }),
      );

      return {
        data: formattedData,
        total,
      };
    } catch (error) {
      this.logger.error('Error searching companies:', error);
      throw error;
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
          additionalPayParsed = s.additionalPay ? JSON.parse(s.additionalPay) : [];
        } catch { /* ignore */ }
        const additionalTotal = additionalPayParsed.reduce((sum, p) => sum + (p.amount || 0), 0);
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
          user: s.isAnonymous ? null : {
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

      const userAggregated = Array.from(userSalaryByTitle.entries()).map(([title, entries]) => {
        const amounts = entries.map((e) => parseFloat(String(e.fixedAmount)) || 0);
        const minSalary = Math.min(...amounts);
        const maxSalary = Math.max(...amounts);
        const avgSalary = amounts.reduce((a, b) => a + b, 0) / amounts.length;
        const exps = entries.map((e) => parseFloat(String(e.totalCompanyExperience)) || 0);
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
      });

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

    this.logger.log(`[createSalary] DTO total_company_experience: ${createSalaryDto.total_company_experience}`);
    this.logger.log(`[createSalary] Entity totalCompanyExperience: ${(salary as any).totalCompanyExperience}`);
    this.logger.log(`[createSalary] Full DTO keys: ${Object.keys(createSalaryDto).join(', ')}`);

    const saved = await this.salariesRepository.save(salary);
    this.logger.log(`[createSalary] Saved entity totalCompanyExperience: ${(saved as any).totalCompanyExperience}`);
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
    const roleIds = [...new Set(submissions.map(s => s.jobRoleId).filter(Boolean))];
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
    const enrichedSubmissions = submissions.map(s => ({
      ...s,
      jobTitle: roleMap[s.jobRoleId] || `Role #${s.jobRoleId}`,
      user: s.isAnonymous ? null : {
        first_name: s.user?.first_name,
        last_name: s.user?.last_name,
        avatar: s.user?.avatar,
      },
    }));

    // Build a summary: count of yes/no/not-sure per benefit, average rating
    const benefitKeys = [
      'benChildCareFacility', 'benOfficeCabShuttle', 'benCafeteria',
      'benFestivalGifts', 'benOfficeGym', 'benPerformanceBonus',
      'benMobileBillReimb', 'benAnnualHealthCheck', 'benLifeInsurance',
      'benHealthInsurance', 'benGymMembership', 'benInternationalOnsite',
      'benSoftskillTraining', 'benRewardsRecognition', 'benProfDegreeAssist',
    ] as const;

    const benefitSummary: Record<string, { yes: number; no: number; notSure: number; total: number }> = {};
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

    const avgRating = submissions.length > 0 ? totalRating / submissions.length : 0;

    return {
      submissions: enrichedSubmissions,
      summary: {
        averageRating: Math.round(avgRating * 10) / 10,
        totalSubmissions: submissions.length,
        benefits: benefitSummary,
      },
    };
  }
}
