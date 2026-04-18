import {
    Controller,
    Get,
    Put,
    Param,
    Body,
    Req,
    UseGuards,
    HttpException,
    HttpStatus,
    NotFoundException,
    InternalServerErrorException,
    ParseIntPipe,
    BadRequestException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ResumeTemplate } from '../entities/resume-template.entity';
import { ClerkAuthGuard } from '../../auth/guards/clerk-auth.guard';
import { UsersService } from '../../users/users.service';
import { SetDefaultTemplateDto } from '../dto/set-default-template.dto';
import { AgentAssignment } from '../../self-marketing/entities/agent-assignment.entity';
import { resolveEffectiveDelegation } from '../../self-marketing/delegation.guard';

@Controller('resume-builder/templates')
export class ResumeTemplatesController {
    constructor(
        @InjectRepository(ResumeTemplate)
        private templateRepo: Repository<ResumeTemplate>,
        private readonly usersService: UsersService,
        @InjectRepository(AgentAssignment)
        private readonly assignmentRepo: Repository<AgentAssignment>,
    ) { }

    /**
     * Get the current user's default resume template id.
     * GET /api/resume-builder/templates/default
     */
    @Get('default')
    @UseGuards(ClerkAuthGuard)
    async getDefaultTemplate(@Req() req: any) {
        const delegation = await resolveEffectiveDelegation(req, this.assignmentRepo, this.usersService, 'resume.read');
        if (!delegation) throw new NotFoundException('User not found');

        const user = await this.usersService.findById(delegation.userId);
        if (!user) throw new NotFoundException('User not found');

        return {
            success: true,
            data: {
                default_resume_template_id: user.default_resume_template_id ?? null,
            },
        };
    }

    /**
     * Set or clear the current user's default resume template.
     * PUT /api/resume-builder/templates/default
     */
    @Put('default')
    @UseGuards(ClerkAuthGuard)
    async setDefaultTemplate(@Req() req: any, @Body() dto: SetDefaultTemplateDto) {
        const delegation = await resolveEffectiveDelegation(req, this.assignmentRepo, this.usersService, 'resume.write');
        if (!delegation) throw new NotFoundException('User not found');

        const templateId = dto.template_id ?? null;

        if (templateId !== null) {
            const template = await this.templateRepo.findOne({
                where: { id: templateId, templateTypeId: 1 },
                select: ['id'],
            });
            if (!template) {
                throw new BadRequestException('Invalid resume template id');
            }
        }

        const updatedUser = await this.usersService.updateDefaultResumeTemplate(delegation.userId, templateId);

        return {
            success: true,
            message: templateId ? 'Default resume template updated' : 'Default resume template cleared',
            data: {
                default_resume_template_id: updatedUser.default_resume_template_id ?? null,
            },
        };
    }

    /**
     * Get all resume templates
     * GET /api/resume-builder/templates
     * Note: Uses md.templates table, filtered by template_type_id = 1 for resumes
     */
    @Get()
    async getTemplates() {
        try {
            console.log('Fetching resume templates with template_type_id = 1...');
            const templates = await this.templateRepo.find({
                where: { templateTypeId: 1 }, // 1 = Resume templates
                select: [
                    'id',
                    'templateName',
                    'description',
                    'htmlCode',
                    'templateType',
                    'templateJobLevel',
                    'customTag',
                ],
                order: { id: 'ASC' },
            });

            console.log(`Found ${templates.length} resume templates`);

            // Return empty array if no templates found (per requirement 2.5)
            return {
                success: true,
                data: templates.map((template) => ({
                    id: template.id,
                    html_code: template.htmlCode,
                    template_name: template.templateName,
                    description: template.description || 'Professional resume template',
                    template_type: template.templateType || 'resume',
                    template_job_level: template.templateJobLevel,
                    custom_tag: template.customTag,
                })),
            };
        } catch (error) {
            console.error('Error fetching resume templates:', error);
            throw new InternalServerErrorException('Failed to fetch templates');
        }
    }

    /**
     * Get a specific template by ID
     * GET /api/resume-builder/templates/:id
     */
    @Get(':id')
    async getTemplateById(@Param('id', ParseIntPipe) id: number) {
        try {
            const template = await this.templateRepo.findOne({
                where: { id, templateTypeId: 1 },
                select: [
                    'id',
                    'templateName',
                    'description',
                    'htmlCode',
                    'templateType',
                    'templateJobLevel',
                    'customTag',
                ],
            });

            if (!template) {
                throw new NotFoundException('Template not found');
            }

            return {
                success: true,
                data: {
                    id: template.id,
                    html_code: template.htmlCode,
                    template_name: template.templateName,
                    description: template.description || 'Professional resume template',
                    template_type: template.templateType || 'resume',
                    template_job_level: template.templateJobLevel,
                    custom_tag: template.customTag,
                },
            };
        } catch (error) {
            if (error instanceof HttpException) {
                throw error;
            }
            console.error('Error fetching template:', error);
            throw new InternalServerErrorException('Failed to fetch template');
        }
    }
}
