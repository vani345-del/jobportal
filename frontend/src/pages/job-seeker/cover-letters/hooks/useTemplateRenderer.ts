import { useState, useEffect, useRef } from 'react';
import DOMPurify from 'dompurify';

export const useTemplateRenderer = (
    htmlTemplate: string,
    content: Record<string, string>
): string => {
    const [renderedHTML, setRenderedHTML] = useState('');
    const debounceTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    useEffect(() => {
        // Clear existing timeout
        if (debounceTimeoutRef.current) {
            clearTimeout(debounceTimeoutRef.current);
        }

        // Debounce rendering by 300ms for performance
        debounceTimeoutRef.current = setTimeout(() => {
            try {
                // Replace placeholders with content
                let rendered = htmlTemplate;

                // Replace all placeholders using regex
                // First, auto-derive composite fields from component parts
                const enrichedContent = { ...content };

                // full_name = first_name + last_name (if user filled those fields)
                const computedFullName = [content.first_name, content.last_name].filter(Boolean).join(' ');
                if (computedFullName) {
                    enrichedContent.full_name = computedFullName;
                    enrichedContent.sender_name = computedFullName; // alias used by some templates
                }

                // hiring_manager = hiring_manager_first + hiring_manager_last
                const computedHiringManager = [content.hiring_manager_first, content.hiring_manager_last].filter(Boolean).join(' ');
                if (computedHiringManager) {
                    enrichedContent.hiring_manager = computedHiringManager;
                }

                // Ensure hiring_manager_title and company_address are included
                if (content.hiring_manager_title) {
                    enrichedContent.hiring_manager_title = content.hiring_manager_title;
                }
                if (content.company_address) {
                    enrichedContent.company_address = content.company_address;
                }

                    const effectiveDate = (content.date || '').trim() || new Date().toLocaleDateString('en-US', {
                        year: 'numeric',
                        month: 'long',
                        day: 'numeric',
                    });
                    enrichedContent.date = effectiveDate;

                Object.entries(enrichedContent).forEach(([key, value]) => {
                    const regex = new RegExp(`\\{\\{${key}\\}\\}`, 'g');
                    rendered = rendered.replace(regex, value || '');
                });

                    // Some templates contain a legacy static sample date.
                    rendered = rendered.replace(/February\s+28,\s+2026/g, enrichedContent.date || '');

                // Clean up any remaining unresolved placeholders
                rendered = rendered.replace(/\{\{\w+\}\}/g, '');

                // Clean up dangling pipes left by empty contact info
                rendered = rendered.replace(/\|\s*\|/g, '|'); // Double pipes
                rendered = rendered.replace(/>\s*\|\s*</g, '><'); // Pipe between empty elements
                rendered = rendered.replace(/>\s*\|\s*/g, '>'); // Pipe at start of element
                rendered = rendered.replace(/\s*\|\s*</g, '<'); // Pipe at end of element

                // Sanitize HTML to prevent XSS attacks
                const sanitized = DOMPurify.sanitize(rendered, {
                    WHOLE_DOCUMENT: true,
                    ALLOWED_TAGS: [
                        'html',
                        'head',
                        'body',
                        'style',
                        'div',
                        'p',
                        'h1',
                        'h2',
                        'h3',
                        'h4',
                        'h5',
                        'h6',
                        'span',
                        'strong',
                        'em',
                        'br',
                        'ul',
                        'ol',
                        'li',
                    ],
                    ALLOWED_ATTR: ['class', 'style'],
                });

                setRenderedHTML(sanitized);
            } catch (error) {
                console.error('Failed to render template:', error);
                setRenderedHTML('<p>Error rendering template</p>');
            }
        }, 300);

        // Cleanup timeout on unmount
        return () => {
            if (debounceTimeoutRef.current) {
                clearTimeout(debounceTimeoutRef.current);
            }
        };
    }, [htmlTemplate, content]);

    return renderedHTML;
};
