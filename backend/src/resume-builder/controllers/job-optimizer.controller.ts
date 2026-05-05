import {
    Controller,
    Post,
    Get,
    Param,
    Body,
    UseGuards,
    Req,
    HttpException,
    HttpStatus,
    UnauthorizedException,
    NotFoundException,
    InternalServerErrorException,
    ForbiddenException,
    GatewayTimeoutException,
    BadRequestException,
} from '@nestjs/common';
import { ClerkAuthGuard } from '../../auth/guards/clerk-auth.guard';
import { UsersService } from '../../users/users.service';
import { AIOptimizerService } from '../services/ai-optimizer.service';
import { ResumeBuilderService } from '../services/resume-builder.service';
import { OptimizeResumeDto } from '../dto/optimize-resume.dto';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AgentAssignment } from '../../self-marketing/entities/agent-assignment.entity';
import { resolveEffectiveDelegation } from '../../self-marketing/delegation.guard';
import { EmailNotificationService } from '../../email/email-notification.service';
import { EmailCustomTags } from '../../email/email-custom-tags';
import { SubscriptionsService } from '../../subscriptions/subscriptions.service';
import { CreditTrackingService } from '../../subscriptions/credit-tracking.service';
import { NotificationService } from '../../notifications/notification.service';
import { NotificationTypeId } from '../../notifications/entities/notification.entity';

/**
 * JobOptimizerController
 * 
 * Handles AI-powered resume optimization endpoints.
 * Provides functionality to optimize existing resumes for specific job descriptions.
 * 
 * All endpoints require authentication via ClerkAuthGuard.
 * 
 * Validates: Requirements 11.1
 */
@Controller('resume-builder')
@UseGuards(ClerkAuthGuard)
export class JobOptimizerController {
    constructor(
        private readonly aiOptimizerService: AIOptimizerService,
        private readonly resumeBuilderService: ResumeBuilderService,
        private readonly usersService: UsersService,
        private readonly emailNotificationService: EmailNotificationService,
        private readonly subscriptionsService: SubscriptionsService,
        private readonly creditTrackingService: CreditTrackingService,
        private readonly notificationService: NotificationService,
        @InjectRepository(AgentAssignment)
        private readonly assignmentRepo: Repository<AgentAssignment>,
    ) { }

