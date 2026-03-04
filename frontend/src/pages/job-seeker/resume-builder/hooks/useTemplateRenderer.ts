import { useMemo } from 'react';
import DOMPurify from 'dompurify';
import type { ResumeContent, Experience, Education, Project, Certification, Publication, StructuredSkill } from '../types';
import { sampleResumesData, defaultSampleResumeData } from '../utils/sampleData';

/**
 * Escapes HTML special characters to prevent XSS attacks.
 * This is applied to user input before inserting into the template.
 */
const escapeHtml = (text: string): string => {
    if (!text) return '';
    return text
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
};

/**
 * Sanitizes user input to prevent XSS vulnerabilities.
 * Removes script tags, event handlers, and other dangerous content.
 */
const sanitizeUserInput = (input: string): string => {
    if (!input) return '';

    // First escape HTML entities
    let sanitized = escapeHtml(input);

    // Remove any remaining script-like patterns (extra safety)
    sanitized = sanitized.replace(/javascript:/gi, '');
    sanitized = sanitized.replace(/on\w+\s*=/gi, '');

    return sanitized;
};

/**
 * Converts sanitized text which may contain bullet points (lines starting with '•', '-', or '*')
 * into proper HTML unordered lists (<ul><li>...</li></ul>). Regular lines are separated by <br/>.
 */
export const formatDescriptionToHtml = (text: string): string => {
    if (!text) return '';

    const sanitized = sanitizeUserInput(text);
    const lines = sanitized.split('\n');
    let html = '';
    let inList = false;

    lines.forEach(line => {
        const trimmed = line.trim();
        if (!trimmed) {
            // Empty line
            if (inList) {
                html += '</ul>\n';
                inList = false;
            }
            html += '<br/>\n';
            return;
        }

        // Check if line starts with a bullet character
        const isBullet = /^[\u2022\-\*]\s+(.*)$/.exec(trimmed);

        if (isBullet) {
            if (!inList) {
                html += '<ul class="description-list">\n';
                inList = true;
            }
            html += `  <li>${isBullet[1]}</li>\n`;
        } else {
            if (inList) {
                html += '</ul>\n';
                inList = false;
            }
            html += `<p>${trimmed}</p>\n`;
        }
    });

    if (inList) {
        html += '</ul>\n';
    }

    return html;
};

/**
 * Formats a date string for display.
 */
const formatDate = (dateStr: string | undefined): string => {
    if (!dateStr) return '';
    try {
        const date = new Date(dateStr);
        return date.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
    } catch {
        return dateStr;
    }
};

/**
 * Renders the experiences section as HTML.
 */
const renderExperiences = (experiences: Experience[]): string => {
    if (!experiences || experiences.length === 0) return '';

    return experiences.map(exp => {
        const dateRange = exp.is_current
            ? `${formatDate(exp.start_date)} - Present`
            : `${formatDate(exp.start_date)} - ${formatDate(exp.end_date)}`;

        return `
            <div class="experience-item">
                <div class="experience-header">
                    <strong>${sanitizeUserInput(exp.role)}</strong>
                    <span class="company">${sanitizeUserInput(exp.company)}</span>
                </div>
                <div class="experience-dates">${sanitizeUserInput(dateRange)}</div>
                <div class="experience-description">${formatDescriptionToHtml(exp.description)}</div>
            </div>
        `.trim();
    }).join('\n');
};

/**
 * Renders the educations section as HTML.
 */
const renderEducations = (educations: Education[]): string => {
    if (!educations || educations.length === 0) return '';

    return educations.map(edu => {
        const dateRange = `${formatDate(edu.start_date)} - ${formatDate(edu.end_date)}`;

        return `
            <div class="education-item">
                <div class="education-header">
                    <strong>${sanitizeUserInput(edu.degree)}</strong>
                    <span class="field">${sanitizeUserInput(edu.field_of_study)}</span>
                </div>
                <div class="institution">${sanitizeUserInput(edu.institution)}</div>
                <div class="education-dates">${sanitizeUserInput(dateRange)}</div>
                ${edu.description ? `<div class="education-description">${formatDescriptionToHtml(edu.description)}</div>` : ''}
            </div>
        `.trim();
    }).join('\n');
};

/**
 * Renders the skills section as HTML.
 * If skills have ratings, renders with progress bars.
 * Otherwise renders as compact: "Category: skill1, skill2, skill3"
 */
