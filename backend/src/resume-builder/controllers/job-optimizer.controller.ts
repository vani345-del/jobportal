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
} from '@nestjs/common';
import { ClerkAuthGuard } from '../../auth/guards/clerk-auth.guard';
import { UsersService } from '../../users/users.service';
import { AIOptimizerService } from '../services/ai-optimizer.service';
import { ResumeBuilderService } from '../services/resume-builder.service';
import { OptimizeResumeDto } from '../dto/optimize-resume.dto';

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
            // Extract and validate authenticated user
            // Validates: Requirement 11.1
            const clerkUserId = req.user?.sub;
            if (!clerkUserId) {
                throw new UnauthorizedException('User not authenticated');
            }

            // Get user from database
            const user = await this.usersService.findByClerkId(clerkUserId);
            if (!user) {
                throw new NotFoundException('User not found');
            }

            // Call AI optimizer service to optimize the resume
            // This will throw specific errors for:
            // - NotFoundException: Resume not found (Requirement 12.4)
            // - NotFoundException: Template not found (Requirement 12.3)
            // - ForbiddenException: Unauthorized access (Requirement 11.2, 11.4)
            // - InternalServerErrorException: AI service failure (Requirement 12.2)
            // - GatewayTimeoutException: AI service timeout (Requirement 12.6)
            const optimizationResult = await this.aiOptimizerService.optimizeResume(
                user.id,
                dto,
            );
            const optimizedResume = optimizationResult.resume;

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
        const clerkUserId = req.user?.sub;
        if (!clerkUserId) {
            throw new UnauthorizedException('User not authenticated');
        }

        const user = await this.usersService.findByClerkId(clerkUserId);
        if (!user) {
            throw new NotFoundException('User not found');
        }

        const jobId = Number(jobIdParam);
        if (!Number.isFinite(jobId) || jobId <= 0) {
            throw new HttpException('Invalid job id', HttpStatus.BAD_REQUEST);
        }

        const existingResume = await this.aiOptimizerService.findExistingOptimizedResumeForJob(user.id, jobId);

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
}
