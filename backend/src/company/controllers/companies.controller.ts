import {
  Controller,
  Get,
  Param,
  Query,
  HttpException,
  HttpStatus,
  ParseIntPipe,
  Body,
  Post,
  Res,
} from '@nestjs/common';
import { CompaniesService } from '../services/companies.service';
import { CreateReviewDto } from '../../schedulingjobs/jobs/dto/create-review.dto';
import { CreateBenefitsSubmissionDto } from '../dto/create-benefits-submission.dto';
import { CreateCompanySalaryDto } from '../dto/create-company-salary.dto';
import type { Response } from 'express';

@Controller('companies')
export class CompaniesController {
  constructor(private readonly companiesService: CompaniesService) {}

  @Get('logo-proxy')
  async getLogoProxy(@Query('url') url: string, @Res() res: Response) {
    try {
      if (!url) {
        throw new HttpException(
          { success: false, message: 'Missing logo url' },
          HttpStatus.BAD_REQUEST,
        );
      }

      const { buffer, contentType } =
        await this.companiesService.fetchLogoBinary(url);
      res.setHeader('Content-Type', contentType);
      res.setHeader('Cache-Control', 'public, max-age=86400');
      return res.send(buffer);
    } catch (error: any) {
      throw new HttpException(
        {
          success: false,
          message: 'Failed to fetch logo',
          error: error?.message || 'Unknown error',
        },
        HttpStatus.BAD_GATEWAY,
      );
    }
  }

