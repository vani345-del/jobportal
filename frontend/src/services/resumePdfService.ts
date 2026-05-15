/**
 * Resume PDF/Print Service
 * Generates a resume using database templates and opens print dialog for PDF export
 */

interface ResumePdfData {
    profile: any;
    experiences: any[];
    educations: any[];
    projects: any[];
    certifications: any[];
    skills: any[];
}

interface ResumePdfOptions {
    token?: string;
    templateId?: number | null;
}

const RAW_API = import.meta.env.VITE_API_URL || 'http://localhost:3000';
const API_URL = RAW_API.endsWith('/api') ? RAW_API : `${RAW_API.replace(/\/$/, '')}/api`;

/**
 * Fetch the first resume template from database
 */
const fetchResumeTemplate = async (options: ResumePdfOptions = {}): Promise<any> => {
    try {
        const headers = options.token ? { Authorization: `Bearer ${options.token}` } : undefined;

        if (options.templateId && options.templateId > 0) {
            const templateByIdResponse = await fetch(`${API_URL}/resume-builder/templates/${options.templateId}`, {
                headers,
            });

            if (templateByIdResponse.ok) {
                const templateByIdResult = await templateByIdResponse.json();
                if (templateByIdResult?.data?.html_code) {
                    return templateByIdResult.data;
                }
            }
        }

        const response = await fetch(`${API_URL}/resume-builder/templates`, { headers });
        if (!response.ok) throw new Error('Failed to fetch templates');
        
        const result = await response.json();
        const templates = result.data || [];
        
        if (templates.length === 0) {
            throw new Error('No resume templates available');
        }
        
        // Return first template
        return templates[0];
    } catch (error) {
        console.error('Template fetch error:', error);
        return null;
    }
};

/**
 * Replace placeholders in template with actual data
 * Supports both {{placeholder}} and ${placeholder} formats
 */
const fillTemplateWithData = (templateHtml: string, data: ResumePdfData): string => {
    let html = templateHtml;
    
    // Basic profile data
    const firstName = data.profile?.first_name || '';
    const lastName = data.profile?.last_name || '';
    const preferredName = data.profile?.preferred_name || '';
    const displayName = preferredName || `${firstName} ${lastName}`.trim();
    
    const replacements: Record<string, string> = {
        // Basic info
        'first_name': firstName,
        'last_name': lastName,
        'preferred_name': preferredName,
        'full_name': displayName,
        'name': displayName,
        'current_position': data.profile?.current_position || '',
        'current_company': data.profile?.current_company || '',
        'city': data.profile?.city || '',
        'country': data.profile?.country || '',
        'location': `${data.profile?.city || ''} ${data.profile?.country || ''}`.trim(),
        'about': data.profile?.about || '',
        'phone': data.profile?.phone_number || data.profile?.contact_number || '',
        'email': data.profile?.email || '',
        'website': data.profile?.website_url || '',
        'linkedin': data.profile?.linkedin_url || '',
        'github': data.profile?.github_url || '',
        
        // Experience data (as joined strings for simple templates)
        'experiences': formatExperiences(data.experiences),
        'experience_list': formatExperiences(data.experiences),
        
        // Education data
        'educations': formatEducations(data.educations),
        'education_list': formatEducations(data.educations),
        
        // Skills
        'skills': formatSkills(data.skills),
        'skills_list': formatSkills(data.skills),
        
        // Projects
        'projects': formatProjects(data.projects),
        'project_list': formatProjects(data.projects),
        
        // Certifications
        'certifications': formatCertifications(data.certifications),
        'certification_list': formatCertifications(data.certifications),
    };
    
    // Replace {{placeholder}} format
    html = html.replace(/\{\{(\w+)\}\}/g, (match, key) => {
        return replacements[key.toLowerCase()] || match;
    });
    
    // Replace ${placeholder} format
    html = html.replace(/\$\{(\w+)\}/g, (match, key) => {
        return replacements[key.toLowerCase()] || match;
    });
    
    return html;
};

/**
 * Format experiences as HTML
 */
const formatExperiences = (experiences: any[]): string => {
    if (!experiences || experiences.length === 0) return '';
    
    return experiences
        .map((exp) => `
            <div style="margin-bottom: 15px;">
                <strong>${exp.job_role?.name || exp.title || 'Position'}</strong>
                <br/>
                ${exp.company || exp.company_name || ''}
                <br/>
                <small>${exp.start_date || ''} - ${exp.is_current ? 'Present' : exp.end_date || ''}</small>
                ${exp.description ? `<p>${exp.description}</p>` : ''}
            </div>
        `)
        .join('');
};

/**
 * Format educations as HTML
 */
