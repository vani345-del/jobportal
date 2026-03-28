import {
    Controller,
    Get,
    Post,
    Patch,
    Delete,
    Param,
    Query,
    Body,
    UseGuards,
    Req,
    HttpException,
    HttpStatus,
    ParseIntPipe,
} from '@nestjs/common';
import { MyJobsService } from '../services/my-jobs.service';
import { ClerkAuthGuard } from '../../auth/guards/clerk-auth.guard';
import { UpdateJobStatusDto } from '../dto/update-job-status.dto';
import { TabFilter } from '../dto/job-filters.dto';
import { UsersService } from '../../users/users.service';

@Controller('my-jobs')
@UseGuards(ClerkAuthGuard)
export class MyJobsController {
    constructor(
        private readonly myJobsService: MyJobsService,
        private readonly usersService: UsersService,
    ) { }

    /**
     * Get user's tracked jobs with optional tab filtering
     * GET /api/my-jobs?tab=applied
     */
    @Get()
    async getJobs(@Query('tab') tab?: TabFilter, @Req() req?: any) {
        try {
            // Extract user ID from Clerk session
            const clerkUserId = req.user?.sub;
            if (!clerkUserId) {
                throw new HttpException(
                    {
                        success: false,
                        message: 'User not authenticated',
                    },
                    HttpStatus.UNAUTHORIZED,
                );
            }

            // Get internal user ID
            const user = await this.usersService.findByClerkId(clerkUserId);
            if (!user) {
                // New user — return empty list instead of 404
                return {
                    success: true,
                    data: [],
                    count: 0,
                };
            }

            const jobs = await this.myJobsService.getJobs(user.id, tab);

            return {
                success: true,
                data: jobs,
                count: jobs.length,
            };
        } catch (error) {
            if (error instanceof HttpException) {
                throw error;
            }
            throw new HttpException(
                {
                    success: false,
                    message: 'Failed to fetch jobs',
                    error: error.message,
                },
                HttpStatus.INTERNAL_SERVER_ERROR,
            );
        }
    }

    /**
     * Get summary counts for user's tracked jobs
     * GET /api/my-jobs/summary
     */
    @Get('summary')
    async getSummary(@Req() req?: any) {
        try {
            // Extract user ID from Clerk session
            const clerkUserId = req.user?.sub;
            if (!clerkUserId) {
                throw new HttpException(
                    {
                        success: false,
                        message: 'User not authenticated',
                    },
                    HttpStatus.UNAUTHORIZED,
                );
            }

            // Get internal user ID
            const user = await this.usersService.findByClerkId(clerkUserId);
            if (!user) {
                // New user — return empty summary instead of 404
                return {
                    success: true,
                    data: {
                        totalTracked: 0,
                        applicationsSubmitted: 0,
                        interviewStage: 0,
                        hasResume: false,
                        hasViewedJob: false,
                        hasApplied: false,
                        hasInterviewed: false,
                    },
                };
            }

            const summary = await this.myJobsService.getSummary(user.id);

            return {
                success: true,
                data: summary,
            };
        } catch (error) {
            if (error instanceof HttpException) {
                throw error;
            }
            throw new HttpException(
                {
                    success: false,
                    message: 'Failed to fetch summary',
                    error: error.message,
                },
                HttpStatus.INTERNAL_SERVER_ERROR,
            );
        }
    }

    /**
     * Mark a job as viewed
     * PATCH /api/my-jobs/:id/viewed
     */
    @Patch(':id/viewed')
    async markViewed(@Param('id', ParseIntPipe) id: number, @Req() req?: any) {
        try {
            const clerkUserId = req.user?.sub;
            if (!clerkUserId) {
                throw new HttpException({ success: false, message: 'User not authenticated' }, HttpStatus.UNAUTHORIZED);
            }
            const user = await this.usersService.findByClerkId(clerkUserId);
            if (!user) {
                throw new HttpException({ success: false, message: 'User not found' }, HttpStatus.NOT_FOUND);
            }
            await this.myJobsService.markViewed(user.id, id);
            return { success: true, message: 'Job marked as viewed' };
        } catch (error) {
            if (error instanceof HttpException) throw error;
            throw new HttpException({ success: false, message: 'Failed to mark job as viewed', error: error.message }, HttpStatus.INTERNAL_SERVER_ERROR);
        }
    }

    /**
     * Update job status
     * PATCH /api/my-jobs/:id/status
     */
    @Patch(':id/status')
    async updateStatus(
        @Param('id', ParseIntPipe) id: number,
        @Body() updateStatusDto: UpdateJobStatusDto,
        @Req() req?: any,
    ) {
        try {
            // Extract user ID from Clerk session
            const clerkUserId = req.user?.sub;
            if (!clerkUserId) {
                throw new HttpException(
                    {
                        success: false,
                        message: 'User not authenticated',
                    },
                    HttpStatus.UNAUTHORIZED,
                );
            }

            // Get internal user ID
            const user = await this.usersService.findByClerkId(clerkUserId);
            if (!user) {
                throw new HttpException(
                    {
                        success: false,
                        message: 'User not found',
                    },
                    HttpStatus.NOT_FOUND,
                );
            }

            const job = await this.myJobsService.updateStatus(
                user.id,
                id,
                updateStatusDto.status,
            );

            return {
                success: true,
                message: 'Job status updated successfully',
                data: job,
            };
        } catch (error) {
            if (error instanceof HttpException) {
                throw error;
            }
            throw new HttpException(
                {
                    success: false,
                    message: 'Failed to update job status',
                    error: error.message,
                },
                HttpStatus.INTERNAL_SERVER_ERROR,
            );
        }
    }

