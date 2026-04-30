import {
    Controller,
    Get,
    Post,
    Put,
    Delete,
    Param,
    Body,
    UseGuards,
    Req,
    Res,
    HttpException,
    HttpStatus,
    ParseIntPipe,
} from '@nestjs/common';
import type { Response } from 'express';
import { Throttle } from '@nestjs/throttler';
import { ClerkAuthGuard } from '../../auth/guards/clerk-auth.guard';
import { RequireValidTrialGuard } from '../../subscriptions/decorators/check-subscription.decorator';
import { SubscriptionsService } from '../../subscriptions/subscriptions.service';
import { CreditTrackingService } from '../../subscriptions/credit-tracking.service';
import { UsersService } from '../../users/users.service';
import { CoverLettersService } from '../services/cover-letters.service';
import { GenerateCoverLetterDto } from '../dto/generate-cover-letter.dto';
import { UpdateCoverLetterDto } from '../dto/update-cover-letter.dto';
import { SwitchTemplateDto } from '../dto/switch-template.dto';
import { CoverLetterTemplate } from '../entities/cover-letter-template.entity';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AgentAssignment } from '../../self-marketing/entities/agent-assignment.entity';
import { resolveEffectiveDelegation } from '../../self-marketing/delegation.guard';

function normalizePreviewText(value?: string | null, maxLength = 280): string {
    const cleaned = (value || '')
        .replace(/\s+/g, ' ')
        .trim();
    if (!cleaned) return '';
    return cleaned.length > maxLength ? `${cleaned.slice(0, maxLength - 1)}...` : cleaned;
}

function extractCoverLetterPreviewText(bodyJson?: Record<string, any> | null): string {
    if (!bodyJson || typeof bodyJson !== 'object') return '';

    const priorityKeys = [
        'opening_paragraph',
        'body_paragraph_1',
        'body_paragraph_2',
        'closing_paragraph',
        'body',
        'content',
    ];

    const prioritized = priorityKeys
        .map((key) => bodyJson[key])
        .filter((value) => typeof value === 'string' && value.trim().length > 0) as string[];

    if (prioritized.length > 0) {
        return normalizePreviewText(prioritized.join(' '));
    }

    const firstString = Object.values(bodyJson).find((value) => typeof value === 'string' && value.trim().length > 0) as string | undefined;
    return normalizePreviewText(firstString);
}

