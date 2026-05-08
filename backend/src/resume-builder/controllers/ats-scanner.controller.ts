import {
    Body,
    Controller,
    Get,
    HttpException,
    InternalServerErrorException,
    NotFoundException,
    Param,
    ParseIntPipe,
    Post,
    Req,
    UseGuards,
} from '@nestjs/common';
import { ClerkAuthGuard } from '../../auth/guards/clerk-auth.guard';
import { RequireValidTrialGuard } from '../../subscriptions/decorators/check-subscription.decorator';
import { SubscriptionsService } from '../../subscriptions/subscriptions.service';
import { UsersService } from '../../users/users.service';
import { AtsScannerService } from '../services/ats-scanner.service';
import { AtsAnalyzeDto } from '../dto/ats-analyze.dto';
import { NotificationService } from '../../notifications/notification.service';
import { NotificationTypeId } from '../../notifications/entities/notification.entity';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AgentAssignment } from '../../self-marketing/entities/agent-assignment.entity';
import { resolveEffectiveDelegation } from '../../self-marketing/delegation.guard';

@Controller('ats')
@UseGuards(ClerkAuthGuard)
export class AtsScannerController {
    constructor(
        private readonly atsScannerService: AtsScannerService,
        private readonly usersService: UsersService,
        private readonly subscriptionsService: SubscriptionsService,
        private readonly notificationService: NotificationService,
        @InjectRepository(AgentAssignment)
        private readonly assignmentRepo: Repository<AgentAssignment>,
    ) { }

    /**
     * Run an ATS analysis for a given resume and job description.
     * POST /api/ats/analyze
     */
    @Post('analyze')
    @UseGuards(RequireValidTrialGuard)
    async analyze(@Body() dto: AtsAnalyzeDto, @Req() req: any) {
        try {
            const delegation = await resolveEffectiveDelegation(req, this.assignmentRepo, this.usersService, 'ats.read');
            if (!delegation) throw new NotFoundException('User not found');

            // SUBSCRIPTION CHECK: Can user run ATS analysis?
            const canAnalyze = await this.subscriptionsService.canPerformAction(
                delegation.userId,
                'ats'
            );

            if (!canAnalyze.allowed) {
                throw new HttpException(
                    { success: false, message: canAnalyze.message || 'ATS scan limit reached' },
                    402
                );
            }

            const { resume, report, atsRun } = await this.atsScannerService.analyzeResume(delegation.userId, dto.resume_id);

            // CONSUME LIMIT: Decrement remaining ATS check count
            const consumeResult = await this.subscriptionsService.consumeLimit(
                delegation.userId,
                'ats'
            );

            if (!consumeResult.success) {
                console.error(`[ATS] Failed to consume ATS limit for user ${delegation.userId}: ${consumeResult.message}`);
                // Note: ATS analysis was already completed, so we don't throw error here
                // This is logged for monitoring purposes
            }

            // Send in-app notification for ATS check completion
            try {
                await this.notificationService.createForUser({
                    userId: delegation.userId,
                    senderId: delegation.userId,
                    type: NotificationTypeId.RESUME_ATS_CHECK_COMPLETED,
                    subject: 'ATS Check Completed',
                    message: `Your ATS check for "${resume.file_name || resume.headline || 'Resume'}" is complete. Score: ${report.overall_score}/100`,
                    redirectUrl: `/ats-check/report/${resume.id}`,
                });
            } catch (notifError) {
                // Non-blocking: log error but don't fail the analysis
                console.error('[ATS] Failed to send ATS check notification:', notifError);
            }

            return {
                success: true,
                message: 'ATS analysis completed successfully',
                data: {
                    resume_id: resume.id,
                    run_id: atsRun.id,
                    resume_name: resume.file_name || resume.headline || 'Resume',
                    score: report.overall_score,
                    issues_count: report.issues_count,
                    analyzed_on: atsRun.created_on,
                    report,
                },
            };
        } catch (error) {
            if (error instanceof HttpException) {
                throw error;
            }
            throw new InternalServerErrorException('Failed to analyze resume');
        }
    }

