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
    NotFoundException,
    ForbiddenException,
    BadRequestException,
    InternalServerErrorException,
    UnauthorizedException,
} from '@nestjs/common';
import type { Response } from 'express';
import { ClerkAuthGuard } from '../../auth/guards/clerk-auth.guard';
import { RequireValidTrialGuard } from '../../subscriptions/decorators/check-subscription.decorator';
import { SubscriptionsService } from '../../subscriptions/subscriptions.service';
import { CreditTrackingService } from '../../subscriptions/credit-tracking.service';
import { UsersService } from '../../users/users.service';
import { ResumeBuilderService } from '../services/resume-builder.service';
import { NotificationService } from '../../notifications/notification.service';
import { NotificationTypeId } from '../../notifications/entities/notification.entity';
import { CreateResumeDto } from '../dto/create-resume.dto';
import { UpdateResumeDto } from '../dto/update-resume.dto';
import { SwitchTemplateDto } from '../dto/switch-template.dto';
import { ResumeListItemDto } from '../dto/resume-list-item.dto';
import { CreateVersionDto } from '../dto/create-version.dto';
import { UpdateVersionDto } from '../dto/update-version.dto';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AgentAssignment } from '../../self-marketing/entities/agent-assignment.entity';
import { ResumeTemplate } from '../entities/resume-template.entity';
import { resolveEffectiveDelegation } from '../../self-marketing/delegation.guard';

function normalizePreviewText(value?: string | null, maxLength = 280): string {
    const cleaned = (value || '')
        .replace(/\s+/g, ' ')
        .trim();
    if (!cleaned) return '';
    return cleaned.length > maxLength ? `${cleaned.slice(0, maxLength - 1)}...` : cleaned;
}

function buildResumePreviewText(resume: {
    headline?: string | null;
    about?: string | null;
    parsed_text?: string | null;
}): string {
    return normalizePreviewText(resume.about) || normalizePreviewText(resume.parsed_text) || normalizePreviewText(resume.headline) || '';
}