const renderSkills = (skills: StructuredSkill[]): string => {
    if (!skills || skills.length === 0) return '';

    // Group skills by category
    const categoryMap = new Map<string, StructuredSkill[]>();
    skills.forEach(skill => {
        const cat = skill.category && String(skill.category).trim() !== ''
            ? String(skill.category).trim()
            : 'Skills';
        if (!categoryMap.has(cat)) {
            categoryMap.set(cat, []);
        }
        categoryMap.get(cat)!.push(skill);
    });

    const htmlFragments: string[] = [];

    for (const [category, groupedSkills] of categoryMap.entries()) {
        const hasRatings = groupedSkills.some(s => s.rating != null);

        if (hasRatings) {
            // Block format with progress bars for rated skills
            const ratedSkills = groupedSkills.filter(s => s.rating !== null && s.rating !== undefined && s.name);
            const unratedSkills = groupedSkills.filter(s => (s.rating === null || s.rating === undefined) && s.name);

            const ratedItemsHtml = ratedSkills.map(s => {
                return `
                    <div class="skill-item">
                        <span class="skill-name">${escapeHtml(s.name)}</span>
                        <div class="skill-bar-container">
                            <div class="skill-bar-fill" style="width: ${s.rating}%"></div>
                        </div>
                    </div>`;
            }).join('');

            // Unrated skills in the same category rendered as inline comma-separated text
            const unratedInlineHtml = unratedSkills.length > 0
                ? `<span class="skill-category-inline">${unratedSkills.map(s => escapeHtml(s.name)).join(', ')}</span>`
                : '';

            if (ratedItemsHtml || unratedInlineHtml) {
                htmlFragments.push(`
                    <div class="skill-category-group">
                        <div class="skill-category-title"><strong>${escapeHtml(category)}</strong></div>
                        ${ratedItemsHtml ? `<div class="skill-list has-bars">${ratedItemsHtml}</div>` : ''}
                        ${unratedInlineHtml}
                    </div>
                `);
            }
        } else {
            // Compact inline format: "Category: skill1, skill2, skill3"
            const skillNames = groupedSkills
                .map(s => s.name || '')
                .filter(Boolean)
                .map(n => escapeHtml(n))
                .join(', ');

            if (skillNames) {
                htmlFragments.push(`
                    <div class="skill-category-group">
                        <span class="skill-category-inline"><strong>${escapeHtml(category)}:</strong> ${skillNames}</span>
                    </div>
                `);
            }
        }
    }

    return htmlFragments.join('\n');
};

/**
 * Renders the projects section as HTML.
 */
const renderProjects = (projects: Project[]): string => {
    if (!projects || projects.length === 0) return '';

    return projects.map(project => {
        const dateRange = project.start_date
            ? `${formatDate(project.start_date)}${project.end_date ? ` - ${formatDate(project.end_date)}` : ''}`
            : '';

        return `
            <div class="project-item">
                <div class="project-header">
                    <strong>${sanitizeUserInput(project.name)}</strong>
                    ${project.url ? `<a href="${sanitizeUserInput(project.url)}" class="project-link">${sanitizeUserInput(project.url)}</a>` : ''}
                </div>
                ${dateRange ? `<div class="project-dates">${sanitizeUserInput(dateRange)}</div>` : ''}
                <div class="project-description">${formatDescriptionToHtml(project.description)}</div>
            </div>
        `.trim();
    }).join('\n');
};

/**
 * Renders the certifications section as HTML.
 */
const renderCertifications = (certifications: Certification[]): string => {
    if (!certifications || certifications.length === 0) return '';

    return certifications.map(cert => {
        const dateInfo = cert.expiry_date
            ? `${formatDate(cert.issue_date)} - ${formatDate(cert.expiry_date)}`
            : formatDate(cert.issue_date);

        return `
            <div class="certification-item">
                <div class="certification-header">
                    <strong>${sanitizeUserInput(cert.name)}</strong>
                </div>
                <div class="certification-issuer">${sanitizeUserInput(cert.issuer)}</div>
                ${dateInfo ? `<div class="certification-dates">${sanitizeUserInput(dateInfo)}</div>` : ''}
                ${cert.credential_id ? `<div class="credential-id">Credential ID: ${sanitizeUserInput(cert.credential_id)}</div>` : ''}
                ${cert.credential_url ? `<a href="${sanitizeUserInput(cert.credential_url)}" class="credential-link">View Credential</a>` : ''}
            </div>
        `.trim();
    }).join('\n');
};

/**
 * Renders the publications section as HTML.
 */
