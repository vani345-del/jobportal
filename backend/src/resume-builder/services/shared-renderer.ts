/**
 * Shared Renderer Module
 *
 * This module ports the frontend `useTemplateRenderer` rendering logic to a
 * backend-compatible, standalone module.  It is the single source of truth for
 * "template + resume data â†’ HTML" when generating downloads (PDF / DOCX).
 *
 * Key design decisions:
 *   - Every helper (escapeHtml, sanitizeUserInput, formatDescriptionToHtml,
 *     formatDate, section renderers, SVG icon builders, placeholder map
 *     construction, section injection, reordering, empty-section cleanup) is
 *     ported verbatim from the frontend hook so that the output is identical.
 *   - `jsdom` replaces the browser `DOMParser` for `reorderSectionsInHtml`.
 *   - `isomorphic-dompurify` replaces the browser `DOMPurify` with the same
 *     tag / attribute allowlists (including SVG elements for contact icons).
 *   - The module is a plain TypeScript file (not a NestJS service) so it can
 *     be imported by any service without DI wiring.
 */

import * as DOMPurify from 'isomorphic-dompurify';
import { JSDOM } from 'jsdom';

// â”€â”€â”€ Resume Data Types â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
// These mirror the frontend editor slice types so the shared renderer can
// accept the same shape of data the frontend works with.

export interface PersonalInfo {
    first_name: string;
    last_name: string;
    headline: string;
    phone: string;
    email: string;
    linkedin: string;
    github: string;
    website: string;
    address: string;
}

export interface Experience {
    id?: number;
    company: string;
    role: string;
    start_date: string;
    end_date: string;
    is_current: boolean;
    description: string;
}

export interface Education {
    id?: number;
    institution: string;
    degree: string;
    field_of_study: string;
    start_date: string;
    end_date: string;
    gpa?: string;
    location?: string;
    description: string;
}

export interface Project {
    id?: number;
    name: string;
    description: string;
    url: string;
    start_date: string;
    end_date: string;
}

export interface Certification {
    id?: number;
    name: string;
    issuer: string;
    issue_date: string;
    expiry_date: string;
    credential_id: string;
    credential_url: string;
    description?: string;
}

export interface StructuredSkill {
    name: string;
    category?: string;
    rating?: number;
}

export interface Publication {
    id?: number;
    title: string;
    publisher: string;
    publication_date: string;
    url: string;
    description: string;
}

export interface ResumeContent {
    personal_info: PersonalInfo;
    summary: string;
    experiences: Experience[];
    educations: Education[];
    skills: StructuredSkill[];
    skills_category_order?: string[];
    projects: Project[];
    certifications: Certification[];
    publications: Publication[];
}

// â”€â”€â”€ Primitive Helpers (matching frontend exactly) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

const toSafeText = (value: unknown): string => {
    if (value === null || value === undefined) return '';
    if (typeof value === 'string') return value;
    if (typeof value === 'number' || typeof value === 'boolean' || value instanceof Date) {
        return String(value);
    }
    return '';
};

export const escapeHtml = (text: unknown): string => {
    const safe = toSafeText(text);
    if (!safe) return '';
    return safe
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
};

export const sanitizeUserInput = (input: unknown): string => {
    const raw = toSafeText(input);
    if (!raw) return '';

    let sanitized = escapeHtml(raw);
    sanitized = sanitized.replace(/javascript:/gi, '');
    sanitized = sanitized.replace(/on\w+\s*=/gi, '');

    return sanitized;
};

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
            if (inList) {
                html += '</ul>\n';
                inList = false;
            }
            html += '<br/>\n';
            return;
        }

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

export const formatDate = (dateStr: unknown): string => {
    const raw = toSafeText(dateStr);
    if (!raw) return '';
    try {
        const date = new Date(raw);
        return date.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
    } catch {
        return raw;
    }
};

// â”€â”€â”€ SVG Contact Icon Builders (matching frontend exactly) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

const withIcon = (svgPath: string, value: string, extraSvg?: string): string => {
    if (!value) return '';
    const icon = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:inline-block;vertical-align:middle;margin-right:3px;flex-shrink:0;" width="11" height="11">${svgPath}${extraSvg || ''}</svg>`;
    return `<span style="display:inline-flex;align-items:center;gap:2px;">${icon}${value}</span>`;
};

export const phoneIcon = (v: string) => withIcon(
    '<path d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2C8.716 21 3 15.284 3 8V5z"/>',
    v
);

export const emailIcon = (v: string) => withIcon(
    '<path d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"/>',
    v
);

export const linkedinIcon = (v: string) => withIcon(
    '<path d="M16 8a6 6 0 016 6v7h-4v-7a2 2 0 00-2-2 2 2 0 00-2 2v7h-4v-7a6 6 0 016-6z"/><rect x="2" y="9" width="4" height="12"/>',
    v,
    '<circle cx="4" cy="4" r="2"/>'
);

export const websiteIcon = (v: string) => withIcon(
    '<circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 014 10 15.3 15.3 0 01-4 10 15.3 15.3 0 01-4-10 15.3 15.3 0 014-10z"/>',
    v
);

export const githubIcon = (v: string) => withIcon(
    '<path d="M9 19c-5 1.5-5-2.5-7-3m14 6v-3.87a3.37 3.37 0 0 0-.94-2.61c3.14-.35 6.44-1.54 6.44-7A5.44 5.44 0 0 0 20 4.77 5.07 5.07 0 0 0 19.91 1S18.73.65 16 2.48a13.38 13.38 0 0 0-7 0C6.27.65 5.09 1 5.09 1A5.07 5.07 0 0 0 5 4.77a5.44 5.44 0 0 0-1.5 3.78c0 5.42 3.3 6.61 6.44 7A3.37 3.37 0 0 0 9 18.13V22"/>',
    v
);

export const addressIcon = (v: string) => withIcon(
    '<path d="M17.657 16.657L13.414 20.9a2 2 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"/><path d="M15 11a3 3 0 11-6 0 3 3 0 016 0z"/>',
    v
);

