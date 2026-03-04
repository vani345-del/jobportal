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
} from '@nestjs/common';
import { CompaniesService } from '../services/companies.service';
import { CreateReviewDto } from '../../schedulingjobs/jobs/dto/create-review.dto';
import { CreateBenefitsSubmissionDto } from '../dto/create-benefits-submission.dto';
import { CreateCompanySalaryDto } from '../dto/create-company-salary.dto';

@Controller('companies')
export class CompaniesController {
  constructor(private readonly companiesService: CompaniesService) { }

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
  ) {
    try {
      const pageNum = parseInt(page, 10) || 1;
      const limitNum = parseInt(limit, 10) || 12;
      const isFeatured = featured === 'true' ? true : featured === 'false' ? false : undefined;
      const userIdNum = userId ? parseInt(userId, 10) : undefined;

      const result = await this.companiesService.getAllCompanies(
        pageNum,
        limitNum,
        searchQuery,
        industry,
        isFeatured,
        sortBy,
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
      const companies = await this.companiesService.getFeaturedCompanies(limitNum);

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
      const results = await this.companiesService.searchJobRoles(query || '', 10);
      return { success: true, data: results };
    } catch (error: any) {
      throw new HttpException(
        { success: false, message: 'Failed to search job roles', error: error.message },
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
   * Get company details
   */
  @Get(':id')
  async getCompanyDetails(
    @Param('id', ParseIntPipe) id: number,
    @Query('userId') userId?: string,
  ) {
    try {
      const userIdNum = userId ? parseInt(userId, 10) : undefined;
      const result = await this.companiesService.getCompanyDetails(id);

      return {
        success: true,
        data: result.company,
        jobCount: result.jobCount,
      };
    } catch (error) {
      throw new HttpException(
        {
          success: false,
          message: 'Failed to fetch company details',
          error: error.message,
        },
        HttpStatus.NOT_FOUND,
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

      const result = await this.companiesService.createReview(createReviewDto, finalUserId);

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
      const result = await this.companiesService.getBenefitsSubmissions(companyId);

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
}
