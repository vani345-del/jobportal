import {
  Controller,
  Post,
  Get,
  Body,
  Param,
  Query,
  HttpException,
  HttpStatus,
  Req,
} from '@nestjs/common';
import { JobsService } from '../services/jobs.service';
import { SchedulerService } from '../../scheduler/scheduler.service';
import { SearchJobsDto, SearchJobsResponse } from '../dto/search-jobs.dto';
import { MasterDataService } from '../services/master-data.service';
import { UsersService } from '../../../users/users.service';
import { createClerkClient } from '@clerk/clerk-sdk-node';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AgentAssignment } from '../../../self-marketing/entities/agent-assignment.entity';
import { resolveEffectiveDelegation } from '../../../self-marketing/delegation.guard';

@Controller('jobs')
export class JobsController {
  private clerkClient;

  constructor(
    private readonly jobsService: JobsService,
    private readonly schedulerService: SchedulerService,
    private readonly masterDataService: MasterDataService,
    private readonly usersService: UsersService,
    private readonly configService: ConfigService,
    @InjectRepository(AgentAssignment)
    private readonly assignmentRepo: Repository<AgentAssignment>,
  ) {
    this.clerkClient = createClerkClient({
      secretKey: this.configService.get<string>('CLERK_SECRET_KEY'),
    });
  }

