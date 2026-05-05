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
    NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ClerkAuthGuard } from '../../auth/guards/clerk-auth.guard';
import { RequireValidTrialGuard } from '../../subscriptions/decorators/check-subscription.decorator';
import { SubscriptionsService } from '../../subscriptions/subscriptions.service';
import { UsersService } from '../../users/users.service';
import { JobMatchService } from '../services/job-match.service';
import { CreateJobMatchDto } from '../dto/create-job-match.dto';
import { UpdateJobMatchStatusDto } from '../dto/update-job-match-status.dto';
import { NotificationService } from '../../notifications/notification.service';
import { NotificationTypeId } from '../../notifications/entities/notification.entity';
import { AgentAssignment } from '../../self-marketing/entities/agent-assignment.entity';
import { resolveEffectiveDelegation } from '../../self-marketing/delegation.guard';

@Controller('job-match')
@UseGuards(ClerkAuthGuard)
export class JobMatchController {
    constructor(
        private readonly jobMatchService: JobMatchService,
        private readonly usersService: UsersService,
        private readonly subscriptionsService: SubscriptionsService,
        private readonly notificationService: NotificationService,
        @InjectRepository(AgentAssignment)
        private readonly assignmentRepo: Repository<AgentAssignment>,
    ) { }

    /**
     * GET /api/job-match/can-create
     * Check if user can create a job match (subscription pre-check)
     */
    @Get('can-create')
    async canCreateJobMatch(@Req() req: any) {
        const delegation = await resolveEffectiveDelegation(req, this.assignmentRepo, this.usersService, 'job-match.read');
        if (!delegation) throw new NotFoundException('User not found');

        const canCreate = await this.subscriptionsService.canPerformAction(
            delegation.userId,
            'match'
        );

        if (!canCreate.allowed) {
            // Get usage stats for the upgrade modal
            const usageStats = await this.subscriptionsService.getUsageStats(delegation.userId);

            return {
                success: false,
                allowed: false,
                message: canCreate.message || 'Job match limit reached',
                featureType: 'match',
                usageStats,
            };
        }

        return {
            success: true,
            allowed: true,
            message: 'You can create a job match',
        };
    }

    /**
     * POST /api/job-match/analyze
     * Start a new AI job match analysis
     */
    @Post('analyze')
    @UseGuards(RequireValidTrialGuard)
    async analyze(@Req() req: any, @Body() dto: CreateJobMatchDto) {
        const delegation = await resolveEffectiveDelegation(req, this.assignmentRepo, this.usersService, 'job-match.write');
        if (!delegation) throw new NotFoundException('User not found');

        // SUBSCRIPTION CHECK: Can user run job match analysis?
        const canMatch = await this.subscriptionsService.canPerformAction(
            delegation.userId,
            'match'
        );

        if (!canMatch.allowed) {
            throw new NotFoundException(canMatch.message || 'Job match limit reached');
        }

        const result = await this.jobMatchService.createAndAnalyze(delegation.userId, dto);

        // CONSUME LIMIT: Decrement remaining job match count
        const consumeResult = await this.subscriptionsService.consumeLimit(
            delegation.userId,
            'match'
        );

        if (!consumeResult.success) {
            console.error(`[JobMatch] Failed to consume job match limit for user ${delegation.userId}: ${consumeResult.message}`);
            // Note: Job match was already created, so we don't throw error here
            // This is logged for monitoring purposes
        }

        // Send in-app notification for job match completion
        try {
            await this.notificationService.createForUser({
                userId: delegation.userId,
                senderId: delegation.userId,
                type: NotificationTypeId.RESUME_JOB_MATCH_COMPLETED,
                subject: 'Job Match Completed',
                message: `Your job match analysis is complete. Match score: ${result.matchScore || 'N/A'}`,
                redirectUrl: '/job-match/history',
            });
        } catch (notifError) {
            // Non-blocking: log error but don't fail the match
            console.error('[JobMatch] Failed to send job match notification:', notifError);
        }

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
        const delegation = await resolveEffectiveDelegation(req, this.assignmentRepo, this.usersService, 'job-match.read');
        if (!delegation) throw new NotFoundException('User not found');
        const result = await this.jobMatchService.findByUser(
            delegation.userId,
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
        const delegation = await resolveEffectiveDelegation(req, this.assignmentRepo, this.usersService, 'job-match.read');
        if (!delegation) throw new NotFoundException('User not found');
        const result = await this.jobMatchService.findOne(id, delegation.userId);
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
        const delegation = await resolveEffectiveDelegation(req, this.assignmentRepo, this.usersService, 'job-match.write');
        if (!delegation) throw new NotFoundException('User not found');
        const result = await this.jobMatchService.updateStatus(id, delegation.userId, dto);
        return { success: true, data: result };
    }

    /**
     * POST /api/job-match/result/:id/apply
     * Confirm application: creates/updates job in cp.jobs, marks applied in job_match_results
     */
    @Post('result/:id/apply')
    @HttpCode(HttpStatus.OK)
    async applyFromMatch(@Req() req: any, @Param('id', ParseIntPipe) id: number) {
        const delegation = await resolveEffectiveDelegation(req, this.assignmentRepo, this.usersService, 'job-match.write');
        if (!delegation) throw new NotFoundException('User not found');
        const { result, jobLink } = await this.jobMatchService.applyFromMatch(id, delegation.userId, delegation.agentId);
        return { success: true, data: result, jobLink };
    }

    /**
     * GET /api/job-match/saved-jobs
     * Get user's saved jobs for the Select Saved Job tab
     */
    @Get('saved-jobs')
    async getSavedJobs(@Req() req: any) {
        const delegation = await resolveEffectiveDelegation(req, this.assignmentRepo, this.usersService, 'job-match.read');
        if (!delegation) throw new NotFoundException('User not found');
        const jobs = await this.jobMatchService.getSavedJobsForUser(delegation.userId);
        return { success: true, data: jobs };
    }

    /**
     * GET /api/job-match/resumes
     * Get user's resumes for the resume selection section
     */
    @Get('resumes')
    async getResumes(@Req() req: any) {
        const delegation = await resolveEffectiveDelegation(req, this.assignmentRepo, this.usersService, 'job-match.read');
        if (!delegation) throw new NotFoundException('User not found');
        const resumes = await this.jobMatchService.getResumesForUser(delegation.userId);
        return { success: true, data: resumes };
    }
}