    /**
     * Optimize a resume for a specific job using AI
     * POST /api/resume-builder/optimize
     * 
     * Takes an existing resume and optimizes it for a specific job description.
     * Creates a new resume record with is_manual=false to mark it as AI-generated.
     * 
     * Error Handling:
     * - 401: User not authenticated
     * - 403: Unauthorized access to resume
     * - 404: Resume or template not found
     * - 500: AI service failure
     * - 504: AI service timeout
     * 
     * @param dto - OptimizeResumeDto containing resume_id, template_id, job_title, job_description
     * @param req - Express request object with authenticated user
     * @returns Success response with optimized resume data
     * 
     * Validates: Requirements 11.1, 11.2, 11.4, 12.2, 12.3, 12.4, 12.6
     */
    @Post('optimize')
    async optimizeResume(@Body() dto: OptimizeResumeDto, @Req() req: any) {
        try {
            const delegation = await resolveEffectiveDelegation(req, this.assignmentRepo, this.usersService, 'resume.write');
            if (!delegation) throw new NotFoundException('User not found');

            // SUBSCRIPTION CHECK: Can user create AI-optimized resume?
            const canCreate = await this.subscriptionsService.canPerformAction(
                delegation.userId,
                'resume',
                'ai_generated' // CRITICAL: Check job-tailored limit for AI-generated resumes
            );

            if (!canCreate.allowed) {
                throw new BadRequestException(canCreate.message || 'Cannot create resume - limit reached');
            }

            // Call AI optimizer service to optimize the resume
            const optimizationResult = await this.aiOptimizerService.optimizeResume(
                delegation.userId,
                dto,
                delegation.agentId,
            );
            const optimizedResume = optimizationResult.resume;

            // CONSUME LIMIT: Decrement remaining job-tailored count (only if new resume was created)
            // ai_generated resumes → remaining_jobs_tailor
            if (!optimizationResult.reusedExisting) {
                const consumeResult = await this.subscriptionsService.consumeLimit(
                    delegation.userId,
                    'resume',
                    'ai_generated' // CRITICAL: AI-generated resumes use job-tailored limit
                );

                if (!consumeResult.success) {
                    console.error(`[JobOptimizer] Failed to consume job-tailored limit for user ${delegation.userId}: ${consumeResult.message}`);
                    // Note: Resume was already created, so we don't throw error here
                    // This is logged for monitoring purposes
                } else {
                    // CREDIT TRACKING: Track job tailor usage
                    try {
                        const activeSubs = await this.subscriptionsService.getActiveSubscriptions(delegation.userId);
                        if (activeSubs.length > 0) {
                            await this.creditTrackingService.trackCreditUsage({
                                userId: delegation.userId,
                                subscriptionId: activeSubs[0].subscription_id,
                                userSubscriptionId: activeSubs[0].id,
                                creditType: 'job_tailor',
                                resumeId: optimizedResume.id,
                                createdBy: delegation.userId,
                            });
                        }
                    } catch (error) {
                        // Non-blocking: log error but don't fail the optimization
                        console.warn(`[JobOptimizer] Failed to track credit usage for user ${delegation.userId}:`, error);
                    }
                }
            }

            // Send email notification for AI-generated resume completion
            try {
                await this.emailNotificationService.sendToUserByTag({
                    userId: delegation.userId,
                    customTag: EmailCustomTags.STUDENT_RESUME_GENERATED,
                    role: 'STUDENT',
                    variables: {
                        name: optimizedResume.user?.first_name || optimizedResume.user?.email || 'User',
                        resume_headline: optimizedResume.headline || 'Your AI-Optimized Resume',
                    },
                    eventName: 'ai_resume_completed',
                    entityId: `${optimizedResume.id}`,
                    featureFlagKey: 'EMAIL_FEATURE_RESUME_TOOLS_ENABLED',
                });
            } catch (emailError) {
                // Log email error but don't fail the optimization
                console.error('Failed to send resume completion email:', emailError);
            }

            // Send in-app notification for tailored resume completion
            try {
                await this.notificationService.createForUser({
                    userId: delegation.userId,
                    senderId: delegation.userId,
                    type: NotificationTypeId.RESUME_TAILORED_COMPLETED,
                    subject: 'Tailored Resume Ready',
                    message: `Your tailored resume "${optimizedResume.headline || 'Resume'}" is ready for download!`,
                    redirectUrl: `/resume-builder/editor/${optimizedResume.id}`,
                });
            } catch (notifError) {
                // Non-blocking: log error but don't fail the optimization
                console.error('[JobOptimizer] Failed to send tailored resume notification:', notifError);
            }

            // Return success response with optimized resume data
            return {
                success: true,
                message: 'Resume optimized successfully',
                data: {
                    id: optimizedResume.id,
                    headline: optimizedResume.headline,
                    about: optimizedResume.about,
                    template_id: dto.template_id,
                    is_manual: optimizedResume.is_manual,
                    completeness_percent: optimizedResume.completeness_percent,
                    version: optimizedResume.version,
                    created_at: optimizedResume.created_on,
                    updated_at: optimizedResume.updated_on,
                    reused_existing: optimizationResult.reusedExisting,
                },
            };
        } catch (error) {
            // Log the error for debugging
            console.error('Resume optimization error:', error);

            // Handle resume not found (404)
            // Validates: Requirement 12.4
            if (error instanceof NotFoundException) {
                throw new NotFoundException(error.message || 'Resume or template not found');
            }

            // Handle unauthorized access (403)
            // Validates: Requirements 11.2, 11.4
            if (error instanceof ForbiddenException) {
                throw new ForbiddenException('Access denied to this resume');
            }

            // Handle AI service timeout (504)
            // Validates: Requirement 12.6
            if (error instanceof GatewayTimeoutException) {
                throw new GatewayTimeoutException(error.message || 'AI service timeout - please try again');
            }

            // Handle authentication errors (401)
            if (error instanceof UnauthorizedException) {
                throw error;
            }

            // Handle AI service failures and other internal errors (500)
            // Validates: Requirement 12.2
            if (error instanceof InternalServerErrorException) {
                throw new InternalServerErrorException(
                    error.message || 'AI service failed to optimize resume - please try again'
                );
            }

            // Re-throw any other HTTP exceptions as-is
            if (error instanceof HttpException) {
                throw error;
            }

            // Log and throw internal server error for unexpected errors
            console.error('Unexpected error during resume optimization:', error);
            throw new InternalServerErrorException(
                error.message || 'Failed to optimize resume. Please try again.'
            );
        }
    }