function sanitizeFilenameBase(name?: string | null): string {
    const fallback = 'resume';
    const raw = (name || '').trim();
    if (!raw) return fallback;

    const sanitized = raw
        .replace(/[\\/:*?"<>|]/g, '_')
        .replace(/[\x00-\x1f]/g, '')
        .replace(/\s+/g, ' ')
        .trim()
        .replace(/[.\s]+$/g, '');

    return sanitized || fallback;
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

function buildResumeDownloadBaseName(resume: any): string {
    const fullName = normalizeFilenameSegment(
        `${resume?.first_name || ''} ${resume?.last_name || ''}` ||
        `${resume?.user?.first_name || ''} ${resume?.user?.last_name || ''}`,
        'User',
    );
    const role = normalizeFilenameSegment(resume?.headline || resume?.file_name, 'Role');
    const company = normalizeFilenameSegment(
        resume?.experiences?.[0]?.company_name || resume?.experiences?.[0]?.company || '',
        '',
    );

    const parts = [fullName, 'Resume', role];
    if (company) {
        parts.push(company);
    }

    return parts.join('_');
}

@Controller('resume-builder/resumes')
@UseGuards(ClerkAuthGuard)
export class ResumeBuilderController {
    constructor(
        private readonly resumeBuilderService: ResumeBuilderService,
        private readonly usersService: UsersService,
        private readonly subscriptionsService: SubscriptionsService,
        private readonly creditTrackingService: CreditTrackingService,
        private readonly notificationService: NotificationService,
        @InjectRepository(AgentAssignment)
        private readonly assignmentRepo: Repository<AgentAssignment>,
        @InjectRepository(ResumeTemplate)
        private readonly templateRepository: Repository<ResumeTemplate>,
    ) { }

    /**
     * Create a new resume
     * POST /api/resume-builder/resumes
     */
    @Post()
    @UseGuards(RequireValidTrialGuard)
    async createResume(@Body() dto: CreateResumeDto, @Req() req: any) {
        try {
            const delegation = await resolveEffectiveDelegation(req, this.assignmentRepo, this.usersService, 'resume.write');
            if (!delegation) throw new NotFoundException('User not found');

            console.log(`[ResumeBuilder] ========================================`);
            console.log(`[ResumeBuilder] CREATE RESUME REQUEST`);
            console.log(`[ResumeBuilder] User ID: ${delegation.userId}`);
            console.log(`[ResumeBuilder] Template ID: ${dto.template_id}`);
            console.log(`[ResumeBuilder] ========================================`);

            // CHECK BUILD LIMIT: Only for user_builder resumes (manual resume builder flow)
            // This does NOT apply to job-tailored/ai_generated resumes
            const canBuild = await this.subscriptionsService.canPerformAction(
                delegation.userId,
                'build'
            );

            console.log(`[ResumeBuilder] Build Limit Check Result:`, canBuild);

            if (!canBuild.allowed) {
                console.error(`[ResumeBuilder] ❌ CREATE RESUME BLOCKED - Build limit reached`);
                console.error(`[ResumeBuilder] Message: ${canBuild.message}`);
                throw new BadRequestException(canBuild.message || 'Resume build limit reached. Please upgrade your plan.');
            }

            console.log(`[ResumeBuilder] ✅ Build limit check passed - proceeding with resume creation`);

            const resume = await this.resumeBuilderService.createResume(
                delegation.userId,
                dto,
                delegation.agentId,
            );

            console.log(`[ResumeBuilder] ✅ Resume created successfully`);
            console.log(`[ResumeBuilder] Resume ID: ${resume.id}`);
            console.log(`[ResumeBuilder] Resume Origin: ${resume.resume_origin}`);

            // CONSUME BUILD LIMIT: Decrement remaining_resumes_build count
            console.log(`[ResumeBuilder] Consuming build limit...`);
            const consumeResult = await this.subscriptionsService.consumeLimit(
                delegation.userId,
                'build'
            );

            if (!consumeResult.success) {
                console.error(`[ResumeBuilder] ❌ Failed to consume resume build limit`);
                console.error(`[ResumeBuilder] Error: ${consumeResult.message}`);
                console.error(`[ResumeBuilder] WARNING: Resume was created but limit was not consumed!`);
            } else {
                console.log(`[ResumeBuilder] ✅ Successfully consumed 1 resume build`);

                // CREDIT TRACKING: Track resume build usage in cp.plan_credits_tracking
                console.log(`[ResumeBuilder] Tracking credit usage in cp.plan_credits_tracking...`);
                try {
                    const activeSubs = await this.subscriptionsService.getActiveSubscriptions(delegation.userId);

                    if (activeSubs.length === 0) {
                        console.error(`[ResumeBuilder] ❌ No active subscriptions found for tracking`);
                        console.error(`[ResumeBuilder] User ID: ${delegation.userId}`);
                        console.error(`[ResumeBuilder] WARNING: Resume build was not tracked!`);
                    } else {
                        console.log(`[ResumeBuilder] Found ${activeSubs.length} active subscription(s)`);
                        console.log(`[ResumeBuilder] Using subscription ID: ${activeSubs[0].subscription_id}`);
                        console.log(`[ResumeBuilder] User subscription ID: ${activeSubs[0].id}`);

                        await this.creditTrackingService.trackCreditUsage({
                            userId: delegation.userId,
                            subscriptionId: activeSubs[0].subscription_id,
                            userSubscriptionId: activeSubs[0].id,
                            creditType: 'resume_build',
                            resumeId: resume.id,
                            createdBy: delegation.userId,
                        });

                        console.log(`[ResumeBuilder] ✅ Successfully tracked resume build in cp.plan_credits_tracking`);
                        console.log(`[ResumeBuilder] Credit Type: resume_build`);
                        console.log(`[ResumeBuilder] Resume ID: ${resume.id}`);
                        console.log(`[ResumeBuilder] User ID: ${delegation.userId}`);
                    }
                } catch (error) {
                    // Non-blocking: log error but don't fail the creation
                    console.error(`[ResumeBuilder] ❌ CRITICAL ERROR: Failed to track credit usage`);
                    console.error(`[ResumeBuilder] User ID: ${delegation.userId}`);
                    console.error(`[ResumeBuilder] Resume ID: ${resume.id}`);
                    console.error(`[ResumeBuilder] Error:`, error);
                    console.error(`[ResumeBuilder] Stack:`, error instanceof Error ? error.stack : 'N/A');
                }
            }

            console.log(`[ResumeBuilder] ========================================`);
            console.log(`[ResumeBuilder] CREATE RESUME COMPLETED`);
            console.log(`[ResumeBuilder] Resume ID: ${resume.id}`);
            console.log(`[ResumeBuilder] ========================================`);

            // NOTE: Download limits are consumed separately when user downloads the resume (PDF/DOCX)

            return {
                success: true,
                message: 'Resume created successfully',
                data: {
                    id: resume.id,
                    user_id: resume.user_id,
                    headline: resume.headline,
                    file_name: resume.file_name,
                    template_id: dto.template_id,
                    created_at: resume.created_on,
                },
            };
        } catch (error) {
            console.error(`[ResumeBuilder] ❌ CREATE RESUME FAILED`);
            console.error(`[ResumeBuilder] Error:`, error);
            if (error instanceof HttpException) {
                throw error;
            }
            throw new InternalServerErrorException('Failed to create resume');
        }
    }


    /**
     * Get all user's resumes
     * GET /api/resume-builder/resumes
     */
    @Get()
    async getUserResumes(@Req() req: any) {
        try {
            const delegation = await resolveEffectiveDelegation(req, this.assignmentRepo, this.usersService, 'resume.read');
            if (!delegation) return { success: true, data: [] };

            const resumes = await this.resumeBuilderService.getUserResumes(delegation.userId);

            return {
                success: true,
                data: resumes.map((resume) => ({
                    id: resume.id,
                    headline: resume.headline,
                    file_name: resume.file_name,
                    preview_text: buildResumePreviewText(resume),
                    completeness_percent: resume.completeness_percent,
                    is_default: resume.is_default,
                    is_manual: resume.is_manual,
                    resume_origin: resume.resume_origin,
                    is_version: resume.is_version,
                    template_id: resume.template_id,
                    version: resume.version,
                    status: resume.status || 'draft',
                    pdf_path: resume.pdf_path ?? null,
                    ats_score: resume.ats_score ?? null,
                    ats_last_scanned_on: resume.ats_last_scanned_on ?? null,
                    created_at: resume.created_on,
                    updated_at: resume.updated_on,
                })),
            };
        } catch (error) {
            if (error instanceof HttpException) {
                throw error;
            }
            throw new InternalServerErrorException('Failed to fetch resumes');
        }
    }

    /**
     * Get user's resumes for selection (lightweight list)
     * GET /api/resume-builder/resumes/list
     *
     * Returns a list of the user's resumes with basic information.
     * Used by the Job Optimizer resume selector component.
     */
    @Get('list')
    async getResumesList(@Req() req: any) {
        try {
            const delegation = await resolveEffectiveDelegation(req, this.assignmentRepo, this.usersService, 'resume.read');
            if (!delegation) throw new NotFoundException('User not found');

            const resumes = await this.resumeBuilderService.getUserResumesForSelection(delegation.userId);
            return { success: true, data: resumes };
        } catch (error) {
            if (error instanceof HttpException) {
                throw error;
            }
            throw new InternalServerErrorException('Failed to fetch resumes for selection');
        }
    }

    /**
     * Get a specific resume
     * GET /api/resume-builder/resumes/:id
     */
    @Get(':id')
    async getResumeById(
        @Param('id', ParseIntPipe) id: number,
        @Req() req: any,
    ) {
        try {
            const delegation = await resolveEffectiveDelegation(req, this.assignmentRepo, this.usersService, 'resume.read');
            if (!delegation) throw new NotFoundException('User not found');

            const resume = await this.resumeBuilderService.getResumeById(delegation.userId, id);

            return {
                success: true,
                data: {
                    id: resume.id,
                    user_id: resume.user_id,
                    headline: resume.headline,
                    about: resume.about,
                    template_id: resume.template_id,
                    job_id: resume.job_id,
                    completeness_percent: resume.completeness_percent,
                    is_default: resume.is_default,
                    is_manual: resume.is_manual,
                    version: resume.version,
                    pdf_path: resume.pdf_path,
                    file_name: resume.file_name,
                    parsed_text: resume.parsed_text,
                    // Include per-resume personal fields so the editor can load overrides
                    first_name: resume.first_name,
                    last_name: resume.last_name,
                    mobile_no: resume.mobile_no,
                    email: resume.email,
                    linkedin_url: resume.linkedin_url,
                    github_url: resume.github_url,
                    website_url: resume.website_url,
                    city: resume.city,
                    font_name: resume.font_name,
                    section_order: resume.section_order,
                    status: resume.status,
                    resume_origin: resume.resume_origin,
                    ats_score: resume.ats_score,
                    ats_report: resume.ats_report,
                    ats_last_scanned_on: resume.ats_last_scanned_on,
                    is_version: resume.is_version,
                    experiences: resume.experiences,
                    educations: resume.educations,
                    projects: resume.projects,
                    certifications: resume.certifications,
                    publications: resume.publications,
                    profile_skills: resume.profile_skills,
                    user: resume.user,
                    created_at: resume.created_on,
                    updated_at: resume.updated_on,
                },
            };
        } catch (error) {
            if (error instanceof HttpException) {
                throw error;
            }
            throw new InternalServerErrorException('Failed to fetch resume');
        }
    }


    /**
     * Update a resume
     * PUT /api/resume-builder/resumes/:id
     */
    @Put(':id')
    async updateResume(
        @Param('id', ParseIntPipe) id: number,
        @Body() dto: UpdateResumeDto,
        @Req() req: any,
    ) {
        try {
            const delegation = await resolveEffectiveDelegation(req, this.assignmentRepo, this.usersService, 'resume.write');
            if (!delegation) throw new NotFoundException('User not found');

            // Lightweight debug logging to aid in diagnosing missing personal_info persistence.
            // These logs are safe to remove after verification.
            try {
                console.log('[ResumeBuilder] UPDATE RESUME REQUEST - personal_info:', JSON.stringify(dto.personal_info || {}));
            } catch (e) {
                console.log('[ResumeBuilder] UPDATE RESUME REQUEST - personal_info: <unserializable>');
            }

            const resume = await this.resumeBuilderService.updateResume(delegation.userId, id, dto);

            return {
                success: true,
                message: 'Resume updated successfully',
                data: {
                    id: resume.id,
                    user_id: resume.user_id,
                    headline: resume.headline,
                    about: resume.about,
                    template_id: resume.template_id,
                    completeness_percent: resume.completeness_percent,
                    is_default: resume.is_default,
                    is_manual: resume.is_manual,
                    is_version: resume.is_version,
                    version: resume.version,
                    status: resume.status || 'draft',
                    pdf_path: resume.pdf_path,
                    file_name: resume.file_name,
                    parsed_text: resume.parsed_text,
                    first_name: resume.first_name,
                    last_name: resume.last_name,
                    mobile_no: resume.mobile_no,
                    email: resume.email,
                    linkedin_url: resume.linkedin_url,
                    github_url: resume.github_url,
                    website_url: resume.website_url,
                    city: resume.city,
                    experiences: resume.experiences,
                    educations: resume.educations,
                    projects: resume.projects,
                    certifications: resume.certifications,
                    publications: resume.publications,
                    profile_skills: resume.profile_skills,
                    user: resume.user,
                    created_at: resume.created_on,
                    updated_at: resume.updated_on,
                },
            };
        } catch (error) {
            if (error instanceof HttpException) {
                throw error;
            }
            throw new InternalServerErrorException('Failed to update resume');
        }
    }

    /**
     * Update resume status
     * PUT /api/resume-builder/resumes/:id/status
     */
    @Put(':id/status')
    async updateResumeStatus(
        @Param('id', ParseIntPipe) id: number,
        @Body('status') status: string,
        @Req() req: any,
    ) {
        try {
            const delegation = await resolveEffectiveDelegation(req, this.assignmentRepo, this.usersService, 'resume.write');
            if (!delegation) throw new NotFoundException('User not found');

            const normalized = (status || '').trim().toLowerCase();
            const allowed = new Set(['draft', 'downloaded', 'completed']);
            if (!allowed.has(normalized)) {
                throw new BadRequestException('Invalid status value');
            }

            await this.resumeBuilderService.updateResumeStatus(delegation.userId, id, normalized);

            return {
                success: true,
                message: 'Resume status updated successfully',
                data: { id, status: normalized },
            };
        } catch (error) {
            if (error instanceof HttpException) {
                throw error;
            }
            throw new InternalServerErrorException('Failed to update resume status');
        }
    }

    /**
     * Set a resume as the default
     * PUT /api/resume-builder/resumes/:id/set-default
     */
    @Put(':id/set-default')
    async setDefaultResume(
        @Param('id', ParseIntPipe) id: number,
        @Req() req: any,
    ) {
        try {
            const delegation = await resolveEffectiveDelegation(req, this.assignmentRepo, this.usersService, 'resume.write');
            if (!delegation) throw new NotFoundException('User not found');

            const resume = await this.resumeBuilderService.setDefaultResume(delegation.userId, id);

            return {
                success: true,
                message: 'Default resume updated successfully',
                data: {
                    id: resume.id,
                    headline: resume.headline,
                    is_default: resume.is_default,
                    completeness_percent: resume.completeness_percent,
                },
            };
        } catch (error) {
            if (error instanceof HttpException) {
                throw error;
            }
            throw new InternalServerErrorException('Failed to set default resume');
        }
    }

    /**
     * Delete a resume
     * DELETE /api/resume-builder/resumes/:id
     */
    @Delete(':id')
    async deleteResume(
        @Param('id', ParseIntPipe) id: number,
        @Req() req: any,
    ) {
        try {
            const delegation = await resolveEffectiveDelegation(req, this.assignmentRepo, this.usersService, 'resume.write');
            if (!delegation) throw new NotFoundException('User not found');

            await this.resumeBuilderService.deleteResume(delegation.userId, id);

            return {
                success: true,
                message: 'Resume deleted successfully',
            };
        } catch (error) {
            if (error instanceof HttpException) {
                throw error;
            }
            throw new InternalServerErrorException('Failed to delete resume');
        }
    }


    /**
     * Switch resume template
     * PUT /api/resume-builder/resumes/:id/template
     */
    @Put(':id/template')
    async switchTemplate(
        @Param('id', ParseIntPipe) id: number,
        @Body() dto: SwitchTemplateDto,
        @Req() req: any,
    ) {
        try {
            const delegation = await resolveEffectiveDelegation(req, this.assignmentRepo, this.usersService, 'resume.write');
            if (!delegation) throw new NotFoundException('User not found');

            const resume = await this.resumeBuilderService.switchTemplate(delegation.userId, id, dto.template_id);

            // Fetch the new template HTML to return to frontend
            const newTemplate = await this.templateRepository.findOne({
                where: { id: dto.template_id, templateTypeId: 1 },
                select: ['id', 'templateName', 'htmlCode'],
            });

            if (!newTemplate) {
                throw new NotFoundException('Template not found');
            }

            return {
                success: true,
                message: 'Template switched successfully',
                data: {
                    id: resume.id,
                    template_id: dto.template_id,
                    template_html: newTemplate.htmlCode,
                    template_name: newTemplate.templateName,
                    updated_at: resume.updated_on,
                },
            };
        } catch (error) {
            if (error instanceof HttpException) {
                throw error;
            }
            throw new InternalServerErrorException('Failed to switch template');
        }
    }

    /**
     * Finalize resume and generate PDF
     * POST /api/resume-builder/resumes/:id/finish
     */
    @Post(':id/finish')
    async finishResume(
        @Param('id', ParseIntPipe) id: number,
        @Req() req: any,
    ) {
        try {
            const delegation = await resolveEffectiveDelegation(req, this.assignmentRepo, this.usersService, 'resume.write');
            if (!delegation) throw new NotFoundException('User not found');

            const resume = await this.resumeBuilderService.finishResume(delegation.userId, id);

            return {
                success: true,
                message: 'Resume finalized successfully',
                data: {
                    id: resume.id,
                    pdf_path: resume.pdf_path,
                    parsed_text: resume.parsed_text,
                    updated_at: resume.updated_on,
                },
            };
        } catch (error) {
            if (error instanceof HttpException) {
                throw error;
            }
            throw new InternalServerErrorException('Failed to finalize resume');
        }
    }


    /**
     * Download resume as PDF
     * POST /api/resume-builder/resumes/:id/download/pdf
     */
    @Post(':id/download/pdf')
    async downloadPDF(
        @Param('id', ParseIntPipe) id: number,
        @Req() req: any,
        @Res() res: Response,
    ) {
        try {
            console.log(`[ResumeBuilder] PDF Download Request - Resume ID: ${id}`);

            const delegation = await resolveEffectiveDelegation(req, this.assignmentRepo, this.usersService, 'resume.write');
            if (!delegation) {
                console.error(`[ResumeBuilder] PDF Download Failed - User not found`);
                throw new NotFoundException('User not found');
            }

            console.log(`[ResumeBuilder] PDF Download - User ID: ${delegation.userId}`);

            const resume = await this.resumeBuilderService.getResumeById(delegation.userId, id);
            console.log(`[ResumeBuilder] PDF Download - Resume Origin: ${resume.resume_origin}`);

            const { font, sectionOrder, hiddenSections } = req.body || {};

            // User-uploaded resumes don't consume download limits - they already own the file
            if (resume.resume_origin === 'user_upload') {
                console.log(`[ResumeBuilder] PDF Download - User-uploaded resume, skipping limit check`);
                const pdf = await this.resumeBuilderService.downloadPDF(delegation.userId, id, undefined, font, sectionOrder, hiddenSections);

                const filenameBase = buildResumeDownloadBaseName(resume);
                const filename = `${filenameBase}.pdf`;

                res.set({
                    'Content-Type': 'application/pdf',
                    'Content-Disposition': `attachment; filename="${filename}"`,
                    'Content-Length': pdf.length,
                });

                return res.send(pdf);
            }

            // Check if this resume was already downloaded before (check tracking table)
            const activeSubs = await this.subscriptionsService.getActiveSubscriptions(delegation.userId);
            let alreadyDownloaded = false;

            if (activeSubs.length > 0) {
                const existingTracking = await this.creditTrackingService.getCreditHistory(
                    delegation.userId,
                    {
                        creditType: 'resume_download',
                        limit: 1000 // Check all history
                    }
                );

                // Check if this specific resume was downloaded before
                alreadyDownloaded = existingTracking.some(track => track.resume_id === id);

                if (alreadyDownloaded) {
                    console.log(`[ResumeBuilder] PDF Download - Resume ${id} was already downloaded, skipping limit check`);
                }
            }

            // Only check limits for NEW downloads (not previously downloaded)
            if (!alreadyDownloaded) {
                // CONSUME LIMIT: Check and decrement resume download limit for created resumes
                // Only user_builder, ai_generated, and system_placeholder resumes consume limits
                const canDownload = await this.subscriptionsService.canPerformAction(
                    delegation.userId,
                    'resume',
                    resume.resume_origin as any
                );

                console.log(`[ResumeBuilder] PDF Download - Can Download:`, canDownload);

                if (!canDownload.allowed) {
                    console.error(`[ResumeBuilder] PDF Download Failed - Limit reached: ${canDownload.message}`);
                    throw new BadRequestException(canDownload.message || 'Resume download limit reached');
                }
            }

            const pdf = await this.resumeBuilderService.downloadPDF(delegation.userId, id, undefined, font, sectionOrder, hiddenSections);

            // Mark resume as completed once a download succeeds.
            await this.resumeBuilderService.updateResumeStatus(delegation.userId, id, 'completed');

            // Only consume limit and track for NEW downloads
            if (!alreadyDownloaded) {
                // CONSUME LIMIT: Decrement remaining resume download count
                const consumeResult = await this.subscriptionsService.consumeLimit(
                    delegation.userId,
                    'resume',
                    resume.resume_origin as any
                );

                if (!consumeResult.success) {
                    console.warn(`[ResumeBuilder] Failed to consume resume download limit for user ${delegation.userId}: ${consumeResult.message}`);
                } else {
                    // CREDIT TRACKING: Track resume download usage
                    try {
                        const activeSubs = await this.subscriptionsService.getActiveSubscriptions(delegation.userId);
                        if (activeSubs.length > 0) {
                            // All resumes use 'resume_download' credit type
                            await this.creditTrackingService.trackCreditUsage({
                                userId: delegation.userId,
                                subscriptionId: activeSubs[0].subscription_id,
                                userSubscriptionId: activeSubs[0].id,
                                creditType: 'resume_download',
                                resumeId: id,
                                createdBy: delegation.userId,
                            });
                        }
                    } catch (error) {
                        // Non-blocking: log error but don't fail the download
                        console.warn(`[ResumeBuilder] Failed to track credit usage for user ${delegation.userId}:`, error);
                    }
                }
            }

            const filenameBase = buildResumeDownloadBaseName(resume);
            const filename = `${filenameBase}.pdf`;

            res.set({
                'Content-Type': 'application/pdf',
                'Content-Disposition': `attachment; filename="${filename}"`,
                'Content-Length': pdf.length,
            });

            // Send in-app notification for resume download
            try {
                await this.notificationService.createForUser({
                    userId: delegation.userId,
                    senderId: delegation.userId,
                    type: NotificationTypeId.RESUME_DOWNLOADED,
                    subject: 'Resume Downloaded',
                    message: `Your resume "${resume.headline || resume.file_name || 'Resume'}" has been downloaded successfully.`,
                    redirectUrl: `/resume-builder/editor/${id}`,
                });
            } catch (notifError) {
                // Non-blocking: log error but don't fail the download
                console.error('[ResumeBuilder] Failed to send resume download notification:', notifError);
            }

            res.send(pdf);
        } catch (error) {
            console.error(`[ResumeBuilder] PDF Download Error:`, error);
            if (error instanceof HttpException) {
                throw error;
            }
            throw new InternalServerErrorException('Failed to download PDF');
        }
    }

    /**
     * Download a manual (uploaded) resume file by proxying from its stored pdf_path URL.
     * GET /api/resume-builder/resumes/:id/download/file
     */
    @Get(':id/download/file')
    async downloadManualFile(
        @Param('id', ParseIntPipe) id: number,
        @Req() req: any,
        @Res() res: Response,
    ) {
        try {
            const delegation = await resolveEffectiveDelegation(req, this.assignmentRepo, this.usersService, 'resume.read');
            if (!delegation) throw new NotFoundException('User not found');

            const resume = await this.resumeBuilderService.getResumeById(delegation.userId, id);
            if (!resume.pdf_path) {
                throw new NotFoundException('No downloadable file found for this resume');
            }

            // User-uploaded resumes don't consume download limits - skip limit check
            console.log(`[ResumeBuilder] Manual File Download - User-uploaded resume, skipping limit check`);

            // Fetch the file from the stored URL (Cloudinary)
            const axios = await import('axios');
            const upstream = await axios.default.get(resume.pdf_path, { responseType: 'arraybuffer' });

            const contentType = upstream.headers['content-type'] || 'application/pdf';
            const filenameBase = sanitizeFilenameBase(resume.file_name || 'resume');
            const ext = contentType.includes('pdf') ? '.pdf' : contentType.includes('word') ? '.docx' : '';
            const filename = `${filenameBase}${ext}`;

            const buffer = Buffer.from(upstream.data);

            res.set({
                'Content-Type': contentType,
                'Content-Disposition': `attachment; filename="${filename}"`,
                'Content-Length': String(buffer.length),
            });

            res.send(buffer);
        } catch (error) {
            if (error instanceof HttpException) {
                throw error;
            }
            throw new InternalServerErrorException('Failed to download file');
        }
    }

    /**
     * Download resume as DOCX
     * POST /api/resume-builder/resumes/:id/download/docx
     */
    @Post(':id/download/docx')
    async downloadDOCX(
        @Param('id', ParseIntPipe) id: number,
        @Req() req: any,
        @Res() res: Response,
    ) {
        try {
            const delegation = await resolveEffectiveDelegation(req, this.assignmentRepo, this.usersService, 'resume.write');
            if (!delegation) throw new NotFoundException('User not found');

            const resume = await this.resumeBuilderService.getResumeById(delegation.userId, id);

            const { font, sectionOrder, hiddenSections } = req.body || {};

            // User-uploaded resumes don't consume download limits - they already own the file
            if (resume.resume_origin === 'user_upload') {
                console.log(`[ResumeBuilder] DOCX Download - User-uploaded resume, skipping limit check`);
                const docx = await this.resumeBuilderService.downloadDOCX(delegation.userId, id, undefined, font, sectionOrder, hiddenSections);

                const filenameBase = buildResumeDownloadBaseName(resume);
                const filename = `${filenameBase}.docx`;

                res.set({
                    'Content-Type': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
                    'Content-Disposition': `attachment; filename="${filename}"`,
                    'Content-Length': docx.length,
                });

                return res.send(docx);
            }

            // Check if this resume was already downloaded before (check tracking table)
            const activeSubs = await this.subscriptionsService.getActiveSubscriptions(delegation.userId);
            let alreadyDownloaded = false;

            if (activeSubs.length > 0) {
                const existingTracking = await this.creditTrackingService.getCreditHistory(
                    delegation.userId,
                    {
                        creditType: 'resume_download',
                        limit: 1000 // Check all history
                    }
                );

                // Check if this specific resume was downloaded before
                alreadyDownloaded = existingTracking.some(track => track.resume_id === id);

                if (alreadyDownloaded) {
                    console.log(`[ResumeBuilder] DOCX Download - Resume ${id} was already downloaded, skipping limit check`);
                }
            }

            // Only check limits for NEW downloads (not previously downloaded)
            if (!alreadyDownloaded) {
                // CONSUME LIMIT: Check and decrement resume download limit for created resumes
                // Only user_builder, ai_generated, and system_placeholder resumes consume limits
                const canDownload = await this.subscriptionsService.canPerformAction(
                    delegation.userId,
                    'resume',
                    resume.resume_origin as any
                );

                if (!canDownload.allowed) {
                    throw new BadRequestException(canDownload.message || 'Resume download limit reached');
                }
            }

            const docx = await this.resumeBuilderService.downloadDOCX(delegation.userId, id, undefined, font, sectionOrder, hiddenSections);

            // Mark resume as completed once a download succeeds.
            await this.resumeBuilderService.updateResumeStatus(delegation.userId, id, 'completed');

            // Only consume limit and track for NEW downloads
            if (!alreadyDownloaded) {
                // CONSUME LIMIT: Decrement remaining resume download count
                const consumeResult = await this.subscriptionsService.consumeLimit(
                    delegation.userId,
                    'resume',
                    resume.resume_origin as any
                );

                if (!consumeResult.success) {
                    console.warn(`[ResumeBuilder] Failed to consume resume download limit for user ${delegation.userId}: ${consumeResult.message}`);
                } else {
                    // CREDIT TRACKING: Track resume download usage
                    try {
                        const activeSubs = await this.subscriptionsService.getActiveSubscriptions(delegation.userId);
                        if (activeSubs.length > 0) {
                            // All resumes use 'resume_download' credit type
                            await this.creditTrackingService.trackCreditUsage({
                                userId: delegation.userId,
                                subscriptionId: activeSubs[0].subscription_id,
                                userSubscriptionId: activeSubs[0].id,
                                creditType: 'resume_download',
                                resumeId: id,
                                createdBy: delegation.userId,
                            });
                        }
                    } catch (error) {
                        // Non-blocking: log error but don't fail the download
                        console.warn(`[ResumeBuilder] Failed to track credit usage for user ${delegation.userId}:`, error);
                    }
                }
            }

            const filenameBase = buildResumeDownloadBaseName(resume);
            const filename = `${filenameBase}.docx`;

            res.set({
                'Content-Type': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
                'Content-Disposition': `attachment; filename="${filename}"`,
                'Content-Length': docx.length,
            });

            res.send(docx);
        } catch (error) {
            if (error instanceof HttpException) {
                throw error;
            }
            throw new InternalServerErrorException('Failed to download DOCX');
        }
    }

    // ─── Version Control Endpoints ─────────────────────────────────────────────

    /**
     * Create a version snapshot
     * POST /api/resume-builder/resumes/:id/versions
     */
    @Post(':id/versions')
    async createVersion(
        @Param('id', ParseIntPipe) id: number,
        @Body() dto: CreateVersionDto,
        @Req() req: any,
    ) {
        try {
            const delegation = await resolveEffectiveDelegation(req, this.assignmentRepo, this.usersService, 'resume.write');
            if (!delegation) throw new NotFoundException('User not found');

            const version = await this.resumeBuilderService.createVersion(delegation.userId, id, dto);
            return {
                success: true,
                data: { id: version.id, version_name: version.version_name, created_on: version.created_on },
            };
        } catch (error) {
            if (error instanceof HttpException) throw error;
            throw new InternalServerErrorException('Failed to create version');
        }
    }

    /**
     * List versions for a resume
     * GET /api/resume-builder/resumes/:id/versions
     */
    @Get(':id/versions')
    async getVersions(
        @Param('id', ParseIntPipe) id: number,
        @Req() req: any,
    ) {
        try {
            const delegation = await resolveEffectiveDelegation(req, this.assignmentRepo, this.usersService, 'resume.read');
            if (!delegation) throw new NotFoundException('User not found');

            const versions = await this.resumeBuilderService.getVersions(delegation.userId, id);
            return { success: true, data: versions };
        } catch (error) {
            if (error instanceof HttpException) throw error;
            throw new InternalServerErrorException('Failed to fetch versions');
        }
    }

    /**
     * Get full content of a version
     * GET /api/resume-builder/resumes/:id/versions/:versionId
     */
    @Get(':id/versions/:versionId')
    async getVersionContent(
        @Param('id', ParseIntPipe) id: number,
        @Param('versionId', ParseIntPipe) versionId: number,
        @Req() req: any,
    ) {
        try {
            const delegation = await resolveEffectiveDelegation(req, this.assignmentRepo, this.usersService, 'resume.read');
            if (!delegation) throw new NotFoundException('User not found');

            const content = await this.resumeBuilderService.getVersionContent(delegation.userId, id, versionId);
            return { success: true, data: content };
        } catch (error) {
            if (error instanceof HttpException) throw error;
            throw new InternalServerErrorException('Failed to fetch version content');
        }
    }

    /**
     * Update version name/description
     * PUT /api/resume-builder/resumes/:id/versions/:versionId
     */
    @Put(':id/versions/:versionId')
    async updateVersion(
        @Param('id', ParseIntPipe) id: number,
        @Param('versionId', ParseIntPipe) versionId: number,
        @Body() dto: UpdateVersionDto,
        @Req() req: any,
    ) {
        try {
            const delegation = await resolveEffectiveDelegation(req, this.assignmentRepo, this.usersService, 'resume.write');
            if (!delegation) throw new NotFoundException('User not found');

            const version = await this.resumeBuilderService.updateVersion(delegation.userId, id, versionId, dto);
            return {
                success: true,
                data: { id: version.id, version_name: version.version_name, version_description: version.version_description },
            };
        } catch (error) {
            if (error instanceof HttpException) throw error;
            throw new InternalServerErrorException('Failed to update version');
        }
    }

    /**
     * Delete a version
     * DELETE /api/resume-builder/resumes/:id/versions/:versionId
     */
    @Delete(':id/versions/:versionId')
    async deleteVersion(
        @Param('id', ParseIntPipe) id: number,
        @Param('versionId', ParseIntPipe) versionId: number,
        @Req() req: any,
    ) {
        try {
            const delegation = await resolveEffectiveDelegation(req, this.assignmentRepo, this.usersService, 'resume.write');
            if (!delegation) throw new NotFoundException('User not found');

            await this.resumeBuilderService.deleteVersion(delegation.userId, id, versionId);
            return { success: true, message: 'Version deleted' };
        } catch (error) {
            if (error instanceof HttpException) throw error;
            throw new InternalServerErrorException('Failed to delete version');
        }
    }
}
