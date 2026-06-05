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
import { AtsOptimizerService } from '../services/ats-optimizer.service';
import { AtsAnalyzeDto } from '../dto/ats-analyze.dto';
import { AtsOptimizeDto } from '../dto/ats-optimize.dto';
import { NotificationService } from '../../notifications/notification.service';
import { NotificationTypeId } from '../../notifications/entities/notification.entity';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AgentAssignment } from '../../self-marketing/entities/agent-assignment.entity';
import { resolveEffectiveDelegation } from '../../self-marketing/delegation.guard';
import { ResumeBuilderService } from '../services/resume-builder.service';
import { Resume } from '../../profile/entities/resume.entity';
import { AgentManagedScope } from '../../shared/decorators/agent-managed-scope.decorator';

@AgentManagedScope('ats.read', 'resume.write')
@Controller('ats')
@UseGuards(ClerkAuthGuard)
export class AtsScannerController {
  constructor(
    private readonly atsScannerService: AtsScannerService,
    private readonly atsOptimizerService: AtsOptimizerService,
    private readonly resumeBuilderService: ResumeBuilderService,
    private readonly usersService: UsersService,
    private readonly subscriptionsService: SubscriptionsService,
    private readonly notificationService: NotificationService,
    @InjectRepository(AgentAssignment)
    private readonly assignmentRepo: Repository<AgentAssignment>,
    @InjectRepository(Resume)
    private readonly resumeRepo: Repository<Resume>,
  ) {}

