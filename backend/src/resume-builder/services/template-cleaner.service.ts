import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ResumeTemplate } from '../entities/resume-template.entity';

@Injectable()
export class TemplateCleanerService {
    private readonly logger = new Logger(TemplateCleanerService.name);

    constructor(
        @InjectRepository(ResumeTemplate)
        private readonly templateRepository: Repository<ResumeTemplate>,
    ) { }

    /**
     * Remove unwanted sections from a template's HTML
     * This removes projects, certifications, and publications sections
     */
    async cleanTemplate(templateId: number): Promise<{ success: boolean; message: string; sectionsRemoved: string[] }> {
        this.logger.log(`Cleaning template ${templateId}`);

        const template = await this.templateRepository.findOne({
            where: { id: templateId, templateTypeId: 1 },
        });

        if (!template) {
            return {
                success: false,
                message: `Template ${templateId} not found`,
                sectionsRemoved: [],
            };
        }

        let htmlCode = template.htmlCode;
        const sectionsRemoved: string[] = [];

        // Remove projects section
        if (this.hasSectionMarker(htmlCode, 'projects')) {
            htmlCode = this.removeSectionBlock(htmlCode, 'projects');
            sectionsRemoved.push('projects');
            this.logger.log(`Removed projects section from template ${templateId}`);
        }

        // Remove certifications section
        if (this.hasSectionMarker(htmlCode, 'certifications')) {
            htmlCode = this.removeSectionBlock(htmlCode, 'certifications');
            sectionsRemoved.push('certifications');
            this.logger.log(`Removed certifications section from template ${templateId}`);
        }

        // Remove publications section
        if (this.hasSectionMarker(htmlCode, 'publications')) {
            htmlCode = this.removeSectionBlock(htmlCode, 'publications');
            sectionsRemoved.push('publications');
            this.logger.log(`Removed publications section from template ${templateId}`);
        }

        if (sectionsRemoved.length > 0) {
            // Update the template
            await this.templateRepository.update(
                { id: templateId },
                { htmlCode }
            );

            return {
                success: true,
                message: `Successfully removed ${sectionsRemoved.length} sections from template ${templateId}`,
                sectionsRemoved,
            };
        }

        return {
            success: true,
            message: `No unwanted sections found in template ${templateId}`,
            sectionsRemoved: [],
        };
    }

    /**
     * Check if template has a section marker
     */
    private hasSectionMarker(html: string, sectionName: string): boolean {
        const patterns = [
            `{{${sectionName}}}`,
            `{{${sectionName.slice(0, -1)}}}`, // singular form
            `data-section="${sectionName}"`,
            `data-section='${sectionName}'`,
            `<!-- ${sectionName.toUpperCase()} -->`,
        ];

        return patterns.some(pattern => html.includes(pattern));
    }

    /**
     * Remove a section block from HTML
     * This tries to remove the entire section container, not just the placeholder
     */
    private removeSectionBlock(html: string, sectionName: string): string {
        // Try to find and remove the section container
        // Pattern 1: Remove section with data-section attribute
        const dataAttrPattern = new RegExp(
            `<div[^>]*data-section=["']${sectionName}["'][^>]*>.*?</div>`,
            'gis'
        );
        html = html.replace(dataAttrPattern, '');

        // Pattern 2: Remove section with class containing section name
        const classPattern = new RegExp(
            `<div[^>]*class=["'][^"']*${sectionName}[^"']*["'][^>]*>.*?</div>`,
            'gis'
        );
        html = html.replace(classPattern, '');

        // Pattern 3: Remove handlebars placeholder
        html = html.replace(new RegExp(`\\{\\{${sectionName}\\}\\}`, 'gi'), '');
        html = html.replace(new RegExp(`\\{\\{${sectionName.slice(0, -1)}\\}\\}`, 'gi'), ''); // singular

        // Pattern 4: Remove HTML comments
        html = html.replace(new RegExp(`<!--\\s*${sectionName.toUpperCase()}\\s*-->`, 'gi'), '');

        return html;
    }

    /**
     * Clean multiple templates at once
     */
    async cleanMultipleTemplates(templateIds: number[]): Promise<any[]> {
        const results: any[] = [];
        for (const templateId of templateIds) {
            const result = await this.cleanTemplate(templateId);
            results.push({ templateId, ...result });
        }
        return results;
    }
}
