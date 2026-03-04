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
import { UsersService } from '../../users/users.service';
import { ResumeBuilderService } from '../services/resume-builder.service';
import { CreateResumeDto } from '../dto/create-resume.dto';
import { UpdateResumeDto } from '../dto/update-resume.dto';
import { SwitchTemplateDto } from '../dto/switch-template.dto';
import { ResumeListItemDto } from '../dto/resume-list-item.dto';

@Controller('resume-builder/resumes')
@UseGuards(ClerkAuthGuard)
export class ResumeBuilderController {
    constructor(
        private readonly resumeBuilderService: ResumeBuilderService,
        private readonly usersService: UsersService,
    ) { }

    /**
     * Create a new resume
     * POST /api/resume-builder/resumes
     */
    @Post()
    async createResume(@Body() dto: CreateResumeDto, @Req() req: any) {
        try {
            const clerkUserId = req.user?.sub;
            if (!clerkUserId) {
                throw new UnauthorizedException('User not authenticated');
            }

            const user = await this.usersService.findByClerkId(clerkUserId);
            if (!user) {
                throw new NotFoundException('User not found');
            }

            const resume = await this.resumeBuilderService.createResume(user.id, dto);

            return {
                success: true,
                message: 'Resume created successfully',
                data: {
                    id: resume.id,
                    user_id: resume.user_id,
                    headline: resume.headline,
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
            const clerkUserId = req.user?.sub;
            if (!clerkUserId) {
                throw new UnauthorizedException('User not authenticated');
            }

            const user = await this.usersService.findByClerkId(clerkUserId);
            if (!user) {
                throw new NotFoundException('User not found');
            }

            const resumes = await this.resumeBuilderService.getUserResumes(user.id);

            return {
                success: true,
                data: resumes.map((resume) => ({
                    id: resume.id,
                    headline: resume.headline,
                    file_name: resume.file_name,
                    completeness_percent: resume.completeness_percent,
                    is_default: resume.is_default,
                    template_id: resume.template_id,
                    version: resume.version,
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
            const clerkUserId = req.user?.sub;
            if (!clerkUserId) {
                throw new UnauthorizedException('User not authenticated');
            }

            const user = await this.usersService.findByClerkId(clerkUserId);
            if (!user) {
                throw new NotFoundException('User not found');
            }

            const resumes = await this.resumeBuilderService.getUserResumesForSelection(user.id);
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
            const clerkUserId = req.user?.sub;
            if (!clerkUserId) {
                throw new UnauthorizedException('User not authenticated');
            }

            const user = await this.usersService.findByClerkId(clerkUserId);
            if (!user) {
                throw new NotFoundException('User not found');
            }

            const resume = await this.resumeBuilderService.getResumeById(user.id, id);

            return {
                success: true,
                data: {
                    id: resume.id,
                    user_id: resume.user_id,
                    headline: resume.headline,
                    about: resume.about,
                    template_id: resume.template_id,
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
            const clerkUserId = req.user?.sub;
            if (!clerkUserId) {
                throw new UnauthorizedException('User not authenticated');
            }

            const user = await this.usersService.findByClerkId(clerkUserId);
            if (!user) {
                throw new NotFoundException('User not found');
            }

            const resume = await this.resumeBuilderService.updateResume(user.id, id, dto);

            return {
                success: true,
                message: 'Resume updated successfully',
                data: {
                    id: resume.id,
                    headline: resume.headline,
                    about: resume.about,
                    template_id: resume.template_id,
                    completeness_percent: resume.completeness_percent,
                    version: resume.version,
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
     * Delete a resume
     * DELETE /api/resume-builder/resumes/:id
     */
    @Delete(':id')
    async deleteResume(
        @Param('id', ParseIntPipe) id: number,
        @Req() req: any,
    ) {
        try {
            const clerkUserId = req.user?.sub;
            if (!clerkUserId) {
                throw new UnauthorizedException('User not authenticated');
            }

            const user = await this.usersService.findByClerkId(clerkUserId);
            if (!user) {
                throw new NotFoundException('User not found');
            }

            await this.resumeBuilderService.deleteResume(user.id, id);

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
            const clerkUserId = req.user?.sub;
            if (!clerkUserId) {
                throw new UnauthorizedException('User not authenticated');
            }

            const user = await this.usersService.findByClerkId(clerkUserId);
            if (!user) {
                throw new NotFoundException('User not found');
            }

            const resume = await this.resumeBuilderService.switchTemplate(user.id, id, dto.template_id);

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
            const clerkUserId = req.user?.sub;
            if (!clerkUserId) {
                throw new UnauthorizedException('User not authenticated');
            }

            const user = await this.usersService.findByClerkId(clerkUserId);
            if (!user) {
                throw new NotFoundException('User not found');
            }

            const resume = await this.resumeBuilderService.finishResume(user.id, id);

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
            const clerkUserId = req.user?.sub;
            if (!clerkUserId) {
                throw new UnauthorizedException('User not authenticated');
            }

            const user = await this.usersService.findByClerkId(clerkUserId);
            if (!user) {
                throw new NotFoundException('User not found');
            }

            const pdf = await this.resumeBuilderService.downloadPDF(user.id, id);
            const resume = await this.resumeBuilderService.getResumeById(user.id, id);

            const filename = `${resume.file_name || resume.headline || 'Resume'}_${id}.pdf`;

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
            const clerkUserId = req.user?.sub;
            if (!clerkUserId) {
                throw new UnauthorizedException('User not authenticated');
            }

            const user = await this.usersService.findByClerkId(clerkUserId);
            if (!user) {
                throw new NotFoundException('User not found');
            }

            const docx = await this.resumeBuilderService.downloadDOCX(user.id, id);
            const resume = await this.resumeBuilderService.getResumeById(user.id, id);

            const filename = `${resume.file_name || resume.headline || 'Resume'}_${id}.docx`;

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
}