// â”€â”€â”€ Section Renderers (matching frontend exactly) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

export const renderExperiences = (experiences: Experience[]): string => {
    if (!experiences || experiences.length === 0) return '';

    return experiences.map(exp => {
        const dateRange = exp.is_current
            ? `${formatDate(exp.start_date)} - Present`
            : `${formatDate(exp.start_date)} - ${formatDate(exp.end_date)}`;

        return `
            <div class="experience-item" data-resume-item="experience">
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

export const renderEducations = (educations: Education[], templateHtml?: string | null): string => {
    if (!educations || educations.length === 0) return '';

    return educations.map(edu => {
        const isTemplate165 = /\bt165\b/i.test(templateHtml ?? '');
        const start = formatDate(edu.start_date);
        const end = formatDate(edu.end_date);
        const dateRange = start && end ? `${start} - ${end}` : start || end || '';
        const rawGpa = (edu.gpa ?? '').toString().trim();
        const gpa = rawGpa ? sanitizeUserInput(rawGpa) : '';
        const rawLocation = (edu.location ?? '').toString().trim();
        const location = rawLocation ? sanitizeUserInput(rawLocation) : '';
        const institutionName = sanitizeUserInput(edu.institution);
        const institutionLine = location ? `${institutionName}, ${location}` : institutionName;

        if (isTemplate165) {
            return `
            <div class="education-item" data-resume-item="education">
                <div class="education-header">
                    <strong>${sanitizeUserInput(edu.degree)}</strong>
                    <span class="field">${sanitizeUserInput(edu.field_of_study)}</span>
                </div>
                ${dateRange ? `<div class="education-location">${sanitizeUserInput(dateRange)}</div>` : ''}
                <div class="institution">${institutionLine}</div>
                ${gpa ? `<div class="education-gpa">GPA: ${gpa}</div>` : ''}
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
                <div class="institution">${sanitizeUserInput(edu.institution)}${location ? `<span class="education-location">, ${location}</span>` : ''}</div>
                ${dateRange ? `<div class="education-dates">${sanitizeUserInput(dateRange)}</div>` : ''}
                ${edu.description ? `<div class="education-description">${formatDescriptionToHtml(edu.description)}</div>` : ''}
            </div>
        `.trim();
    }).join('\n');
};

export const renderSkills = (skills: StructuredSkill[], templateHtml?: string, categoryOrder?: string[]): string => {
    if (!skills || skills.length === 0) return '';

    const ratingToLevel = (rating?: number): string | null => {
        if (rating === null || rating === undefined) return null;
        if (rating <= 35) return 'Beginner';
        if (rating <= 60) return 'Intermediate';
        if (rating <= 80) return 'Advanced';
        return 'Expert';
    };

    const isTemplate165 = /\bt165\b/i.test(templateHtml ?? '');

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
        const ratingsInCategory = groupedSkills
            .map(s => s.rating)
            .filter(r => r !== null && r !== undefined && r > 0) as number[];

        const avgRating = ratingsInCategory.length > 0
            ? Math.round(ratingsInCategory.reduce((sum, r) => sum + r, 0) / ratingsInCategory.length)
            : 50;

        if (isTemplate165) {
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
                htmlFragments.push(`
                    <div class="skill-category-group" data-resume-item="skill-category">
                        <div class="skill-category-inline">
                            <strong>${escapeHtml(category)}</strong>
                            <div class="skill-bar-container">
                                <div class="skill-bar-fill" style="width:${avgRating}%;"></div>
                            </div>
                        </div>
                        <div class="skill-list">${skillNames}</div>
                    </div>
                `);
            }
        } else {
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
                // If only the default uncategorized 'Skills' group, render without the bold prefix
                const isDefaultCategory = category === 'Skills';
                htmlFragments.push(`
                    <div class="skill-category-group" data-resume-item="skill-category">
                        <span class="skill-category-inline">${isDefaultCategory ? skillNames : `<strong>${escapeHtml(category)}:</strong> ${skillNames}`}</span>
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
        return `
            <div class="skills-col skills-col-left">${leftItems.join('\n')}</div>
            <div class="skills-col skills-col-right">${rightItems.join('\n')}</div>
        `;
    }

    return htmlFragments.join('\n');
};

export const renderProjects = (projects: Project[]): string => {
    if (!projects || projects.length === 0) return '';

    return projects.map(project => {
        const projectName = sanitizeUserInput(project.name || (project as any).title || '');
        const projectUrl = sanitizeUserInput(project.url || (project as any).project_url || '');
        const dateRange = project.start_date
            ? `${formatDate(project.start_date)}${project.end_date ? ` - ${formatDate(project.end_date)}` : ''}`
            : '';

        return `
            <div class="project-item" data-resume-item="project">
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

export const renderCertifications = (certifications: Certification[]): string => {
    if (!certifications || certifications.length === 0) return '';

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

export const renderPublications = (publications: Publication[]): string => {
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

// â”€â”€â”€ Placeholder Map Builder (matching frontend exactly) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

export const buildPlaceholderMap = (content: ResumeContent, noIcons = false, templateHtml?: string): Record<string, string> => {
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
        experiences: renderExperiences(experiences),
        educations: renderEducations(educations, templateHtml),
        skills: renderSkills(skills, templateHtml, content.skills_category_order),
        projects: renderProjects(projects),
        project: renderProjects(projects),
        certifications: renderCertifications(certifications),
        publications: renderPublications(publications),
    };
};

// â”€â”€â”€ Section Reordering (using jsdom instead of browser DOMParser) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

/**
 * Extract the section order from a template HTML string by scanning for
 * `data-section` attributes and `{{placeholder}}` positions.
 * Used as a fallback when the frontend does not supply a sectionOrder.
 */
export function extractTemplateSectionOrder(html: string): string[] {
    if (!html) return [];

    const t167ClassRe = /class=["'][^"']*\bt167\b[^"']*["']/i;
    if (t167ClassRe.test(html)) {
        return ['summary', 'skills', 'experiences', 'projects', 'educations', 'certifications', 'publications'];
    }

    const KNOWN = ['summary', 'educations', 'skills', 'experiences', 'projects', 'certifications', 'publications'];
    const positions: Array<{ name: string; pos: number; type: string }> = [];

    for (const name of KNOWN) {
        // Look for data-section attribute first (most reliable)
        const attrIdx = html.indexOf(`data-section="${name}"`);
        if (attrIdx !== -1) {
            positions.push({ name, pos: attrIdx, type: 'data-section' });
            continue;
        }
        // Fall back to {{placeholder}} position
        const phIdx = html.indexOf(`{{${name}}}`);
        if (phIdx !== -1) {
            positions.push({ name, pos: phIdx, type: 'placeholder' });
        }
    }

    positions.sort((a, b) => a.pos - b.pos);
    return positions.map(p => p.name);
}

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

const inferSectionKey = (sectionEl: Element): string | null => {
    const explicit = sectionEl.getAttribute('data-section');
    if (explicit) return explicit;

    const headingEl = sectionEl.querySelector('h2, h3');
    if (!headingEl) return null;

    const headingText = (headingEl.textContent || '').trim().toLowerCase();
    return HEADING_TO_SECTION_KEY[headingText] || null;
};

export const reorderSectionsInHtml = (html: string, sectionOrder: string[]): string => {
    console.log(`[reorderSectionsInHtml] Called with sectionOrder: ${sectionOrder.join(', ')}`);

    if (!sectionOrder || sectionOrder.length === 0) {
        console.log(`[reorderSectionsInHtml] No section order provided, returning original HTML`);
        return html;
    }

    try {
        const dom = new JSDOM(html);
        const doc = dom.window.document;
        const sections = Array.from(doc.querySelectorAll('section'));
        console.log(`[reorderSectionsInHtml] Found ${sections.length} section elements`);

        if (sections.length < 2) {
            console.log(`[reorderSectionsInHtml] Less than 2 sections, no reordering needed`);
            return html;
        }

        const keyedSections = sections
            .map((el) => {
                const key = inferSectionKey(el);
                console.log(`[reorderSectionsInHtml] Section detected: key="${key}"`);
                return { el, key };
            })
            .filter((item): item is { el: typeof item.el; key: string } => item.key !== null);

        console.log(`[reorderSectionsInHtml] Keyed sections: ${keyedSections.map(s => s.key).join(', ')}`);

        if (keyedSections.length < 2) {
            console.log(`[reorderSectionsInHtml] Less than 2 keyed sections, no reordering needed`);
            return html;
        }

        const parentSet = new Set(keyedSections.map((item) => item.el.parentElement));
        if (parentSet.size !== 1) {
            console.log(`[reorderSectionsInHtml] Sections have different parents, cannot reorder`);
            return html;
        }

        const parent = keyedSections[0].el.parentElement;
        if (!parent) {
            console.log(`[reorderSectionsInHtml] No parent element found`);
            return html;
        }

        const orderedSections = sectionOrder
            .map((key) => {
                const found = keyedSections.find((item) => item.key === key);
                if (found) {
                    console.log(`[reorderSectionsInHtml] Ordering section: ${key}`);
                }
                return found?.el;
            })
            .filter(Boolean) as Element[];

        console.log(`[reorderSectionsInHtml] Ordered ${orderedSections.length} sections`);

        if (orderedSections.length < 2) {
            console.log(`[reorderSectionsInHtml] Less than 2 ordered sections, no reordering needed`);
            return html;
        }

        const leftoverSections = keyedSections
            .filter((item) => !sectionOrder.includes(item.key))
            .map((item) => item.el);

        console.log(`[reorderSectionsInHtml] Leftover sections: ${leftoverSections.length}`);

        [...orderedSections, ...leftoverSections].forEach((el) => parent.appendChild(el));

        console.log(`[reorderSectionsInHtml] Reordering complete`);

        const hasHtmlTag = /<html[\s>]/i.test(html);
        return hasHtmlTag ? doc.documentElement.outerHTML : doc.body.innerHTML;
    } catch (error) {
        console.log(`[reorderSectionsInHtml] Error during reordering: ${error.message}`);
        return html;
    }
};

// â”€â”€â”€ Empty Section Removal (matching frontend exactly) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

/**
 * Strip <section> blocks that should not render in the downloaded PDF/DOCX.
 *
 * Gate order (matches frontend useTemplateRenderer exactly):
 *   1. Not in `allowedSections`  -> remove (orphan markup the user did not ask for)
 *   2. Explicitly hidden          -> remove (user toggled it off)
 *   3. Empty content              -> remove (nothing to render anyway)
 *
 * `allowedSections` is the user's effective section ordering â€” the union of
 * template-native sections AND any custom sections the user added via the
 * editor. We deliberately do NOT clamp against the template's original
 * section set: doing so would silently drop user-added customs from the
 * downloaded file even though the live preview shows them.
 */
export const removeEmptySections = (html: string, hiddenSections: string[], allowedSections: string[] = []): string => {
    console.log(`[removeEmptySections] Called with allowedSections: ${allowedSections.join(', ')}, hiddenSections: ${hiddenSections.join(', ')}`);

    let sectionsRemoved = 0;
    let sectionsKept = 0;

    const result = html.replace(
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
                    console.log(`[removeEmptySections] Inferred section key from heading "${headingText}": ${sectionKey}`);
                }
            }

            console.log(`[removeEmptySections] Processing section: key="${sectionKey}", hasDataSection=${!!dataSectionMatch}, allowedSections.includes=${allowedSections.includes(sectionKey || '')}`);

            // Deterministic gate order (matches frontend useTemplateRenderer):
            //   1. Not in allowedSections  -> remove (user did not ask for this section)
            //   2. Explicitly hidden       -> remove (user toggled it off)
            //   3. Empty content           -> remove (nothing to render anyway)
            // A section must pass all three gates to be kept.

            // Gate 1: If the section is not in the user's effective section
            // order, remove it. Custom sections the user added via the editor
            // ARE in allowedSections, so they survive this gate â€” only orphan
            // markup that the user has no intention of showing is dropped.
            if (sectionKey && allowedSections.length > 0 && !allowedSections.includes(sectionKey)) {
                console.log(`[removeEmptySections] REMOVING section "${sectionKey}" - not in allowed sections`);
                sectionsRemoved++;
                return '';
            }

            // Gate 2: If section is explicitly hidden, remove it entirely.
            if (sectionKey && hiddenSections && hiddenSections.includes(sectionKey)) {
                console.log(`[removeEmptySections] REMOVING section "${sectionKey}" - explicitly hidden`);
                sectionsRemoved++;
                return '';
            }

            // Check if section has real content (beyond headings and whitespace)
            const withoutHeading = innerContent
                .replace(/<h[23][^>]*>[\s\S]*?<\/h[23]>/gi, '')
                .replace(/<div[^>]*class="[^"]*summary[^"]*"[^>]*>\s*<\/div>/gi, '')
                .replace(/<div[^>]*class="[^"]*skills-container[^"]*"[^>]*>\s*<\/div>/gi, '')
                .replace(/<[^>]+>/g, '')
                .trim();

            if (!withoutHeading) {
                console.log(`[removeEmptySections] REMOVING section "${sectionKey}" - empty content`);
                sectionsRemoved++;
                return '';
            }

            console.log(`[removeEmptySections] KEEPING section "${sectionKey}"`);
            sectionsKept++;
            return fullMatch;
        }
    );

    console.log(`[removeEmptySections] Summary: ${sectionsKept} sections kept, ${sectionsRemoved} sections removed`);
    return result;
};

// â”€â”€â”€ Preview Styles (matching frontend exactly) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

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

const getPreviewStyles = (selectedFont?: string, templateHtml?: string): string => {
    const fontConfig = selectedFont ? PREVIEW_FONT_MAP[selectedFont] : undefined;
    const fontFamily = selectedFont ? (fontConfig?.family || selectedFont) : null;
    const fontImport = fontConfig?.importUrl ? `@import url('${fontConfig.importUrl}');` : '';
    const isTemplate165 = /\bt165\b/i.test(templateHtml ?? '');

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
            ${fontFamily && !isTemplate165 ? `html,
            body,
            body *:not(svg):not(path):not(circle):not(rect):not(line):not(polyline):not(polygon):not(g) {
                font-family: ${fontFamily} !important;
            }` : ''}
            body {
                line-height: ${isTemplate165 ? '1.24' : '1.4'};
                color: var(--cp-preview-text-color) !important;
                font-size: ${isTemplate165 ? '14.2px' : 'var(--cp-preview-base-font-size)'} !important;
                margin: 0;
                padding: 0;
            }
            body *:not(a):not(svg):not(path):not(circle):not(rect):not(line):not(polyline):not(polygon):not(g) {
                color: var(--cp-preview-text-color) !important;
            }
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
                margin-bottom: 6px;
            }
            .skill-category-inline {
                display: block;
                font-size: var(--cp-preview-base-font-size) !important;
                line-height: 1.6 !important;
                color: var(--cp-preview-text-color) !important;
            }
            .skill-category-title {
                font-size: var(--cp-preview-base-font-size) !important;
                font-weight: 700 !important;
                color: var(--cp-preview-text-color) !important;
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
            a {
                color: #0066cc !important;
            }
            [data-resume-item],
            .experience-item,
            .education-item,
            .project-item,
            .certification-item,
            .publication-item,
            .skill-category-group {
                break-inside: avoid;
                page-break-inside: avoid;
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
            p {
                font-size: var(--cp-preview-base-font-size) !important;
                color: var(--cp-preview-text-color) !important;
            }
            div {
                font-size: var(--cp-preview-base-font-size) !important;
                color: var(--cp-preview-text-color) !important;
            }
            span {
                font-size: var(--cp-preview-base-font-size) !important;
                color: var(--cp-preview-text-color) !important;
            }
            /*
             * Optional education fields (GPA, location). Hidden by default so
             * pre-existing templates that were never designed to show GPA or
             * education-location keep their original appearance. Template 166
             * (Modern US Tech) opts back in with body.t166 specificity.
             */
            .education-gpa,
            .education-location {
                display: none !important;
            }
            /* Template 166: preserve section margin-top so header-border-to-EDUCATION gap
             * is maintained in PDF. The download baseParityCss injects
             * section:first-of-type { margin-top: 0 !important } (spec 0,1,1) AFTER these
             * styles, which zeroes the gap. body.t166 section[data-section] has spec 0,2,1
             * which beats 0,1,1 regardless of source order. */
            body.t166 section[data-section] { margin-top: 10px !important; }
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
            /* t166: project-header strong â€” template has .project-header strong (0,1,1) which ties
               with PDF_PARITY_CSS font-size: 13px !important (0,1,1) and loses by source order.
               body.t166 prefix gives (0,2,1) to beat PDF_PARITY_CSS unconditionally. */
            body.t166 .project-header strong {
                font-size: 11.5pt !important;
                font-weight: 700 !important;
            }
            /* t166: publication-header strong â€” template uses .publication-item .publication-header strong
               (0,2,1) which beats generic rules. Mirror here so preview CSS matches PDF. */
            body.t166 .publication-item .publication-header strong {
                font-size: 11.5pt !important;
                font-weight: 700 !important;
            }
            /*
             * Template 165: Classic Enterprise (Krishna).
             * Override generic preview CSS so the template's styling shows.
             * The body tag in the stored template HTML must have class="t165" for these rules.
             */
            body.t165 {
                --cp-preview-base-font-size: 16px;
                --cp-preview-item-heading-font-size: 16px;
                --cp-preview-section-heading-font-size: 16px;
                --cp-preview-main-headline-font-size: 30px;
                --cp-preview-text-color: #000;
                font-size: 16px !important;
                line-height: 1.38 !important;
                color: #000 !important;
                background: #fff !important;
                width: 794px !important;
                max-width: 794px !important;
                padding: 20px 36px 28px 36px !important;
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
                font-size: 16px !important;
                font-weight: 700 !important;
                text-transform: uppercase !important;
                letter-spacing: 0.3px !important;
                border-bottom: 1.2px solid #000 !important;
                padding-bottom: 0 !important;
                margin: 0 0 4px 0 !important;
                line-height: 1.2 !important;
            }
            body.t165 .summary {
                font-size: 16px !important;
                line-height: 1.4 !important;
                text-align: left !important;
            }
            body.t165 .summary .resume-summary-text {
                font-size: 16px !important;
            }
            body.t165 .experience-item {
                margin-bottom: 8px !important;
                page-break-inside: avoid !important;
                position: relative !important;
            }
            body.t165 .education-item {
                display: grid !important;
                grid-template-columns: 1fr auto !important;
                grid-template-areas:
                    "eduhead eduloc"
                    "eduinst edugpa"
                    "edudates edudates"
                    "edudesc edudesc" !important;
                column-gap: 12px !important;
                margin-bottom: 5px !important;
                page-break-inside: avoid !important;
            }
            body.t165 .project-item {
                margin-bottom: 8px !important;
                page-break-inside: avoid !important;
                position: relative !important;
            }
            body.t165 .certification-item {
                margin-bottom: 3px !important;
                page-break-inside: avoid !important;
                position: relative !important;
            }
            body.t165 .publication-item {
                margin-bottom: 4px !important;
                page-break-inside: avoid !important;
                position: relative !important;
            }
            body.t165 .experience-header,
            body.t165 .project-header,
            body.t165 .certification-header {
                display: block !important;
            }
            body.t165 .education-header {
                display: block !important;
                grid-area: eduhead !important;
                font-size: 16px !important;
                line-height: 1.38 !important;
            }
            body.t165 .institution {
                grid-area: eduinst !important;
            }
            body.t165 .education-dates {
                grid-area: edudates !important;
            }
            body.t165 .education-description {
                grid-area: edudesc !important;
            }
            body.t165 .education-header .field {
                font-style: italic !important;
                font-weight: 400 !important;
            }
            body.t165 .education-header .field::before {
                content: ", " !important;
            }
            body.t165 .experience-header strong,
            body.t165 .education-header strong,
            body.t165 .project-header strong {
                font-size: 16px !important;
                color: #000 !important;
                font-weight: 700 !important;
                line-height: 1.38 !important;
            }
            body.t165 .certification-item,
            body.t165 .certification-item * {
                font-weight: 400 !important;
            }
            body.t165 .certification-item .certification-header strong {
                font-weight: 400 !important;
            }
            body.t165 .company,
            body.t165 .institution,
            body.t165 .certification-issuer {
                font-size: 16px !important;
                font-style: italic !important;
                display: block !important;
                border-left: none !important;
                padding-left: 0 !important;
                margin-left: 0 !important;
                font-weight: 400 !important;
                line-height: 1.38 !important;
                color: #000 !important;
            }
            body.t165 .education-location {
                display: block !important;
                grid-area: eduloc !important;
                font-size: 16px !important;
                font-weight: 700 !important;
                text-align: right !important;
                white-space: nowrap !important;
                line-height: 1.38 !important;
                align-self: start !important;
            }
            body.t165 .education-gpa {
                display: block !important;
                grid-area: edugpa !important;
                font-size: 16px !important;
                font-style: italic !important;
                font-weight: 400 !important;
                text-align: right !important;
                white-space: nowrap !important;
                line-height: 1.38 !important;
                align-self: start !important;
            }
            body.t165 .education-dates {
                font-size: 15px !important;
                font-style: italic !important;
                font-weight: 400 !important;
                line-height: 1.38 !important;
                color: #333 !important;
            }
            body.t165 .experience-dates,
            body.t165 .project-dates {
                position: static !important;
                top: auto !important;
                right: auto !important;
                font-size: 16px !important;
                text-align: right !important;
                white-space: nowrap !important;
                font-weight: 700 !important;
                line-height: 1.38 !important;
            }
            body.t165 .experience-location {
                font-size: 16px !important;
                font-weight: 700 !important;
                text-align: right !important;
                white-space: nowrap !important;
                line-height: 1.38 !important;
            }
            body.t165 .certification-dates {
                position: absolute !important;
                top: 0 !important;
                right: 0 !important;
                font-size: 16px !important;
                font-weight: 400 !important;
            }
            body.t165 .experience-description,
            body.t165 .education-description,
            body.t165 .project-description {
                font-size: 16px !important;
                line-height: 1.38 !important;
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
            body.t165 .publication-header strong {
                font-size: 16px !important;
                font-style: italic !important;
                font-weight: 400 !important;
            }
            body.t165 ul {
                margin: 2px 0 0 0 !important;
                padding-left: 16px !important;
            }
            body.t165 li {
                font-size: 16px !important;
                line-height: 1.4 !important;
                margin-bottom: 2px !important;
                text-align: left !important;
            }
            body.t165 .skills-grid {
                display: grid !important;
                grid-template-columns: 1fr 1fr !important;
                column-gap: 42px !important;
                margin-top: 2px !important;
                align-items: start !important;
            }
            body.t165 .skills-col {
                display: flex !important;
                flex-direction: column !important;
            }
            body.t165 .skill-category-group {
                margin-bottom: 8px !important;
                page-break-inside: avoid !important;
                break-inside: avoid !important;
            }
            body.t165 .skill-category-inline {
                display: grid !important;
                grid-template-columns: auto 1fr !important;
                align-items: center !important;
                column-gap: 8px !important;
                margin-bottom: 2px !important;
            }
            body.t165 .skill-category-inline strong {
                font-size: 16px !important;
                font-weight: 700 !important;
                line-height: 1 !important;
                white-space: nowrap !important;
            }
            body.t165 .skill-bar-container {
                width: 100% !important;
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
                font-size: 16px !important;
                line-height: 1.3 !important;
                margin: 0 !important;
                padding: 0 !important;
                text-align: left !important;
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
                display: block !important;
            }
            /*
             * Template 167 (Full Stack Portfolio): compact Morgan Stanley-style sizing.
             * Template 167: Computer Modern / LaTeX-style academic template.
             * All body.t167 rules override the generic !important preview rules that would
             * otherwise clobber the template's own CSS (font sizes, line-heights, colors,
             * border on section h2, flex layout on item headers, etc.).
             * The body tag in the stored template HTML must have class="t167" for these rules
             * to fire â€” see update_t167.ts for the DB migration that adds that class.
             */

            /* â”€â”€ CSS variable overrides: everything that uses var(...) picks up t167 values â”€â”€ */
            body.t167 {
                --cp-preview-base-font-size: 9pt;
                --cp-preview-item-heading-font-size: 9pt;
                --cp-preview-section-heading-font-size: 11pt;
                --cp-preview-main-headline-font-size: 24.5pt;
                --cp-preview-text-color: #000;
                line-height: 1.2 !important;
            }

            /* â”€â”€ Font family: restore Computer Modern â”€â”€ */
            body.t167,
            body.t167 *:not(svg):not(path):not(circle):not(rect):not(line):not(polyline):not(polygon):not(g) {
                font-family: "Computer Modern Serif", "CMU Serif", Georgia, "Times New Roman", serif !important;
            }

            /* â”€â”€ h1 (candidate full name) â”€â”€ */
            body.t167 h1,
            body.t167 .full-name,
            body.t167 .full_name,
            body.t167 .resume-name,
            body.t167 .candidate-name {
                font-size: 24.5pt !important;
                line-height: 1 !important;
                margin-bottom: 0 !important;
                margin-top: 0 !important;
            }

            /* â”€â”€ Headline / title row below name â”€â”€ */
            body.t167 .header .title {
                font-size: 10pt !important;
                line-height: 1 !important;
            }

            /* â”€â”€ Section h2: restore 11pt, flush border, correct spacing â”€â”€ */
            body.t166 section[data-section] > h2,
            body.t167 section[data-section] > h2 {
                font-size: 11pt !important;
                line-height: 1.2 !important;
                border-bottom: 0.5pt solid #000 !important;
                padding-bottom: 0 !important;
                margin-bottom: 8pt !important;
                letter-spacing: -0.03em !important;
            }

            /* â”€â”€ Section spacing â”€â”€ */
            body.t167 section[data-section] { margin-top: 12pt !important; }

            /* â”€â”€ Summary: restore compact line-height (preview forces 1.5) â”€â”€ */
            body.t167 .resume-summary-text,
            body.t167 [data-section="summary"] p,
            body.t167 [data-section="summary"] li,
            body.t167 [data-section="summary"] span {
                line-height: 1.2 !important;
            }

            /* â”€â”€ Skills: restore compact line-height (preview forces 1.6) â”€â”€ */
            body.t167 .skill-category-inline {
                line-height: 1.2 !important;
            }

            /* â”€â”€ Item-header layout: restore block display so CSS grid + ::before pipe works â”€â”€ */
            body.t167 .experience-header,
            body.t167 .education-header,
            body.t167 .project-header,
            body.t167 .certification-header,
            body.t167 .publication-header {
                display: block !important;
                gap: 0 !important;
            }

            /* â”€â”€ Item inner headings at 9pt (hardcoded, beats PDF_PARITY_CSS 13px) â”€â”€ */
            body.t167 .experience-header strong,
            body.t167 .education-header strong,
            body.t167 .project-header strong {
                font-size: 9pt !important;
                font-weight: 700 !important;
            }

            /* â”€â”€ Company / institution / field: restore #000 (preview forces #555) â”€â”€ */
            body.t167 .company,
            body.t167 .institution,
            body.t167 .field {
                color: #000 !important;
            }

            /* â”€â”€ Dates: restore #000 (preview forces #666) â”€â”€ */
            body.t167 .experience-dates,
            body.t167 .education-dates,
            body.t167 .project-dates,
            body.t167 .certification-dates,
            body.t167 .publication-date {
                color: #000 !important;
            }

            /* â”€â”€ Item spacing: match template values â”€â”€ */
            body.t167 .experience-item,
            body.t167 .project-item {
                margin-bottom: 5pt !important;
            }
            body.t167 .education-item {
                margin-bottom: 4pt !important;
            }
            body.t167 .certification-item,
            body.t167 .publication-item {
                margin-bottom: 2pt !important;
            }

            /* â”€â”€ Education GPA / location display â”€â”€ */
            body.t167 .education-gpa {
                display: block !important;
                text-align: right !important;
                white-space: nowrap !important;
                font-size: 9pt !important;
                font-style: italic !important;
            }
            body.t167 .education-location {
                display: inline !important;
            }

            /* â”€â”€ Publication: non-bold italic title â”€â”€ */
            body.t167 .publication-item .publication-header strong {
                font-weight: 400 !important;
                font-style: italic !important;
            }
        </style>
    `;
};

// â”€â”€â”€ DOMPurify Allowlists (matching frontend exactly) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

const DOMPURIFY_CONFIG = {
    WHOLE_DOCUMENT: true,
    ALLOWED_TAGS: [
        'html', 'head', 'body', 'style', 'link', 'meta',
        'div', 'p', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
        'span', 'strong', 'em', 'b', 'i', 'br', 'hr',
        'ul', 'ol', 'li', 'a', 'img',
        'table', 'thead', 'tbody', 'tr', 'th', 'td', 'colgroup', 'col', 'caption',
        'section', 'article', 'header', 'footer', 'nav', 'main', 'aside',
        'figure', 'figcaption', 'dl', 'dt', 'dd',
        'abbr', 'address', 'blockquote', 'cite', 'code', 'pre',
        'small', 'sub', 'sup', 'time', 'mark',
        // SVG elements for inline icons
        'svg', 'path', 'circle', 'rect', 'line', 'polyline', 'polygon', 'g',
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
};

// â”€â”€â”€ Main Entry Point â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

/**
 * Render a resume for download (PDF / DOCX).
 *
 * This function replicates the frontend `useTemplateRenderer` hook logic
 * exactly so that the downloaded file matches the preview the user sees.
 *
 * @param templateHtml  - The raw HTML template with `{{placeholder}}` syntax
 * @param resumeData    - The resume content (same shape as the frontend editor state)
 * @param sectionOrder  - The user's chosen section ordering
 * @param hiddenSections - Sections the user has hidden
 * @param font          - The selected font name (optional)
 * @returns Sanitized HTML ready for PDF/DOCX generation
 */
export function renderForDownload(
    templateHtml: string,
    resumeData: ResumeContent,
    sectionOrder: string[] = [],
    hiddenSections: string[] = [],
    font?: string,
): string {
    if (!templateHtml) return '';

    // Derive the sections this template actually supports (from data-section attrs or placeholders)
    // Then clamp the incoming sectionOrder to ONLY those sections.
    // This is the single defensive gate that prevents non-template sections from appearing
    // regardless of what the frontend sends.
    const templateSections = extractTemplateSectionOrder(templateHtml);

    // CRITICAL DEBUG: Log template sections detection
    console.log(`[renderForDownload] Template sections detected: ${templateSections.join(', ')}`);
    console.log(`[renderForDownload] Incoming sectionOrder: ${sectionOrder.join(', ')}`);
    console.log(`[renderForDownload] hiddenSections: ${hiddenSections.join(', ')}`);

    // The user's effective section ordering. We deliberately do NOT clamp
    // this against templateSections â€” the editor exposes a UI for adding
    // sections that aren't in the template ("custom sections"), and those
    // must survive into the rendered HTML. We only fall back to
    // templateSections when sectionOrder hasn't been provided (e.g. legacy
    // optimizer payload). Matches the frontend useTemplateRenderer rule.
    const effectiveSectionOrder = (sectionOrder && sectionOrder.length > 0)
        ? Array.from(new Set(sectionOrder))
        : templateSections;

    console.log(`[renderForDownload] Effective section order: ${effectiveSectionOrder.join(', ')}`);

    // 1. Build placeholder map from resume content (identical to frontend)
    const showContactIcons = /\bt165\b/i.test(templateHtml ?? '');
    const placeholderMap = buildPlaceholderMap(resumeData, !showContactIcons, templateHtml);

    // 2. Replace all placeholders
    let rendered = templateHtml;
    Object.entries(placeholderMap).forEach(([key, value]) => {
        const regex = new RegExp(`\\{\\{${key}\\}\\}`, 'g');
        rendered = rendered.replace(regex, value);
    });

    // 3. Inject sections that the template did not render inline.
    //    Builders cover all 7 editor-managed sections so that the user can
    //    add ANY section that the template wasn't originally designed for
    //    (e.g. add Skills to a template that only had experience + education).
    //    Each builder returns '' on empty data so empty customs never pollute
    //    the output. Matches the frontend useTemplateRenderer customSectionDefs.
    const customSectionDefs: Array<{
        key: string;
        placeholders: string[];
        buildHtml: () => string;
    }> = [
            {
                key: 'summary',
                placeholders: ['{{summary}}'],
                buildHtml: () => {
                    if (!resumeData.summary || resumeData.summary.trim().length === 0) return '';
                    const inner = `<span class="resume-summary-text">${sanitizeUserInput(resumeData.summary)}</span>`;
                    return `<section data-section="summary"><h2>Summary</h2><div class="summary">${inner}</div></section>`;
                },
            },
            {
                key: 'experiences',
                placeholders: ['{{experiences}}'],
                buildHtml: () => {
                    if (!resumeData.experiences || resumeData.experiences.length === 0) return '';
                    const inner = renderExperiences(resumeData.experiences);
                    return inner ? `<section data-section="experiences"><h2>Work Experience</h2>${inner}</section>` : '';
                },
            },
            {
                key: 'educations',
                placeholders: ['{{educations}}'],
                buildHtml: () => {
                    if (!resumeData.educations || resumeData.educations.length === 0) return '';
                    const inner = renderEducations(resumeData.educations, templateHtml);
                    return inner ? `<section data-section="educations"><h2>Education</h2>${inner}</section>` : '';
                },
            },
            {
                key: 'skills',
                placeholders: ['{{skills}}'],
                buildHtml: () => {
                    if (!resumeData.skills || resumeData.skills.length === 0) return '';
                    const inner = renderSkills(resumeData.skills, templateHtml, resumeData.skills_category_order);
                    return inner ? `<section data-section="skills"><h2>Skills</h2>${inner}</section>` : '';
                },
            },
            {
                key: 'projects',
                placeholders: ['{{projects}}', '{{project}}'],
                buildHtml: () => {
                    if (!resumeData.projects || resumeData.projects.length === 0) return '';
                    const inner = renderProjects(resumeData.projects);
                    return inner ? `<section data-section="projects"><h2>Projects</h2>${inner}</section>` : '';
                },
            },
            {
                key: 'certifications',
                placeholders: ['{{certifications}}'],
                buildHtml: () => {
                    if (!resumeData.certifications || resumeData.certifications.length === 0) return '';
                    const inner = renderCertifications(resumeData.certifications);
                    return inner ? `<section data-section="certifications"><h2>Certifications</h2>${inner}</section>` : '';
                },
            },
            {
                key: 'publications',
                placeholders: ['{{publications}}'],
                buildHtml: () => {
                    if (!resumeData.publications || resumeData.publications.length === 0) return '';
                    const inner = renderPublications(resumeData.publications);
                    return inner ? `<section data-section="publications"><h2>Publications</h2>${inner}</section>` : '';
                },
            },
        ];

    // Build the list of sections to inject as <section> blocks. A section is
    // eligible only when ALL of the following hold:
    //   1. The template did NOT already render it (no {{placeholder}} and no
    //      <section data-section="key"> in the raw template).
    //   2. It is part of the user's effective section order (template-native
    //      OR custom-added via the editor).
    //   3. The user has not hidden it.
    //   4. Its builder produces non-empty HTML.
    //
    // The previous `inTemplateSections` requirement has been intentionally
    // dropped â€” forbidding injection of sections not in templateSections
    // defeated the editor's "Add optional sections" feature, since custom
    // sections are by definition not in templateSections. The frontend
    // useTemplateRenderer applies the same relaxed rule, so preview and
    // PDF/DOCX stay byte-aligned.
    const sectionsToInject = customSectionDefs
        .filter(def => {
            const hasPlaceholder = def.placeholders.some(p => templateHtml.includes(p));
            const hasDataSection = templateHtml.includes(`data-section="${def.key}"`);
            const notInTemplate = !hasPlaceholder && !hasDataSection;
            const inOrder = effectiveSectionOrder.includes(def.key);
            const notHidden = !hiddenSections.includes(def.key);

            console.log(`[renderForDownload] Section "${def.key}": notInTemplate=${notInTemplate}, inOrder=${inOrder}, notHidden=${notHidden}`);

            const shouldInject = notInTemplate && inOrder && notHidden;
            console.log(`[renderForDownload] Section "${def.key}" shouldInject=${shouldInject}`);

            return shouldInject;
        })
        .map(def => ({ key: def.key, html: def.buildHtml() }))
        .filter(s => s.html.length > 0);

    console.log(`[renderForDownload] Sections to inject: ${sectionsToInject.map(s => s.key).join(', ')}`);

    // Inject each section at the correct position based on sectionOrder
    const appendToBody = (html: string) => {
        rendered = rendered.includes('</body>')
            ? rendered.replace('</body>', `${html}</body>`)
            : rendered + html;
    };

    for (const { key, html } of sectionsToInject) {
        const keyIndex = effectiveSectionOrder.indexOf(key);

        let insertAfterKey: string | null = null;
        for (let i = keyIndex - 1; i >= 0; i--) {
            const prevKey = effectiveSectionOrder[i];
            if (rendered.includes(`data-section="${prevKey}"`)) {
                insertAfterKey = prevKey;
                break;
            }
        }

        if (insertAfterKey) {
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
            const firstSectionIdx = rendered.search(/<section[\s>]/i);
            if (firstSectionIdx !== -1) {
                rendered = rendered.slice(0, firstSectionIdx) + html + rendered.slice(firstSectionIdx);
            } else {
                appendToBody(html);
            }
        }
    }

    // 4. Remove any remaining unresolved placeholders
    rendered = rendered.replace(/\{\{\w+\}\}/g, '');

    // 5. Cleanup (matching frontend exactly)
    rendered = rendered.replace(/<div\s+class="(headline|title)"[^>]*>\s*<\/div>/gi, '');
    rendered = rendered.replace(/<div\s+class="(headline|title)"[^>]*>\s*<\/div>/gi, '');

    rendered = rendered.replace(/<span[^>]*>\s*<\/span>/gi, '');

    rendered = rendered.replace(/(\s*\|\s*){2,}/g, ' | ');
    rendered = rendered.replace(/(\s*â€¢\s*){2,}/g, ' â€¢ ');
    rendered = rendered.replace(/(<br\s*\/?>\s*){2,}/gi, '<br>');

    rendered = rendered.replace(/(class="(contact|header-right)[^"]*"[^>]*>)\s*[|â€¢]\s*/gi, '$1');
    rendered = rendered.replace(/(class="(contact|header-right)[^"]*"[^>]*>)\s*<br\s*\/?>\s*/gi, '$1');

    rendered = rendered.replace(/\s*[|â€¢]\s*(<\/div>)/gi, '$1');
    rendered = rendered.replace(/\s*<br\s*\/?>\s*(<\/div>)/gi, '$1');

    rendered = rendered.replace(/>\s*[|â€¢]\s*</g, '><');
    rendered = rendered.replace(/>\s*[|â€¢]\s*$/g, '>');
    rendered = rendered.replace(/(<span[^>]*>)\s*[|â€¢]\s*(<\/span>)/gi, '$1$2');

    // 6. Remove sections that are not part of the user's effective ordering,
    // that are explicitly hidden, or that are empty. We pass
    // effectiveSectionOrder (NOT templateSections) so user-added custom
    // sections survive Gate 1 â€” they are in effectiveSectionOrder but not
    // in templateSections. This keeps PDF/DOCX output byte-identical to the
    // live preview.
    console.log(`[DOWNLOAD DEBUG] Before removeEmptySections - effectiveSectionOrder: ${effectiveSectionOrder.join(', ')}`);
    rendered = removeEmptySections(rendered, hiddenSections, effectiveSectionOrder);
    console.log(`[DOWNLOAD DEBUG] After removeEmptySections - sections removed`);


    // 7. Reorder sections based on effectiveSectionOrder (template-scoped)
    rendered = reorderSectionsInHtml(rendered, effectiveSectionOrder);

    // 8. Inject preview styles (same styles the frontend uses)
    const previewStyles = getPreviewStyles(font, templateHtml);

    if (rendered.includes('</head>')) {
        rendered = rendered.replace('</head>', `${previewStyles}</head>`);
    } else if (rendered.includes('<body')) {
        rendered = rendered.replace('<body', `${previewStyles}<body`);
    } else {
        rendered = previewStyles + rendered;
    }

    // 9. Final sanitization with DOMPurify (same config as frontend)
    const sanitized = DOMPurify.sanitize(rendered, DOMPURIFY_CONFIG);

    return sanitized;
}
