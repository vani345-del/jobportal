import React, { useEffect, useRef, useState } from 'react';
import type { CoverLetterTemplate } from '../../../../store/slices/cover-letters/templatesSlice';

interface TemplateCardProps {
    template: CoverLetterTemplate;
    isSelected?: boolean;
    onUse: (templateId: number) => void;
}

// Shared sample data used to preview templates
const sampleDataByType: Record<string, Record<string, string>> = {
    'formal': {
        '{{full_name}}': 'John Anderson',
        '{{email}}': 'john.anderson@email.com',
        '{{phone}}': '(555) 123-4567',
        '{{address}}': 'Boston, MA',
        '{{company_name}}': '[Company Name]',
        '{{hiring_manager}}': 'Hiring Manager',
        '{{job_title}}': 'Senior Software Engineer',
        '{{opening_paragraph}}': 'I am writing to express my interest in the Senior Software Engineer role at your organization. With over 8 years of experience in full-stack development, cloud architecture, and agile methodologies, I bring strong expertise in building scalable applications and leading technical teams.',
        '{{body_paragraph_1}}': 'Currently, as a Lead Software Engineer at TechCorp, I architect and develop enterprise applications serving 500+ users, mentor junior developers, and have successfully delivered multiple high-impact projects that improved system performance by 40% and reduced operational costs.',
        '{{body_paragraph_2}}': 'Previously, I worked as a Software Engineer where I implemented microservices architecture, optimized database queries, and collaborated with cross-functional teams to deliver features that increased user engagement and satisfaction.',
        '{{closing_paragraph}}': 'I hold a Bachelor of Science in Computer Science and multiple certifications including AWS Solutions Architect. I would welcome the opportunity to bring my technical expertise to your team. Thank you for your time and consideration.',
    },
    'modern': {
        '{{full_name}}': 'Sarah Mitchell',
        '{{email}}': 'sarah.mitchell@email.com',
        '{{phone}}': '(555) 987-6543',
        '{{address}}': 'San Francisco, CA',
        '{{company_name}}': '[Company Name]',
        '{{hiring_manager}}': '[Hiring Manager\'s Name]',
        '{{job_title}}': 'Product Manager',
        '{{opening_paragraph}}': 'With over 6 years of experience in product strategy, user research, and cross-functional leadership—backed by an MBA from Stanford University—I am excited to apply for the Product Manager role at [Company Name].',
        '{{body_paragraph_1}}': 'At InnovateTech (Product Manager, 2021–present), I lead product initiatives for 200K+ users, increased feature adoption by 45% through data-driven decisions, and successfully launched 3 major product releases that generated $5M in annual revenue.',
        '{{body_paragraph_2}}': 'Previously, as Associate Product Manager at StartupCo, I conducted user research, defined product roadmaps, and collaborated with engineering and design teams to deliver solutions that improved customer satisfaction scores by 30%.',
        '{{closing_paragraph}}': 'My certifications including Certified Scrum Product Owner and Google Analytics further equip me to drive product success at [Company Name]. Thank you for your consideration—I look forward to speaking with you soon.',
    },
    'creative': {
        '{{full_name}}': 'Michael Chen',
        '{{email}}': 'michael.chen@email.com',
        '{{phone}}': '(555) 456-7890',
        '{{address}}': 'Seattle, WA',
        '{{company_name}}': '[Company Name]',
        '{{hiring_manager}}': 'Hiring Manager',
        '{{job_title}}': 'UX Designer',
        '{{opening_paragraph}}': 'I am writing to express my strong interest in the UX Designer position at your organization. With over 5 years of hands-on experience in user-centered design, prototyping, and design systems, I create intuitive experiences that delight users.',
        '{{body_paragraph_1}}': 'In my current role as Senior UX Designer at DesignHub, I lead design projects for web and mobile applications, conduct user research and usability testing, and have redesigned key features that increased user engagement by 50% and reduced support tickets by 35%.',
        '{{body_paragraph_2}}': 'I have successfully collaborated with product managers and engineers to deliver pixel-perfect designs, established design systems that improved team efficiency, and mentored junior designers in best practices and modern design tools.',
        '{{closing_paragraph}}': 'I hold a Bachelor of Fine Arts in Interaction Design and certifications in UX Research. I would welcome the opportunity to discuss how my design expertise aligns with your team\'s goals. Thank you for your time.',
    }
};