const formatEducations = (educations: any[]): string => {
    if (!educations || educations.length === 0) return '';
    
    return educations
        .map((edu) => `
            <div style="margin-bottom: 15px;">
                <strong>${edu.degree?.name || 'Degree'}</strong>
                <br/>
                ${edu.school_name || ''}
                ${edu.field_of_study?.name ? `<br/><small>Field: ${edu.field_of_study.name}</small>` : ''}
                <br/>
                <small>${edu.start_date || ''} - ${edu.end_date || ''}</small>
            </div>
        `)
        .join('');
};

/**
 * Format skills as comma-separated list
 */
const formatSkills = (skills: any[]): string => {
    if (!skills || skills.length === 0) return '';
    return skills
        .map((s) => s.skill?.name || s.name || '')
        .filter(Boolean)
        .join(', ');
};

/**
 * Format projects as HTML
 */
const formatProjects = (projects: any[]): string => {
    if (!projects || projects.length === 0) return '';
    
    return projects
        .map((proj) => `
            <div style="margin-bottom: 15px;">
                <strong>${proj.title || 'Project'}</strong>
                ${proj.description ? `<p>${proj.description}</p>` : ''}
                ${proj.project_url ? `<p><a href="${proj.project_url}">${proj.project_url}</a></p>` : ''}
            </div>
        `)
        .join('');
};

/**
 * Format certifications as HTML
 */
const formatCertifications = (certifications: any[]): string => {
    if (!certifications || certifications.length === 0) return '';
    
    return certifications
        .map((cert) => `
            <div style="margin-bottom: 15px;">
                <strong>${cert.title || 'Certification'}</strong>
                ${cert.issuer ? `<br/>${cert.issuer}` : ''}
            </div>
        `)
        .join('');
};

/**
 * Generate and download resume using template from database
 */
