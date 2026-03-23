import { Injectable, Logger } from '@nestjs/common';
import * as DOMPurify from 'isomorphic-dompurify';

@Injectable()
export class TemplateRendererService {
    private readonly logger = new Logger(TemplateRendererService.name);

    renderTemplate(htmlCode: string, content: Record<string, string>): string {
        try {
            this.logger.log('Rendering template with content');

            // Validate HTML structure
            if (!this.validateHTML(htmlCode)) {
                this.logger.warn('Invalid HTML structure detected');
            }

            // Replace placeholders
            let renderedHTML = this.replacePlaceholders(htmlCode, content);

            // Validate rendered HTML
            if (!this.validateRenderedHTML(renderedHTML)) {
                this.logger.error('Rendered HTML validation failed');
                throw new Error('Failed to render valid HTML');
            }

            this.logger.log('Successfully rendered template');
            return renderedHTML;
        } catch (error) {
            this.logger.error(`Template rendering error: ${error.message}`, error.stack);
            throw error;
        }
    }

    private replacePlaceholders(
        html: string,
        content: Record<string, string>,
    ): string {
        let result = html;

        const effectiveDate = (content.date || '').trim() || new Date().toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'long',
            day: 'numeric',
        });
        content.date = effectiveDate;

        // Replace all placeholders using regex
        Object.entries(content).forEach(([key, value]) => {
            const regex = new RegExp(`\\{\\{${key}\\}\\}`, 'g');
            const normalizedValue = (value || '').replace(/\r\n|\r|\n/g, '<br/>');
            const sanitizedValue = this.sanitizeContent(normalizedValue);
            result = result.replace(regex, sanitizedValue);
        });

        // Replace any remaining placeholders with empty string
        result = result.replace(/\{\{(\w+)\}\}/g, '');

        // Normalize legacy static sample date still present in some templates.
        result = result.replace(/February\s+28,\s+2026/g, effectiveDate);

        // Clean up dangling pipes left by empty contact info
        result = result.replace(/\|\s*\|/g, '|'); // Double pipes
        result = result.replace(/>\s*\|\s*</g, '><'); // Pipe between empty elements
        result = result.replace(/>\s*\|\s*/g, '>'); // Pipe at start of element
        result = result.replace(/\s*\|\s*</g, '<'); // Pipe at end of element

        return result;
    }

    private sanitizeContent(content: string): string {
        // Sanitize to prevent XSS attacks
        // Allow basic formatting tags but remove scripts and dangerous attributes
        const sanitized = DOMPurify.sanitize(content, {
            ALLOWED_TAGS: ['b', 'i', 'em', 'strong', 'br', 'p', 'span'],
            ALLOWED_ATTR: [],
        });

        return sanitized;
    }

    private validateHTML(html: string): boolean {
        // Basic HTML structure validation
        if (!html || html.trim().length === 0) {
            return false;
        }

        // Check for basic HTML tags
        const hasHTMLTag = /<html/i.test(html);
        const hasBodyTag = /<body/i.test(html);

        return hasHTMLTag && hasBodyTag;
    }

    validateRenderedHTML(html: string): boolean {
        try {
            // Check if HTML is not empty
            if (!html || html.trim().length === 0) {
                return false;
            }

            // Check for unclosed tags (basic validation)
            const openTags = (html.match(/<[^/][^>]*>/g) || []).length;
            const closeTags = (html.match(/<\/[^>]+>/g) || []).length;

            // Allow some difference for self-closing tags
            if (Math.abs(openTags - closeTags) > 10) {
                this.logger.warn(`Tag mismatch: ${openTags} open tags, ${closeTags} close tags`);
            }

            // Check for remaining placeholders (should be none or very few)
            const remainingPlaceholders = (html.match(/\{\{(\w+)\}\}/g) || []).length;

            if (remainingPlaceholders > 5) {
                this.logger.warn(`${remainingPlaceholders} placeholders remaining in rendered HTML`);
            }

            return true;
        } catch (error) {
            this.logger.error(`HTML validation error: ${error.message}`);
            return false;
        }
    }
}