const renderPublications = (publications: Publication[]): string => {
    if (!publications || publications.length === 0) return '';

    return publications.map(pub => {
        return `
            <div class="publication-item">
                <div class="publication-header">
                    <strong>${sanitizeUserInput(pub.title)}</strong>
                </div>
                ${pub.publisher ? `<div class="publication-publisher">${sanitizeUserInput(pub.publisher)}</div>` : ''}
                ${pub.publication_date ? `<div class="publication-date">${formatDate(pub.publication_date)}</div>` : ''}
                ${pub.url ? `<a href="${sanitizeUserInput(pub.url)}" class="publication-link">${sanitizeUserInput(pub.url)}</a>` : ''}
                ${pub.description ? `<div class="publication-description">${formatDescriptionToHtml(pub.description)}</div>` : ''}
            </div>
        `.trim();
    }).join('\n');
};

/**
 * Generates preview styles for iframe rendering.
 */
const getPreviewStyles = (selectedFont?: string): string => {
    const fontFamily = selectedFont || 'Arial, sans-serif';

    return `
        <style>
            * {
                box-sizing: border-box;
            }
            body {
                font-family: ${fontFamily};
                line-height: 1.6;
                color: #333;
                margin: 0;
                padding: 20px;
            }
            .experience-item, .education-item, .project-item, .certification-item {
                margin-bottom: 16px;
            }
            .experience-header, .education-header, .project-header, .certification-header {
                display: flex;
                flex-wrap: wrap;
                gap: 8px;
                align-items: baseline;
            }
            .experience-dates, .education-dates, .project-dates, .certification-dates {
                color: #666;
                font-size: 0.9em;
            }
            .experience-description, .education-description, .project-description {
                margin-top: 4px;
            }
            .skill-tag {
                display: inline-block;
                background: #f0f0f0;
                padding: 4px 8px;
                border-radius: 4px;
                margin: 2px;
                font-size: 0.9em;
            }
            .skill-category-group {
                margin-bottom: 6px;
            }
            .skill-category-inline {
                display: block;
                font-size: 0.9em;
                line-height: 1.6;
            }
            .skill-category-title {
                font-size: 0.95em;
                font-weight: 700;
                color: #1f2937;
                margin-bottom: 6px;
                padding-bottom: 3px;
                border-bottom: 1px solid #e5e7eb;
            }
            .skill-list {
                display: flex;
                flex-wrap: wrap;
                gap: 4px;
            }
            .skill-list.has-bars {
                display: flex;
                flex-direction: column;
                gap: 6px;
            }
            .skill-item {
                display: flex;
                align-items: center;
                gap: 8px;
            }
            .skill-name {
                min-width: 100px;
                font-size: 0.9em;
                color: #374151;
            }
            .skill-bar-container {
                flex: 1;
                height: 6px;
                background: #e5e7eb;
                border-radius: 3px;
                overflow: hidden;
                max-width: 150px;
            }
            .skill-bar-fill {
                height: 100%;
                background: #10B981;
                border-radius: 3px;
            }
            .company, .institution, .field, .certification-issuer {
                color: #555;
            }
            .project-link, .credential-link {
                color: #0066cc;
                text-decoration: none;
            }
            .credential-id {
                font-size: 0.85em;
                color: #666;
            }
            .publication-item {
                margin-bottom: 16px;
            }
            .publication-header {
                display: flex;
                flex-wrap: wrap;
                gap: 8px;
                align-items: baseline;
            }
            .publication-publisher {
                color: #555;
                font-size: 0.9em;
            }
            .publication-date {
                color: #666;
                font-size: 0.9em;
            }
            .publication-link {
                color: #0066cc;
                text-decoration: none;
                font-size: 0.85em;
            }
            .publication-description {
                margin-top: 4px;
            }
        </style>
    `;
};

/**
 * Builds a placeholder map from resume content.
 */
const buildPlaceholderMap = (content: ResumeContent): Record<string, string> => {
    const { personal_info, summary, experiences, educations, skills, projects, certifications, publications } = content;

    // Build full name from first and last name
    const fullName = [personal_info.first_name, personal_info.last_name]
        .filter(Boolean)
        .join(' ');

    return {
        full_name: sanitizeUserInput(fullName),
        first_name: sanitizeUserInput(personal_info.first_name),
        last_name: sanitizeUserInput(personal_info.last_name),
        headline: sanitizeUserInput(personal_info.headline),
        email: sanitizeUserInput(personal_info.email),
        phone: sanitizeUserInput(personal_info.phone),
        linkedin: sanitizeUserInput(personal_info.linkedin),
        website: sanitizeUserInput(personal_info.website),
        address: sanitizeUserInput(personal_info.address),
        summary: sanitizeUserInput(summary),
        experiences: renderExperiences(experiences),
        educations: renderEducations(educations),
        skills: renderSkills(skills),
        projects: renderProjects(projects),
        certifications: renderCertifications(certifications),
        publications: renderPublications(publications),
    };
};

