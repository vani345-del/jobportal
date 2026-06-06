import React, { useEffect, useRef, useState } from 'react';
import type { CoverLetterTemplate } from '../../../../store/slices/cover-letters/templatesSlice';

interface TemplateCardProps {
    template: CoverLetterTemplate;
    isSelected?: boolean;
    onUse: (templateId: number) => void;
    initialExpanded?: boolean;
    disabled?: boolean;
}

// Shared sample data used to preview templates
const sampleDataByType: Record<string, Record<string, string>> = {
    'formal': {
        '{{full_name}}': 'John Carter',
        '{{email}}': 'john.carter.dev@gmail.com',
        '{{phone}}': '(555) 742-1906',
        '{{address}}': 'Austin, TX',
        '{{github}}': 'www.github.com/johncarterdev',
        '{{linkedin}}': 'www.linkedin.com/in/johncarterdev',
        '{{website}}': 'www.johncarter.dev',
        '{{company_name}}': 'Northstar Systems',
        '{{hiring_manager}}': 'Hiring Manager',
        '{{job_title}}': 'Systems Administrator / Infrastructure',
        '{{opening_paragraph}}': 'I am writing to express my interest in the Systems Administrator / Infrastructure role at your organization. With over 8 years of experience supporting enterprise IT environments, cloud infrastructure, and Windows-based systems, I bring strong expertise in Active Directory, Windows Server administration, Microsoft 365, Azure, virtualization, and enterprise endpoint management.',
        '{{body_paragraph_1}}': 'Currently, as a Senior System Administrator at Pascua Yaqui Tribe, I support 300+ end users and manage Windows Server environments, Azure Entra ID, Intune, SCCM, and enterprise virtualization platforms. I have led infrastructure projects, improved SLA resolution times by 35%, and successfully deployed and managed hundreds of endpoints using standardized imaging and automation.',
        '{{body_paragraph_2}}': 'Previously, at the University of Cincinnati, I worked as a Cloud Operations Engineer where I strengthened Azure security posture, implemented compliance configurations, and resolved complex Windows Server, Active Directory, Exchange, and networking issues. I also have hands-on experience managing enterprise Office 365 environments and virtualization (VMware/Hyper-V).',
        '{{closing_paragraph}}': 'I hold a Master of Science in Information Technology (GPA 4.0) and multiple certifications including Microsoft Azure Administrator Associate. I would welcome the opportunity to bring my infrastructure expertise to your team. Thank you for your time and consideration.',
    },
    'modern': {
        '{{full_name}}': 'John Carter',
        '{{email}}': 'john.carter.dev@gmail.com',
        '{{phone}}': '(555) 742-1906',
        '{{address}}': 'Austin, TX 78701',
        '{{github}}': 'www.github.com/johncarterdev',
        '{{linkedin}}': 'www.linkedin.com/in/johncarterdev',
        '{{website}}': 'www.johncarter.dev',
        '{{company_name}}': 'Northstar Systems',
        '{{hiring_manager}}': 'Emily Brooks',
        '{{job_title}}': 'Senior Systems Administrator',
        '{{opening_paragraph}}': 'With over 8 years of experience in enterprise IT infrastructure, cloud operations, and endpoint management—backed by a perfect 4.0 GPA in my MS in Information Technology from the University of Cincinnati—I am excited to apply for the Senior Systems Administrator role at [Company Name].',
        '{{body_paragraph_1}}': 'At Pascua Yaqui Tribe (Senior System Administrator, 10/2024–present), I deliver Level 2/3 support to 300+ users, resolve 1,200+ tickets annually via SCCM and ServiceNow (improving SLA times by 35%), and have deployed over 400 devices using MDT/SCCM and Intune.',
        '{{body_paragraph_2}}': 'Previously, as Cloud Operations Engineer at the University of Cincinnati, I enforced Azure Security Center policies (boosting security posture by 25%), mentored juniors, and maintained 90% first-call resolution for complex Windows Server and Active Directory issues.',
        '{{closing_paragraph}}': 'Certifications including Microsoft Azure Administrator Associate and VMware Certified Technical Associate further equip me to drive efficiency at [Company Name]. Thank you for your consideration—I look forward to speaking with you soon.',
    },
    'creative': {
        '{{full_name}}': 'John Carter',
        '{{email}}': 'john.carter.dev@gmail.com',
        '{{phone}}': '(555) 742-1906',
        '{{address}}': 'Austin, TX',
        '{{github}}': 'www.github.com/johncarterdev',
        '{{linkedin}}': 'www.linkedin.com/in/johncarterdev',
        '{{website}}': 'www.johncarter.dev',
        '{{company_name}}': 'Northstar Systems',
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

export const TemplateCard: React.FC<TemplateCardProps> = ({ template, isSelected = false, onUse, initialExpanded = false, disabled = false }) => {
    const [isMobile, setIsMobile] = useState(window.innerWidth < 768);
    const previewContainerRef = useRef<HTMLDivElement | null>(null);
    const [previewScale, setPreviewScale] = useState(0.3);
    const [mobileExpanded, setMobileExpanded] = useState(initialExpanded);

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
    }, [mobileExpanded]);

    const typeBadgeColor: Record<string, { bg: string; color: string; border: string }> = {
        formal: { bg: '#EFF6FF', color: '#1D4ED8', border: '#BFDBFE' },
        modern: { bg: '#F0FDF4', color: '#059669', border: '#BBF7D0' },
        creative: { bg: '#FFF7ED', color: '#C2410C', border: '#FED7AA' },
    };
    const badge = typeBadgeColor[template.template_type?.toLowerCase()] || typeBadgeColor['formal'];

    // ── MOBILE: accordion card ──
    if (isMobile) {
        return (
            <div style={{
                background: 'white', borderRadius: '16px',
                border: isSelected ? '2px solid #10B981' : '1px solid #e5e7eb',
                overflow: 'hidden', transition: 'border-color 0.2s',
            }}>
                {/* Header: name left, badge right */}
                <div style={{
                    display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                    padding: '14px 16px 8px', gap: '10px',
                }}>
                    <span style={{
                        fontSize: '15px', fontWeight: 700, color: '#111827',
                        overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', flex: 1,
                    }}>
                        {template.name}
                    </span>
                    <span style={{
                        fontSize: '10px', fontWeight: 700, textTransform: 'uppercase',
                        letterSpacing: '0.5px', padding: '3px 10px', borderRadius: '20px',
                        color: badge.color, background: badge.bg, border: `1px solid ${badge.border}`,
                        whiteSpace: 'nowrap', flexShrink: 0,
                    }}>
                        {template.template_type || 'Classic'}
                    </span>
                </div>

                {/* Preview toggle row: icon + text */}
                <div style={{ padding: '0 16px 14px' }}>
                    <button
                        onClick={() => setMobileExpanded(e => !e)}
                        style={{
                            display: 'flex', alignItems: 'center', gap: '6px',
                            background: 'transparent', border: 'none', cursor: 'pointer',
                            padding: 0,
                        }}
                    >
                        <svg width="16" height="16" fill="none" stroke="#059669" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                        </svg>
                        <span style={{ fontSize: '13px', fontWeight: 600, color: '#059669' }}>
                            {mobileExpanded ? 'Hide' : 'Preview'}
                        </span>
                    </button>
                </div>

                {/* Expandable preview */}
                {mobileExpanded && (
                    <div style={{ padding: '0 16px 16px' }}>
                        <div
                            ref={previewContainerRef}
                            style={{
                                width: '100%', height: '320px', overflow: 'hidden',
                                borderRadius: '10px', border: '1px solid #e5e7eb',
                                background: '#fff', position: 'relative', marginBottom: '12px',
                            }}
                        >
                            {template.preview_image_url ? (
                                <img src={template.preview_image_url} alt={template.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                            ) : (
                                <iframe
                                    srcDoc={fillTemplateWithSampleData(template.html_code, template.template_type, true)}
                                    title={template.name}
                                    sandbox="allow-scripts"
                                    style={{
                                        position: 'absolute', top: 0, left: 0,
                                        width: '793px', height: '1122px',
                                        border: 'none', pointerEvents: 'none', background: 'white',
                                        transform: `scale(${previewScale})`, transformOrigin: 'top left',
                                    }}
                                />
                            )}
                        </div>
                        <button
                            onClick={() => onUse(template.id)}
                            style={{
                                width: '100%', padding: '11px 0',
                                background: disabled ? '#e5e7eb' : '#059669', color: disabled ? '#9ca3af' : 'white', border: 'none',
                                borderRadius: '12px', fontSize: '14px', fontWeight: 700,
                                cursor: disabled ? 'not-allowed' : 'pointer', boxShadow: disabled ? 'none' : '0 4px 12px rgba(5,150,105,0.25)',
                                opacity: disabled ? 0.5 : 1,
                                transition: 'all 0.2s'
                            }}
                        >
                            {disabled ? 'Handled by Agent' : 'Use Template'}
                        </button>
                    </div>
                )}
            </div>
        );
    }

    // ── DESKTOP: original card ──
    return (
        <div style={{ display: 'flex', flexDirection: 'column' }}>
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
                                top: '10px', left: '10px', right: '14px', bottom: '64px',
                                overflow: 'hidden', borderRadius: '8px',
                                border: '1px solid #EEF2F7', background: '#fff',
                            }}
                        >
                            <iframe
                                srcDoc={fillTemplateWithSampleData(template.html_code, template.template_type, false)}
                                title={template.name}
                                sandbox="allow-same-origin allow-scripts"
                                style={{
                                    position: 'absolute', top: 0, left: 0,
                                    width: '793px', height: '1122px',
                                    border: 'none', pointerEvents: 'none', background: 'white',
                                    transform: `scale(${previewScale})`, transformOrigin: 'top left',
                                    overflow: 'hidden',
                                }}
                            />
                        </div>
                        <div style={{ position: 'absolute', inset: 0, background: 'transparent' }} />
                    </>
                )}

                <div style={{
                    position: 'absolute', bottom: '20px', left: '50%',
                    transform: 'translateX(-50%)', width: 'calc(100% - 40px)',
                    maxWidth: '180px', zIndex: 5,
                }}>
                    <button
                        onClick={(e) => { e.stopPropagation(); onUse(template.id); }}
                        style={{
                            width: '100%', padding: '10px 0',
                            background: disabled ? '#e5e7eb' : '#059669', color: disabled ? '#9ca3af' : 'white', border: 'none',
                            borderRadius: '24px', fontSize: '13px', fontWeight: 700,
                            cursor: disabled ? 'not-allowed' : 'pointer', boxShadow: disabled ? 'none' : '0 4px 12px rgba(5,150,105,0.3)',
                            opacity: disabled ? 0.5 : 1,
                            transition: 'all 0.2s',
                        }}
                    >
                        {disabled ? 'Handled by Agent' : 'Use Template'}
                    </button>
                </div>
            </div>
        </div>
    );
};
