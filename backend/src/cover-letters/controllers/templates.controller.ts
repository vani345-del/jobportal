import {
    Controller,
    Get,
    UseGuards,
    HttpException,
    HttpStatus,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CoverLetterTemplate } from '../entities/cover-letter-template.entity';
import { ClerkAuthGuard } from '../../auth/guards/clerk-auth.guard';

@Controller('cover-letters/templates')
@UseGuards(ClerkAuthGuard)
export class TemplatesController {
    constructor(
        @InjectRepository(CoverLetterTemplate)
        private templateRepo: Repository<CoverLetterTemplate>,
    ) { }

    /**
     * Get all active cover letter templates
     * GET /api/cover-letters/templates
     * Note: Uses md.resume_templates table, filtered by template_type_id = 2 for cover letters
     */
    @Get()
    async getTemplates() {
        try {
            console.log('Fetching templates with template_type_id = 2...');
            const templates = await this.templateRepo.find({
                where: { templateTypeId: 2 }, // 2 = Cover Letter templates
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

            console.log(`Found ${templates.length} templates`);

            return {
                success: true,
                data: templates.map((template) => ({
                    id: template.id,
                    name: template.templateName,
                    description: template.description || 'Professional cover letter template',
                    preview_image_url: null, // Not stored in this table
                    placeholders: this.extractPlaceholders(template.htmlCode),
                    template_type: template.templateType || 'cover-letter',
                    custom_tag: template.customTag,
                    html_code: template.htmlCode,
                })),
            };
        } catch (error) {
            console.error('Error fetching templates:', error);
            throw new HttpException(
                {
                    success: false,
                    message: 'Failed to fetch templates',
                    error: error.message,
                },
                HttpStatus.INTERNAL_SERVER_ERROR,
            );
        }
    }

    /**
     * Extract placeholders from HTML template
     * Looks for {{placeholder_name}} patterns
     */
    private extractPlaceholders(htmlCode: string): Array<{ name: string; label: string; type: string }> {
        const placeholderRegex = /\{\{(\w+)\}\}/g;
        const matches = htmlCode.matchAll(placeholderRegex);
        const uniquePlaceholders = new Set<string>();

        for (const match of matches) {
            uniquePlaceholders.add(match[1]);
        }

        return Array.from(uniquePlaceholders).map(name => ({
            name,
            label: this.formatLabel(name),
            type: name.includes('paragraph') || name.includes('body') ? 'textarea' : 'text',
        }));
    }

    /**
     * Format placeholder name to human-readable label
     * e.g., "first_name" -> "First Name"
     */
    private formatLabel(name: string): string {
        return name
            .split('_')
            .map(word => word.charAt(0).toUpperCase() + word.slice(1))
            .join(' ');
    }
}