/**
 * Removes <section>...</section> blocks that have no content
 * or whose section key is in the hiddenSections array.
 * Supports both data-section="key" attributes and heading-text-based matching
 * for templates that may not have data-section attributes yet.
 * This ensures the preview never shows empty headings.
 */
const HEADING_TO_SECTION_KEY: Record<string, string> = {
    'summary': 'summary',
    'profile': 'summary',
    'about': 'summary',
    'work experience': 'experiences',
    'professional experience': 'experiences',
    'experience': 'experiences',
    'education': 'educations',
    'skills': 'skills',
    'technical skills': 'skills',
    'projects': 'projects',
    'key projects': 'projects',
    'certifications': 'certifications',
    'publications': 'publications',
};

const removeEmptySections = (html: string, hiddenSections: string[]): string => {
    if (!hiddenSections || hiddenSections.length === 0) {
        // Still remove truly empty sections even when nothing is hidden
        return html.replace(
            /<section[^>]*>([\s\S]*?)<\/section>/gi,
            (fullMatch, innerContent) => {
                const withoutHeading = innerContent
                    .replace(/<h[23][^>]*>[\s\S]*?<\/h[23]>/gi, '')
                    .replace(/<div[^>]*class="[^"]*summary[^"]*"[^>]*>\s*<\/div>/gi, '')
                    .replace(/<div[^>]*class="[^"]*skills-container[^"]*"[^>]*>\s*<\/div>/gi, '')
                    .replace(/<[^>]+>/g, '')
                    .trim();
                if (!withoutHeading) return '';
                return fullMatch;
            }
        );
    }

    // Match all <section ...>...</section> blocks
    return html.replace(
        /<section\s*([^>]*)>([\s\S]*?)<\/section>/gi,
        (fullMatch, attrs, innerContent) => {
            // 1. Try data-section attribute first
            const dataSectionMatch = attrs.match(/data-section="([^"]+)"/i);
            let sectionKey = dataSectionMatch ? dataSectionMatch[1] : null;

            // 2. If no data-section, infer from the heading text inside
            if (!sectionKey) {
                const headingMatch = innerContent.match(/<h[23][^>]*>([\s\S]*?)<\/h[23]>/i);
                if (headingMatch) {
                    const headingText = headingMatch[1].replace(/<[^>]+>/g, '').trim().toLowerCase();
                    sectionKey = HEADING_TO_SECTION_KEY[headingText] || null;
                }
            }

            // If section is explicitly hidden, remove it entirely
            if (sectionKey && hiddenSections.includes(sectionKey)) {
                return '';
            }

            // Check if section has real content (beyond headings and whitespace)
            const withoutHeading = innerContent
                .replace(/<h[23][^>]*>[\s\S]*?<\/h[23]>/gi, '')
                .replace(/<div[^>]*class="[^"]*summary[^"]*"[^>]*>\s*<\/div>/gi, '') // empty summary div
                .replace(/<div[^>]*class="[^"]*skills-container[^"]*"[^>]*>\s*<\/div>/gi, '') // empty skills div
                .replace(/<[^>]+>/g, '')  // strip all remaining tags
                .trim();

            if (!withoutHeading) {
                return ''; // No content → remove entire section
            }

            return fullMatch;
        }
    );
};

/**
 * Hook for rendering resume templates with placeholder injection.
 * Replaces {{placeholder}} syntax with corresponding user data.
 * 
 * Features:
 * - Replaces all standard placeholders with user data
 * - Handles missing data by replacing with empty strings
 * - Sanitizes user input to prevent XSS vulnerabilities
 * - Removes empty sections from the preview
 * - Removes hidden sections from the preview
 * - Injects preview styles for iframe rendering
 * 
 * @param templateHtml - The HTML template with {{placeholder}} syntax
 * @param content - The resume content from the editor
 * @param selectedFont - Optional font family for the preview
 * @param templateType - Optional template type to select specific sample data
 * @param hiddenSections - Optional array of section keys to hide from the preview
 * @returns Object containing the rendered HTML
 */