const fillTemplateWithSampleData = (htmlCode: string, templateType: string, isMobile: boolean): string => {
    const sampleData = sampleDataByType[templateType] || sampleDataByType['formal'];
    let filledHtml = htmlCode;

    Object.entries(sampleData).forEach(([placeholder, value]) => {
        filledHtml = filledHtml.replace(new RegExp(placeholder, 'g'), value);
    });

    const fontSize = isMobile ? '14px' : '22px';
    const padding = isMobile ? '20px' : '36px';
    const previewStyles = `
        <style>
            * { box-sizing: border-box !important; max-width: 100% !important; }
            html, body {
                margin: 0 !important; padding: 0 !important;
                width: 100% !important; height: 100% !important;
                overflow: hidden !important; background: #fff !important;
            }
            body {
                padding: ${padding} !important;
                font-size: ${fontSize} !important;
                line-height: 1.7 !important;
                color: #000 !important;
                word-break: break-word !important;
                display: flex !important;
                flex-direction: column !important;
                justify-content: space-between !important;
            }
            div, section, article, main, header, footer {
                width: 100% !important; max-width: 100% !important;
            }
            .container, .wrapper, .letter-body, .letter-container,
            .content, .inner, .page, .document, .letter {
                width: 100% !important; max-width: 100% !important;
                padding-left: 0 !important; padding-right: 0 !important;
                margin-left: 0 !important; margin-right: 0 !important;
            }
            .header { margin-bottom: 28px !important; flex-shrink: 0 !important; }
            .content { flex: 1 !important; }
            p { margin-bottom: 18px !important; font-size: ${fontSize} !important; }
            .content p { margin-bottom: 18px !important; font-size: ${fontSize} !important; }
            .signature { margin-top: 28px !important; flex-shrink: 0 !important; }
            .date { margin: 20px 0 !important; font-size: ${fontSize} !important; }
            .recipient { margin-bottom: 20px !important; font-size: ${fontSize} !important; }
            h1 { margin-bottom: 12px !important; font-size: 32px !important; }
            h2 { margin-bottom: 12px !important; font-size: 28px !important; }
            .contact-info { font-size: 20px !important; }
        </style>
    `;

    if (filledHtml.includes('</head>')) {
        filledHtml = filledHtml.replace('</head>', previewStyles + '</head>');
    } else {
        filledHtml = previewStyles + filledHtml;
    }

    // Remove colored borders/backgrounds for a clean black-and-white preview
    filledHtml = filledHtml.replace(/border:.*?(blue|red|#0000ff|#ff0000|#10B981|#059669)/gi, 'border: none');
    filledHtml = filledHtml.replace(/background:.*?(blue|red|#0000ff|#ff0000|#10B981|#059669)/gi, 'background: none');
    filledHtml = filledHtml.replace(/color:.*?(blue|red|#0000ff|#ff0000|#10B981|#059669)/gi, 'color: #333');

    return filledHtml;
};

export const TemplateCard: React.FC<TemplateCardProps> = ({ template, isSelected = false, onUse }) => {
    const [isMobile, setIsMobile] = useState(window.innerWidth < 768);
    const previewContainerRef = useRef<HTMLDivElement | null>(null);
    const [previewScale, setPreviewScale] = useState(0.3);

    useEffect(() => {
        const handleResize = () => setIsMobile(window.innerWidth < 768);
        window.addEventListener('resize', handleResize);
        return () => window.removeEventListener('resize', handleResize);
    }, []);

    useEffect(() => {
        const el = previewContainerRef.current;
        if (!el) return;

        const baseWidth = 793;
        const resize = () => {
            const availableWidth = el.clientWidth - 20;
            const scale = availableWidth / baseWidth;
            if (Number.isFinite(scale) && scale > 0) {
                setPreviewScale(scale);
            }
        };

        resize();
        const observer = new ResizeObserver(resize);
        observer.observe(el);

        return () => observer.disconnect();
    }, []);

    return (
        <div style={{ display: 'flex', flexDirection: 'column' }}>
            {/* Card — same flat style as dashboard */}
            <div style={{
                aspectRatio: '3 / 4',
                background: '#fff',
                overflow: 'hidden',
                position: 'relative',
                boxShadow: isSelected
                    ? '0 0 0 3px #10B981, 0 1px 4px rgba(0,0,0,0.06)'
                    : '0 1px 4px rgba(0,0,0,0.06)',
                borderRadius: '12px',
                transition: 'box-shadow 0.2s',
                cursor: 'pointer',
            }} onClick={() => onUse(template.id)}>

                {template.preview_image_url ? (
                    <img
                        src={template.preview_image_url}
                        alt={template.name}
                        style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                    />
                ) : (
                    <>
                        <div
                            ref={previewContainerRef}
                            style={{
                                position: 'absolute',
                                top: '10px',
                                left: '10px',
                                right: '14px',
                                bottom: '64px',
                                overflow: 'hidden',
                                borderRadius: '8px',
                                border: '1px solid #EEF2F7',
                                background: '#fff',
                            }}
                        >
                            <iframe
                                srcDoc={fillTemplateWithSampleData(template.html_code, template.template_type, isMobile)}
                                title={template.name}
                                sandbox="allow-same-origin allow-scripts"
                                style={{
                                    position: 'absolute',
                                    top: 0,
                                    left: 0,
                                    width: '793px',
                                    height: '1122px',
                                    border: 'none',
                                    pointerEvents: 'none',
                                    background: 'white',
                                    transform: `scale(${previewScale})`,
                                    transformOrigin: 'top left',
                                    overflow: 'hidden',
                                }}
                            />
                        </div>
                        <div style={{ position: 'absolute', inset: 0, background: 'transparent' }} />
                    </>
                )}

                {/* Use Template button — inside the card, at the bottom */}
                <div style={{
                    position: 'absolute',
                    bottom: '20px',
                    left: '50%',
                    transform: 'translateX(-50%)',
                    width: 'calc(100% - 40px)',
                    maxWidth: '180px',
                    zIndex: 5,
                }}>
                    <button
                        onClick={(e) => { e.stopPropagation(); onUse(template.id); }}
                        style={{
                            width: '100%',
                            padding: '10px 0',
                            background: '#059669',
                            color: 'white',
                            border: 'none',
                            borderRadius: '24px',
                            fontSize: '13px',
                            fontWeight: 700,
                            cursor: 'pointer',
                            boxShadow: '0 4px 12px rgba(5,150,105,0.3)',
                            transition: 'all 0.2s',
                        }}
                    >
                        Use Template
                    </button>
                </div>
            </div>
        </div>
    );
};