export const generateResumePdf = async (data: ResumePdfData, options: ResumePdfOptions = {}): Promise<void> => {
    try {
        // Fetch requested template, or fallback to first template from database.
        const template = await fetchResumeTemplate(options);
        
        let htmlContent: string;
        
        if (template && template.html_code) {
            // Use database template and fill with data
            htmlContent = fillTemplateWithData(template.html_code, data);
        } else {
            // Fallback to built-in template
            htmlContent = generateResumeHtml(data);
        }
        
        // If this is template 165 (classic Krishna) ensure print @page margins
        // are present in the document so PDF export preserves left/right/top/bottom
        // margins even if the template's own CSS resets them. Detect by
        // explicit template id (options.templateId or template.id) or by
        // presence of the t165 body class in the HTML.
        const isT165 = (options.templateId && Number(options.templateId) === 165)
            || (template && (template.id === 165 || Number(template.id) === 165))
            || /\bt165\b/i.test(htmlContent);

        // Only inject @page rules if t165 and the generated HTML doesn't already
        // contain an @page rule (avoid duplicating or conflicting CSS).
        if (isT165 && !/@page\s*\{/i.test(htmlContent)) {
            const pageCss = `<style>@page { size: A4; margin: 12mm; } @media print { body { margin: 0 !important; padding: 12mm !important; box-sizing: border-box !important; } }</style>`;
            if (htmlContent.includes('</head>')) {
                htmlContent = htmlContent.replace('</head>', `${pageCss}</head>`);
            } else if (htmlContent.includes('<body')) {
                htmlContent = htmlContent.replace(/<body([^>]*)>/i, match => `${pageCss}${match}`);
            } else {
                htmlContent = pageCss + htmlContent;
            }
        }

        // Create a new window with the HTML
        const printWindow = window.open('', '_blank');
        if (!printWindow) {
            throw new Error('Failed to open print window. Please check popup blocker settings.');
        }
        
        // Write complete HTML document to new window
        printWindow.document.open();
        printWindow.document.write(htmlContent);
        printWindow.document.close();
        
        // Trigger print dialog after content renders
        setTimeout(() => {
            printWindow.print();
            // User can save as PDF from print dialog
        }, 800);
        
    } catch (error) {
        console.error('PDF generation error:', error);
        alert('Failed to open print dialog. ' + (error instanceof Error ? error.message : ''));
        // Fallback to text file
        createSimpleResumeTxt(data);
    }
};

/**
 * Create simple text resume as fallback
 */
const createSimpleResumeTxt = (data: ResumePdfData): void => {
    let content = '';

    // Header
    const firstName = data.profile?.first_name || '';
    const lastName = data.profile?.last_name || '';
    const preferredName = data.profile?.preferred_name || '';
    const displayName = preferredName || `${firstName} ${lastName}`.trim();

    content += `${displayName.toUpperCase()}\n`;
    content += '===========================================\n\n';

    // Contact Info
    content += 'CONTACT INFORMATION\n';
    content += '-------------------------------------------\n';
    if (data.profile?.current_position) content += `Position: ${data.profile.current_position}\n`;
    if (data.profile?.current_company) content += `Company: ${data.profile.current_company}\n`;
    if (data.profile?.city) content += `City: ${data.profile.city}\n`;
    if (data.profile?.country) content += `Country: ${data.profile.country}\n`;
    content += '\n';

    // About
    if (data.profile?.about) {
        content += 'ABOUT\n';
        content += '-------------------------------------------\n';
        content += `${data.profile.about}\n\n`;
    }

    // Experience
    if (data.experiences && data.experiences.length > 0) {
        content += 'EXPERIENCE\n';
        content += '-------------------------------------------\n';
        data.experiences.forEach((exp: any) => {
            content += `\n${exp.job_role?.name || exp.title || 'Position'}\n`;
            content += `${exp.company || exp.company_name || 'Company'}\n`;
            content += `${exp.start_date || ''} - ${exp.is_current ? 'Present' : exp.end_date || ''}\n`;
            if (exp.description) content += `${exp.description}\n`;
        });
        content += '\n';
    }

    // Education
    if (data.educations && data.educations.length > 0) {
        content += 'EDUCATION\n';
        content += '-------------------------------------------\n';
        data.educations.forEach((edu: any) => {
            content += `\n${edu.degree?.name || 'Degree'}\n`;
            content += `${edu.school_name || 'School'}\n`;
            content += `${edu.start_date || ''} - ${edu.end_date || ''}\n`;
            if (edu.field_of_study?.name) content += `Field: ${edu.field_of_study.name}\n`;
        });
        content += '\n';
    }

    // Skills
    if (data.skills && data.skills.length > 0) {
        content += 'SKILLS\n';
        content += '-------------------------------------------\n';
        const skillNames = data.skills
            .map((s: any) => s.skill?.name || s.name || '')
            .filter(Boolean);
        content += `${skillNames.join(', ')}\n\n`;
    }

    // Projects
    if (data.projects && data.projects.length > 0) {
        content += 'PROJECTS\n';
        content += '-------------------------------------------\n';
        data.projects.forEach((proj: any) => {
            content += `\n${proj.title || 'Project'}\n`;
            if (proj.description) content += `${proj.description}\n`;
            if (proj.project_url) content += `URL: ${proj.project_url}\n`;
        });
        content += '\n';
    }

    // Certifications
    if (data.certifications && data.certifications.length > 0) {
        content += 'CERTIFICATIONS\n';
        content += '-------------------------------------------\n';
        data.certifications.forEach((cert: any) => {
            content += `\n${cert.title || 'Certification'}\n`;
            content += `${cert.issuer || ''}\n`;
        });
    }

    // Download as text file
    const blob = new Blob([content], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${firstName}_${lastName}_Resume.txt`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
};

/**
 * Generate professional HTML resume template with print-friendly styling
 */
const generateResumeHtml = (data: ResumePdfData): string => {
    const firstName = data.profile?.first_name || '';
    const lastName = data.profile?.last_name || '';
    const preferredName = data.profile?.preferred_name || '';
    const displayName = preferredName || `${firstName} ${lastName}`.trim();

    return `
    <!DOCTYPE html>
    <html lang="en">
    <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>${displayName} - Resume</title>
        <style>
            * {
                margin: 0;
                padding: 0;
                box-sizing: border-box;
            }
            
            body {
                font-family: 'Segoe UI', 'Roboto', 'Arial', sans-serif;
                line-height: 1.6;
                color: #333;
                background: white;
                font-size: 11pt;
            }
            
            .container {
                max-width: 210mm;
                margin: 0 auto;
                padding: 20mm;
                background: white;
            }
            
            .header {
                text-align: center;
                margin-bottom: 15mm;
                border-bottom: 2px solid #059669;
                padding-bottom: 10mm;
            }
            
            .name {
                font-size: 24pt;
                font-weight: bold;
                color: #059669;
                margin-bottom: 5pt;
                letter-spacing: 0.5pt;
            }
            
            .tagline {
                font-size: 12pt;
                color: #555;
                margin-bottom: 3pt;
            }
            
            .location {
                font-size: 10pt;
                color: #777;
            }
            
            .section {
                margin-bottom: 12mm;
                page-break-inside: avoid;
            }
            
            .section-title {
                font-size: 12pt;
                font-weight: bold;
                color: #059669;
                border-bottom: 1px solid #059669;
                padding-bottom: 3pt;
                margin-bottom: 8pt;
                text-transform: uppercase;
                letter-spacing: 0.5pt;
            }
            
            .item {
                margin-bottom: 10pt;
                page-break-inside: avoid;
            }
            
            .item-title {
                font-weight: bold;
                font-size: 11pt;
                color: #000;
                margin-bottom: 2pt;
            }
            
            .item-subtitle {
                font-size: 10pt;
                color: #555;
                margin-bottom: 2pt;
            }
            
            .date-range {
                font-size: 10pt;
                color: #888;
                font-style: italic;
                margin-bottom: 3pt;
            }
            
            .item-description {
                font-size: 10pt;
                color: #555;
                margin-top: 3pt;
                line-height: 1.4;
            }
            
            .skills-list {
                font-size: 10pt;
                line-height: 1.5;
                color: #555;
            }
            
            .about-text {
                font-size: 10pt;
                line-height: 1.5;
                color: #555;
                text-align: justify;
            }
            
            @media print {
                body {
                    margin: 0;
                    padding: 0;
                    background: white;
                }
                
                .container {
                    max-width: 100%;
                    padding: 20mm;
                    margin: 0;
                }
                
                .section {
                    page-break-inside: avoid;
                }
                
                .item {
                    page-break-inside: avoid;
                }
                
                * {
                    color-adjust: exact !important;
                    -webkit-print-color-adjust: exact !important;
                    print-color-adjust: exact !important;
                }
            }
        </style>
    </head>
    <body>
        <div class="container">
            <!-- Header -->
            <div class="header">
                <div class="name">${displayName}</div>
                ${data.profile?.current_position && data.profile?.current_company ? `
                    <div class="tagline">${data.profile.current_position} at ${data.profile.current_company}</div>
                ` : ''}
                <div class="location">
                    ${[data.profile?.city, data.profile?.country].filter(Boolean).join(', ')}
                </div>
            </div>

            <!-- About Section -->
            ${data.profile?.about ? `
            <div class="section">
                <div class="section-title">About</div>
                <p class="about-text">${data.profile.about}</p>
            </div>
            ` : ''}

            <!-- Experience Section -->
            ${data.experiences && data.experiences.length > 0 ? `
            <div class="section">
                <div class="section-title">Experience</div>
                ${data.experiences.map((exp: any) => `
                    <div class="item">
                        <div class="item-title">${exp.job_role?.name || exp.title || 'Position'}</div>
                        <div class="item-subtitle">${exp.company || exp.company_name || ''}</div>
                        <div class="date-range">
                            ${exp.start_date || 'Start'} - ${exp.is_current ? 'Present' : exp.end_date || 'End'}
                        </div>
                        ${exp.description ? `<div class="item-description">${exp.description}</div>` : ''}
                    </div>
                `).join('')}
            </div>
            ` : ''}

            <!-- Education Section -->
            ${data.educations && data.educations.length > 0 ? `
            <div class="section">
                <div class="section-title">Education</div>
                ${data.educations.map((edu: any) => `
                    <div class="item">
                        <div class="item-title">${edu.degree?.name || 'Degree'}</div>
                        <div class="item-subtitle">${edu.school_name || ''}</div>
                        ${edu.field_of_study?.name ? `<div class="item-subtitle">Field of Study: ${edu.field_of_study.name}</div>` : ''}
                        <div class="date-range">${edu.start_date || 'Start'} - ${edu.end_date || 'End'}</div>
                    </div>
                `).join('')}
            </div>
            ` : ''}

            <!-- Skills Section -->
            ${data.skills && data.skills.length > 0 ? `
            <div class="section">
                <div class="section-title">Skills</div>
                <p class="skills-list">
                    ${data.skills.map((s: any) => s.skill?.name || s.name || '').filter((n: string) => n).join(', ')}
                </p>
            </div>
            ` : ''}

            <!-- Projects Section -->
            ${data.projects && data.projects.length > 0 ? `
            <div class="section">
                <div class="section-title">Projects</div>
                ${data.projects.map((proj: any) => `
                    <div class="item">
                        <div class="item-title">${proj.title || 'Project'}</div>
                        ${proj.description ? `<div class="item-description">${proj.description}</div>` : ''}
                        ${proj.project_url ? `<div class="item-subtitle">URL: ${proj.project_url}</div>` : ''}
                    </div>
                `).join('')}
            </div>
            ` : ''}

            <!-- Certifications Section -->
            ${data.certifications && data.certifications.length > 0 ? `
            <div class="section">
                <div class="section-title">Certifications</div>
                ${data.certifications.map((cert: any) => `
                    <div class="item">
                        <div class="item-title">${cert.title || 'Certification'}</div>
                        ${cert.issuer ? `<div class="item-subtitle">${cert.issuer}</div>` : ''}
                    </div>
                `).join('')}
            </div>
            ` : ''}
        </div>
    </body>
    </html>
    `;
};