    /**
     * List ATS reports for the current user ("My Resume Scores").
     * GET /api/ats/reports
     */
    @Get('reports')
    async listReports(@Req() req: any) {
        try {
            const delegation = await resolveEffectiveDelegation(req, this.assignmentRepo, this.usersService, 'ats.read');
            if (!delegation) throw new NotFoundException('User not found');

            const summaries = await this.atsScannerService.getUserAtsSummaries(delegation.userId);

            return {
                success: true,
                data: summaries.map(({ resume, report }) => ({
                    resume_id: resume.id,
                    resume_name: resume.file_name || resume.headline || 'Resume',
                    score: report.overall_score,
                    analyzed_on: resume.ats_last_scanned_on || resume.updated_on,
                    file_name: resume.file_name,
                })),
            };
        } catch (error) {
            if (error instanceof HttpException) {
                throw error;
            }
            throw new InternalServerErrorException('Failed to fetch ATS reports');
        }
    }

    /**
     * Get a single ATS report for a specific resume.
     * GET /api/ats/reports/:resumeId
     */
    @Get('reports/:resumeId')
    async getReport(
        @Param('resumeId', ParseIntPipe) resumeId: number,
        @Req() req: any,
    ) {
        try {
            const delegation = await resolveEffectiveDelegation(req, this.assignmentRepo, this.usersService, 'ats.read');
            if (!delegation) throw new NotFoundException('User not found');

            const { resume, report } = await this.atsScannerService.getReportForResume(delegation.userId, resumeId);

            return {
                success: true,
                data: {
                    resume_id: resume.id,
                    resume_name: resume.file_name || resume.headline || 'Resume',
                    score: report.overall_score,
                    issues_count: report.issues_count,
                    analyzed_on: resume.ats_last_scanned_on || resume.updated_on,
                    report,
                },
            };
        } catch (error) {
            if (error instanceof HttpException) {
                throw error;
            }
            throw new InternalServerErrorException('Failed to fetch ATS report');
        }
    }

    /**
     * Get ATS run history for a resume.
     * GET /api/ats/reports/:resumeId/history
     */
    @Get('reports/:resumeId/history')
    async getReportHistory(
        @Param('resumeId', ParseIntPipe) resumeId: number,
        @Req() req: any,
    ) {
        try {
            const delegation = await resolveEffectiveDelegation(req, this.assignmentRepo, this.usersService, 'ats.read');
            if (!delegation) throw new NotFoundException('User not found');

            const runs = await this.atsScannerService.getHistoryForResume(delegation.userId, resumeId);

            return {
                success: true,
                data: runs.map((run) => ({
                    run_id: run.id,
                    resume_id: run.resume_id,
                    score: run.score,
                    issues_count: run.result_json?.issues_count ?? 0,
                    analyzed_on: run.created_on,
                    snapshot_version: run.snapshot_version ?? null,
                })),
            };
        } catch (error) {
            if (error instanceof HttpException) {
                throw error;
            }
            throw new InternalServerErrorException('Failed to fetch ATS history');
        }
    }

    /**
     * Get a specific ATS report run for a resume.
     * GET /api/ats/reports/:resumeId/run/:runId
     */
    @Get('reports/:resumeId/run/:runId')
    async getReportRun(
        @Param('resumeId', ParseIntPipe) resumeId: number,
        @Param('runId', ParseIntPipe) runId: number,
        @Req() req: any,
    ) {
        try {
            const delegation = await resolveEffectiveDelegation(req, this.assignmentRepo, this.usersService, 'ats.read');
            if (!delegation) throw new NotFoundException('User not found');

            const { resume, report, atsRun } = await this.atsScannerService.getReportForResumeRun(
                delegation.userId,
                resumeId,
                runId,
            );

            return {
                success: true,
                data: {
                    resume_id: resume.id,
                    run_id: atsRun.id,
                    resume_name: resume.file_name || resume.headline || 'Resume',
                    score: report.overall_score,
                    issues_count: report.issues_count,
                    analyzed_on: atsRun.created_on,
                    report,
                },
            };
        } catch (error) {
            if (error instanceof HttpException) {
                throw error;
            }
            throw new InternalServerErrorException('Failed to fetch ATS report');
        }
    }
}
