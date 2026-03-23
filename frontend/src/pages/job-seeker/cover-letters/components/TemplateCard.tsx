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
        '{{full_name}}': 'Saicharan Vankadari',
        '{{email}}': 'abc@gmail.com',
        '{{phone}}': 'xxx-xx-xxxx',
        '{{address}}': 'Cincinnati, OH',
        '{{company_name}}': '[Company Name]',
        '{{hiring_manager}}': 'Hiring Manager',
        '{{job_title}}': 'Systems Administrator / Infrastructure',
        '{{opening_paragraph}}': 'I am writing to express my interest in the Systems Administrator / Infrastructure role at your organization. With over 8 years of experience supporting enterprise IT environments, cloud infrastructure, and Windows-based systems, I bring strong expertise in Active Directory, Windows Server administration, Microsoft 365, Azure, virtualization, and enterprise endpoint management.',
        '{{body_paragraph_1}}': 'Currently, as a Senior System Administrator at Pascua Yaqui Tribe, I support 300+ end users and manage Windows Server environments, Azure Entra ID, Intune, SCCM, and enterprise virtualization platforms. I have led infrastructure projects, improved SLA resolution times by 35%, and successfully deployed and managed hundreds of endpoints using standardized imaging and automation.',
        '{{body_paragraph_2}}': 'Previously, at the University of Cincinnati, I worked as a Cloud Operations Engineer where I strengthened Azure security posture, implemented compliance configurations, and resolved complex Windows Server, Active Directory, Exchange, and networking issues. I also have hands-on experience managing enterprise Office 365 environments and virtualization (VMware/Hyper-V).',
        '{{closing_paragraph}}': 'I hold a Master of Science in Information Technology (GPA 4.0) and multiple certifications including Microsoft Azure Administrator Associate. I would welcome the opportunity to bring my infrastructure expertise to your team. Thank you for your time and consideration.',
    },
    'modern': {
        '{{full_name}}': 'Saicharan Vankadari',
        '{{email}}': 'abc@gmail.com',
        '{{phone}}': 'xxx-xx-xxxx',
        '{{address}}': '[Your City, State, ZIP Code]',
        '{{company_name}}': '[Company Name]',
        '{{hiring_manager}}': '[Hiring Manager\'s Name]',
        '{{job_title}}': 'Senior Systems Administrator',
        '{{opening_paragraph}}': 'With over 8 years of experience in enterprise IT infrastructure, cloud operations, and endpoint management—backed by a perfect 4.0 GPA in my MS in Information Technology from the University of Cincinnati—I am excited to apply for the Senior Systems Administrator role at [Company Name].',
        '{{body_paragraph_1}}': 'At Pascua Yaqui Tribe (Senior System Administrator, 10/2024–present), I deliver Level 2/3 support to 300+ users, resolve 1,200+ tickets annually via SCCM and ServiceNow (improving SLA times by 35%), and have deployed over 400 devices using MDT/SCCM and Intune.',
        '{{body_paragraph_2}}': 'Previously, as Cloud Operations Engineer at the University of Cincinnati, I enforced Azure Security Center policies (boosting security posture by 25%), mentored juniors, and maintained 90% first-call resolution for complex Windows Server and Active Directory issues.',
        '{{closing_paragraph}}': 'Certifications including Microsoft Azure Administrator Associate and VMware Certified Technical Associate further equip me to drive efficiency at [Company Name]. Thank you for your consideration—I look forward to speaking with you soon.',
    },
    'creative': {
        '{{full_name}}': 'Saicharan Vankadari',
        '{{email}}': 'abc@gmail.com',
        '{{phone}}': 'xxx-xx-xxxx',
        '{{address}}': 'Cincinnati, OH',
        '{{company_name}}': '[Company Name]',
        '{{hiring_manager}}': 'Hiring Manager',
        '{{job_title}}': 'Cloud Infrastructure Engineer',
        '{{opening_paragraph}}': 'I am writing to express my strong interest in a Senior Systems Administrator or Cloud Infrastructure Engineer position at your organization. With over 6 years of hands-on experience in enterprise infrastructure design, VMware vSphere management, cloud operations, and scripting automation.',
        '{{body_paragraph_1}}': 'In my current role as Senior System Administrator at Pascua Yaqui Tribe, I manage 90 Windows Servers and 35 VMware vSphere/ESXi hosts, maintaining 99.9% uptime for over 1,700 users. My PowerShell automation initiatives have reduced manual effort by 40 hours per week.',
        '{{body_paragraph_2}}': 'I have successfully overseen 180+ virtual machines, optimized data center performance by 28%, and managed 450TB of backup data using Veeam and Commvault with a 99.5% recovery success rate across hybrid cloud environments.',
        '{{closing_paragraph}}': 'I hold a Master of Science in Information Technology (GPA 4.0) and several industry certifications. I would welcome the opportunity to discuss how my background aligns with your team\'s goals. Thank you for your time.',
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
                                sandbox="allow-same-origin"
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