  /**
   * Search jobs with comprehensive filtering, sorting, and pagination
   * Integrates with api.get_jobs() stored procedure
   */
  @Get('search')
  async searchJobs(
    @Query() query: SearchJobsDto,
    @Req() request: any,
  ): Promise<SearchJobsResponse> {
    try {
      // Optionally resolve DB user ID from auth token (search still works for anonymous users).
      // If delegation header is provided, auth + scope checks are enforced strictly.
      const hasDelegationHeader = Boolean(
        request.headers['x-acting-as-user-id'],
      );
      let userId = 0;
      try {
        const authHeader = request.headers.authorization;
        if (authHeader) {
          const token = authHeader.split(' ')[1];
          if (token) {
            const sessionClaims = await this.clerkClient.verifyToken(token);
            const delegation = await resolveEffectiveDelegation(
              {
                ...request,
                user: { sub: sessionClaims.sub },
              },
              this.assignmentRepo,
              this.usersService,
              'jobs.read',
            );
            if (delegation) {
              userId = delegation.userId;
            }
          }
        } else if (hasDelegationHeader) {
          throw new HttpException(
            {
              success: false,
              message: 'Delegation requires authentication',
            },
            HttpStatus.UNAUTHORIZED,
          );
        }
      } catch (error: unknown) {
        // Delegated requests must fail closed if auth/scope validation fails.
        if (hasDelegationHeader) {
          if (error instanceof HttpException) {
            throw error;
          }

          throw new HttpException(
            {
              success: false,
              message:
                error instanceof Error
                  ? error.message
                  : 'Delegation validation failed',
            },
            HttpStatus.FORBIDDEN,
          );
        }

        // Auth extraction failed for non-delegated request: proceed anonymously.
      }

      // Call JobsService.searchJobs() method
      const result = await this.jobsService.searchJobs(query, userId);

      // Return SearchJobsResponse with proper HTTP status codes
      if (!result.success) {
        const statusCode =
          result.status.code === 503
            ? HttpStatus.SERVICE_UNAVAILABLE
            : result.status.code < 100
              ? HttpStatus.BAD_REQUEST
              : HttpStatus.INTERNAL_SERVER_ERROR;

        throw new HttpException(
          {
            success: false,
            message: result.status.message,
            statusCode: result.status.code,
          },
          statusCode,
        );
      }

      return result;
    } catch (error) {
      if (error instanceof HttpException) {
        throw error;
      }
      throw new HttpException(
        {
          success: false,
          message: 'Failed to search jobs',
          error: error.message,
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  /**
   * Get all skills from md.skills table
   * Returns array of {id, skill_name} objects
   */
  @Get('skills')
  async getSkills() {
    try {
      const skills = await this.jobsService.getSkills();
      return {
        success: true,
        count: skills.length,
        skills,
      };
    } catch (error) {
      throw new HttpException(
        {
          success: false,
          message: 'Failed to fetch skills',
          error: error.message,
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  /**
   * Get all industries from md.industries table
   * Returns array of {id, industry_name} objects
   */
  @Get('industries')
  async getIndustries() {
    try {
      const industries = await this.masterDataService.getIndustries();
      return {
        success: true,
        data: industries,
        status: {
          code: 200,
          message: 'Success',
        },
      };
    } catch (error) {
      throw new HttpException(
        {
          success: false,
          message: 'Failed to fetch industries',
          error: error.message,
          status: {
            code: 500,
            message: 'Internal Server Error',
          },
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  /**
   * Get all companies, optionally filtered by industry IDs
   * Query parameter: industryId - comma-separated industry IDs (e.g., "1,2,3")
   * Returns array of {id, company_name} objects
   */
  @Get('companies')
  async getCompanies(@Query('industryId') industryId?: string) {
    try {
      // Validate industryId format if provided
      if (industryId !== undefined && industryId !== '') {
        const ids = industryId.split(',');
        for (const id of ids) {
          const parsed = parseInt(id.trim(), 10);
          if (isNaN(parsed) || parsed <= 0) {
            throw new HttpException(
              {
                success: false,
                message: `Invalid industry ID: ${id}. Must be a positive integer.`,
                status: {
                  code: 400,
                  message: 'Bad Request',
                },
              },
              HttpStatus.BAD_REQUEST,
            );
          }
        }
      }

      const companies = await this.masterDataService.getCompanies(industryId);
      return {
        success: true,
        data: companies,
        status: {
          code: 200,
          message: 'Success',
        },
      };
    } catch (error) {
      if (error instanceof HttpException) {
        throw error;
      }
      throw new HttpException(
        {
          success: false,
          message: 'Failed to fetch companies',
          error: error.message,
          status: {
            code: 500,
            message: 'Internal Server Error',
          },
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  /**
   * Get all job roles, optionally filtered by industry IDs and/or company IDs
   * Query parameters:
   * - industryId: comma-separated industry IDs (e.g., "1,2,3")
   * - companyId: comma-separated company IDs (e.g., "1,2,3")
   * Returns array of {id, role_name} objects
   */
  @Get('job-roles')
  async getJobRoles(
    @Query('industryId') industryId?: string,
    @Query('companyId') companyId?: string,
  ) {
    try {
      // Validate industryId format if provided
      if (industryId !== undefined && industryId !== '') {
        const ids = industryId.split(',');
        for (const id of ids) {
          const parsed = parseInt(id.trim(), 10);
          if (isNaN(parsed) || parsed <= 0) {
            throw new HttpException(
              {
                success: false,
                message: `Invalid industry ID: ${id}. Must be a positive integer.`,
                status: {
                  code: 400,
                  message: 'Bad Request',
                },
              },
              HttpStatus.BAD_REQUEST,
            );
          }
        }
      }

      // Validate companyId format if provided
      if (companyId !== undefined && companyId !== '') {
        const ids = companyId.split(',');
        for (const id of ids) {
          const parsed = parseInt(id.trim(), 10);
          if (isNaN(parsed) || parsed <= 0) {
            throw new HttpException(
              {
                success: false,
                message: `Invalid company ID: ${id}. Must be a positive integer.`,
                status: {
                  code: 400,
                  message: 'Bad Request',
                },
              },
              HttpStatus.BAD_REQUEST,
            );
          }
        }
      }

      const jobRoles = await this.masterDataService.getJobRoles(
        industryId,
        companyId,
      );
      return {
        success: true,
        data: jobRoles,
        status: {
          code: 200,
          message: 'Success',
        },
      };
    } catch (error) {
      if (error instanceof HttpException) {
        throw error;
      }
      throw new HttpException(
        {
          success: false,
          message: 'Failed to fetch job roles',
          error: error.message,
          status: {
            code: 500,
            message: 'Internal Server Error',
          },
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  /**
   * Manually trigger a job fetch
   */
  @Post('fetch-now')
  async fetchJobsNow(
    @Body()
    body: {
      searchQueries?: string[];
      locations?: string[];
      maxResults?: number;
    },
  ) {
    try {
      await this.schedulerService.scheduleJobFetch('manual');
      return {
        success: true,
        message: 'Job fetch has been queued and will start shortly',
        data: {
          searchQueries: body.searchQueries || [
            'software engineer',
            'data scientist',
            'product manager',
          ],
          locations: body.locations || ['United States', 'Remote'],
          maxResults: body.maxResults || 100,
        },
      };
    } catch (error) {
      throw new HttpException(
        {
          success: false,
          message: 'Failed to schedule job fetch',
          error: error.message,
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  /**
   * Get the current status of the job fetch queue
   */
  @Get('fetch-status')
  async getFetchStatus() {
    try {
      const queueStatus = await this.schedulerService.getQueueStatus();
      const statistics = await this.jobsService.getJobStatistics();

      return {
        success: true,
        queue: queueStatus,
        database: statistics,
      };
    } catch (error) {
      throw new HttpException(
        {
          success: false,
          message: 'Failed to get fetch status',
          error: error.message,
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  /**
   * Get job fetch history
   */
  @Get('fetch-history')
  async getFetchHistory(@Query('limit') limit?: string) {
    try {
      const limitNum = limit ? parseInt(limit, 10) : 10;
      const history = await this.schedulerService.getJobHistory(limitNum);

      return {
        success: true,
        count: history.length,
        history,
      };
    } catch (error) {
      throw new HttpException(
        {
          success: false,
          message: 'Failed to get fetch history',
          error: error.message,
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  /**
   * Pause the job fetch queue
   */
  @Post('fetch-pause')
  async pauseFetch() {
    try {
      await this.schedulerService.pauseQueue();
      return {
        success: true,
        message: 'Job fetch queue has been paused',
      };
    } catch (error) {
      throw new HttpException(
        {
          success: false,
          message: 'Failed to pause job fetch queue',
          error: error.message,
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  /**
   * Resume the job fetch queue
   */
  @Post('fetch-resume')
  async resumeFetch() {
    try {
      await this.schedulerService.resumeQueue();
      return {
        success: true,
        message: 'Job fetch queue has been resumed',
      };
    } catch (error) {
      throw new HttpException(
        {
          success: false,
          message: 'Failed to resume job fetch queue',
          error: error.message,
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  /**
   * Clear all jobs from the queue
   */
  @Post('fetch-clear')
  async clearQueue() {
    try {
      await this.schedulerService.clearQueue();
      return {
        success: true,
        message: 'Job fetch queue has been cleared',
      };
    } catch (error) {
      throw new HttpException(
        {
          success: false,
          message: 'Failed to clear job fetch queue',
          error: error.message,
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  /**
   * Get recent jobs from the database
   */
  @Get('recent')
  async getRecentJobs(
    @Query('limit') limit?: string,
    @Query('offset') offset?: string,
  ) {
    try {
      const limitNum = limit ? parseInt(limit, 10) : 10;
      const offsetNum = offset ? parseInt(offset, 10) : 0;

      const jobs = await this.jobsService.getRecentJobs(limitNum, offsetNum);

      return {
        success: true,
        count: jobs.length,
        jobs,
      };
    } catch (error) {
      throw new HttpException(
        {
          success: false,
          message: 'Failed to get recent jobs',
          error: error.message,
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  /**
   * Get recommended jobs for Fresh Career Picks
   */
  @Get('recommended')
  async getRecommendedJobs(@Query('limit') limit?: string) {
    try {
      const limitNum = limit ? parseInt(limit, 10) : 5;

      const jobs = await this.jobsService.getRecommendedJobs(limitNum);

      return {
        success: true,
        count: jobs.length,
        jobs,
      };
    } catch (error) {
      throw new HttpException(
        {
          success: false,
          message: 'Failed to get recommended jobs',
          error: error.message,
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  /**
   * Get a single job by numeric id
   */
  @Get(':id')
  async getJobByIdRoute(@Param('id') id: string, @Req() request: any) {
    const numericId = parseInt(id, 10);
    if (isNaN(numericId) || numericId <= 0) {
      throw new HttpException(
        { success: false, message: 'Invalid job ID format' },
        HttpStatus.BAD_REQUEST,
      );
    }

    const job = await this.jobsService.getJobById(numericId);
    if (!job)
      throw new HttpException(
        { success: false, message: 'Job not found' },
        HttpStatus.NOT_FOUND,
      );

    // Try to enrich with artifact IDs if user is authenticated
    let optimizedResumeId: number | null = null;
    let coverLetterId: number | null = null;
    try {
      const authHeader = request.headers?.authorization;
      if (authHeader && job.api_job_id) {
        const token = authHeader.replace('Bearer ', '');
        const clerkPayload = await this.clerkClient.verifyToken(token);
        const clerkUserId = clerkPayload?.sub;
        if (clerkUserId) {
          const user = await this.usersService.findByClerkId(clerkUserId);
          if (user) {
            const artifacts = await this.jobsService.getJobArtifactsByApiJobId(
              user.id,
              job.api_job_id,
            );
            optimizedResumeId = artifacts.optimizedResumeId;
            coverLetterId = artifacts.coverLetterId;
          }
        }
      }
    } catch {
      // Non-critical — return job without artifact IDs
    }

    return { success: true, job, optimizedResumeId, coverLetterId };
  }

  /**
   * Get similar jobs based on title, skills, or company
   */
  @Get(':id/similar')
  async getSimilarJobs(
    @Param('id') id: string,
    @Query('limit') limit?: string,
    @Query('criteria') criteria?: string,
  ) {
    try {
      const jobId = parseInt(id, 10);
      if (isNaN(jobId) || jobId <= 0) {
        throw new HttpException(
          {
            success: false,
            message: 'Invalid job ID format',
            statusCode: 400,
          },
          HttpStatus.BAD_REQUEST,
        );
      }

      const limitNum = limit ? Math.min(parseInt(limit, 10), 20) : 6;
      const criteriaArray = criteria
        ? criteria.split(',').map((c) => c.trim())
        : ['title', 'skills', 'company'];

      const jobs = await this.jobsService.getSimilarJobs(
        jobId,
        limitNum,
        criteriaArray,
      );

      return {
        success: true,
        count: jobs.length,
        jobs,
      };
    } catch (error) {
      if (error instanceof HttpException) {
        throw error;
      }
      throw new HttpException(
        {
          success: false,
          message: 'Failed to fetch similar jobs',
          error: error.message,
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  /**
   * Get jobs by company
   */
  @Get('company/:companyId')
  async getJobsByCompany(
    @Param('companyId') companyId: string,
    @Query('limit') limit?: string,
    @Query('offset') offset?: string,
  ) {
    try {
      const id = parseInt(companyId, 10);
      const limitNum = limit ? parseInt(limit, 10) : 10;
      const offsetNum = offset ? parseInt(offset, 10) : 0;

      const jobs = await this.jobsService.getJobsByCompany(
        id,
        limitNum,
        offsetNum,
      );

      return {
        success: true,
        count: jobs.length,
        jobs,
      };
    } catch (error) {
      throw new HttpException(
        {
          success: false,
          message: 'Failed to get company jobs',
          error: error.message,
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  /**
   * Get job statistics
   */
  @Get('statistics')
  async getStatistics() {
    try {
      const statistics = await this.jobsService.getJobStatistics();

      return {
        success: true,
        statistics,
      };
    } catch (error) {
      throw new HttpException(
        {
          success: false,
          message: 'Failed to get job statistics',
          error: error.message,
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  /**
   * Manually trigger cleanup of old jobs
   */
  @Post('cleanup')
  async cleanupOldJobs(@Body() body: { daysOld?: number }) {
    try {
      const daysOld = body.daysOld || 90;
      const affectedCount = await this.jobsService.cleanupOldJobs(daysOld);

      return {
        success: true,
        message: `Marked ${affectedCount} jobs as inactive`,
        affectedCount,
      };
    } catch (error) {
      throw new HttpException(
        {
          success: false,
          message: 'Failed to cleanup old jobs',
          error: error.message,
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }
}