  /**
   * Get all companies with pagination and filters
   */
  @Get()
  async getAllCompanies(
    @Query('page') page: string = '1',
    @Query('limit') limit: string = '12',
    @Query('search') searchQuery?: string,
    @Query('industry') industry?: string,
    @Query('featured') featured?: string,
    @Query('sortBy') sortBy: 'name' | 'recent' | 'hiring' = 'recent',
    @Query('userId') userId?: string,
    @Query('location') location?: string,
    @Query('jobTitle') jobTitle?: string,
    @Query('jobDomains') jobDomains?: string,
  ) {
    try {
      const pageNum = parseInt(page, 10) || 1;
      const limitNum = parseInt(limit, 10) || 12;
      const isFeatured =
        featured === 'true' ? true : featured === 'false' ? false : undefined;
      const userIdNum = userId ? parseInt(userId, 10) : undefined;
      const jobDomainsArr = jobDomains
        ? jobDomains.split(',').filter(Boolean)
        : undefined;

      const result = await this.companiesService.getAllCompanies(
        pageNum,
        limitNum,
        searchQuery,
        industry,
        isFeatured,
        sortBy,
        userIdNum,
        location,
        jobTitle,
        jobDomainsArr,
      );

      return {
        success: true,
        data: result.data,
        pagination: {
          page: result.page,
          limit: result.limit,
          total: result.total,
          pages: result.pages,
        },
      };
    } catch (error) {
      throw new HttpException(
        {
          success: false,
          message: 'Failed to fetch companies',
          error: error.message,
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  /**
   * Get featured companies
   */
  @Get('featured')
  async getFeaturedCompanies(
    @Query('limit') limit: string = '6',
    @Query('userId') userId?: string,
  ) {
    try {
      const limitNum = parseInt(limit, 10) || 6;
      const userIdNum = userId ? parseInt(userId, 10) : undefined;
      const companies = await this.companiesService.getFeaturedCompanies(
        limitNum,
        userIdNum,
      );

      return {
        success: true,
        data: companies,
        count: companies.length,
      };
    } catch (error) {
      throw new HttpException(
        {
          success: false,
          message: 'Failed to fetch featured companies',
          error: error.message,
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  /**
   * Search job roles for autocomplete
   */
  @Get('job-roles/search')
  async searchJobRoles(@Query('q') query: string) {
    try {
      const results = await this.companiesService.searchJobRoles(
        query || '',
        10,
      );
      return { success: true, data: results };
    } catch (error: any) {
      throw new HttpException(
        {
          success: false,
          message: 'Failed to search job roles',
          error: error.message,
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  /**
   * Simple company name search (direct DB query, no SP)
   */
  @Get('search/simple')
  async searchCompaniesSimple(
    @Query('keyword') keyword: string,
    @Query('limit') limit: string = '8',
  ) {
    try {
      if (!keyword || keyword.trim().length === 0) {
        return { success: true, data: [] };
      }
      const limitNum = parseInt(limit, 10) || 8;
      const results = await this.companiesService.searchCompaniesSimple(
        keyword.trim(),
        limitNum,
      );
      return { success: true, data: results };
    } catch (error) {
      throw new HttpException(
        {
          success: false,
          message: 'Failed to search companies',
          error: error.message,
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  /**
   * Search companies
   */
  @Get('search')
  async searchCompanies(
    @Query('keyword') keyword: string,
    @Query('page') page: string = '1',
    @Query('limit') limit: string = '12',
    @Query('userId') userId?: string,
  ) {
    try {
      if (!keyword || keyword.trim().length === 0) {
        throw new Error('Search keyword is required');
      }

      const pageNum = parseInt(page, 10) || 1;
      const limitNum = parseInt(limit, 10) || 12;
      const userIdNum = userId ? parseInt(userId, 10) : undefined;

      const result = await this.companiesService.searchCompanies(
        keyword,
        pageNum,
        limitNum,
        userIdNum,
      );

      return {
        success: true,
        keyword,
        data: result.data,
        total: result.total,
        pagination: {
          page: pageNum,
          limit: limitNum,
          pages: Math.ceil(result.total / limitNum),
        },
      };
    } catch (error) {
      throw new HttpException(
        {
          success: false,
          message: 'Failed to search companies',
          error: error.message,
        },
        HttpStatus.BAD_REQUEST,
      );
    }
  }

  /**
   * Get industries
   */
  @Get('industries/list')
  async getIndustries() {
    try {
      const industries = await this.companiesService.getIndustries();

      return {
        success: true,
        data: industries,
        count: industries.length,
      };
    } catch (error) {
      throw new HttpException(
        {
          success: false,
          message: 'Failed to fetch industries',
          error: error.message,
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  /**
   * Get companies by industry
   */
  @Get('industry/:industry')
  async getCompaniesByIndustry(
    @Param('industry') industry: string,
    @Query('page') page: string = '1',
    @Query('limit') limit: string = '12',
  ) {
    try {
      const pageNum = parseInt(page, 10) || 1;
      const limitNum = parseInt(limit, 10) || 12;

      const result = await this.companiesService.getCompaniesByIndustry(
        industry,
        pageNum,
        limitNum,
      );

      return {
        success: true,
        industry: result.industry,
        data: result.data,
        total: result.total,
        pagination: {
          page: pageNum,
          limit: limitNum,
          pages: Math.ceil(result.total / limitNum),
        },
      };
    } catch (error) {
      throw new HttpException(
        {
          success: false,
          message: 'Failed to fetch companies by industry',
          error: error.message,
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  /**
   * Get statistics
   */
  @Get('statistics')
  async getStatistics() {
    try {
      const stats = await this.companiesService.getCompanyStatistics();

      return {
        success: true,
        data: stats,
      };
    } catch (error) {
      throw new HttpException(
        {
          success: false,
          message: 'Failed to fetch statistics',
          error: error.message,
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  /**
   * Typeahead: suggest company names
   */
  @Get('suggest/names')
  async suggestCompanyNames(@Query('q') q: string = '') {
    try {
      const data = await this.companiesService.suggestCompanyNames(q);
      return { success: true, data };
    } catch (error) {
      throw new HttpException(
        {
          success: false,
          message: 'Failed to fetch suggestions',
          error: error.message,
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  /**
   * Typeahead: suggest locations
   */
  @Get('suggest/locations')
  async suggestLocations(@Query('q') q: string = '') {
    try {
      const data = await this.companiesService.suggestLocations(q);
      return { success: true, data };
    } catch (error) {
      throw new HttpException(
        {
          success: false,
          message: 'Failed to fetch suggestions',
          error: error.message,
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  /**
   * Typeahead: suggest job titles
   */
  @Get('suggest/job-titles')
  async suggestJobTitles(@Query('q') q: string = '') {
    try {
      const data = await this.companiesService.suggestJobTitles(q);
      return { success: true, data };
    } catch (error) {
      throw new HttpException(
        {
          success: false,
          message: 'Failed to fetch suggestions',
          error: error.message,
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  /**
   * Filter options: job functions
   */
  @Get('filter-options/job-functions')
  async getJobFunctions() {
    try {
      const data = await this.companiesService.getJobFunctions();
      return { success: true, data };
    } catch (error) {
      throw new HttpException(
        {
          success: false,
          message: 'Failed to fetch job functions',
          error: error.message,
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  /**
   * Filter options: industries
   */
  @Get('filter-options/industries')
  async getFilterIndustries() {
    try {
      const data = await this.companiesService.getIndustries();
      return { success: true, data };
    } catch (error) {
      throw new HttpException(
        {
          success: false,
          message: 'Failed to fetch industries',
          error: error.message,
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  /**
   * Get company details by numeric id
   */
  @Get(':id')
  async getCompanyById(@Param('id', ParseIntPipe) companyId: number) {
    try {
      const result = await this.companiesService.getCompanyDetails(companyId);
      return { success: true, data: result.company, jobCount: result.jobCount };
    } catch (error) {
      if (error instanceof HttpException) throw error;
      throw new HttpException(
        {
          success: false,
          message: 'Failed to fetch company details',
          error: error.message,
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  /**
   * Create a review
   */
  @Post(':id/reviews')
  async createReview(
    @Param('id', ParseIntPipe) companyId: number,
    @Body() createReviewDto: CreateReviewDto,
    @Body('user_id') userId: number,
  ) {
    try {
      const finalUserId = userId || 1;

      if (createReviewDto.company_id !== companyId) {
        createReviewDto.company_id = companyId;
      }

      const result = await this.companiesService.createReview(
        createReviewDto,
        finalUserId,
      );

      return {
        success: true,
        message: 'Review submitted successfully',
        data: result,
      };
    } catch (error) {
      throw new HttpException(
        {
          success: false,
          message: 'Failed to submit review',
          error: error.message,
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  /**
   * Get reviews for a company
   */
  @Get(':id/reviews')
  async getCompanyReviews(@Param('id', ParseIntPipe) companyId: number) {
    try {
      const reviews = await this.companiesService.getReviews(companyId);

      return {
        success: true,
        data: reviews,
        count: reviews.length,
      };
    } catch (error) {
      throw new HttpException(
        {
          success: false,
          message: 'Failed to fetch reviews',
          error: error.message,
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }
  /**
   * Get company salaries
   */
  @Get(':id/salaries')
  async getCompanySalaries(@Param('id', ParseIntPipe) companyId: number) {
    try {
      const result = await this.companiesService.getCompanySalaries(companyId);

      return {
        success: true,
        data: result,
      };
    } catch (error) {
      throw new HttpException(
        {
          success: false,
          message: 'Failed to fetch company salaries',
          error: error.message,
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  /**
   * Submit a salary for a company
   */
  @Post(':id/salaries')
  async createSalary(
    @Param('id', ParseIntPipe) companyId: number,
    @Body() createSalaryDto: CreateCompanySalaryDto,
    @Body('user_id') userId: number,
  ) {
    try {
      const finalUserId = userId || 1;

      if (createSalaryDto.company_id !== companyId) {
        createSalaryDto.company_id = companyId;
      }

      const result = await this.companiesService.createSalary(
        createSalaryDto,
        finalUserId,
      );

      return {
        success: true,
        message: 'Salary submitted successfully',
        data: result,
      };
    } catch (error) {
      throw new HttpException(
        {
          success: false,
          message: 'Failed to submit salary',
          error: error.message,
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  /**
   * Submit a benefits review for a company
   */
  @Post(':id/benefits')
  async createBenefitsSubmission(
    @Param('id', ParseIntPipe) companyId: number,
    @Body() createBenefitsDto: CreateBenefitsSubmissionDto,
    @Body('user_id') userId: number,
  ) {
    try {
      const finalUserId = userId || 1;

      if (createBenefitsDto.company_id !== companyId) {
        createBenefitsDto.company_id = companyId;
      }

      const result = await this.companiesService.createBenefitsSubmission(
        createBenefitsDto,
        finalUserId,
      );

      return {
        success: true,
        message: 'Benefits submission created successfully',
        data: result,
      };
    } catch (error) {
      throw new HttpException(
        {
          success: false,
          message: 'Failed to submit benefits review',
          error: error.message,
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  /**
   * Get benefits submissions for a company
   */
  @Get(':id/benefits')
  async getCompanyBenefits(@Param('id', ParseIntPipe) companyId: number) {
    try {
      const result =
        await this.companiesService.getBenefitsSubmissions(companyId);

      return {
        success: true,
        data: result,
      };
    } catch (error) {
      throw new HttpException(
        {
          success: false,
          message: 'Failed to fetch company benefits',
          error: error.message,
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  /**
   * Follow a company
   */
  @Post(':id/follow')
  async followCompany(
    @Param('id', ParseIntPipe) companyId: number,
    @Body('user_id') userId: number,
  ) {
    try {
      if (!userId) {
        throw new HttpException(
          { success: false, message: 'user_id is required' },
          HttpStatus.BAD_REQUEST,
        );
      }
      const result = await this.companiesService.followCompany(
        companyId,
        userId,
      );
      return { success: true, ...result };
    } catch (error) {
      if (error instanceof HttpException) throw error;
      throw new HttpException(
        {
          success: false,
          message: 'Failed to follow company',
          error: error.message,
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  /**
   * Unfollow a company
   */
  @Post(':id/unfollow')
  async unfollowCompany(
    @Param('id', ParseIntPipe) companyId: number,
    @Body('user_id') userId: number,
  ) {
    try {
      if (!userId) {
        throw new HttpException(
          { success: false, message: 'user_id is required' },
          HttpStatus.BAD_REQUEST,
        );
      }
      const result = await this.companiesService.unfollowCompany(
        companyId,
        userId,
      );
      return { success: true, ...result };
    } catch (error) {
      if (error instanceof HttpException) throw error;
      throw new HttpException(
        {
          success: false,
          message: 'Failed to unfollow company',
          error: error.message,
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  /**
   * Check if user is following a company
   */
  @Get(':id/is-following')
  async isFollowingCompany(
    @Param('id', ParseIntPipe) companyId: number,
    @Query('userId') userId: string,
  ) {
    try {
      if (!userId) {
        return { success: true, isFollowing: false };
      }
      const isFollowing = await this.companiesService.isFollowingCompany(
        companyId,
        parseInt(userId, 10),
      );
      return { success: true, isFollowing };
    } catch (error) {
      throw new HttpException(
        {
          success: false,
          message: 'Failed to check follow status',
          error: error.message,
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }
}
