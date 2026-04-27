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
import { UsersService } from '../../users/users.service';
import { ResumeBuilderService } from '../services/resume-builder.service';
import { CreateResumeDto } from '../dto/create-resume.dto';
import { UpdateResumeDto } from '../dto/update-resume.dto';
import { SwitchTemplateDto } from '../dto/switch-template.dto';
import { ResumeListItemDto } from '../dto/resume-list-item.dto';
import { CreateVersionDto } from '../dto/create-version.dto';
import { UpdateVersionDto } from '../dto/update-version.dto';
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
        @InjectRepository(AgentAssignment)
        private readonly assignmentRepo: Repository<AgentAssignment>,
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

            const resume = await this.resumeBuilderService.createResume(
                delegation.userId,
                dto,
                delegation.agentId,
            );

            // NOTE: Limits are NOT consumed on resume creation
            // Limits are only consumed when user downloads the resume (PDF/DOCX)
            // This allows users to create and edit resumes without consuming limits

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

            return {
                success: true,
                message: 'Template switched successfully',
                data: {
                    id: resume.id,
                    template_id: dto.template_id,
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
            const delegation = await resolveEffectiveDelegation(req, this.assignmentRepo, this.usersService, 'resume.write');
            if (!delegation) throw new NotFoundException('User not found');

            const resume = await this.resumeBuilderService.getResumeById(delegation.userId, id);

            // CONSUME LIMIT: Check and decrement resume download limit based on resume_origin
            // ai-generated resumes → remaining_jobs_tailor
            // user-builder/user-upload resumes → remaining_resumes_download
            const canDownload = await this.subscriptionsService.canPerformAction(
                delegation.userId,
                'resume',
                resume.resume_origin as any
            );

            if (!canDownload.allowed) {
                throw new BadRequestException(canDownload.message || 'Resume download limit reached');
            }

            const pdf = await this.resumeBuilderService.downloadPDF(delegation.userId, id, undefined, req.body?.font);

            // Mark resume as completed once a download succeeds.
            await this.resumeBuilderService.updateResumeStatus(delegation.userId, id, 'completed');

            // CONSUME LIMIT: Decrement remaining resume download count
            const consumeResult = await this.subscriptionsService.consumeLimit(
                delegation.userId,
                'resume',
                resume.resume_origin as any
            );

            if (!consumeResult.success) {
                console.warn(`[ResumeBuilder] Failed to consume resume download limit for user ${delegation.userId}: ${consumeResult.message}`);
            }

            const filenameBase = buildResumeDownloadBaseName(resume);
            const filename = `${filenameBase}.pdf`;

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

            // CONSUME LIMIT: Check and decrement resume download limit based on resume_origin
            // user-upload resumes → remaining_resumes_download
            const canDownload = await this.subscriptionsService.canPerformAction(
                delegation.userId,
                'resume',
                resume.resume_origin as any
            );

            if (!canDownload.allowed) {
                throw new BadRequestException(canDownload.message || 'Resume download limit reached');
            }

            // Fetch the file from the stored URL (Cloudinary)
            const axios = await import('axios');
            const upstream = await axios.default.get(resume.pdf_path, { responseType: 'arraybuffer' });

            const contentType = upstream.headers['content-type'] || 'application/pdf';
            const filenameBase = sanitizeFilenameBase(resume.file_name || 'resume');
            const ext = contentType.includes('pdf') ? '.pdf' : contentType.includes('word') ? '.docx' : '';
            const filename = `${filenameBase}${ext}`;

            const buffer = Buffer.from(upstream.data);

            // CONSUME LIMIT: Decrement remaining resume download count
            const consumeResult = await this.subscriptionsService.consumeLimit(
                delegation.userId,
                'resume',
                resume.resume_origin as any
            );

            if (!consumeResult.success) {
                console.warn(`[ResumeBuilder] Failed to consume resume download limit for user ${delegation.userId}: ${consumeResult.message}`);
            }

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

            // CONSUME LIMIT: Check and decrement resume download limit based on resume_origin
            // ai-generated resumes → remaining_jobs_tailor
            // user-builder/user-upload resumes → remaining_resumes_download
            const canDownload = await this.subscriptionsService.canPerformAction(
                delegation.userId,
                'resume',
                resume.resume_origin as any
            );

            if (!canDownload.allowed) {
                throw new BadRequestException(canDownload.message || 'Resume download limit reached');
            }

            const docx = await this.resumeBuilderService.downloadDOCX(delegation.userId, id, undefined, req.body?.font);

            // Mark resume as completed once a download succeeds.
            await this.resumeBuilderService.updateResumeStatus(delegation.userId, id, 'completed');

            // CONSUME LIMIT: Decrement remaining resume download count
            const consumeResult = await this.subscriptionsService.consumeLimit(
                delegation.userId,
                'resume',
                resume.resume_origin as any
            );

            if (!consumeResult.success) {
                console.warn(`[ResumeBuilder] Failed to consume resume download limit for user ${delegation.userId}: ${consumeResult.message}`);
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