    /**
     * Ensure a job tracking entry exists for context flows
     * POST /api/my-jobs/ensure
     */
    @Post('ensure')
    async ensureTracking(@Body('jobId') jobId: number, @Req() req?: any) {
        try {
            const clerkUserId = req.user?.sub;
            if (!clerkUserId) {
                throw new HttpException(
                    {
                        success: false,
                        message: 'User not authenticated',
                    },
                    HttpStatus.UNAUTHORIZED,
                );
            }

            const user = await this.usersService.findByClerkId(clerkUserId);
            if (!user) {
                throw new HttpException(
                    {
                        success: false,
                        message: 'User not found',
                    },
                    HttpStatus.NOT_FOUND,
                );
            }

            const job = await this.myJobsService.ensureTracking(user.id, jobId);

            return {
                success: true,
                message: 'Job tracked successfully',
                data: job,
            };
        } catch (error) {
            if (error instanceof HttpException) {
                throw error;
            }
            throw new HttpException(
                {
                    success: false,
                    message: 'Failed to ensure job tracking',
                    error: error.message,
                },
                HttpStatus.INTERNAL_SERVER_ERROR,
            );
        }
    }

    /**
     * Create a new job tracking entry (save a job)
     * POST /api/my-jobs
     */
    @Post()
    async createTracking(@Body('jobId') jobId: number, @Req() req?: any) {
        try {
            // Extract user ID from Clerk session
            const clerkUserId = req.user?.sub;
            if (!clerkUserId) {
                throw new HttpException(
                    {
                        success: false,
                        message: 'User not authenticated',
                    },
                    HttpStatus.UNAUTHORIZED,
                );
            }

            // Get internal user ID
            const user = await this.usersService.findByClerkId(clerkUserId);
            if (!user) {
                throw new HttpException(
                    {
                        success: false,
                        message: 'User not found',
                    },
                    HttpStatus.NOT_FOUND,
                );
            }

            const job = await this.myJobsService.createTracking(user.id, jobId);

            return {
                success: true,
                message: 'Job saved successfully',
                data: job,
            };
        } catch (error) {
            if (error instanceof HttpException) {
                throw error;
            }
            throw new HttpException(
                {
                    success: false,
                    message: 'Failed to save job',
                    error: error.message,
                },
                HttpStatus.INTERNAL_SERVER_ERROR,
            );
        }
    }

    /**
     * Delete job tracking entry (unsave)
     * DELETE /api/my-jobs/:id
     */
    @Delete(':id')
    async deleteTracking(@Param('id', ParseIntPipe) id: number, @Req() req?: any) {
        try {
            // Extract user ID from Clerk session
            const clerkUserId = req.user?.sub;
            if (!clerkUserId) {
                throw new HttpException(
                    {
                        success: false,
                        message: 'User not authenticated',
                    },
                    HttpStatus.UNAUTHORIZED,
                );
            }

            // Get internal user ID
            const user = await this.usersService.findByClerkId(clerkUserId);
            if (!user) {
                throw new HttpException(
                    {
                        success: false,
                        message: 'User not found',
                    },
                    HttpStatus.NOT_FOUND,
                );
            }

            await this.myJobsService.deleteTracking(user.id, id);

            return {
                success: true,
                message: 'Job removed from tracking',
            };
        } catch (error) {
            if (error instanceof HttpException) {
                throw error;
            }
            throw new HttpException(
                {
                    success: false,
                    message: 'Failed to remove job',
                    error: error.message,
                },
                HttpStatus.INTERNAL_SERVER_ERROR,
            );
        }
    }

    /**
     * Get a single job by ID
     * GET /api/my-jobs/:id
     */
    @Get(':id')
    async getJobById(@Param('id', ParseIntPipe) id: number, @Req() req?: any) {
        try {
            // Extract user ID from Clerk session
            const clerkUserId = req.user?.sub;
            if (!clerkUserId) {
                throw new HttpException(
                    {
                        success: false,
                        message: 'User not authenticated',
                    },
                    HttpStatus.UNAUTHORIZED,
                );
            }

            // Get internal user ID
            const user = await this.usersService.findByClerkId(clerkUserId);
            if (!user) {
                throw new HttpException(
                    {
                        success: false,
                        message: 'User not found',
                    },
                    HttpStatus.NOT_FOUND,
                );
            }

            const job = await this.myJobsService.getJobById(user.id, id);

            return {
                success: true,
                data: job,
            };
        } catch (error) {
            if (error instanceof HttpException) {
                throw error;
            }
            throw new HttpException(
                {
                    success: false,
                    message: 'Failed to fetch job',
                    error: error.message,
                },
                HttpStatus.INTERNAL_SERVER_ERROR,
            );
        }
    }
}
