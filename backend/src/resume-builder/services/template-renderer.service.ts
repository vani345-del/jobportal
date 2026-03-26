import { Injectable, Logger } from '@nestjs/common';
import * as DOMPurify from 'isomorphic-dompurify';

export interface ResumeRenderData {
    full_name?: string;
    first_name?: string;
    last_name?: string;
    headline?: string;
    email?: string;
    phone?: string;
    linkedin?: string;
    github?: string;
    website?: string;
    address?: string;
    summary?: string;
    experiences?: string;
    educations?: string;
    skills?: string;
    projects?: string;
    certifications?: string;
    publications?: string;
    [key: string]: string | undefined;
}

@Injectable()
export class TemplateRendererService {
    private readonly logger = new Logger(TemplateRendererService.name);

    renderTemplate(htmlCode: string, content: ResumeRenderData): string {
        try {
            this.logger.log('Rendering resume template with content');

            // Replace placeholders
            let renderedHTML = this.replacePlaceholders(htmlCode, content);

            this.logger.log('Successfully rendered resume template');
            return renderedHTML;
        } catch (error) {
            this.logger.error(`Template rendering error: ${error.message}`, error.stack);
            throw error;
        }
    }

    private replacePlaceholders(
        html: string,
        content: ResumeRenderData,
    ): string {
        let result = html;

        // Replace all placeholders using regex
        Object.entries(content).forEach(([key, value]) => {
            const regex = new RegExp(`\\{\\{${key}\\}\\}`, 'g');
            const sanitizedValue = this.sanitizeContent(value || '');
            result = result.replace(regex, sanitizedValue);
        });

        // Inject missing sections if they were not in the template but we have content for them
        if (!html.includes('{{projects}}') && content.projects && content.projects.trim().length > 0) {
            const projSection = `\n<section data-section="projects">\n<h2>Projects</h2>\n${this.sanitizeContent(content.projects)}\n</section>\n`;
            if (result.includes('</body>')) {
                result = result.replace('</body>', `${projSection}</body>`);
            } else {
                result += projSection;
            }
        }

        if (!html.includes('{{certifications}}') && content.certifications && content.certifications.trim().length > 0) {
            const certSection = `\n<section data-section="certifications">\n<h2>Certifications</h2>\n${this.sanitizeContent(content.certifications)}\n</section>\n`;
            if (result.includes('</body>')) {
                result = result.replace('</body>', `${certSection}</body>`);
            } else {
                result += certSection;
            }
        }

        if (!html.includes('{{publications}}') && content.publications && content.publications.trim().length > 0) {
            const pubSection = `\n<section data-section="publications">\n<h2>Publications</h2>\n${this.sanitizeContent(content.publications)}\n</section>\n`;
            if (result.includes('</body>')) {
                result = result.replace('</body>', `${pubSection}</body>`);
            } else {
                result += pubSection;
            }
        }

        // Replace any remaining placeholders with empty string
        result = result.replace(/\{\{(\w+)\}\}/g, '');

        // Clean up dangling pipes left by empty contact info
        result = result.replace(/\|\s*\|/g, '|');
        result = result.replace(/>\s*\|\s*</g, '><');
        result = result.replace(/>\s*\|\s*/g, '>');
        result = result.replace(/\s*\|\s*</g, '<');

        return result;
    }

    private sanitizeContent(content: string): string {
        // Sanitize to prevent XSS attacks while preserving structural tags needed for download rendering
        const sanitized = DOMPurify.sanitize(content, {
            ALLOWED_TAGS: [
                'b', 'i', 'em', 'strong', 'br', 'p', 'span', 'ul', 'ol', 'li', 'div',
                'a', 'section', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
                'table', 'thead', 'tbody', 'tr', 'th', 'td',
                'header', 'footer', 'article',
            ],
            ALLOWED_ATTR: ['class', 'href', 'style', 'target', 'rel', 'data-section'],
            FORBID_TAGS: ['script', 'iframe', 'object', 'embed', 'form', 'input'],
            FORBID_ATTR: ['onerror', 'onload', 'onclick', 'onmouseover', 'onfocus', 'onblur'],
        });

        return sanitized;
    }

    /**
     * Generate parsed text from resume content for storage
     */
    generateParsedText(content: ResumeRenderData): string {
        const sections: string[] = [];

        if (content.full_name) {
            sections.push(`Name: ${content.full_name}`);
        }
        if (content.headline) {
            sections.push(`Headline: ${content.headline}`);
        }
        if (content.email) {
            sections.push(`Email: ${content.email}`);
        }
        if (content.phone) {
            sections.push(`Phone: ${content.phone}`);
        }
        if (content.summary) {
            sections.push(`\nSummary:\n${this.stripHtml(content.summary)}`);
        }
        if (content.experiences) {
            sections.push(`\nExperience:\n${this.stripHtml(content.experiences)}`);
        }
        if (content.educations) {
            sections.push(`\nEducation:\n${this.stripHtml(content.educations)}`);
        }
        if (content.skills) {
            sections.push(`\nSkills:\n${this.stripHtml(content.skills)}`);
        }
        if (content.projects) {
            sections.push(`\nProjects:\n${this.stripHtml(content.projects)}`);
        }
        if (content.certifications) {
            sections.push(`\nCertifications:\n${this.stripHtml(content.certifications)}`);
        }

        return sections.join('\n');
    }

    private stripHtml(html: string): string {
        return html
            .replace(/<br\s*\/?>/gi, '\n')
            .replace(/<\/p>/gi, '\n')
            .replace(/<\/li>/gi, '\n')
            .replace(/<\/div>/gi, '\n')
            .replace(/<[^>]+>/g, '')
            .replace(/\n\s*\n/g, '\n')
            .trim();
    }
}
