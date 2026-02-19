import {
  Controller,
  Post,
  Get,
  Body,
  Param,
  Query,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { JobsService } from '../services/jobs.service';
import { SchedulerService } from '../../scheduler/scheduler.service';

@Controller('jobs')
export class JobsController {
  constructor(
    private readonly jobsService: JobsService,
    private readonly schedulerService: SchedulerService,
  ) { }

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