function normalizeFilenameSegment(value?: string | null, fallback = ''): string {
    const segment = (value || '')
        .replace(/[\\/:*?"<>|]+/g, '')
        .replace(/[\x00-\x1f]+/g, '')
        .replace(/\s+/g, '_')
        .replace(/_+/g, '_')
        .replace(/^_+|_+$/g, '');
    return segment || fallback;
}

function buildCoverLetterDownloadBaseName(user: any, coverLetter: any): string {
    const fullName = normalizeFilenameSegment(
        `${user?.first_name || ''} ${user?.last_name || ''}`,
        'User',
    );
    const role = normalizeFilenameSegment(
        coverLetter?.title || coverLetter?.job_title || coverLetter?.bodyJson?.job_title,
        'Role',
    );
    return [fullName, 'CoverLetter', role].join('_');
}

@Controller('cover-letters')
@UseGuards(ClerkAuthGuard)
export class CoverLettersController {
    constructor(
        private readonly coverLettersService: CoverLettersService,
        private readonly usersService: UsersService,
        private readonly subscriptionsService: SubscriptionsService,
        private readonly creditTrackingService: CreditTrackingService,
        @InjectRepository(AgentAssignment)
        private readonly assignmentRepo: Repository<AgentAssignment>,
    ) { }

    /**
     * Check if user can create a cover letter (subscription pre-check)
     * GET /api/cover-letters/can-create
     */
    @Get('can-create')
    async canCreateCoverLetter(@Req() req: any) {
        try {
            const delegation = await resolveEffectiveDelegation(req, this.assignmentRepo, this.usersService, 'coverletter.read');
            if (!delegation) throw new HttpException({ success: false, message: 'User not found' }, HttpStatus.NOT_FOUND);

            const canCreate = await this.subscriptionsService.canPerformAction(
                delegation.userId,
                'cover_letter'
            );

            // Always get usage stats for display on frontend
            const usageStats = await this.subscriptionsService.getUsageStats(delegation.userId);

            if (!canCreate.allowed) {
                return {
                    success: false,
                    allowed: false,
                    message: canCreate.message || 'Cover letter limit reached',
                    featureType: 'cover_letter',
                    usageStats,
                };
            }

            return {
                success: true,
                allowed: true,
                message: 'You can create a cover letter',
                usageStats, // Include usage stats even when allowed
            };
        } catch (error) {
            if (error instanceof HttpException) {
                throw error;
            }
            throw new HttpException(
                {
                    success: false,
                    message: 'Failed to check cover letter creation permission',
                    error: error.message,
                },
                HttpStatus.INTERNAL_SERVER_ERROR,
            );
        }
    }

    /**
     * Generate AI cover letter content
     * POST /api/cover-letters/generate
     * Rate limited to 10 requests per hour per user
     */
    @Post('generate')
    @UseGuards(RequireValidTrialGuard)
    @Throttle({ default: { limit: 10, ttl: 3600000 } }) // 10 requests per hour
    async generate(@Body() dto: GenerateCoverLetterDto, @Req() req: any) {
        try {
            const delegation = await resolveEffectiveDelegation(req, this.assignmentRepo, this.usersService, 'coverletter.write');
            if (!delegation) throw new HttpException({ success: false, message: 'User not found' }, HttpStatus.NOT_FOUND);

            console.log(`[CoverLetters] Checking subscription for user ${delegation.userId}`);

            // SUBSCRIPTION CHECK: Can user generate cover letter?
            const canGenerate = await this.subscriptionsService.canPerformAction(
                delegation.userId,
                'cover_letter'
            );

            console.log(`[CoverLetters] Subscription check result: allowed=${canGenerate.allowed}, message=${canGenerate.message}`);

            if (!canGenerate.allowed) {
                console.log(`[CoverLetters] BLOCKING user ${delegation.userId} - ${canGenerate.message}`);
                throw new HttpException(
                    { success: false, message: canGenerate.message || 'Cover letter limit reached' },
                    HttpStatus.PAYMENT_REQUIRED
                );
            }

            console.log(`[CoverLetters] Subscription check PASSED for user ${delegation.userId}, proceeding with generation`);

            const coverLetter = await this.coverLettersService.generateCoverLetter(
                delegation.userId,
                dto,
                delegation.agentId,
            );

            // CONSUME LIMIT: Decrement remaining cover letter count
            const consumeResult = await this.subscriptionsService.consumeLimit(
                delegation.userId,
                'cover_letter'
            );

            if (!consumeResult.success) {
                console.error(`[CoverLetters] Failed to consume cover letter limit for user ${delegation.userId}: ${consumeResult.message}`);
                // Note: Cover letter was already created, so we don't throw error here
                // This is logged for monitoring purposes
            } else {
                // CREDIT TRACKING: Track cover letter creation usage
                try {
                    const activeSubs = await this.subscriptionsService.getActiveSubscriptions(delegation.userId);
                    if (activeSubs.length > 0) {
                        await this.creditTrackingService.trackCreditUsage({
                            userId: delegation.userId,
                            subscriptionId: activeSubs[0].subscription_id,
                            userSubscriptionId: activeSubs[0].id,
                            creditType: 'cover_letter_download', // Using download type as creation consumes download limit
                            createdBy: delegation.userId,
                        });
                    }
                } catch (error) {
                    // Non-blocking: log error but don't fail the creation
                    console.warn(`[CoverLetters] Failed to track credit usage for user ${delegation.userId}:`, error);
                }
            }

            return {
                success: true,
                message: 'Cover letter generated successfully',
                data: {
                    id: coverLetter.id,
                    user_id: coverLetter.userId,
                    template_id: coverLetter.templateId,
                    resume_id: coverLetter.resumeId,
                    job_id: coverLetter.jobId,
                    job_title: coverLetter.title,
                    company_name: coverLetter.companyName,
                    generated_content: coverLetter.bodyJson,
                    created_at: coverLetter.createdOn,
                },
            };
        } catch (error) {
            if (error instanceof HttpException) {
                throw error;
            }

            // Handle rate limit errors
            if (error.message?.includes('ThrottlerException')) {
                const retryAfter = 3600; // 1 hour in seconds
                throw new HttpException(
                    {
                        success: false,
                        message: `You've reached the generation limit. Please try again in ${Math.ceil(retryAfter / 60)} minutes.`,
                        error: 'RATE_LIMIT_EXCEEDED',
                        retryAfter,
                    },
                    HttpStatus.TOO_MANY_REQUESTS,
                );
            }

            throw new HttpException(
                {
                    success: false,
                    message: 'Failed to generate cover letter',
                    error: error.message,
                },
                HttpStatus.INTERNAL_SERVER_ERROR,
            );
        }
    }

    @Get('existing/job/:jobId')
    async getExistingByJob(
        @Param('jobId', ParseIntPipe) jobId: number,
        @Req() req: any,
    ) {
        try {
            const delegation = await resolveEffectiveDelegation(req, this.assignmentRepo, this.usersService, 'coverletter.read');
            if (!delegation) return { success: true, data: { exists: false, cover_letter: null } };

            const existing = await this.coverLettersService.findExistingCoverLetterForJob(delegation.userId, jobId);

            return {
                success: true,
                data: existing
                    ? {
                        exists: true,
                        cover_letter: {
                            id: existing.id,
                            title: existing.title,
                            company_name: existing.companyName,
                            status: existing.status,
                            updated_at: existing.updatedOn,
                        },
                    }
                    : {
                        exists: false,
                        cover_letter: null,
                    },
            };
        } catch (error) {
            if (error instanceof HttpException) {
                throw error;
            }
            throw new HttpException(
                {
                    success: false,
                    message: 'Failed to check existing cover letter by job',
                    error: error.message,
                },
                HttpStatus.INTERNAL_SERVER_ERROR,
            );
        }
    }

    /**
     * Get all user's cover letters
     * GET /api/cover-letters/user
     */
    @Get('user')
    async getUserCoverLetters(@Req() req: any) {
        try {
            const delegation = await resolveEffectiveDelegation(req, this.assignmentRepo, this.usersService, 'coverletter.read');
            if (!delegation) return { success: true, data: [] };

            const coverLetters = await this.coverLettersService.getUserCoverLetters(
                delegation.userId,
            );

            return {
                success: true,
                data: coverLetters.map((cl) => ({
                    id: cl.id,
                    template_id: cl.templateId,
                    template_name: cl.template?.templateName,
                    resume_id: cl.resumeId,
                    job_title: cl.title,
                    company_name: cl.companyName,
                    status: cl.status,
                    preview_text: extractCoverLetterPreviewText(cl.bodyJson),
                    created_at: cl.createdOn,
                    updated_at: cl.updatedOn,
                })),
            };
        } catch (error) {
            if (error instanceof HttpException) {
                throw error;
            }
            throw new HttpException(
                {
                    success: false,
                    message: 'Failed to fetch cover letters',
                    error: error.message,
                },
                HttpStatus.INTERNAL_SERVER_ERROR,
            );
        }
    }

    /**
     * Get a specific cover letter
     * GET /api/cover-letters/:id
     */
    @Get(':id')
    async getCoverLetterById(
        @Param('id', ParseIntPipe) id: number,
        @Req() req: any,
    ) {
        try {
            const delegation = await resolveEffectiveDelegation(req, this.assignmentRepo, this.usersService, 'coverletter.read');
            if (!delegation) throw new HttpException({ success: false, message: 'User not found' }, HttpStatus.NOT_FOUND);

            const coverLetter = await this.coverLettersService.getCoverLetterById(
                delegation.userId,
                id,
            );

            return {
                success: true,
                data: {
                    id: coverLetter.id,
                    user_id: coverLetter.userId,
                    template_id: coverLetter.templateId,
                    template: coverLetter.template
                        ? {
                            id: coverLetter.template.id,
                            name: coverLetter.template.templateName,
                            html_code: coverLetter.template.htmlCode,
                        }
                        : null,
                    resume_id: coverLetter.resumeId,
                    job_title: coverLetter.title,
                    company_name: coverLetter.companyName,
                    status: coverLetter.status,
                    job_description: coverLetter.jobDescription,
                    generated_content: coverLetter.bodyJson,
                    created_at: coverLetter.createdOn,
                    updated_at: coverLetter.updatedOn,
                },
            };
        } catch (error) {
            if (error instanceof HttpException) {
                throw error;
            }
            throw new HttpException(
                {
                    success: false,
                    message: 'Failed to fetch cover letter',
                    error: error.message,
                },
                HttpStatus.INTERNAL_SERVER_ERROR,
            );
        }
    }

    /**
     * Update cover letter content
     * PUT /api/cover-letters/:id
     */
    @Put(':id')
    async updateCoverLetter(
        @Param('id', ParseIntPipe) id: number,
        @Body() dto: UpdateCoverLetterDto,
        @Req() req: any,
    ) {
        try {
            const delegation = await resolveEffectiveDelegation(req, this.assignmentRepo, this.usersService, 'coverletter.write');
            if (!delegation) throw new HttpException({ success: false, message: 'User not found' }, HttpStatus.NOT_FOUND);

            const coverLetter = await this.coverLettersService.updateCoverLetter(
                delegation.userId,
                id,
                dto,
            );

            return {
                success: true,
                message: 'Cover letter updated successfully',
                data: {
                    id: coverLetter.id,
                    title: coverLetter.title,
                    status: coverLetter.status,
                    generated_content: coverLetter.bodyJson,
                    updated_at: coverLetter.updatedOn,
                },
            };
        } catch (error) {
            if (error instanceof HttpException) {
                throw error;
            }
            throw new HttpException(
                {
                    success: false,
                    message: 'Failed to update cover letter',
                    error: error.message,
                },
                HttpStatus.INTERNAL_SERVER_ERROR,
            );
        }
    }

    @Post(':id/ai-regenerate')
    @Throttle({ default: { limit: 10, ttl: 3600000 } })
    async regenerateWithAI(
        @Param('id', ParseIntPipe) id: number,
        @Req() req: any,
    ) {
        try {
            const delegation = await resolveEffectiveDelegation(req, this.assignmentRepo, this.usersService, 'coverletter.write');
            if (!delegation) throw new HttpException({ success: false, message: 'User not found' }, HttpStatus.NOT_FOUND);

            const coverLetter = await this.coverLettersService.regenerateCoverLetterWithAI(delegation.userId, id);

            return {
                success: true,
                message: 'Cover letter regenerated successfully',
                data: {
                    id: coverLetter.id,
                    title: coverLetter.title,
                    status: coverLetter.status,
                    generated_content: coverLetter.bodyJson,
                    updated_at: coverLetter.updatedOn,
                },
            };
        } catch (error) {
            if (error instanceof HttpException) {
                throw error;
            }

            throw new HttpException(
                {
                    success: false,
                    message: 'Failed to regenerate cover letter',
                    error: error.message,
                },
                HttpStatus.INTERNAL_SERVER_ERROR,
            );
        }
    }

    /**
     * Switch cover letter template
     * PUT /api/cover-letters/:id/template
     */
    @Put(':id/template')
    async switchTemplate(
        @Param('id', ParseIntPipe) id: number,
        @Body() dto: SwitchTemplateDto,
        @Req() req: any,
    ) {
        try {
            const delegation = await resolveEffectiveDelegation(req, this.assignmentRepo, this.usersService, 'coverletter.write');
            if (!delegation) throw new HttpException({ success: false, message: 'User not found' }, HttpStatus.NOT_FOUND);

            const coverLetter = await this.coverLettersService.switchTemplate(
                delegation.userId,
                id,
                dto.template_id,
            );

            return {
                success: true,
                message: 'Template switched successfully',
                data: {
                    id: coverLetter.id,
                    template_id: coverLetter.templateId,
                    template: coverLetter.template
                        ? {
                            id: coverLetter.template.id,
                            name: coverLetter.template.templateName,
                            html_code: coverLetter.template.htmlCode,
                        }
                        : null,
                    updated_at: coverLetter.updatedOn,
                },
            };
        } catch (error) {
            if (error instanceof HttpException) {
                throw error;
            }
            throw new HttpException(
                {
                    success: false,
                    message: 'Failed to switch template',
                    error: error.message,
                },
                HttpStatus.INTERNAL_SERVER_ERROR,
            );
        }
    }

    /**
     * Delete a cover letter
     * DELETE /api/cover-letters/:id
     */
    @Delete(':id')
    async deleteCoverLetter(
        @Param('id', ParseIntPipe) id: number,
        @Req() req: any,
    ) {
        try {
            const delegation = await resolveEffectiveDelegation(req, this.assignmentRepo, this.usersService, 'coverletter.write');
            if (!delegation) throw new HttpException({ success: false, message: 'User not found' }, HttpStatus.NOT_FOUND);

            await this.coverLettersService.deleteCoverLetter(delegation.userId, id);

            return {
                success: true,
                message: 'Cover letter deleted successfully',
            };
        } catch (error) {
            if (error instanceof HttpException) {
                throw error;
            }
            throw new HttpException(
                {
                    success: false,
                    message: 'Failed to delete cover letter',
                    error: error.message,
                },
                HttpStatus.INTERNAL_SERVER_ERROR,
            );
        }
    }

    /**
     * Download cover letter as PDF
     * POST /api/cover-letters/:id/download/pdf
     */
    @Post(':id/download/pdf')
    async downloadPDF(
        @Param('id', ParseIntPipe) id: number,
        @Req() req: any,
        @Res() res: Response,
    ) {
        try {
            const delegation = await resolveEffectiveDelegation(req, this.assignmentRepo, this.usersService, 'coverletter.write');
            if (!delegation) throw new HttpException({ success: false, message: 'User not found' }, HttpStatus.NOT_FOUND);

            const user = await this.usersService.findById(delegation.userId);
            if (!user) throw new HttpException({ success: false, message: 'User not found' }, HttpStatus.NOT_FOUND);

            const pdf = await this.coverLettersService.downloadPDF(delegation.userId, id);
            const coverLetter = await this.coverLettersService.getCoverLetterById(
                delegation.userId,
                id,
            );

            const filename = `${buildCoverLetterDownloadBaseName(user, coverLetter)}.pdf`;

            res.set({
                'Content-Type': 'application/pdf',
                'Content-Disposition': `attachment; filename="${filename}"`,
                'Content-Length': pdf.length,
            });

            res.send(pdf);
        } catch (error) {
            if (error instanceof HttpException) {
                throw error;
            }
            throw new HttpException(
                {
                    success: false,
                    message: 'Failed to download PDF',
                    error: error.message,
                },
                HttpStatus.INTERNAL_SERVER_ERROR,
            );
        }
    }

    /**
     * Download cover letter as DOCX
     * POST /api/cover-letters/:id/download/docx
     */
    @Post(':id/download/docx')
    async downloadDOCX(
        @Param('id', ParseIntPipe) id: number,
        @Req() req: any,
        @Res() res: Response,
    ) {
        try {
            const delegation = await resolveEffectiveDelegation(req, this.assignmentRepo, this.usersService, 'coverletter.write');
            if (!delegation) throw new HttpException({ success: false, message: 'User not found' }, HttpStatus.NOT_FOUND);

            const user = await this.usersService.findById(delegation.userId);
            if (!user) throw new HttpException({ success: false, message: 'User not found' }, HttpStatus.NOT_FOUND);

            const docx = await this.coverLettersService.downloadDOCX(delegation.userId, id);
            const coverLetter = await this.coverLettersService.getCoverLetterById(
                delegation.userId,
                id,
            );

            const filename = `${buildCoverLetterDownloadBaseName(user, coverLetter)}.docx`;

            res.set({
                'Content-Type':
                    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
                'Content-Disposition': `attachment; filename="${filename}"`,
                'Content-Length': docx.length,
            });

            res.send(docx);
        } catch (error) {
            if (error instanceof HttpException) {
                throw error;
            }
            throw new HttpException(
                {
                    success: false,
                    message: 'Failed to download DOCX',
                    error: error.message,
                },
                HttpStatus.INTERNAL_SERVER_ERROR,
            );
        }
    }
}
