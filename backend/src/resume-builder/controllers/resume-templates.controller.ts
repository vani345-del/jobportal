import {
    Controller,
    Get,
    Param,
    UseGuards,
    HttpException,
    HttpStatus,
    NotFoundException,
    InternalServerErrorException,
    ParseIntPipe,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ResumeTemplate } from '../entities/resume-template.entity';
import { ClerkAuthGuard } from '../../auth/guards/clerk-auth.guard';

@Controller('resume-builder/templates')
@UseGuards(ClerkAuthGuard)
export class ResumeTemplatesController {
    constructor(
        @InjectRepository(ResumeTemplate)
        private templateRepo: Repository<ResumeTemplate>,
    ) { }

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