    @Get('optimize/existing/:jobId')
    async findExistingOptimization(@Param('jobId') jobIdParam: string, @Req() req: any) {
        const delegation = await resolveEffectiveDelegation(req, this.assignmentRepo, this.usersService, 'resume.read');
        if (!delegation) throw new NotFoundException('User not found');

        const jobId = Number(jobIdParam);
        if (!Number.isFinite(jobId) || jobId <= 0) {
            throw new HttpException('Invalid job id', HttpStatus.BAD_REQUEST);
        }

        const existingResume = await this.aiOptimizerService.findExistingOptimizedResumeForJob(delegation.userId, jobId);

        return {
            success: true,
            data: existingResume
                ? {
                    exists: true,
                    resume: {
                        id: existingResume.id,
                        headline: existingResume.headline,
                        status: existingResume.status,
                        updated_at: existingResume.updated_on,
                    },
                }
                : {
                    exists: false,
                    resume: null,
                },
        };
    }

    /**
     * Check if user can create a resume (subscription limit check)
     * GET /api/resume-builder/can-create-resume
     * 
     * Returns whether the user has reached their subscription limit
     * Used to show upgrade modal BEFORE user starts the optimization process
     * 
     * CRITICAL: This checks job-tailored limits (remaining_jobs_tailor) for AI-generated resumes
     */
    @Get('can-create-resume')
    async canCreateResume(@Req() req: any) {
        try {
            const delegation = await resolveEffectiveDelegation(req, this.assignmentRepo, this.usersService, 'resume.read');
            if (!delegation) throw new NotFoundException('User not found');

            // Check subscription limits for AI-generated resumes (job-tailored limit)
            const canCreate = await this.subscriptionsService.canPerformAction(
                delegation.userId,
                'resume',
                'ai_generated' // CRITICAL: Check job-tailored limit for AI-generated resumes
            );

            if (!canCreate.allowed) {
                // Get usage stats for the upgrade modal
                const usageStats = await this.subscriptionsService.getUsageStats(delegation.userId);

                return {
                    success: false,
                    allowed: false,
                    message: canCreate.message || 'Job-tailored resume limit reached',
                    featureType: 'job-tailored-resume',
                    usageStats,
                };
            }

            // Get usage stats for detailed information
            const usageStats = await this.subscriptionsService.getUsageStats(delegation.userId);

            return {
                success: true,
                allowed: true,
                message: 'You can create a job-tailored resume',
                data: {
                    canCreate: canCreate.allowed,
                    message: canCreate.message || null,
                    usage: usageStats ? {
                        current: usageStats.jobTailor.current,
                        max: usageStats.jobTailor.max,
                        remaining: usageStats.jobTailor.remaining,
                        planName: usageStats.planName,
                        planDurationDays: usageStats.planDurationDays,
                        endDate: usageStats.endDate,
                    } : null,
                },
            };
        } catch (error) {
            if (error instanceof HttpException) {
                throw error;
            }
            throw new InternalServerErrorException('Failed to check subscription limits');
        }
    }
}