  /**
   * Run an ATS analysis for a given resume and job description.
   * POST /api/ats/analyze
   */
  @Post('analyze')
  @UseGuards(RequireValidTrialGuard)
  async analyze(@Body() dto: AtsAnalyzeDto, @Req() req: any) {
    try {
      const delegation = await resolveEffectiveDelegation(
        req,
        this.assignmentRepo,
        this.usersService,
        'ats.read',
      );
      if (!delegation) throw new NotFoundException('User not found');

      // SUBSCRIPTION CHECK: Can user run ATS analysis?
      const canAnalyze = await this.subscriptionsService.canPerformAction(
        delegation.userId,
        'ats',
      );

      if (!canAnalyze.allowed) {
        throw new HttpException(
          {
            success: false,
            message: canAnalyze.message || 'ATS scan limit reached',
          },
          402,
        );
      }

      const { resume, report, atsRun } =
        await this.atsScannerService.analyzeResume(
          delegation.userId,
          dto.resume_id,
        );

      // CONSUME LIMIT: Decrement remaining ATS check count
      const consumeResult = await this.subscriptionsService.consumeLimit(
        delegation.userId,
        'ats',
      );

      if (!consumeResult.success) {
        console.error(
          `[ATS] Failed to consume ATS limit for user ${delegation.userId}: ${consumeResult.message}`,
        );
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
        console.error(
          '[ATS] Failed to send ATS check notification:',
          notifError,
        );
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
      const delegation = await resolveEffectiveDelegation(
        req,
        this.assignmentRepo,
        this.usersService,
        'ats.read',
      );
      if (!delegation) throw new NotFoundException('User not found');

      const summaries = await this.atsScannerService.getUserAtsSummaries(
        delegation.userId,
      );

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
      const delegation = await resolveEffectiveDelegation(
        req,
        this.assignmentRepo,
        this.usersService,
        'ats.read',
      );
      if (!delegation) throw new NotFoundException('User not found');

      const { resume, report } =
        await this.atsScannerService.getReportForResume(
          delegation.userId,
          resumeId,
        );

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
      const delegation = await resolveEffectiveDelegation(
        req,
        this.assignmentRepo,
        this.usersService,
        'ats.read',
      );
      if (!delegation) throw new NotFoundException('User not found');

      const runs = await this.atsScannerService.getHistoryForResume(
        delegation.userId,
        resumeId,
      );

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
      const delegation = await resolveEffectiveDelegation(
        req,
        this.assignmentRepo,
        this.usersService,
        'ats.read',
      );
      if (!delegation) throw new NotFoundException('User not found');

      const { resume, report, atsRun } =
        await this.atsScannerService.getReportForResumeRun(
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

  // ─────────────────────────────────────────────────────────────────────────
  // ATS Optimization endpoints (new — separate from ATS scanning pipeline)
  // ─────────────────────────────────────────────────────────────────────────

  /**
   * Trigger an ATS-driven resume optimization.
   * POST /api/ats/optimize
   *
   * Reads the ATS run report for the given resume and generates an ATS-optimized
   * version stored as a new row in cp.resumes. Does NOT modify ATS scoring logic.
   */
  @Post('optimize')
  async optimizeForAts(@Body() dto: AtsOptimizeDto, @Req() req: any) {
    try {
      const delegation = await resolveEffectiveDelegation(
        req,
        this.assignmentRepo,
        this.usersService,
        'resume.write',
      );
      if (!delegation) throw new NotFoundException('User not found');

      // Use the 'tailor' limit — ATS optimization counts against job-tailored resumes
      const canCreate = await this.subscriptionsService.canPerformAction(
        delegation.userId,
        'tailor',
      );

      if (!canCreate.allowed) {
        throw new HttpException(
          {
            success: false,
            message:
              canCreate.message ||
              'Resume optimization limit reached. Please upgrade your plan.',
            code: 'SUBSCRIPTION_LIMIT',
          },
          402,
        );
      }

      const { resume, templateSections, beforeScore, estimatedAfterScore } =
        await this.atsOptimizerService.optimizeForAts(delegation.userId, dto);

      // Consume the tailor limit - ATS optimization counts against job-tailored resumes
      await this.subscriptionsService.consumeLimit(
        delegation.userId,
        'tailor',
        'ai_generated',
      );

      return {
        success: true,
        message: 'ATS optimization completed',
        data: {
          optimized_resume_id: resume.id,
          headline: resume.headline,
          template_sections: templateSections,
          before_score: beforeScore,
          estimated_after_score: estimatedAfterScore,
        },
      };
    } catch (error) {
      if (error instanceof HttpException) throw error;
      console.error('[ATS-OPT] Optimization error:', error);
      throw new InternalServerErrorException(
        error?.message || 'Failed to optimize resume for ATS',
      );
    }
  }

  /**
   * Fetch result data needed by the ATS review page.
   * GET /api/ats/optimize/result/:optimizedResumeId
   *
   * Returns the source resume ID (from source_ats_run_id link) and the
   * list of improvements stored on the optimized resume for before/after diff.
   */
  @Get('optimize/result/:optimizedResumeId')
  async getOptimizeResult(
    @Param('optimizedResumeId', ParseIntPipe) optimizedResumeId: number,
    @Req() req: any,
  ) {
    try {
      const delegation = await resolveEffectiveDelegation(
        req,
        this.assignmentRepo,
        this.usersService,
        'resume.read',
      );
      if (!delegation) throw new NotFoundException('User not found');

      // Fetch the resume row directly using the repository
      const resume = await this.resumeRepo.findOne({
        where: { id: optimizedResumeId, user_id: delegation.userId },
      });

      if (!resume) throw new NotFoundException('Optimized resume not found');

      // Parse improvements from ats_report field (stored by AtsOptimizerService)
      let improvements: any[] = [];
      let sourceAtsRunId: number | null = null;

      if (resume.ats_report) {
        try {
          const meta = JSON.parse(resume.ats_report);
          if (meta._type === 'ats_optimizer_meta') {
            improvements = meta.improvements || [];
            sourceAtsRunId = meta.source_ats_run_id ?? null;
          }
        } catch {
          // ats_report may be a legacy ATS report JSON, not optimizer meta
        }
      }

      return {
        success: true,
        data: {
          optimized_resume_id: resume.id,
          headline: resume.headline,
          improvements,
          source_ats_run_id: sourceAtsRunId,
        },
      };
    } catch (error) {
      if (error instanceof HttpException) throw error;
      throw new InternalServerErrorException(
        'Failed to fetch optimization result',
      );
    }
  }
}