export const useTemplateRenderer = (
    templateHtml: string | null,
    content: ResumeContent | null,
    selectedFont?: string,
    templateType?: string,
    hiddenSections: string[] = [],
): { renderedHtml: string } => {
    const renderedHtml = useMemo(() => {
        console.log('useTemplateRenderer - Rendering:', {
            hasTemplate: !!templateHtml,
            templateLength: templateHtml?.length,
            hasContent: !!content,
            firstName: content?.personal_info?.first_name,
            experiencesCount: content?.experiences?.length,
            templatePreview: templateHtml?.substring(0, 150),
        });

        if (!templateHtml) {
            console.log('useTemplateRenderer - No template HTML, returning empty');
            return '';
        }

        let placeholderMap: Record<string, string>;

        // If no content is provided (e.g. Template Selection preview), use sample data
        if (!content) {
            console.log('useTemplateRenderer - No content, using sample data for type:', templateType);
            const sampleData = (templateType && sampleResumesData[templateType]) || defaultSampleResumeData;
            placeholderMap = { ...sampleData };
        } else {
            // Build placeholder map from user content
            placeholderMap = buildPlaceholderMap(content);
        }

        console.log('useTemplateRenderer - Placeholder map:', {
            full_name: placeholderMap.full_name,
            email: placeholderMap.email,
            experiencesLength: placeholderMap.experiences?.length,
            skillsLength: placeholderMap.skills?.length,
            placeholderKeys: Object.keys(placeholderMap),
        });

        // Replace all placeholders
        let rendered = templateHtml;
        Object.entries(placeholderMap).forEach(([key, value]) => {
            const regex = new RegExp(`\\{\\{${key}\\}\\}`, 'g');
            const matchCount = (rendered.match(regex) || []).length;
            if (matchCount > 0) {
                console.log(`useTemplateRenderer - Replacing {{${key}}} (${matchCount} occurrences) with:`, value?.substring(0, 50));
            }
            rendered = rendered.replace(regex, value);
        });

        console.log('useTemplateRenderer - After replacement:', {
            stillHasPlaceholders: /\{\{[^}]+\}\}/.test(rendered),
            remainingPlaceholders: rendered.match(/\{\{[^}]+\}\}/g),
            renderedLength: rendered.length,
            renderedPreview: rendered.substring(0, 300),
        });

        // If template doesn't have a {{publications}} placeholder but we have publications content,
        // inject a publications section before </body> so users can see it
        if (!templateHtml.includes('{{publications}}') && content?.publications && content.publications.length > 0) {
            const pubHtml = renderPublications(content.publications);
            if (pubHtml) {
                const pubSection = `
                    <section data-section="publications">
                        <h2>Publications</h2>
                        ${pubHtml}
                    </section>`;
                if (rendered.includes('</body>')) {
                    rendered = rendered.replace('</body>', `${pubSection}</body>`);
                } else {
                    rendered += pubSection;
                }
            }
        }

        // Remove any remaining unresolved placeholders (replace with empty string)
        rendered = rendered.replace(/\{\{\w+\}\}/g, '');

        // Clean up dangling pipes left by empty contact info
        rendered = rendered.replace(/\|\s*\|/g, '|');
        rendered = rendered.replace(/>\s*\|\s*</g, '><');
        rendered = rendered.replace(/>\s*\|\s*/g, '>');
        rendered = rendered.replace(/\s*\|\s*</g, '<');

        // Remove empty sections and hidden sections from the preview
        // This ensures no empty headings are visible
        rendered = removeEmptySections(rendered, hiddenSections);

        // Inject preview styles
        const previewStyles = getPreviewStyles(selectedFont);

        // Insert styles into head if present, otherwise prepend
        if (rendered.includes('</head>')) {
            rendered = rendered.replace('</head>', `${previewStyles}</head>`);
        } else if (rendered.includes('<body')) {
            rendered = rendered.replace('<body', `${previewStyles}<body`);
        } else {
            rendered = previewStyles + rendered;
        }

        // Final sanitization with DOMPurify to ensure safety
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
                'b',
                'i',
                'br',
                'ul',
                'ol',
                'li',
                'a',
                'table',
                'thead',
                'tbody',
                'tr',
                'th',
                'td',
                'section',
                'article',
                'header',
                'footer',
                'nav',
                'main',
                'aside',
            ],
            ALLOWED_ATTR: ['class', 'style', 'href', 'target', 'rel', 'data-section'],
            FORBID_TAGS: ['script', 'iframe', 'object', 'embed', 'form', 'input'],
            FORBID_ATTR: ['onerror', 'onload', 'onclick', 'onmouseover', 'onfocus', 'onblur'],
        });

        return sanitized;
    }, [templateHtml, content, selectedFont, hiddenSections]);

    return { renderedHtml };
};
