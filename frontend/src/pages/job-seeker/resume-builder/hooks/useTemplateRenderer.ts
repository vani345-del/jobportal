import { useMemo } from 'react';
import DOMPurify from 'dompurify';
import type { ResumeContent, Experience, Education, Project, Certification, Publication, StructuredSkill } from '../types';
import { sampleResumesData, defaultSampleResumeData } from '../utils/sampleData';
import { extractSectionOrderFromTemplate } from '../utils/templateParser';

/**
 * Escapes HTML special characters to prevent XSS attacks.
 * This is applied to user input before inserting into the template.
 */
const toSafeText = (value: unknown): string => {
    if (value === null || value === undefined) return '';
    if (typeof value === 'string') return value;
    if (typeof value === 'number' || typeof value === 'boolean' || value instanceof Date) {
        return String(value);
    }
    return '';
};

const escapeHtml = (text: unknown): string => {
    const safe = toSafeText(text);
    if (!safe) return '';
    return safe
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
const sanitizeUserInput = (input: unknown): string => {
    const raw = toSafeText(input);
    if (!raw) return '';

    // First escape HTML entities
    let sanitized = escapeHtml(raw);

    // Remove any remaining script-like patterns (extra safety)
    sanitized = sanitized.replace(/javascript:/gi, '');
    sanitized = sanitized.replace(/on\w+\s*=/gi, '');

    return sanitized;
};

/**
 * Converts sanitized text which may contain bullet points (lines starting with 'ÃƒÅ½Ã¢â‚¬Å“ÃƒÆ’Ã¢â‚¬Â¡ÃƒÆ’Ã‚Â³', '-', or '*')
 * into proper HTML unordered lists (<ul><li>...</li></ul>). Regular lines are separated by <br/>.
 */
export const formatDescriptionToHtml = (text: unknown): string => {
    const raw = toSafeText(text);
    if (!raw) return '';

    const sanitized = sanitizeUserInput(raw);
    const lines = sanitized.split('\n');
    let html = '';
    let inList = false;

    lines.forEach(line => {
        const trimmed = line.trim();
        if (!trimmed) {
            // Empty line: ignore if in a list to keep consecutive bullets together.
            // If outside a list, add a break to preserve paragraph spacing.
            if (!inList) {
                html += '<br/>\n';
            }
            return;
        }

        // If the line is only a bullet marker with no text (e.g. 'ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â¢' or '-') skip it
        if (/^[\u2022\-\*]\s*$/.test(trimmed)) {
            if (inList) {
                html += '</ul>\n';
                inList = false;
            }
            return;
        }

        // Check if line starts with a bullet character and capture text after it
        const bulletMatch = /^[\u2022\-\*]\s+(.*)$/.exec(trimmed);
        const isBullet = Boolean(bulletMatch);
        const bulletText = bulletMatch ? bulletMatch[1].trim() : '';

        // If bullet marker exists but there's no text after it, treat as an empty line (skip)
        if (isBullet && !bulletText) {
            if (inList) {
                html += '</ul>\n';
                inList = false;
            }
            return;
        }

        if (isBullet && bulletText) {
            if (!inList) {
                html += '<ul class="description-list">\n';
                inList = true;
            }
            html += `  <li>${bulletText}</li>\n`;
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
const formatDate = (dateStr: unknown): string => {
    const raw = toSafeText(dateStr);
    if (!raw) return '';
    // Treat sentinel "no date" markers as empty
    if (raw.startsWith('1970-01-01') || raw === '1970-01-01T00:00:00.000Z') return '';
    if (raw.startsWith('2020-01-01') || raw === '2020-01-01T00:00:00.000Z') return '';
    try {
        const date = new Date(raw);
        // Also check if parsed date is the sentinel
        if (date.getFullYear() === 1970 && date.getMonth() === 0 && date.getDate() === 1) return '';
        if (date.getFullYear() === 2020 && date.getMonth() === 0 && date.getDate() === 1) return '';
        return date.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
    } catch {
        return raw;
    }
};

/**
 * Converts a description string to a <ul class="r-exp-bullets"> list for template 201.
 * Each bullet point line becomes a <li>. Falls back to a <p> for non-bullet lines.
 */
const formatDescriptionToT201Bullets = (text: unknown): string => {
    const raw = toSafeText(text);
    if (!raw) return '';
    const sanitized = sanitizeUserInput(raw);
    const lines = sanitized.split('\n');
    let bulletItems = '';
    let plainLines = '';

    lines.forEach(line => {
        const trimmed = line.trim();
        if (!trimmed) return;
        const bulletMatch = /^[\u2022\-\*]\s+(.*)$/.exec(trimmed);
        if (bulletMatch && bulletMatch[1].trim()) {
            bulletItems += `<li>${bulletMatch[1].trim()}</li>\n`;
        } else if (!/^[\u2022\-\*]\s*$/.test(trimmed)) {
            // non-bullet, non-empty line: add as a list item too for consistency
            bulletItems += `<li>${trimmed}</li>\n`;
        }
    });

    if (bulletItems) {
        return `<ul class="r-exp-bullets">\n${bulletItems}</ul>`;
    }
    return '';
};

/**
 * Renders the experiences section as HTML.
 * Template 201 (Garamond Classic) uses a bespoke two-column header layout
 * (company + role on the left, dates | location on the right) that exactly
 * mirrors the static HTML in clintsend4resume.html.
 */
const renderExperiences = (experiences: Experience[], templateHtml?: string | null, templateType?: string | number): string => {
    if (!experiences || experiences.length === 0) return '';

    const parsedType = templateType ? Number(templateType) : null;

    const isTemplate201 = (parsedType === 201 || parsedType === 202) || 
        /\b(t201|t202)\b/i.test(templateHtml ?? '');

    const isTemplate204 = (parsedType === 204 || parsedType === 169) || 
        /\b(t169|t204)\b/i.test(templateHtml ?? '');

    const isTemplate165 = parsedType === 165 || /\bt165\b/i.test(templateHtml ?? '');

    // Experiences are sorted at load time (ResumeEditor.tsx) so the Redux store
    // already has the correct order (is_current first, then newest start_date).
    // We render in Redux order so drag-and-drop reordering is respected.
    // For t201/t202/t204: user's drag-and-drop order (stored order) is used as-is.
    const orderedExperiences = experiences;

    return orderedExperiences.map(exp => {
        const startFmt = formatDate(exp.start_date);
        const endFmt = exp.is_current ? 'Present' : formatDate(exp.end_date);
        const dateRange = startFmt && endFmt
            ? `${startFmt} - ${endFmt}`
            : startFmt || endFmt || '';
        const location = sanitizeUserInput((exp as any).location ?? '');
        // Right column: "period \u00a0|\u00a0 location" â€” exactly matches client HTML
        const rightText = [dateRange, location].filter(Boolean).join(' \u00a0|\u00a0 ');

        if (isTemplate201) {
            // Uses r-exp-item (not experience-item) and r-exp-bullets for the ul â€”
            // exactly matching clintsend4resume.html structure.
            const bulletsHtml = formatDescriptionToT201Bullets(exp.description);
            return `<div class="r-exp-item cp-allow-split" data-resume-item="experience">
  <div class="r-exp-header">
    <div class="r-exp-left"><span class="r-exp-role">${sanitizeUserInput(exp.role)},</span> <span class="r-exp-company">${sanitizeUserInput(exp.company)}</span></div>
    ${rightText ? `<div class="r-exp-right">${rightText}</div>` : ''}
  </div>
  ${bulletsHtml}
</div>`;
        }

        if (isTemplate204) {
            const bulletsHtml = formatDescriptionToT201Bullets(exp.description);
            const role = sanitizeUserInput(exp.role);
            const company = sanitizeUserInput(exp.company);
            const rightText = [dateRange, location].filter(Boolean).join(' \u00a0|\u00a0 ');

            return `<div class="r-exp-item cp-allow-split" data-resume-item="experience">
  <div class="r-exp-header">
    <span class="r-exp-role">${role},</span> <span class="r-exp-company">${company}</span>
  </div>
  ${rightText ? `<div class="r-exp-right">${rightText}</div>` : ''}
  ${bulletsHtml}
</div>`;
        }

        const separator = isTemplate165 ? '' : ',&nbsp;';
        return `
            <div class="experience-item cp-allow-split" data-resume-item="experience">
                <div class="experience-header">
                    <strong>${sanitizeUserInput(exp.role)}</strong>${sanitizeUserInput(exp.company) ? `${separator}<span class="company">${sanitizeUserInput(exp.company)}</span>` : ''}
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
const renderEducations = (educations: Education[], templateHtml?: string | null, templateType?: string | number): string => {
    if (!educations || educations.length === 0) return '';

    return educations.map(edu => {
        const parsedType = templateType ? Number(templateType) : null;
        const isTemplate165 = parsedType === 165 || /\bt165\b/i.test(templateHtml ?? '');
        const isTemplate167 = parsedType === 167 || /\bt167\b/i.test(templateHtml ?? '');
        const isTemplate201 = (parsedType === 201 || parsedType === 202) || /\b(t201|t202)\b/i.test(templateHtml ?? '');
        const isTemplate204 = (parsedType === 204 || parsedType === 169) || /\b(t169|t204)\b/i.test(templateHtml ?? '');
        
        const start = formatDate(edu.start_date);
        const end = formatDate(edu.end_date);
        // Avoid showing duplicate dates like "May 2026 - May 2026"
        const dateRange = start && end && start !== end ? `${start} - ${end}` : start || end || '';
        const rawGpa = ((edu as any).gpa ?? '').toString().trim();
        const gpa = rawGpa ? sanitizeUserInput(rawGpa) : '';
        const rawLocation = ((edu as any).location ?? '').toString().trim();
        const location = rawLocation ? sanitizeUserInput(rawLocation) : '';
        const institutionName = sanitizeUserInput(edu.institution);
        // Avoid duplicating location if it's already part of the institution name
        const locationAlreadyInInstitution = location && institutionName.toLowerCase().includes(location.split(',')[0].trim().toLowerCase());
        const institutionLine = (location && !locationAlreadyInInstitution) ? `${institutionName}, ${location}` : institutionName;

        if (isTemplate201) {
            // 2x2 layout:
            // Top-left: degree, field of study | Top-right: GPA
            // Bottom-left: institution, location | Bottom-right: dates
            const degreeText = sanitizeUserInput(edu.degree).trim() + (edu.field_of_study ? `, ${sanitizeUserInput(edu.field_of_study).trim()}` : '');
            
            const institutionWithLocation = (location && !locationAlreadyInInstitution)
                ? `${institutionName}, ${location}`
                : institutionName;

            const topRow = `
  <div class="r-edu-row">
    <div class="r-edu-left"><span class="r-edu-degree">${degreeText}</span></div>
    ${gpa ? `<div class="r-edu-right">GPA: ${sanitizeUserInput(gpa)}</div>` : ''}
  </div>`;

            let bottomRow = '';
            if (institutionWithLocation || dateRange) {
                bottomRow = `
  <div class="r-edu-row meta-row">
    <div class="r-edu-left"><span class="r-edu-school">${institutionWithLocation}</span></div>
    ${dateRange ? `<div class="r-edu-right">${sanitizeUserInput(dateRange)}</div>` : ''}
  </div>`;
            }

            return `<div class="r-edu-item" data-resume-item="education">\n${topRow}${bottomRow}\n</div>`;
        }

        if (isTemplate204) {
            const degreeText = sanitizeUserInput(edu.degree).trim() + (edu.field_of_study ? `, ${sanitizeUserInput(edu.field_of_study).trim()}` : '');
            
            const institutionWithLocation = (location && !locationAlreadyInInstitution)
                ? `${institutionName}, ${location}`
                : institutionName;

            // Use r-edu-row flex layout (same as t201) for proper 2x2 grid:
            // Top row: degree, field of study (left) | GPA (right)
            // Bottom row: institution, location (left) | dates (right)
            const topRow = `
  <div class="r-edu-row">
    <div class="r-edu-left"><span class="r-edu-degree">${degreeText}</span></div>
    ${gpa ? `<div class="r-edu-right">GPA: ${sanitizeUserInput(gpa)}</div>` : ''}
  </div>`;

            let bottomRow = '';
            if (institutionWithLocation || dateRange) {
                bottomRow = `
  <div class="r-edu-row meta-row">
    <div class="r-edu-left"><span class="r-edu-school">${institutionWithLocation}</span></div>
    ${dateRange ? `<div class="r-edu-right">${sanitizeUserInput(dateRange)}</div>` : ''}
  </div>`;
            }

            return `<div class="r-edu-item" data-resume-item="education">\n${topRow}${bottomRow}\n</div>`;
        }

        if (isTemplate167) {
            // Morgan (LaTeX style): 2x2 flex-row layout
            // Top-left: degree, field of study  |  Top-right: GPA
            // Bottom-left: institution, location  |  Bottom-right: dates
            const degreeText = sanitizeUserInput(edu.degree).trim() + (edu.field_of_study ? `, ${sanitizeUserInput(edu.field_of_study).trim()}` : '');
            const institutionWithLocation = (location && !locationAlreadyInInstitution)
                ? `${institutionName}, ${location}`
                : institutionName;

            const topRow = `
  <div class="r-edu-row">
    <div class="r-edu-left"><strong>${degreeText}</strong></div>
    ${gpa ? `<div class="r-edu-right">GPA: ${gpa}</div>` : ''}
  </div>`;

            let bottomRow = '';
            if (institutionWithLocation || dateRange) {
                bottomRow = `
  <div class="r-edu-row meta-row">
    <div class="r-edu-left">${institutionWithLocation}</div>
    ${dateRange ? `<div class="r-edu-right">${sanitizeUserInput(dateRange)}</div>` : ''}
  </div>`;
            }

            const descHtml = edu.description ? `\n  <div class="education-description">${formatDescriptionToHtml(edu.description)}</div>` : '';

            return `<div class="r-edu-item" data-resume-item="education">\n${topRow}${bottomRow}${descHtml}\n</div>`;
        }

        if (isTemplate165) {
            // Krishna (t165): 2x2 grid layout
            // Top-left: degree, field of study  |  Top-right: location
            // Bottom-left: institution, GPA     |  Bottom-right: dates
            const institutionWithGpa = gpa
                ? `${institutionName} - GPA: ${gpa}`
                : institutionName;
            return `
                <div class="education-item" data-resume-item="education">
                    <div class="education-header">
                        <strong>${sanitizeUserInput(edu.degree)}</strong>
                        <span class="field">${sanitizeUserInput(edu.field_of_study)}</span>
                    </div>
                    ${location ? `<div class="education-location">${sanitizeUserInput(location)}</div>` : ''}
                    <div class="institution">${institutionWithGpa}</div>
                    ${dateRange ? `<div class="education-dates">${sanitizeUserInput(dateRange)}</div>` : ''}
                    ${edu.description ? `<div class="education-description">${formatDescriptionToHtml(edu.description)}</div>` : ''}
                </div>
            `.trim();
        }

        return `
            <div class="education-item" data-resume-item="education">
                <div class="education-header">
                    <strong>${sanitizeUserInput(edu.degree)}</strong>
                    <span class="field">${sanitizeUserInput(edu.field_of_study)}</span>
                </div>
                ${gpa ? `<div class="education-gpa">GPA: ${gpa}</div>` : ''}
                <div class="institution">${sanitizeUserInput(edu.institution)}${(location && !locationAlreadyInInstitution) ? `<span class="education-location">, ${location}</span>` : ''}</div>
                ${dateRange ? `<div class="education-dates">${sanitizeUserInput(dateRange)}</div>` : ''}
                ${edu.description ? `<div class="education-description">${formatDescriptionToHtml(edu.description)}</div>` : ''}
            </div>
        `.trim();
    }).join('\n');
};

/**
 * Renders the skills section as HTML.
 * For Template 201 (Garamond Classic): Flat <div class="skill-item"> list ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â the parent
 *   template wraps these in a 4-column r-skills-grid, so we emit one item per skill.
 * For Template 165: Shows category with progress bar, then skills listed below
 * For other templates: Shows compact text format
 */
const renderSkills = (skills: StructuredSkill[], templateHtml?: string, categoryOrder?: string[], templateType?: string | number): string => {
    if (!skills || skills.length === 0) return '';

    const ratingToLevel = (rating?: number): string | null => {
        if (rating === null || rating === undefined) return null;
        if (rating <= 35) return 'Beginner';
        if (rating <= 60) return 'Intermediate';
        if (rating <= 80) return 'Advanced';
        return 'Expert';
    };

    // Check template identity
    const parsedType = templateType ? Number(templateType) : null;
    const isTemplate201 = (parsedType === 201 || parsedType === 202 || parsedType === 204 || parsedType === 169) || /\b(t169|t201|t202|t204)\b/i.test(templateHtml ?? '');
    const isTemplate165 = parsedType === 165 || /\bt165\b/i.test(templateHtml ?? '');
    const isTemplate167 = parsedType === 167 || /\bt167\b/i.test(templateHtml ?? '');

    // ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ Template 201: flat bullet-grid items ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬
    // The t201 template wraps {{skills}} in <div class="r-skills-grid">.
    // Emit one <div class="skill-item"> per skill; ::before CSS adds the bullet.
    if (isTemplate201) {
        const normalizedSkills201 = (skills || []).map((s) => {
            if (!s) return '';
            const name = typeof s === 'string' ? s : (s.name || '');
            return name.trim();
        }).filter(Boolean);

        return normalizedSkills201
            .map((name) => `<div class="skill-item">${escapeHtml(name)}</div>`)
            .join('\n');
    }

    // Debug logs to help diagnose preview vs download differences for template 165
    try {
        console.debug('renderSkills - debug:', {
            templateType,
            isTemplate165,
            templateHtmlSnippet: (templateHtml || '').substring(0, 200),
            skillsCount: skills.length,
            categoryOrderProvided: Array.isArray(categoryOrder) ? categoryOrder.slice(0, 10) : categoryOrder,
        });
    } catch (e) {
        // swallow for safety in production
    }

    // Normalize skills: accept both `string[]` and `StructuredSkill[]` from various flows.
    const normalizedSkills = (skills || []).map((s) => {
        if (!s) return { name: '' } as StructuredSkill;
        if (typeof s === 'string') return { name: s } as StructuredSkill;
        return s as StructuredSkill;
    });

    // Group skills by category
    const categoryMap = new Map<string, StructuredSkill[]>();
    normalizedSkills.forEach((skill) => {
        const cat = skill.category && String(skill.category).trim() !== ''
            ? String(skill.category).trim()
            : 'Skills';
        if (!categoryMap.has(cat)) {
            categoryMap.set(cat, []);
        }
        categoryMap.get(cat)!.push(skill);
    });

    const htmlFragments: string[] = [];

    const inferredOrder = Array.from(categoryMap.keys());
    const normalizedOrder = Array.isArray(categoryOrder)
        ? Array.from(new Set(categoryOrder
            .filter((cat) => typeof cat === 'string')
            .map((cat) => cat.trim())
            .filter(Boolean)))
        : [];
    const orderedCategories = normalizedOrder.length > 0
        ? [
            ...normalizedOrder.filter((cat) => categoryMap.has(cat)),
            ...inferredOrder.filter((cat) => !normalizedOrder.includes(cat)),
        ]
        : inferredOrder;

    for (const category of orderedCategories) {
        const groupedSkills = categoryMap.get(category);
        if (!groupedSkills) continue;
        // Calculate average rating for the category (for progress bar)
        const ratingsInCategory = groupedSkills
            .map(s => s.rating)
            .filter(r => r !== null && r !== undefined && r > 0) as number[];

        const avgRating = ratingsInCategory.length > 0
            ? Math.round(ratingsInCategory.reduce((sum, r) => sum + r, 0) / ratingsInCategory.length)
            : 50; // Default to 50% if no ratings

        if (isTemplate165) {
            // Template 165 format: Category with progress bar, skills listed below
            // Build a comma-separated line of skills; if skill names are missing
            // fall back to rendering each skill as a `.skill-tag` so the preview
            // doesn't end up with an empty column.
            const skillNames = groupedSkills
                .map((s) => escapeHtml((s && (s.name || '')) as unknown as string))
                .filter(Boolean)
                .join(', ');

            if (skillNames) {
                const categoryLabel = isTemplate167 ? `${escapeHtml(category)}:` : escapeHtml(category);
                htmlFragments.push(`
                    <div class="skill-category-group" data-resume-item="skill-category">
                        <div class="skill-category-inline">
                            <strong>${categoryLabel}</strong>
                            <div class="skill-bar-container">
                                <div class="skill-bar-fill" style="width:${avgRating}%;"></div>
                            </div>
                        </div>
                        <div class="skill-list">${skillNames}</div>
                    </div>
                `);
            } else if (groupedSkills.length > 0) {
                // Fallback: render tags for any skill entries even if names were empty
                const tags = groupedSkills
                    .map((s) => escapeHtml((s && (s.name || '')) as unknown as string))
                    .filter(Boolean)
                    .map((n) => `<span class="skill-tag">${n}</span>`)
                    .join('');

                const categoryLabel = isTemplate167 ? `${escapeHtml(category)}:` : escapeHtml(category);
                htmlFragments.push(`
                    <div class="skill-category-group" data-resume-item="skill-category">
                        <div class="skill-category-inline">
                            <strong>${categoryLabel}</strong>
                            <div class="skill-bar-container">
                                <div class="skill-bar-fill" style="width:${avgRating}%;"></div>
                            </div>
                        </div>
                        <div class="skill-list">${tags}</div>
                    </div>
                `);
            }
        } else {
            // Standard format: category label with progress bar, skills listed below
            const skillNames = groupedSkills
                .map((s) => {
                    const name = s.name || '';
                    if (!name) return '';
                    const level = ratingToLevel(s.rating);
                    return level ? `${escapeHtml(name)} (${level})` : escapeHtml(name);
                })
                .filter(Boolean)
                .join(', ');

            if (skillNames) {
                const categoryLabel = isTemplate167 ? `${escapeHtml(category)}:` : escapeHtml(category);
                htmlFragments.push(`
                    <div class="skill-category-group" data-resume-item="skill-category">
                        <div class="skill-category-inline">
                            <strong>${categoryLabel}</strong>
                            <div class="skill-bar-container">
                                <div class="skill-bar-fill" style="width:${avgRating}%;"></div>
                            </div>
                        </div>
                        <div class="skill-list">${skillNames}</div>
                    </div>
                `);
            }
        }
    }

    if (isTemplate165) {
        // Split into two explicit columns so items stack top-to-bottom independently,
        // with no CSS height-balancing gap between them.
        const leftItems = htmlFragments.filter((_, i) => i % 2 === 0);
        const rightItems = htmlFragments.filter((_, i) => i % 2 === 1);
        try {
            console.debug('renderSkills - t165 column split', {
                totalFragments: htmlFragments.length,
                leftCount: leftItems.length,
                rightCount: rightItems.length,
                leftSample: leftItems.slice(0, 3).map(s => s.replace(/\s+/g, ' ').substring(0, 120)),
                rightSample: rightItems.slice(0, 3).map(s => s.replace(/\s+/g, ' ').substring(0, 120)),
            });
        } catch (e) { }
        return `
            <div class="skills-col skills-col-left">${leftItems.join('\n')}</div>
            <div class="skills-col skills-col-right">${rightItems.join('\n')}</div>
        `;
    }

    return htmlFragments.join('\n');
};

/**
 * Renders the projects section as HTML.
 */
const renderProjects = (projects: Project[]): string => {
    if (!projects || projects.length === 0) return '';

    return projects.map(project => {
        const projectName = sanitizeUserInput(project.name || (project as any).title || '');
        const projectUrl = sanitizeUserInput(project.url || (project as any).project_url || '');
        const startFmt = formatDate(project.start_date);
        const endFmt = formatDate(project.end_date);
        const dateRange = startFmt && endFmt
            ? `${startFmt} - ${endFmt}`
            : startFmt || endFmt || '';

        return `
            <div class="project-item cp-allow-split" data-resume-item="project">
                <div class="project-header">
                    <strong>${projectName}</strong>
                    ${projectUrl ? `<a href="${projectUrl}" class="project-link">${projectUrl}</a>` : ''}
                </div>
                ${dateRange ? `<div class="project-dates">${sanitizeUserInput(dateRange)}</div>` : ''}
                <div class="project-description">${formatDescriptionToHtml(project.description)}</div>
            </div>
        `.trim();
    }).join('\n');
};

/**
 * Renders the certifications section as HTML.
 * Template 201 (Garamond Classic): flat <div class="cert-item"> list ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â the parent
 *   template wraps these in a 4-column r-cert-grid; ::before CSS adds the bullet.
 */
const renderCertifications = (certifications: Certification[], templateHtml?: string | null, templateType?: string | number): string => {
    if (!certifications || certifications.length === 0) return '';

    const parsedType = templateType ? Number(templateType) : null;
    const isTemplate201 = (parsedType === 201 || parsedType === 202 || parsedType === 204 || parsedType === 169) || /\b(t169|t201|t202|t204)\b/i.test(templateHtml ?? '');

    if (isTemplate201) {
        return certifications
            .map(cert => `<div class="cert-item">${escapeHtml(cert.name || '')}</div>`)
            .join('\n');
    }

    return certifications.map(cert => {
        const dateInfo = cert.issue_date && cert.expiry_date
            ? `${formatDate(cert.issue_date)} - ${formatDate(cert.expiry_date)}`
            : cert.issue_date
                ? formatDate(cert.issue_date)
                : '';

        return `
            <div class="certification-item" data-resume-item="certification">
                <div class="certification-header">
                    <strong>${sanitizeUserInput(cert.name)}</strong>
                </div>
                ${cert.issuer ? `<div class="certification-issuer">${sanitizeUserInput(cert.issuer)}</div>` : ''}
                ${dateInfo ? `<div class="certification-dates">${sanitizeUserInput(dateInfo)}</div>` : ''}
                ${cert.credential_id ? `<div class="credential-id">Credential ID: ${sanitizeUserInput(cert.credential_id)}</div>` : ''}
                ${cert.credential_url ? `<a href="${sanitizeUserInput(cert.credential_url)}" class="credential-link">View Credential</a>` : ''}
                ${cert.description ? `<div class="certification-description">${formatDescriptionToHtml(cert.description)}</div>` : ''}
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
            <div class="publication-item" data-resume-item="publication">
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

// ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ SVG Contact Icon Builders (matching backend exactly) ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬

const withIcon = (svgPath: string, value: string, extraSvg?: string): string => {
    if (!value) return '';
    const icon = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:inline-block;vertical-align:middle;margin-right:3px;flex-shrink:0;" width="11" height="11">${svgPath}${extraSvg || ''}</svg>`;
    return `<span style="display:inline-flex;align-items:center;gap:2px;">${icon}${value}</span>`;
};

const phoneIcon = (v: string) => withIcon(
    '<path d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2C8.716 21 3 15.284 3 8V5z"/>',
    v
);

const emailIcon = (v: string) => withIcon(
    '<path d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"/>',
    v
);

const linkedinIcon = (v: string) => withIcon(
    '<path d="M16 8a6 6 0 016 6v7h-4v-7a2 2 0 00-2-2 2 2 0 00-2 2v7h-4v-7a6 6 0 016-6z"/><rect x="2" y="9" width="4" height="12"/>',
    v,
    '<circle cx="4" cy="4" r="2"/>'
);

const websiteIcon = (v: string) => withIcon(
    '<circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 014 10 15.3 15.3 0 01-4 10 15.3 15.3 0 01-4-10 15.3 15.3 0 014-10z"/>',
    v
);

const githubIcon = (v: string) => withIcon(
    '<path d="M9 19c-5 1.5-5-2.5-7-3m14 6v-3.87a3.37 3.37 0 0 0-.94-2.61c3.14-.35 6.44-1.54 6.44-7A5.44 5.44 0 0 0 20 4.77 5.07 5.07 0 0 0 19.91 1S18.73.65 16 2.48a13.38 13.38 0 0 0-7 0C6.27.65 5.09 1 5.09 1A5.07 5.07 0 0 0 5 4.77a5.44 5.44 0 0 0-1.5 3.78c0 5.42 3.3 6.61 6.44 7A3.37 3.37 0 0 0 9 18.13V22"/>',
    v
);

const addressIcon = (v: string) => withIcon(
    '<path d="M17.657 16.657L13.414 20.9a2 2 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"/><path d="M15 11a3 3 0 11-6 0 3 3 0 016 0z"/>',
    v
);

/**
 * Maps the resume content to template placeholders.
 */
const buildPlaceholderMap = (
    content: ResumeContent,
    templateHtml: string | null,
    noIcons: boolean,
    templateType?: string | number
): Record<string, string> => {
    const { personal_info, summary, experiences, educations, skills, projects, certifications, publications } = content;

    const fullName = [personal_info.first_name, personal_info.last_name]
        .filter(Boolean)
        .join(' ');

    const rawPhone = sanitizeUserInput(personal_info.phone);
    const rawEmail = sanitizeUserInput(personal_info.email);
    const rawLinkedin = sanitizeUserInput(personal_info.linkedin);
    const rawGithub = sanitizeUserInput(personal_info.github);
    const rawWebsite = sanitizeUserInput(personal_info.website);
    const rawAddress = sanitizeUserInput(personal_info.address);

    return {
        full_name: sanitizeUserInput(fullName),
        first_name: sanitizeUserInput(personal_info.first_name),
        last_name: sanitizeUserInput(personal_info.last_name),
        headline: sanitizeUserInput(personal_info.headline),
        email: noIcons ? rawEmail : (emailIcon(rawEmail) || rawEmail),
        phone: noIcons ? rawPhone : (phoneIcon(rawPhone) || rawPhone),
        linkedin: noIcons ? rawLinkedin : (linkedinIcon(rawLinkedin) || rawLinkedin),
        github: noIcons ? rawGithub : (githubIcon(rawGithub) || rawGithub),
        website: noIcons ? rawWebsite : (websiteIcon(rawWebsite) || rawWebsite),
        address: noIcons ? rawAddress : (addressIcon(rawAddress) || rawAddress),
        summary: summary ? `<span class="resume-summary-text">${sanitizeUserInput(summary)}</span>` : '',
        experiences: renderExperiences(experiences, templateHtml, templateType),
        educations: renderEducations(educations, templateHtml, templateType),
        skills: renderSkills(skills, templateHtml ?? '', content.skills_category_order, templateType),
        projects: renderProjects(projects),
        certifications: renderCertifications(certifications, templateHtml, templateType),
        publications: renderPublications(publications),
    };
};

/**
 * Generates preview styles for iframe rendering.
 */
const PREVIEW_FONT_MAP: Record<string, { family: string; importUrl?: string }> = {
    'Liberation Sans': { family: '"Liberation Sans", Arial, sans-serif' },
    'Noto Sans': {
        family: '"Noto Sans", sans-serif',
        importUrl: 'https://fonts.googleapis.com/css2?family=Noto+Sans:wght@400;500;700&display=swap',
    },
    'DejaVu Sans': { family: '"DejaVu Sans", Helvetica, Arial, sans-serif' },
    'Roboto': {
        family: '"Roboto", sans-serif',
        importUrl: 'https://fonts.googleapis.com/css2?family=Roboto:wght@300;400;500;700&display=swap',
    },
    'Liberation Serif': { family: '"Liberation Serif", "Times New Roman", serif' },
    'Noto Serif': {
        family: '"Noto Serif", serif',
        importUrl: 'https://fonts.googleapis.com/css2?family=Noto+Serif:wght@400;500;700&display=swap',
    },
    'DejaVu Serif': { family: '"DejaVu Serif", "Times New Roman", serif' },
    'Latin Modern Roman': { family: '"Latin Modern Roman", "Times New Roman", serif' },
};

const GARAMOND_FONT_URL = 'https://fonts.googleapis.com/css2?family=EB+Garamond:ital,wght@0,400;0,600;0,700;1,400;1,600&family=Source+Sans+3:wght@300;400;600;700&display=swap';
// Computer Modern web font served from jsDelivr CDN (dreampulse/computer-modern-web-font).
// Provides font-family names: "Computer Modern Serif", "Computer Modern", "CMU Serif"
const COMPUTER_MODERN_URL = 'https://cdn.jsdelivr.net/gh/dreampulse/computer-modern-web-font@master/fonts.css';

const getPreviewStyles = (selectedFont?: string, templateHtml?: string | null, templateType?: string | number): string => {
    // Detect template 201/202 (Garamond Classic) Ã¢â‚¬â€ check numeric ID first (reliable),
    // then fall back to scanning templateHtml for class="t201" or class="t202"
    const parsedType = templateType ? Number(templateType) : null;
    const isGaramondTemplate =
        (parsedType === 201 || parsedType === 202) || /\bt20[12]\b/i.test(templateHtml ?? '');
    // t167 (Morgon) uses Computer Modern - detect so we can load the CDN font
    const isMorgonTemplate =
        parsedType === 167 || /\bt167\b/i.test(templateHtml ?? '');
    // Only apply font override if a font is explicitly selected (not empty string)
    const hasSelectedFont = selectedFont && selectedFont.trim().length > 0;
    const fontConfig = hasSelectedFont ? PREVIEW_FONT_MAP[selectedFont] : undefined;
    // For Garamond (t201/202) and Morgon (t167), template CSS handles fonts - don't override
    const fontFamily = (!isGaramondTemplate && !isMorgonTemplate && hasSelectedFont) ? (fontConfig?.family || selectedFont) : null;
    // Always import font CDNs: Garamond for t201/202, Computer Modern for t167
    const garamondImport = isGaramondTemplate ? `@import url('${GARAMOND_FONT_URL}');` : '';
    // t167 (Morgon) uses Computer Modern - load from CDN
    const computerModernImport = isMorgonTemplate ? `@import url('https://cdn.jsdelivr.net/gh/dreampulse/computer-modern-web-font@master/fonts.css');` : '';
    const selectedFontImport = (!isGaramondTemplate && !isMorgonTemplate && fontConfig?.importUrl) ? `@import url('${fontConfig.importUrl}');` : '';
    const fontImport = [garamondImport, computerModernImport, selectedFontImport].filter(Boolean).join('\n            ');

    return `
        <style>
            ${fontImport}
            :root {
                --cp-preview-font-family: ${fontFamily ?? 'inherit'};
                --cp-preview-base-font-size: 11pt;
                --cp-preview-main-headline-font-size: 20pt;
                --cp-preview-section-heading-font-size: 13pt;
                --cp-preview-item-heading-font-size: 11.5pt;
                --cp-preview-text-color: #1f2937;
            }
            * {
                box-sizing: border-box;
            }
            ${fontFamily ? `html,
            body,
            body *:not(svg):not(path):not(circle):not(rect):not(line):not(polyline):not(polygon):not(g) {
                font-family: ${fontFamily} !important;
            }` : ''}
            body {
                line-height: 1.4;
                color: var(--cp-preview-text-color) !important;
                font-size: var(--cp-preview-base-font-size) !important;
                margin: 0;
                padding: 0;
            }
            /* CRITICAL: Force all text to use consistent dark gray color - no colored text except links */
            body *:not(a):not(svg):not(path):not(circle):not(rect):not(line):not(polyline):not(polygon):not(g) {
                color: var(--cp-preview-text-color) !important;
            }
            /* Production hierarchy: Main headline > section heading > inner item heading. */
            h1,
            .full-name,
            .full_name,
            .resume-name,
            .candidate-name,
            [class*="full-name"],
            [class*="resume-name"],
            [class*="candidate-name"] {
                font-size: var(--cp-preview-main-headline-font-size) !important;
                line-height: 1.15 !important;
                font-weight: 700 !important;
                margin-top: 0 !important;
                margin-bottom: 4px !important;
                color: var(--cp-preview-text-color) !important;
            }
            section > h2,
            section > h3,
            [data-section] > h2,
            [data-section] > h3,
            .section-title,
            .section-heading {
                font-size: var(--cp-preview-section-heading-font-size) !important;
                line-height: 1.3 !important;
                font-weight: 700 !important;
                color: var(--cp-preview-text-color) !important;
            }
            /* Normalize body text size so summary and section content stay consistent. */
            .resume-summary-text,
            section p,
            section li,
            section span:not(.company):not(.institution):not(.field),
            section div,
            section .company,
            section .institution,
            section .field,
            section .experience-dates,
            section .education-dates,
            section .project-dates,
            section .certification-dates,
            section .publication-date,
            section .publication-publisher,
            section .skill-name,
            section .skill-category-inline,
            [data-section="summary"] p,
            [data-section="summary"] li,
            [data-section="summary"] span,
            [data-section="summary"] div,
            [class*="summary"] p,
            [class*="summary"] li,
            [class*="summary"] span,
            [class*="summary"] div,
            [class*="profile"] p,
            [class*="profile"] div,
            [class*="about"] p,
            [class*="about"] div {
                font-size: var(--cp-preview-base-font-size) !important;
                color: var(--cp-preview-text-color) !important;
            }
            .resume-summary-text,
            [data-section="summary"] p,
            [data-section="summary"] li,
            [class*="summary"] p,
            [class*="profile"] p,
            [class*="about"] p {
                word-spacing: normal !important;
                letter-spacing: normal !important;
                text-align: left !important;
                line-height: 1.5 !important;
                color: var(--cp-preview-text-color) !important;
            }
            section {
                margin: 0 0 12px;
            }
            section:last-child {
                margin-bottom: 0;
            }
            .experience-item, .education-item, .project-item, .certification-item {
                margin-bottom: 12px;
            }
            .experience-header, .education-header, .project-header, .certification-header {
                display: flex;
                flex-wrap: wrap;
                gap: 8px;
                align-items: baseline;
            }
            .experience-header strong,
            .education-header strong,
            .project-header strong {
                font-size: var(--cp-preview-item-heading-font-size) !important;
                line-height: 1.3 !important;
                font-weight: 700 !important;
                color: var(--cp-preview-text-color) !important;
            }
            .certification-header strong,
            .publication-header strong {
                font-size: var(--cp-preview-item-heading-font-size) !important;
                line-height: 1.3 !important;
                font-weight: 400 !important;
                color: var(--cp-preview-text-color) !important;
            }
            /* Force certification/publication details to normal text weight, even if template wrappers are bold. */
            .certification-item,
            .certification-item *,
            .publication-item,
            .publication-item * {
                font-weight: 400 !important;
                color: var(--cp-preview-text-color) !important;
            }
            .certification-header strong,
            .publication-header strong {
                font-weight: 400 !important;
                color: var(--cp-preview-text-color) !important;
            }
            .experience-dates, .education-dates, .project-dates, .certification-dates {
                color: #666 !important;
                font-size: var(--cp-preview-base-font-size) !important;
            }
            .experience-description, .education-description, .project-description {
                margin-top: 4px;
                color: var(--cp-preview-text-color) !important;
            }
            .experience-description p,
            .experience-description li,
            .education-description p,
            .education-description li,
            .project-description p,
            .project-description li {
                font-size: var(--cp-preview-base-font-size) !important;
                color: var(--cp-preview-text-color) !important;
            }
            .skill-tag {
                display: inline-block;
                background: #f0f0f0;
                padding: 4px 8px;
                border-radius: 4px;
                margin: 2px;
                font-size: var(--cp-preview-base-font-size) !important;
                color: var(--cp-preview-text-color) !important;
            }
            .skill-category-group {
                margin-bottom: 8px;
            }
            .skill-category-inline {
                display: flex;
                align-items: center;
                gap: 10px;
                margin-bottom: 3px;
                font-size: var(--cp-preview-base-font-size) !important;
                line-height: 1.4 !important;
                color: var(--cp-preview-text-color) !important;
            }
            .skill-category-inline strong {
                min-width: 90px;
                white-space: nowrap;
                flex-shrink: 0;
                font-size: var(--cp-preview-base-font-size) !important;
                color: var(--cp-preview-text-color) !important;
            }
            .skill-category-title {
                font-size: var(--cp-preview-base-font-size) !important;
                font-weight: 700 !important;
                color: var(--cp-preview-text-color) !important;
                margin-bottom: 6px;
                padding-bottom: 3px;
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
                font-size: var(--cp-preview-base-font-size) !important;
                color: var(--cp-preview-text-color) !important;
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
                color: #555 !important;
                font-size: var(--cp-preview-base-font-size) !important;
            }
            .project-link, .credential-link {
                color: #0066cc !important;
                text-decoration: none;
                font-size: var(--cp-preview-base-font-size) !important;
            }
            .credential-id {
                font-size: var(--cp-preview-base-font-size) !important;
                color: #666 !important;
            }
            .publication-item {
                margin-bottom: 12px;
            }
            .publication-header {
                display: flex;
                flex-wrap: wrap;
                gap: 8px;
                align-items: baseline;
            }
            .publication-publisher {
                color: #555 !important;
                font-size: var(--cp-preview-base-font-size) !important;
            }
            .publication-date {
                color: #666 !important;
                font-size: var(--cp-preview-base-font-size) !important;
            }
            .publication-link {
                color: #0066cc !important;
                text-decoration: none;
                font-size: var(--cp-preview-base-font-size) !important;
            }
            .publication-description {
                margin-top: 4px;
                color: var(--cp-preview-text-color) !important;
            }
            /* Links should be blue */
            a {
                color: #0066cc !important;
            }
            [data-resume-item],
            .education-item,
            .certification-item,
            .publication-item,
            .skill-category-group {
                break-inside: avoid;
                page-break-inside: avoid;
            }
            /* Allow large experience/project items to break across pages so we don't leave blank space */
            .experience-item,
            .project-item {
                break-inside: auto;
                page-break-inside: auto;
            }
            h1, h2, h3, h4 {
                break-after: avoid-page;
                page-break-after: avoid;
                color: var(--cp-preview-text-color) !important;
            }
            ul, ol, .description-list {
                break-inside: auto;
                page-break-inside: auto;
            }
            li {
                break-inside: avoid-page;
                page-break-inside: avoid;
                font-size: var(--cp-preview-base-font-size) !important;
                font-weight: 400 !important;
                color: var(--cp-preview-text-color) !important;
            }
            .experience-header strong,
            .education-header strong,
            .project-header strong {
                font-weight: 700 !important;
            }
            .certification-header strong,
            .publication-header strong {
                font-weight: 400 !important;
            }
            /* Force all paragraphs to use consistent font size and color */
            p {
                font-size: var(--cp-preview-base-font-size) !important;
                color: var(--cp-preview-text-color) !important;
            }
            /* Force all divs to use consistent font size and color */
            div {
                font-size: var(--cp-preview-base-font-size) !important;
                color: var(--cp-preview-text-color) !important;
            }
            /* Force all spans to use consistent font size and color */
            span {
                font-size: var(--cp-preview-base-font-size) !important;
                color: var(--cp-preview-text-color) !important;
            }
            /*
             * Optional education fields (GPA, location). Visible by default for
             * all templates that use the generic education rendering path.
             * Templates 201, 202 (Garamond) and 204/169 (Charlotte) use their
             * own layout classes (.r-edu-right, .r-edu-gpa) so we hide the
             * generic element for those to avoid duplication.
             */
            .education-gpa {
                display: block !important;
                font-size: var(--cp-preview-base-font-size) !important;
                color: var(--cp-preview-text-color) !important;
                margin-top: 2px !important;
            }
            .education-location {
                display: none !important;
            }
            body.t166 .education-gpa {
                display: block !important;
                text-align: right !important;
                white-space: nowrap !important;
                font-size: 10.5pt !important;
                font-weight: 700 !important;
            }
            body.t166 .education-location {
                display: inline !important;
            }
            /* For templates that use their own GPA element, hide the generic one */
            body.t201 .education-gpa,
            body.t202 .education-gpa,
            body.t204 .education-gpa,
            body.t169 .education-gpa {
                display: none !important;
            }
            /* t166: project-header strong ÃƒÅ½Ã¢â‚¬Å“ÃƒÆ’Ã¢â‚¬Â¡ÃƒÆ’Ã‚Â¶ template has .project-header strong (0,1,1) which ties
               with PDF_PARITY_CSS font-size: 13px !important (0,1,1) and loses by source order.
               body.t166 prefix gives (0,2,1) to beat PDF_PARITY_CSS unconditionally. */
            body.t166 .project-header strong {
                font-size: 11.5pt !important;
                font-weight: 700 !important;
            }
            .experience-description p,
            .experience-description li,
            .education-description p,
            .education-description li,
            .project-description p,
            .project-description li {
                font-size: var(--cp-preview-base-font-size) !important;
                color: var(--cp-preview-text-color) !important;
            }
            .skill-tag {
                display: inline-block;
                background: #f0f0f0;
                padding: 4px 8px;
                border-radius: 4px;
                margin: 2px;
                font-size: var(--cp-preview-base-font-size) !important;
                color: var(--cp-preview-text-color) !important;
            }
            .skill-category-group {
                margin-bottom: 8px;
            }
            .skill-category-inline {
                display: flex;
                align-items: center;
                gap: 10px;
                margin-bottom: 3px;
                font-size: var(--cp-preview-base-font-size) !important;
                line-height: 1.4 !important;
                color: var(--cp-preview-text-color) !important;
            }
            .skill-category-inline strong {
                min-width: 90px;
                white-space: nowrap;
                flex-shrink: 0;
                font-size: var(--cp-preview-base-font-size) !important;
                color: var(--cp-preview-text-color) !important;
            }
            .skill-category-title {
                font-size: var(--cp-preview-base-font-size) !important;
                font-weight: 700 !important;
                color: var(--cp-preview-text-color) !important;
                margin-bottom: 6px;
                padding-bottom: 3px;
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
                font-size: var(--cp-preview-base-font-size) !important;
                color: var(--cp-preview-text-color) !important;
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
                color: #555 !important;
                font-size: var(--cp-preview-base-font-size) !important;
            }
            .project-link, .credential-link {
                color: #0066cc !important;
                text-decoration: none;
                font-size: var(--cp-preview-base-font-size) !important;
            }
            .credential-id {
                font-size: var(--cp-preview-base-font-size) !important;
                color: #666 !important;
            }
            .publication-item {
                margin-bottom: 12px;
            }
            .publication-header {
                display: flex;
                flex-wrap: wrap;
                gap: 8px;
                align-items: baseline;
            }
            .publication-publisher {
                color: #555 !important;
                font-size: var(--cp-preview-base-font-size) !important;
            }
            .publication-date {
                color: #666 !important;
                font-size: var(--cp-preview-base-font-size) !important;
            }
            .publication-link {
                color: #0066cc !important;
                text-decoration: none;
                font-size: var(--cp-preview-base-font-size) !important;
            }
            .publication-description {
                margin-top: 4px;
                color: var(--cp-preview-text-color) !important;
            }
            /* Links should be blue */
            a {
                color: #0066cc !important;
            }
            [data-resume-item],
            .education-item,
            .certification-item,
            .publication-item,
            .skill-category-group {
                break-inside: avoid;
                page-break-inside: avoid;
            }
            /* Allow large experience/project items to break across pages so we don't leave blank space */
            .experience-item,
            .project-item {
                break-inside: auto;
                page-break-inside: auto;
            }
            h1, h2, h3, h4 {
                break-after: avoid-page;
                page-break-after: avoid;
                color: var(--cp-preview-text-color) !important;
            }
            ul, ol, .description-list {
                break-inside: auto;
                page-break-inside: auto;
            }
            li {
                break-inside: avoid-page;
                page-break-inside: avoid;
                font-size: var(--cp-preview-base-font-size) !important;
                font-weight: 400 !important;
                color: var(--cp-preview-text-color) !important;
            }
            .experience-header strong,
            .education-header strong,
            .project-header strong {
                font-weight: 700 !important;
            }
            .certification-header strong,
            .publication-header strong {
                font-weight: 400 !important;
            }
            /* Force all paragraphs to use consistent font size and color */
            p {
                font-size: var(--cp-preview-base-font-size) !important;
                color: var(--cp-preview-text-color) !important;
            }
            /* Force all divs to use consistent font size and color */
            div {
                font-size: var(--cp-preview-base-font-size) !important;
                color: var(--cp-preview-text-color) !important;
            }
            /* Force all spans to use consistent font size and color */
            span {
                font-size: var(--cp-preview-base-font-size) !important;
                color: var(--cp-preview-text-color) !important;
            }
            
            /* t166: project-header strong ÃƒÅ½Ã¢â‚¬Å“ÃƒÆ’Ã¢â‚¬Â¡ÃƒÆ’Ã‚Â¶ template has .project-header strong (0,1,1) which ties
               with PDF_PARITY_CSS font-size: 13px !important (0,1,1) and loses by source order.
               body.t166 prefix gives (0,2,1) to beat PDF_PARITY_CSS unconditionally. */
            body.t166 .project-header strong {
                font-size: 11.5pt !important;
                font-weight: 700 !important;
            }
            /* t166: publication-header strong ÃƒÅ½Ã¢â‚¬Å“ÃƒÆ’Ã¢â‚¬Â¡ÃƒÆ’Ã‚Â¶ template uses .publication-item .publication-header strong
               (0,2,1) which beats generic rules. Mirror here at same specificity so preview matches PDF. */
            body.t166 .publication-item .publication-header strong {
                font-size: 11.5pt !important;
                font-weight: 700 !important;
            }
            /*
             * Template 165: Classic Enterprise (Krishna).
             * Override generic preview CSS so the template's styling shows.
             * The body tag in the stored template HTML must have class="t165" for these rules.
             */
            @page { margin: 45px 68px; }
            body.t165 {
                --cp-preview-base-font-size: 14px;
                --cp-preview-item-heading-font-size: 14px;
                --cp-preview-section-heading-font-size: 14px;
                --cp-preview-main-headline-font-size: 30px;
                --cp-preview-text-color: #000;
                font-size: 14px !important;
                line-height: 1.2 !important;
                color: #000 !important;
                background: #fff !important;
                width: 794px !important;
                max-width: 794px !important;
                padding: 20px 44px 28px 44px !important;
                margin: 0 auto !important;
            }
            body.t165,
            body.t165 *:not(svg):not(path):not(circle):not(rect):not(line):not(polyline):not(polygon):not(g) {
                font-family: "PT Serif", Georgia, "Times New Roman", serif !important;
            }
            body.t165 .header {
                text-align: center !important;
                margin-bottom: 5px !important;
            }
            body.t165 h1,
            body.t165 .full-name,
            body.t165 .full_name,
            body.t165 .resume-name,
            body.t165 .candidate-name {
                font-size: 30px !important;
                text-transform: uppercase !important;
                font-weight: 700 !important;
                letter-spacing: 1px !important;
                line-height: 1.15 !important;
                margin: 0 0 4px 0 !important;
            }
            body.t165 .headline {
                display: none !important;
            }
            body.t165 .contact {
                font-size: 14px !important;
                margin-top: 2px !important;
                display: flex !important;
                justify-content: center !important;
                align-items: center !important;
                column-gap: 14px !important;
                row-gap: 0 !important;
                flex-wrap: wrap !important;
                line-height: 1.2 !important;
            }
            body.t165 .contact-item {
                display: inline-flex !important;
                align-items: center !important;
                gap: 3px !important;
                white-space: nowrap !important;
                font-size: 14px !important;
            }
            body.t165 section[data-section] {
                margin-top: 8px !important;
                padding-bottom: 0 !important;
                padding-top: 0 !important;
            }
            body.t165 section[data-section]:first-of-type {
                margin-top: 8px !important;
            }
            body.t165 section[data-section] > h2 {
                font-size: 14px !important;
                font-weight: 700 !important;
                text-transform: uppercase !important;
                letter-spacing: 0.3px !important;
                padding-bottom: 0 !important;
                margin: 0 0 4px 0 !important;
                line-height: 1.2 !important;
            }
            body.t165 .summary {
                font-size: 14px !important;
                line-height: 1.2 !important;
                text-align: left !important;
            }
            body.t165 .summary,
            body.t165 .summary *,
            body.t165 [data-section="summary"] div,
            body.t165 [data-section="summary"] p,
            body.t165 [data-section="summary"] span,
            body.t165 [data-section="summary"] li {
                font-size: 14px !important;
                line-height: 1.2 !important;
            }
            body.t165 .summary .resume-summary-text {
                font-size: 14px !important;
            }
            
            /* Sync Preview & PDF Layout */
            body.t165 {
                padding: 45px 68px !important;
            }
            body.t165 .certification-item .certification-header strong {
                font-weight: 700 !important;
            }
            body.t165 .company,
            body.t165 .institution,
            body.t165 .certification-issuer {
                font-size: 14px !important;
                font-style: italic !important;
                display: block !important;
                border-left: none !important;
                padding-left: 0 !important;
                margin-left: 0 !important;
                font-weight: 400 !important;
                line-height: 1.2 !important;
                color: #000 !important;
            }
            html body.t165 .education-item {
                display: grid !important;
                grid-template-columns: 1fr auto !important;
                grid-template-areas:
                    "eduhead eduloc"
                    "eduinst edudates"
                    "edudesc edudesc" !important;
                column-gap: 12px !important;
                margin-bottom: 5px !important;
            }
            html body.t165 .education-header {
                grid-area: eduhead !important;
            }
            html body.t165 .institution {
                grid-area: eduinst !important;
            }
            html body.t165 .education-description {
                grid-area: edudesc !important;
                width: 100% !important;
                margin-top: 3px !important;
            }
            html body.t165 .education-location {
                display: block !important;
                grid-area: eduloc !important;
                font-size: 14px !important;
                font-weight: 400 !important;
                text-align: right !important;
                white-space: nowrap !important;
                line-height: 1.2 !important;
                align-self: start !important;
            }
            html body.t165 .education-gpa {
                display: none !important;
            }
            html body.t165 .education-dates {
                display: block !important;
                grid-area: edudates !important;
                font-size: 14px !important;
                font-style: italic !important;
                font-weight: 400 !important;
                text-align: right !important;
                white-space: nowrap !important;
                line-height: 1.2 !important;
                align-self: start !important;
                color: #000 !important;
                flex-shrink: 0 !important;
            }
            body.t165 .experience-header,
            body.t165 .project-header,
            body.t165 .certification-header {
                flex-wrap: nowrap !important;
                justify-content: space-between !important;
            }
            body.t165 .experience-dates,
            body.t165 .project-dates {
                position: absolute !important;
                top: 0 !important;
                right: 0 !important;
                font-size: 14px !important;
                text-align: right !important;
                white-space: nowrap !important;
                font-weight: 700 !important;
                line-height: 1.2 !important;
            }
            body.t165 .experience-location {
                font-size: 14px !important;
                font-weight: 700 !important;
                text-align: right !important;
                white-space: nowrap !important;
                line-height: 1.2 !important;
            }
            body.t165 .certification-dates {
                position: absolute !important;
                top: 0 !important;
                right: 0 !important;
                font-size: 14px !important;
                font-weight: 400 !important;
                white-space: nowrap !important;
            }
            body.t165 .certification-item {
                position: relative !important;
                margin-bottom: 3px !important;
                page-break-inside: avoid !important;
                display: list-item !important;
                list-style-type: disc !important;
                margin-left: 16px !important;
                padding-left: 0 !important;
            }
            body.t165 .experience-description,
            body.t165 .education-description,
            body.t165 .project-description,
            body.t165 .certification-description {
                font-size: 14px !important;
                line-height: 1.2 !important;
            }
            body.t165 .experience-description {
                margin-top: 3px !important;
            }
            body.t165 .education-description {
                margin-top: 2px !important;
            }
            body.t165 .project-description {
                margin-top: 3px !important;
            }
            body.t165 .certification-description {
                margin-top: 3px !important;
            }
            body.t165 .publication-header strong {
                font-size: 14px !important;
                font-style: italic !important;
                font-weight: 400 !important;
            }
            body.t165 ul {
                margin: 2px 0 0 0 !important;
                padding-left: 20px !important;
                list-style-position: outside !important;
            }
            body.t165 li {
                font-size: 14px !important;
                line-height: 1.4 !important;
                margin-bottom: 2px !important;
                text-align: left !important;
            }
            body.t165 .skills-grid {
                display: grid !important;
                grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) !important;
                column-gap: 40px !important;
                margin-top: 2px !important;
                align-items: start !important;
            }
            body.t165 .skills-col {
                display: flex !important;
                flex-direction: column !important;
                min-width: 0 !important;
                width: auto !important;
                box-sizing: border-box !important;
            }
            body.t165 .skills-col-left {
                padding-right: 0 !important;
            }
            body.t165 .skills-col-right {
                padding-left: 0 !important;
                margin-left: 0 !important;
            }
            body.t165 .skills-col > * {
                display: block !important;
            }
            body.t165 .skill-category-group {
                margin-bottom: 8px !important;
                /* Match PDF DL-BASE (download.service.ts:843): skill-category-group flows freely.
                   Was avoid which caused preview to push entire skill list to next page,
                   while PDF kept it on the same page → page-break mismatch. */
                page-break-inside: auto !important;
                break-inside: auto !important;
            }
            body.t165 .skill-category-inline {
                display: flex !important;
                align-items: center !important;
                column-gap: 8px !important;
                margin-bottom: 2px !important;
                min-width: 0 !important;
            }
            body.t165 .skill-category-inline strong {
                font-size: 14px !important;
                font-weight: 700 !important;
                line-height: 1 !important;
                white-space: normal !important;
                flex: 0 0 44% !important;
                max-width: 44% !important;
                min-width: 0 !important;
            }
            body.t165 .skill-bar-container {
                flex: 1 1 auto !important;
                width: auto !important;
                min-width: 110px !important;
                height: 5px !important;
                background: #d8d8d8 !important;
                border-radius: 20px !important;
                overflow: hidden !important;
                position: relative !important;
                margin-top: 1px !important;
            }
            body.t165 .skill-bar-fill {
                height: 100% !important;
                background: #000 !important;
                border-radius: 20px !important;
            }
            body.t165 .skill-list {
                display: block !important;
                width: 100% !important;
                font-size: 14px !important;
                line-height: 1.3 !important;
                margin: 0 !important;
                padding: 0 !important;
                text-align: left !important;
                overflow-wrap: anywhere !important;
            }
            body.t165 .skill-list * {
                margin: 0 !important;
                padding: 0 !important;
            }
            body.t165 .skill-list ul,
            body.t165 .skill-list ol,
            body.t165 .skill-list li {
                margin: 0 !important;
                padding: 0 !important;
                list-style: none !important;
            }
            body.t165 .skill-tag {
                display: none !important;
            }
            body.t165 .skill-item {
                display: inline-flex !important;
                align-items: center !important;
                gap: 6px !important;
            }
            /*
             * Template 167: Computer Modern / LaTeX-style academic template.
             * All body.t167 rules override the generic !important preview rules that would
             * otherwise clobber the template's own CSS (font sizes, line-heights, colors,
             * border on section h2, flex layout on item headers, etc.).
             * The body tag in the stored template HTML must have class="t167" for these rules
             * to fire ÃƒÅ½Ã¢â‚¬Å“ÃƒÆ’Ã¢â‚¬Â¡ÃƒÆ’Ã‚Â¶ see update_t167.ts for the DB migration that adds that class.
             */

            /* t167 (Morgon): mirror morgon.html typography + spacing exactly */
            body.t167 {
                --cp-preview-base-font-size: 10.5pt;
                --cp-preview-item-heading-font-size: 10.5pt;
                --cp-preview-section-heading-font-size: 12.5pt;
                --cp-preview-main-headline-font-size: 26pt;
                --cp-preview-text-color: #000;
                font-family: "Computer Modern Serif", "CMU Serif", "Latin Modern Roman", Georgia, serif !important;
                font-size: 10.5pt !important;
                line-height: 1.38 !important;
                color: #000 !important;
                margin: 0 !important;
                padding: 14px 10px !important;
                max-width: 100% !important;
            }
            body.t167,
            body.t167 *:not(svg):not(path):not(circle):not(rect):not(line):not(polyline):not(polygon):not(g) {
                font-family: "Computer Modern Serif", "CMU Serif", "Latin Modern Roman", Georgia, serif !important;
            }
            body.t167 .header h1,
            body.t167 .full-name,
            body.t167 .full_name,
            body.t167 .resume-name,
            body.t167 .candidate-name {
                font-size: 26pt !important;
                font-weight: 700 !important;
                line-height: 1 !important;
                margin: 0 !important;
                color: #000 !important;
                letter-spacing: 0.06em !important;
            }
            body.t167 .header .title {
                font-size: 10.5pt !important;
                font-weight: 400 !important;
                line-height: 1.1 !important;
                margin: 0 !important;
                color: #000 !important;
            }
            body.t167 .header-contact,
            body.t167 .header-address {
                font-size: 9.5pt !important;
                line-height: 1.1 !important;
                color: #000 !important;
            }
            body.t167 section[data-section] {
                margin-top: 9pt !important;
                margin-bottom: 0 !important;
                padding: 0 !important;
            }
            body.t167 section[data-section]:first-of-type {
                margin-top: 9pt !important;
            }
            body.t167 section[data-section] > h2 {
                font-size: 12.5pt !important;
                line-height: 1.25 !important;
                font-weight: 700 !important;
                padding: 0 0 2px 0 !important;
                margin: 0 0 9pt 0 !important;
                border-bottom: 0.5pt solid #000 !important;
                letter-spacing: 0.01em !important;
            }
            body.t167 .summary,
            body.t167 .summary p,
            body.t167 .experience-description,
            body.t167 .experience-description p,
            body.t167 .education-description,
            body.t167 .education-description p,
            body.t167 .project-description,
            body.t167 .project-description p,
            body.t167 .publication-description,
            body.t167 .publication-description p {
                font-size: 10pt !important;
                line-height: 1.15 !important;
                text-align: justify !important;
                margin: 0 !important;
                padding: 0 !important;
            }
            body.t167 .skill-category-group {
                display: block !important;
                margin-bottom: 2pt !important;
                line-height: 1.15 !important;
            }
            body.t167 .skill-category-inline,
            body.t167 .skill-list {
                display: inline !important;
                font-size: 10pt !important;
                line-height: 1.15 !important;
                color: #000 !important;
            }
            body.t167 .skill-category-inline strong {
                display: inline !important;
                min-width: unset !important;
                white-space: normal !important;
                font-weight: 700 !important;
                font-size: 10pt !important;
                color: #000 !important;
            }
            body.t167 .skill-bar-container,
            body.t167 .skill-tag {
                display: none !important;
            }
            body.t167 .experience-header,
            body.t167 .education-header,
            body.t167 .project-header,
            body.t167 .certification-header,
            body.t167 .publication-header {
                display: block !important;
                gap: 0 !important;
                font-size: 10pt !important;
            }
            body.t167 .experience-header strong,
            body.t167 .education-header strong,
            body.t167 .project-header strong,
            body.t167 .certification-item .certification-header strong {
                font-size: 10pt !important;
                font-weight: 700 !important;
                display: inline !important;
                color: #000 !important;
            }
            body.t167 .publication-item .publication-header strong {
                font-weight: 400 !important;
                font-style: italic !important;
                font-size: 10pt !important;
                color: #000 !important;
            }
            body.t167 .company,
            body.t167 .institution,
            body.t167 .field,
            body.t167 .experience-dates,
            body.t167 .education-dates,
            body.t167 .project-dates,
            body.t167 .certification-dates,
            body.t167 .publication-date,
            body.t167 .publication-publisher,
            body.t167 .certification-issuer,
            body.t167 .credential-id,
            body.t167 .project-link,
            body.t167 .credential-link,
            body.t167 .publication-link {
                font-size: 10pt !important;
                color: #000 !important;
            }
            body.t167 .experience-dates,
            body.t167 .education-dates,
            body.t167 .project-dates,
            body.t167 .certification-dates,
            body.t167 .publication-date {
                font-style: italic !important;
            }
            body.t167 .experience-item,
            body.t167 .project-item {
                margin-bottom: 6pt !important;
            }
            /* t167 education: 2x2 grid — degree+GPA on top, institution+dates on bottom */
            body.t167 .education-item {
                display: grid !important;
                grid-template-columns: 1fr auto !important;
                grid-template-rows: auto auto auto !important;
                grid-template-areas: "eduhead edugpa" "eduinst edudates" "edudesc edudesc" !important;
                column-gap: 10px !important;
                row-gap: 0 !important;
                margin-bottom: 5pt !important;
                position: static !important;
            }
            body.t167 .education-item .education-header {
                grid-area: eduhead !important;
                padding-right: 0 !important;
            }
            body.t167 .education-item .education-gpa {
                grid-area: edugpa !important;
                text-align: right !important;
                white-space: nowrap !important;
                font-style: italic !important;
                align-self: baseline !important;
                display: block !important;
                margin-top: 0 !important;
            }
            body.t167 .education-item .institution {
                grid-area: eduinst !important;
            }
            body.t167 .education-item .education-dates {
                grid-area: edudates !important;
                position: static !important;
                text-align: right !important;
                white-space: nowrap !important;
                align-self: baseline !important;
            }
            body.t167 .education-item .education-description {
                grid-area: edudesc !important;
            }
            /* t167 education: r-edu-row flex layout (robust alternative to grid) */
            body.t167 .r-edu-item {
                margin-bottom: 6pt !important;
            }
            body.t167 .r-edu-row {
                display: flex !important;
                justify-content: space-between !important;
                align-items: baseline !important;
                flex-wrap: nowrap !important;
                gap: 0 10px !important;
            }
            body.t167 .r-edu-row .r-edu-left {
                font-size: 10pt !important;
                flex: 1 !important;
                min-width: 0 !important;
                color: #000 !important;
            }
            body.t167 .r-edu-row .r-edu-left strong {
                font-weight: 700 !important;
                font-size: 10pt !important;
                color: #000 !important;
            }
            body.t167 .r-edu-row.meta-row .r-edu-left {
                font-style: italic !important;
            }
            body.t167 .r-edu-row .r-edu-right {
                font-size: 10pt !important;
                font-style: italic !important;
                color: #000 !important;
                white-space: nowrap !important;
                text-align: right !important;
                flex-shrink: 0 !important;
            }
            body.t167 .r-edu-item .education-description {
                font-size: 10pt !important;
                margin-top: 2px !important;
            }
            body.t167 .certification-item {
                display: grid !important;
                grid-template-areas: "certhead certdates" "certissuer certissuer" "certid certid" !important;
                grid-template-columns: 1fr auto !important;
                column-gap: 10px !important;
                margin-bottom: 3pt !important;
            }
            body.t167 .certification-header { grid-area: certhead !important; }
            body.t167 .certification-dates {
                grid-area: certdates !important;
                white-space: nowrap !important;
                text-align: right !important;
                align-self: start !important;
            }
            body.t167 .certification-issuer { grid-area: certissuer !important; }
            body.t167 .credential-id { grid-area: certid !important; }
            body.t167 .publication-item {
                margin-bottom: 2pt !important;
                page-break-inside: avoid !important;
            }
            /* t167: mirror PDF behavior (download.service.ts:925-930) — long experience
               and project items must be allowed to split across pages, otherwise the
               whole item gets pushed to the next page leaving a gap. The DB template's
               own CSS sets these to page-break-inside:avoid; the PDF overrides to auto.
               The preview must do the same so its page boundaries match the PDF. */
            body.t167 .experience-item,
            body.t167 .project-item {
                page-break-inside: auto !important;
                break-inside: auto !important;
            }
            body.t167 ul { margin: 2px 0 0 0 !important; padding-left: 18px !important; list-style-type: disc !important; }
            body.t167 li { margin-bottom: 1px !important; line-height: 1.15 !important; padding-left: 0 !important; text-align: justify !important; font-size: 10pt !important; }
            @media print {
                body.t167 {
                    padding: 14px 28px !important;
                    max-width: 790px !important;
                    margin: 0 !important;
                }
                body.t167 p {
                    margin: 0 !important;
                    padding: 0 !important;
                }
            }
                           /*
             * Template 201: Garamond Classic
             * Restore native EB Garamond / Source Sans 3 and all .t201 scoped CSS
             * without being clobbered by the generic preview !important rules above.
             * The <body> tag must carry class="t201".
             */
            body.t201 {
                --cp-preview-text-color: #1c1c1c;
                --cp-preview-base-font-size: 9.2pt;
                --cp-preview-item-heading-font-size: 8.8pt;
                --cp-preview-section-heading-font-size: 9pt;
                --cp-preview-main-headline-font-size: 28pt;
                font-size: 9.2pt !important;
                line-height: 1.45 !important;
                color: #1c1c1c !important;
                background: #fff !important;
                width: 794px !important;
                max-width: 794px !important;
                padding: 53px 68px !important;
                margin: 0 auto !important;
            }
            body.t201,
            body.t201 *:not(svg):not(path):not(circle):not(rect):not(line):not(polyline):not(polygon):not(g) {
                font-family: 'Source Sans 3', Arial, sans-serif !important;
            }
            body.t201 .r-name {
                font-family: 'EB Garamond', Georgia, serif !important;
                font-size: 28pt !important; font-weight: 700 !important;
                color: #1a3a5c !important; letter-spacing: .5px !important; line-height: 1.1 !important;
            }
            body.t201 .r-title {
                font-family: 'EB Garamond', Georgia, serif !important;
                font-size: 13pt !important; font-style: italic !important;
                color: #444 !important; margin-top: 2px !important;
            }
            body.t201 .r-contact,
            body.t201 .r-contact span { font-size: 8.4pt !important; color: #444 !important; }
            body.t201 .r-section-title {
                font-size: 9pt !important; font-weight: 700 !important;
                letter-spacing: .6px !important; text-transform: uppercase !important;
                color: #1a3a5c !important; border-bottom: 1.5px solid #1a3a5c !important;
                padding-bottom: 2px !important; margin-bottom: 6px !important;
            }
            body.t201 .r-summary,
            body.t201 .r-summary * { font-size: 8.8pt !important; color: #1c1c1c !important; }
            body.t201 .r-exp-header {
                display: flex !important; justify-content: space-between !important;
                align-items: baseline !important; flex-wrap: wrap !important;
                gap: 2px 8px !important; font-size: 8.8pt !important;
            }
            body.t201 .r-exp-left { font-size: 8.8pt !important; flex: 1 !important; min-width: 0 !important; }
            body.t201 .r-exp-company { font-weight: 700 !important; }
            body.t201 .r-exp-role { font-style: italic !important; color: #444 !important; }
            body.t201 .r-exp-right {
                font-size: 8.4pt !important; color: #444 !important;
                white-space: nowrap !important; text-align: right !important; flex-shrink: 0 !important;
            }
            body.t201 .experience-item { margin-bottom: 7px !important; }
            body.t201 .experience-description,
            body.t201 .experience-description * { font-size: 8.6pt !important; }
            body.t201 .experience-description ul {
                margin: 3px 0 0 0 !important; padding-left: 14px !important; list-style: disc !important;
            }
            body.t201 .experience-description li { font-size: 8.6pt !important; margin-bottom: 2px !important; }
            body.t201 .education-item {
                display: flex !important; justify-content: space-between !important;
                align-items: baseline !important; flex-wrap: wrap !important;
                gap: 1px 8px !important; margin-bottom: 3px !important; font-size: 8.8pt !important;
            }
            body.t201 .r-edu-item {
                margin-bottom: 3px !important; font-size: 8.8pt !important;
            }
            body.t201 .r-edu-row {
                display: flex !important; justify-content: space-between !important;
                align-items: baseline !important; flex-wrap: wrap !important;
                gap: 1px 8px !important;
            }
            body.t201 .r-edu-left { font-size: 8.8pt !important; flex: 1 !important; min-width: 0 !important; }
            body.t201 .r-edu-degree { font-weight: 700 !important; }
            body.t201 .r-edu-school { font-style: italic !important; color: #444 !important; }
            body.t201 .r-edu-right {
                font-size: 8.4pt !important; color: #444 !important;
                white-space: nowrap !important; text-align: right !important; flex-shrink: 0 !important;
            }
            body.t201 .education-dates {
                font-size: 8.4pt !important; color: #444 !important;
                white-space: nowrap !important; text-align: right !important; flex-shrink: 0 !important;
            }
            body.t201 .education-gpa,
            body.t201 .education-location { display: none !important; }
            /* t169/t204 (Charlotte) education 2x2 grid */
            body.t169 .r-edu-item,
            body.t204 .r-edu-item {
                margin-bottom: 5px !important;
            }
            body.t169 .r-edu-row,
            body.t204 .r-edu-row {
                display: flex !important; justify-content: space-between !important;
                align-items: baseline !important; gap: 0 12px !important;
            }
            body.t169 .r-edu-left,
            body.t204 .r-edu-left {
                font-size: 10.9pt !important; flex: 1 1 0 !important; min-width: 0 !important;
            }
            body.t169 .r-edu-right,
            body.t204 .r-edu-right {
                font-size: 10.2pt !important; color: #444 !important;
                white-space: nowrap !important; text-align: right !important; flex-shrink: 0 !important;
            }
            body.t169 .r-edu-degree,
            body.t204 .r-edu-degree {
                font-weight: 400 !important;
            }
            body.t169 .r-edu-school,
            body.t204 .r-edu-school {
                font-style: italic !important;
            }
            body.t201 .r-skills-grid {
                display: flex !important; flex-wrap: wrap !important; gap: 2px 8px !important;
            }
            body.t201 .r-skills-grid .skill-item {
                font-size: 8.6pt !important; display: flex !important;
                align-items: flex-start !important; gap: 5px !important;
                width: 23% !important;
                grid-column: auto !important; grid-row: auto !important;
                background: transparent !important; padding: 0 !important;
                border-radius: 0 !important; margin: 0 !important;
            }
            body.t201 .r-skills-grid .skill-item::before {
                content: "\u2022" !important; color: #1a3a5c !important; flex-shrink: 0 !important;
            }
            body.t201 .skill-category-group { display: none !important; }
            body.t201 .skill-bar-container,
            body.t201 .skill-bar-fill { display: none !important; }
            body.t201 .r-cert-grid {
                display: flex !important; flex-wrap: wrap !important; gap: 3px 8px !important;
            }
            body.t201 .r-cert-grid .cert-item {
                font-size: 8.6pt !important; display: flex !important;
                align-items: flex-start !important; gap: 5px !important;
                width: 23% !important;
                background: transparent !important; padding: 0 !important;
                border-radius: 0 !important; margin: 0 !important;
            }
            body.t201 .r-cert-grid .cert-item::before {
                content: "\u2022" !important; color: #1a3a5c !important; flex-shrink: 0 !important;
            }
            body.t201 .certification-item { display: none !important; }
            body.t201 .publication-item { margin-bottom: 4px !important; }
            body.t201 .publication-header strong { font-size: 8.8pt !important; font-weight: 700 !important; }
            body.t201 .publication-publisher,
            body.t201 .publication-date { font-size: 8.4pt !important; color: #444 !important; }

            /*
             * Template 202: Olivabennet (same design as t201, +1pt font-size bump throughout)
             * Body must carry class="t202".
             */
            body.t202 {
                --cp-preview-text-color: #1c1c1c;
                --cp-preview-base-font-size: 10.2pt;
                --cp-preview-item-heading-font-size: 9.8pt;
                --cp-preview-section-heading-font-size: 10pt;
                --cp-preview-main-headline-font-size: 28pt;
                font-size: 10.2pt !important;
                line-height: 1.45 !important;
                color: #1c1c1c !important;
                background: #fff !important;
                width: 794px !important;
                max-width: 794px !important;
                padding: 53px 68px !important;
                margin: 0 auto !important;
            }
            body.t202,
            body.t202 *:not(svg):not(path):not(circle):not(rect):not(line):not(polyline):not(polygon):not(g) {
                font-family: 'Source Sans 3', Arial, sans-serif !important;
            }
            body.t202 .r-name {
                font-family: 'EB Garamond', Georgia, serif !important;
                font-size: 28pt !important; font-weight: 700 !important;
                color: #1a3a5c !important; letter-spacing: .5px !important; line-height: 1.1 !important;
            }
            body.t202 .r-title {
                font-family: 'EB Garamond', Georgia, serif !important;
                font-size: 13pt !important; font-style: italic !important;
                color: #444 !important; margin-top: 2px !important;
            }
            body.t202 .r-contact,
            body.t202 .r-contact span { font-size: 9.4pt !important; color: #444 !important; }
            body.t202 .r-section-title {
                font-size: 10pt !important; font-weight: 700 !important;
                letter-spacing: .6px !important; text-transform: uppercase !important;
                color: #1a3a5c !important; border-bottom: 1.5px solid #1a3a5c !important;
                padding-bottom: 2px !important; margin-bottom: 6px !important;
            }
            body.t202 .r-summary,
            body.t202 .r-summary * { font-size: 9.8pt !important; color: #1c1c1c !important; }
            body.t202 .r-exp-header {
                display: flex !important; justify-content: space-between !important;
                align-items: baseline !important; flex-wrap: wrap !important;
                gap: 2px 8px !important; font-size: 9.8pt !important;
            }
            body.t202 .r-exp-left { font-size: 9.8pt !important; flex: 1 !important; min-width: 0 !important; }
            body.t202 .r-exp-company { font-weight: 700 !important; }
            body.t202 .r-exp-role { font-style: italic !important; color: #444 !important; }
            body.t202 .r-exp-right {
                font-size: 9.4pt !important; color: #444 !important;
                white-space: nowrap !important; text-align: right !important; flex-shrink: 0 !important;
            }
            body.t202 .experience-item { margin-bottom: 7px !important; }
            body.t202 .experience-description,
            body.t202 .experience-description * { font-size: 9.6pt !important; }
            body.t202 .experience-description ul {
                margin: 3px 0 0 0 !important; padding-left: 14px !important; list-style: disc !important;
            }
            body.t202 .experience-description li { font-size: 9.6pt !important; margin-bottom: 2px !important; }
            body.t202 .education-item {
                display: flex !important; justify-content: space-between !important;
                align-items: baseline !important; flex-wrap: wrap !important;
                gap: 1px 8px !important; margin-bottom: 3px !important; font-size: 9.8pt !important;
            }
            body.t202 .r-edu-left { font-size: 9.8pt !important; flex: 1 !important; min-width: 0 !important; }
            body.t202 .r-edu-degree { font-weight: 700 !important; }
            body.t202 .r-edu-school { font-style: italic !important; color: #444 !important; }
            body.t202 .education-dates {
                font-size: 9.4pt !important; color: #444 !important;
                white-space: nowrap !important; text-align: right !important; flex-shrink: 0 !important;
            }
            body.t202 .education-gpa,
            body.t202 .education-location { display: none !important; }
            body.t202 .r-skills-grid {
                display: grid !important; grid-template-columns: repeat(4, 1fr) !important; gap: 2px 8px !important;
            }
            body.t202 .r-skills-grid .skill-item {
                font-size: 9.6pt !important; display: flex !important;
                align-items: flex-start !important; gap: 5px !important;
                background: transparent !important; padding: 0 !important;
                border-radius: 0 !important; margin: 0 !important;
            }
            body.t202 .r-skills-grid .skill-item::before {
                content: "\u2022" !important; color: #1a3a5c !important; flex-shrink: 0 !important;
            }
            body.t202 .skill-category-group { display: none !important; }
            body.t202 .skill-bar-container,
            body.t202 .skill-bar-fill { display: none !important; }
            body.t202 .r-cert-grid {
                display: grid !important; grid-template-columns: repeat(4, 1fr) !important; gap: 3px 8px !important;
            }
            body.t202 .r-cert-grid .cert-item {
                font-size: 9.6pt !important; display: flex !important;
                align-items: flex-start !important; gap: 5px !important;
                background: transparent !important; padding: 0 !important;
                border-radius: 0 !important; margin: 0 !important;
            }
            body.t202 .r-cert-grid .cert-item::before {
                content: "\u2022" !important; color: #1a3a5c !important; flex-shrink: 0 !important;
            }
            body.t202 .certification-item { display: none !important; }
            body.t202 .publication-item { margin-bottom: 4px !important; }
            body.t202 .publication-header strong { font-size: 9.8pt !important; font-weight: 700 !important; }
            body.t202 .publication-publisher,
            body.t202 .publication-date { font-size: 9.4pt !important; color: #444 !important; }
        </style>
    `;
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

const inferSectionKey = (sectionEl: HTMLElement): string | null => {
    const explicit = sectionEl.getAttribute('data-section');
    if (explicit) return explicit;

    const headingEl = sectionEl.querySelector('h2, h3');
    if (!headingEl) return null;

    const headingText = (headingEl.textContent || '').trim().toLowerCase();
    return HEADING_TO_SECTION_KEY[headingText] || null;
};

const reorderSectionsInHtml = (html: string, sectionOrder: string[]): string => {
    if (!sectionOrder || sectionOrder.length === 0) return html;

    try {
        const parser = new DOMParser();
        const doc = parser.parseFromString(html, 'text/html');
        const sections = Array.from(doc.querySelectorAll('section')) as HTMLElement[];
        if (sections.length < 2) return html;

        const keyedSections = sections
            .map((el) => ({ el, key: inferSectionKey(el) }))
            .filter((item) => item.key) as Array<{ el: HTMLElement; key: string }>;

        if (keyedSections.length < 2) return html;

        const parentSet = new Set(keyedSections.map((item) => item.el.parentElement));
        if (parentSet.size !== 1) {
            // Avoid breaking complex templates with multi-column section containers.
            return html;
        }

        const parent = keyedSections[0].el.parentElement;
        if (!parent) return html;

        const orderedSections = sectionOrder
            .map((key) => keyedSections.find((item) => item.key === key)?.el)
            .filter(Boolean) as HTMLElement[];

        if (orderedSections.length < 2) return html;

        const leftoverSections = keyedSections
            .filter((item) => !sectionOrder.includes(item.key))
            .map((item) => item.el);

        [...orderedSections, ...leftoverSections].forEach((el) => parent.appendChild(el));

        const hasHtmlTag = /<html[\s>]/i.test(html);
        return hasHtmlTag ? doc.documentElement.outerHTML : doc.body.innerHTML;
    } catch {
        return html;
    }
};

/**
 * Strip <section> blocks that should not render in the preview.
 *
 * Gate order (matches backend shared-renderer.ts exactly):
 *   1. Not in `allowedSections`  -> remove (orphan markup the user did not ask for)
 *   2. Explicitly hidden          -> remove (user toggled it off)
 *   3. Empty content              -> remove (nothing to render anyway)
 *
 * `allowedSections` is the user's effective section ordering, which is the
 * union of template-native sections AND any custom sections the user added
 * via the editor. We deliberately do NOT clamp against the template's
 * original section set Ã¢â‚¬â€ that would silently drop user-added customs.
 * If `allowedSections` is empty (unknown / not yet derived), gate 1 is skipped.
 */
const removeEmptySections = (
    html: string,
    hiddenSections: string[],
    allowedSections: string[] = [],
): string => {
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

            // Gate 1: If section is not in the user's effective section order,
            // remove it. This drops orphan markup that snuck through earlier
            // passes but the user has no intention of showing. Custom sections
            // the user added are in allowedSections, so they survive this gate.
            if (sectionKey && allowedSections.length > 0 && !allowedSections.includes(sectionKey)) {
                return '';
            }

            // Gate 2: If section is explicitly hidden, remove it entirely.
            if (sectionKey && hiddenSections && hiddenSections.includes(sectionKey)) {
                return '';
            }

            // Gate 3: Check if section has real content (beyond headings and whitespace)
            const withoutHeading = innerContent
                .replace(/<h[23][^>]*>[\s\S]*?<\/h[23]>/gi, '')
                .replace(/<div[^>]*class="[^"]*summary[^"]*"[^>]*>\s*<\/div>/gi, '') // empty summary div
                .replace(/<div[^>]*class="[^"]*skills-container[^"]*"[^>]*>\s*<\/div>/gi, '') // empty skills div
                .replace(/<[^>]+>/g, '')  // strip all remaining tags
                .trim();

            if (!withoutHeading) {
                return ''; // No content Ã¢â‚¬â€ remove entire section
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
    templateType?: string | number,
    hiddenSections: string[] = [],
    sectionOrder: string[] = [],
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

        // Sections the template was originally designed for (parsed from
        // data-section attrs / {{placeholder}} markers). Used as the fallback
        // ordering when the user hasn't customised the section list yet.
        const templateSections = extractSectionOrderFromTemplate(templateHtml);

        // The user's effective section ordering. We deliberately do NOT clamp
        // this against templateSections ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬  the editor exposes a UI for adding
        // sections that aren't in the template ("custom sections"), and those
        // must survive into the rendered HTML. We only fall back to
        // templateSections when sectionOrder hasn't been hydrated yet (e.g.
        // first render before loadResume populates it). Matches the backend's
        // effectiveSectionOrder rule in shared-renderer.renderForDownload().
        const effectiveSectionOrder = (sectionOrder && sectionOrder.length > 0)
            ? Array.from(new Set(sectionOrder))
            : templateSections;

        let placeholderMap: Record<string, string>;

        // If no content is provided (e.g. Template Selection preview), use sample data
        if (!content) {
            console.log('useTemplateRenderer - No content, using sample data for type:', templateType);
            const parsedType = templateType ? Number(templateType) : null;
            const isTemplate201 = (parsedType === 201 || parsedType === 202) || /\bt20[12]\b/i.test(templateHtml ?? '');
            const isTemplate204 = (parsedType === 204 || parsedType === 169) || /\b(t169|t204)\b/i.test(templateHtml ?? '');

            let sampleData = defaultSampleResumeData;

            if (isTemplate201 && sampleResumesData['201']) {
                sampleData = sampleResumesData['201'];
            } else if (isTemplate204 && sampleResumesData['204']) {
                sampleData = sampleResumesData['204'];
            } else if (templateType && sampleResumesData[templateType]) {
                sampleData = sampleResumesData[templateType];
            }

            placeholderMap = { ...sampleData };
        } else {
            // Build placeholder map from user content
            const showContactIcons = (typeof templateType === 'number')
                ? Number(templateType) === 165
                : /\bt165\b/i.test(templateHtml ?? '');
            // t201 also uses plain-text contact (pipe-separated spans, no SVG icons)
            const forceNoIcons = (typeof templateType === 'number')
                ? ([201, 202].includes(Number(templateType)))
                : /\bt201\b/i.test(templateHtml ?? String(templateType ?? ''));
            const noIcons = !showContactIcons || forceNoIcons;
            placeholderMap = buildPlaceholderMap(content, templateHtml, noIcons, templateType);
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

        // Inject custom sections (not in template) that have actual content.
        // Rules:
        //   1. Only inject if the section is in sectionOrder (user explicitly added it)
        //   2. Only inject if the section has non-empty content (user typed something)
        //   3. Inject at the correct position based on sectionOrder, not always at the end
        // Builders for every section type the editor can manage ÃƒÅ½Ã¢â‚¬Å“ÃƒÆ’Ã¢â‚¬Â¡ÃƒÆ’Ã‚Â¶ covers both
        // the case where a section already lives in the template (its placeholder
        // is replaced inline above) and the case where the user has added it as
        // a custom section (we synthesise a <section> block below). Each builder
        // returns '' when the underlying data is empty so empty customs never
        // pollute the output.
        const customSectionDefs: Array<{
            key: string;
            placeholders: string[];
            buildHtml: () => string;
        }> = [
                {
                    key: 'summary',
                    placeholders: ['{{summary}}'],
                    buildHtml: () => {
                        if (!content?.summary || content.summary.trim().length === 0) return '';
                        const inner = `<span class="resume-summary-text">${sanitizeUserInput(content.summary)}</span>`;
                        return `<section data-section="summary"><h2>Summary</h2><div class="summary">${inner}</div></section>`;
                    },
                },
                {
                    key: 'experiences',
                    placeholders: ['{{experiences}}'],
                    buildHtml: () => {
                        if (!content?.experiences || content.experiences.length === 0) return '';
                        const inner = renderExperiences(content.experiences);
                        return inner ? `<section data-section="experiences"><h2>Work Experience</h2>${inner}</section>` : '';
                    },
                },
                {
                    key: 'educations',
                    placeholders: ['{{educations}}'],
                    buildHtml: () => {
                        if (!content?.educations || content.educations.length === 0) return '';
                        const inner = renderEducations(content.educations, templateHtml, templateType);
                        return inner ? `<section data-section="educations"><h2>Education</h2>${inner}</section>` : '';
                    },
                },
                {
                    key: 'skills',
                    placeholders: ['{{skills}}'],
                    buildHtml: () => {
                        if (!content?.skills || content.skills.length === 0) return '';
                        const inner = renderSkills(content.skills, templateHtml, content.skills_category_order, templateType);
                        return inner ? `<section data-section="skills"><h2>Skills</h2>${inner}</section>` : '';
                    },
                },
                {
                    key: 'projects',
                    placeholders: ['{{projects}}', '{{project}}'],
                    buildHtml: () => {
                        if (!content?.projects || content.projects.length === 0) return '';
                        const inner = renderProjects(content.projects);
                        return inner ? `<section data-section="projects"><h2>Projects</h2>${inner}</section>` : '';
                    },
                },
                {
                    key: 'certifications',
                    placeholders: ['{{certifications}}'],
                    buildHtml: () => {
                        if (!content?.certifications || content.certifications.length === 0) return '';
                        const inner = renderCertifications(content.certifications);
                        return inner ? `<section data-section="certifications"><h2>Certifications</h2>${inner}</section>` : '';
                    },
                },
                {
                    key: 'publications',
                    placeholders: ['{{publications}}'],
                    buildHtml: () => {
                        if (!content?.publications || content.publications.length === 0) return '';
                        const inner = renderPublications(content.publications);
                        return inner ? `<section data-section="publications"><h2>Publications</h2>${inner}</section>` : '';
                    },
                },
            ];

        // Build the list of sections to inject as <section> blocks. A section
        // is eligible only when ALL of the following hold:
        //   1. The template did NOT already render it (no {{placeholder}} and no
        //      <section data-section="key"> in the raw template). This prevents
        //      double-rendering when the template handles the section inline.
        //   2. It is part of the user's effective section order (i.e. either a
        //      template-native section the user kept, or a custom section the
        //      user explicitly added via the editor's "Add optional sections").
        //   3. The user has not hidden it (hide/unhide must work uniformly for
        //      template-native and custom sections alike).
        //   4. Its builder produces non-empty HTML (i.e. there is real content).
        // The previous "supportedByTemplate" gate has been intentionally dropped:
        // forbidding injection of sections not in templateSections defeated the
        // entire "add custom section" feature exposed in EditorPanel.tsx.
        // This mirrors the backend filter in shared-renderer.ts.
        const sectionsToInject = customSectionDefs
            .filter(def => {
                const hasPlaceholder = def.placeholders.some(p => templateHtml.includes(p));
                const hasDataSection = templateHtml.includes(`data-section="${def.key}"`);
                const notAlreadyInTemplate = !hasPlaceholder && !hasDataSection;
                const inOrder = effectiveSectionOrder.includes(def.key);
                const notHidden = !hiddenSections.includes(def.key);
                return notAlreadyInTemplate && inOrder && notHidden;
            })
            .map(def => ({ key: def.key, html: def.buildHtml() }))
            .filter(s => s.html.length > 0);

        // Inject each section at the correct position based on sectionOrder.
        // Find the nearest preceding section already in the rendered HTML and insert after it.
        const appendToBody = (html: string) => {
            rendered = rendered.includes('</body>')
                ? rendered.replace('</body>', `${html}</body>`)
                : rendered + html;
        };

        for (const { key, html } of sectionsToInject) {
            const keyIndex = effectiveSectionOrder.indexOf(key);

            // Find the closest section before this one that exists in the rendered HTML
            let insertAfterKey: string | null = null;
            for (let i = keyIndex - 1; i >= 0; i--) {
                const prevKey = effectiveSectionOrder[i];
                if (rendered.includes(`data-section="${prevKey}"`)) {
                    insertAfterKey = prevKey;
                    break;
                }
            }

            if (insertAfterKey) {
                // Insert after the closing </section> of the preceding section
                // Use a simple string split on the last occurrence of that section's closing tag
                const marker = `data-section="${insertAfterKey}"`;
                const markerIdx = rendered.lastIndexOf(marker);
                if (markerIdx !== -1) {
                    const closingIdx = rendered.indexOf('</section>', markerIdx);
                    if (closingIdx !== -1) {
                        const insertAt = closingIdx + '</section>'.length;
                        rendered = rendered.slice(0, insertAt) + html + rendered.slice(insertAt);
                    } else {
                        appendToBody(html);
                    }
                } else {
                    appendToBody(html);
                }
            } else {
                // No preceding section found ÃƒÅ½Ã¢â‚¬Å“ÃƒÆ’Ã¢â‚¬Â¡ÃƒÆ’Ã‚Â¶ insert before the first <section> or before </body>
                const firstSectionIdx = rendered.search(/<section[\s>]/i);
                if (firstSectionIdx !== -1) {
                    rendered = rendered.slice(0, firstSectionIdx) + html + rendered.slice(firstSectionIdx);
                } else {
                    appendToBody(html);
                }
            }
        }

        // Remove any remaining unresolved placeholders (replace with empty string)
        rendered = rendered.replace(/\{\{\w+\}\}/g, '');

        // Remove empty headline / title divs (class="headline" or class="title") with nothing inside
        rendered = rendered.replace(/<div\s+class="(headline|title)"[^>]*>\s*<\/div>/gi, '');
        rendered = rendered.replace(/<div\s+class="(headline|title)"[^>]*>\s*<\/div>/gi, '');

        // Remove empty <span> elements in contact rows (spans that are just whitespace)
        rendered = rendered.replace(/<span[^>]*>\s*<\/span>/gi, '');

        // Clean up dangling pipes left by empty contact info fields
        // Replace multiple pipes with a single pipe
        rendered = rendered.replace(/(\s*\|\s*){2,}/g, ' | ');

        // Clean up dangling bullet separators ÃƒÅ½Ã¢â‚¬Å“ÃƒÆ’Ã¢â‚¬Â¡ÃƒÆ’Ã‚Â³ left by empty fields
        // Replace multiple bullets with a single bullet
        rendered = rendered.replace(/(\s*ÃƒÅ½Ã¢â‚¬Å“ÃƒÆ’Ã¢â‚¬Â¡ÃƒÆ’Ã‚Â³\s*){2,}/g, ' ÃƒÅ½Ã¢â‚¬Å“ÃƒÆ’Ã¢â‚¬Â¡ÃƒÆ’Ã‚Â³ ');

        // Clean up dangling <br> tags left by empty fields
        // Replace multiple <br> with a single <br>
        rendered = rendered.replace(/(<br\s*\/?>\s*){2,}/gi, '<br>');

        // Remove trailing/leading separators in contact spans (| or ÃƒÅ½Ã¢â‚¬Å“ÃƒÆ’Ã¢â‚¬Â¡ÃƒÆ’Ã‚Â³ or <br>) at start/end of contact div
        rendered = rendered.replace(/(class="(contact|header-right)[^"]*"[^>]*>)\s*[|ÃƒÅ½Ã¢â‚¬Å“ÃƒÆ’Ã¢â‚¬Â¡ÃƒÆ’Ã‚Â³]\s*/gi, '$1');
        rendered = rendered.replace(/(class="(contact|header-right)[^"]*"[^>]*>)\s*<br\s*\/?>\s*/gi, '$1');

        rendered = rendered.replace(/\s*[|ÃƒÅ½Ã¢â‚¬Å“ÃƒÆ’Ã¢â‚¬Â¡ÃƒÆ’Ã‚Â³]\s*(<\/div>)/gi, '$1');
        rendered = rendered.replace(/\s*<br\s*\/?>\s*(<\/div>)/gi, '$1');

        // Aggressively remove stray bullets inside empty spans or between empty elements
        rendered = rendered.replace(/(<span[^>]*>)\s*[|ÃƒÅ½Ã¢â‚¬Å“ÃƒÆ’Ã¢â‚¬Â¡ÃƒÆ’Ã‚Â³]\s*(<\/span>)/gi, '$1$2');

        // Remove sections that are not part of the user's effective ordering,
        // that are explicitly hidden, or that are empty. We pass
        // effectiveSectionOrder (NOT templateSections) so user-added custom
        // sections survive Gate 1 ÃƒÅ½Ã¢â‚¬Å“ÃƒÆ’Ã¢â‚¬Â¡ÃƒÆ’Ã‚Â¶ they are in effectiveSectionOrder but not
        // in templateSections. This aligns the preview exactly with what
        // renderForDownload() produces for the PDF/DOCX.
        rendered = removeEmptySections(rendered, hiddenSections, effectiveSectionOrder);

        // Keep section order in preview aligned with the template-derived (clamped) order.
        rendered = reorderSectionsInHtml(rendered, effectiveSectionOrder);

        // Inject preview styles
        const previewStyles = getPreviewStyles(selectedFont, rendered, templateType);

        // Extract template's own <style> blocks so they can be re-injected after preview styles
        // This ensures the template's CSS overrides generic preview CSS
        const styleRegex = /<style[^>]*>([\s\S]*?)<\/style>/gi;
        const templateStyles: string[] = [];
        let match;
        while ((match = styleRegex.exec(rendered)) !== null) {
            templateStyles.push(match[0]);
        }
        // Remove template styles from document temporarily
        rendered = rendered.replace(styleRegex, '');

        // If caller passed templateType as a numeric templateId, ensure
        // the rendered HTML's <body> has the appropriate template class
        // (e.g. class="t165") so body-scoped preview rules apply.
        if (typeof templateType === 'number') {
            const tClass = `t${templateType}`;
            const classRx = new RegExp(`\\b${tClass}\\b`, 'i');
            if (!classRx.test(rendered)) {
                if (/<body[^>]*>/i.test(rendered)) {
                    rendered = rendered.replace(/<body([^>]*)>/i, (_match, attrs) => {
                        if (/class\s*=/.test(attrs)) {
                            return `<body${attrs.replace(/class=(['"])(.*?)\1/, (_m2, q, cls) => `class=${q}${cls} ${tClass}${q}`)}>`;
                        }
                        return `<body class="${tClass}"${attrs}>`;
                    });
                } else if (/\<html[^>]*>/i.test(rendered)) {
                    rendered = rendered.replace(/<html([^>]*)>/i, `<html$1><body class="${tClass}">`);
                    if (rendered.includes('</html>')) {
                        rendered = rendered.replace('</html>', '</body></html>');
                    } else {
                        rendered = rendered + '</body>';
                    }
                } else {
                    rendered = `<body class="${tClass}">${rendered}</body>`;
                }
            }
        }

        // Insert preview styles + template styles into head if present
        const templateStylesBlock = templateStyles.length > 0 ? templateStyles.join('\n') : '';

        // For template 165 (classic Krishna), the preview includes body.t165 rules
        // that must override the template's own CSS for correct two-column skills layout.
        // When detected, inject previewStyles after template styles so the t165 rules win.
        const isGaramondPreview = (typeof templateType === 'number')
            ? [201, 202].includes(Number(templateType))
            : /\bt20[12]\b/i.test(rendered);
        const isTemplate165Preview = (typeof templateType === 'number') ? Number(templateType) === 165 : /\bt165\b/i.test(rendered);
        const isTemplate167Preview = (typeof templateType === 'number') ? Number(templateType) === 167 : /\bt167\b/i.test(rendered);
        const injectAfterTemplate = isTemplate165Preview || isGaramondPreview || isTemplate167Preview;
        try {
            console.debug('useTemplateRenderer - injecting styles', { isTemplate165Preview, templateStylesCount: templateStyles.length });
        } catch (e) { }

        if (rendered.includes('</head>')) {
            if (injectAfterTemplate) {
                rendered = rendered.replace('</head>', `${templateStylesBlock}${previewStyles}</head>`);
            } else {
                rendered = rendered.replace('</head>', `${previewStyles}${templateStylesBlock}</head>`);
            }
        } else if (rendered.includes('<body')) {
            if (injectAfterTemplate) {
                rendered = rendered.replace('<body', `${templateStylesBlock}${previewStyles}<body`);
            } else {
                rendered = rendered.replace('<body', `${previewStyles}${templateStylesBlock}<body`);
            }
        } else {
            if (injectAfterTemplate) {
                rendered = templateStylesBlock + previewStyles + rendered;
            } else {
                rendered = previewStyles + templateStylesBlock + rendered;
            }
        }

        // Final sanitization with DOMPurify to ensure safety
        const sanitized = DOMPurify.sanitize(rendered, {
            WHOLE_DOCUMENT: true,
            ALLOWED_TAGS: [
                'html',
                'head',
                'body',
                'style',
                'link',
                'meta',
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
                'hr',
                'ul',
                'ol',
                'li',
                'a',
                'img',
                'table',
                'thead',
                'tbody',
                'tr',
                'th',
                'td',
                'colgroup',
                'col',
                'caption',
                'section',
                'article',
                'header',
                'footer',
                'nav',
                'main',
                'aside',
                'figure',
                'figcaption',
                'dl',
                'dt',
                'dd',
                'abbr',
                'address',
                'blockquote',
                'cite',
                'code',
                'pre',
                'small',
                'sub',
                'sup',
                'time',
                'mark',
                // SVG elements for inline icons
                'svg',
                'path',
                'circle',
                'rect',
                'line',
                'polyline',
                'polygon',
                'g',
            ],
            ALLOWED_ATTR: [
                'id', 'class', 'style', 'href', 'target', 'rel', 'data-section', 'data-*',
                'src', 'alt', 'title', 'loading',
                'type', 'media', 'charset', 'name', 'content',
                'colspan', 'rowspan', 'scope',
                'role', 'aria-label', 'aria-hidden',
                // SVG attributes
                'viewBox', 'fill', 'stroke', 'stroke-width', 'stroke-linecap', 'stroke-linejoin',
                'd', 'cx', 'cy', 'r', 'x', 'y', 'x1', 'y1', 'x2', 'y2',
                'width', 'height', 'rx', 'ry', 'points',
            ],
            FORBID_TAGS: ['script', 'iframe', 'object', 'embed', 'form', 'input'],
            FORBID_ATTR: ['onerror', 'onload', 'onclick', 'onmouseover', 'onfocus', 'onblur'],
        });

        return sanitized;
    }, [templateHtml, content, selectedFont, hiddenSections, sectionOrder]);

    return { renderedHtml };
};


