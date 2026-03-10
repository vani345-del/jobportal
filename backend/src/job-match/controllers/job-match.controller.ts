import {
    Controller,
    Get,
    Post,
    Patch,
    Param,
    Body,
    Req,
    Query,
    UseGuards,
    ParseIntPipe,
    HttpCode,
    HttpStatus,
} from '@nestjs/common';
import { ClerkAuthGuard } from '../../auth/guards/clerk-auth.guard';
import { UsersService } from '../../users/users.service';
import { JobMatchService } from '../services/job-match.service';
import { CreateJobMatchDto } from '../dto/create-job-match.dto';
import { UpdateJobMatchStatusDto } from '../dto/update-job-match-status.dto';

@Controller('job-match')
@UseGuards(ClerkAuthGuard)
export class JobMatchController {
    constructor(
        private readonly jobMatchService: JobMatchService,
        private readonly usersService: UsersService,
    ) {}

    /**
     * POST /api/job-match/analyze
     * Start a new AI job match analysis
     */
    @Post('analyze')
    async analyze(@Req() req: any, @Body() dto: CreateJobMatchDto) {
        const clerkUserId = req.user?.sub;
        const user = await this.usersService.findByClerkId(clerkUserId);
        if (!user) throw new Error('User not found');
        const result = await this.jobMatchService.createAndAnalyze(user.id, dto);
        return { success: true, data: result };
    }

    /**
     * GET /api/job-match/history
     * Get all job match results for the current user
     */
    @Get('history')
    async getHistory(
        @Req() req: any,
        @Query('limit') limit?: string,
        @Query('offset') offset?: string,
    ) {
        const clerkUserId = req.user?.sub;
        const user = await this.usersService.findByClerkId(clerkUserId);
        if (!user) throw new Error('User not found');
        const result = await this.jobMatchService.findByUser(
            user.id,
            limit ? parseInt(limit) : 20,
            offset ? parseInt(offset) : 0,
        );
        return { success: true, data: result.data, total: result.total };
    }

    /**
     * GET /api/job-match/result/:id
     * Get a single job match result
     */
    @Get('result/:id')
    async getResult(@Req() req: any, @Param('id', ParseIntPipe) id: number) {
        const clerkUserId = req.user?.sub;
        const user = await this.usersService.findByClerkId(clerkUserId);
        if (!user) throw new Error('User not found');
        const result = await this.jobMatchService.findOne(id, user.id);
        return { success: true, data: result };
    }

    /**
     * PATCH /api/job-match/result/:id/status
     * Update flags: isApplied, isSaved, isViewed, isShared
     */
    @Patch('result/:id/status')
    async updateStatus(
        @Req() req: any,
        @Param('id', ParseIntPipe) id: number,
        @Body() dto: UpdateJobMatchStatusDto,
    ) {
        const clerkUserId = req.user?.sub;
        const user = await this.usersService.findByClerkId(clerkUserId);
        if (!user) throw new Error('User not found');
        const result = await this.jobMatchService.updateStatus(id, user.id, dto);
        return { success: true, data: result };
    }

    /**
     * POST /api/job-match/result/:id/apply
     * Confirm application: creates/updates job in cp.jobs, marks applied in job_match_results
     */
    @Post('result/:id/apply')
    @HttpCode(HttpStatus.OK)
    async applyFromMatch(@Req() req: any, @Param('id', ParseIntPipe) id: number) {
        const clerkUserId = req.user?.sub;
        const user = await this.usersService.findByClerkId(clerkUserId);
        if (!user) throw new Error('User not found');
        const { result, jobLink } = await this.jobMatchService.applyFromMatch(id, user.id);
        return { success: true, data: result, jobLink };
    }

    /**
     * GET /api/job-match/saved-jobs
     * Get user's saved jobs for the Select Saved Job tab
     */
    @Get('saved-jobs')
    async getSavedJobs(@Req() req: any) {
        const clerkUserId = req.user?.sub;
        const user = await this.usersService.findByClerkId(clerkUserId);
        if (!user) throw new Error('User not found');
        const jobs = await this.jobMatchService.getSavedJobsForUser(user.id);
        return { success: true, data: jobs };
    }

    /**
     * GET /api/job-match/resumes
     * Get user's resumes for the resume selection section
     */
    @Get('resumes')
    async getResumes(@Req() req: any) {
        const clerkUserId = req.user?.sub;
        const user = await this.usersService.findByClerkId(clerkUserId);
        if (!user) throw new Error('User not found');
        const resumes = await this.jobMatchService.getResumesForUser(user.id);
        return { success: true, data: resumes };
    }
}
