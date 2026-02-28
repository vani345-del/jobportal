import React, { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@clerk/clerk-react';
import DashboardNavbar from '../../../components/layout/DashboardNavbar';
import { TemplateCard } from './components/TemplateCard';
import {
    fetchTemplates,
    selectTemplates,
    selectTemplatesStatus,
    selectTemplatesError,
} from '../../../store/slices/cover-letters/templatesSlice';
import {
    selectTemplate,
    selectSelectedTemplateId,
} from '../../../store/slices/cover-letters/wizardSlice';
import type { AppDispatch } from '../../../store';

export const TemplateSelection: React.FC = () => {
    const dispatch = useDispatch<AppDispatch>();
    const navigate = useNavigate();
    const { getToken } = useAuth();

    const templates = useSelector(selectTemplates);
    const status = useSelector(selectTemplatesStatus);
    const error = useSelector(selectTemplatesError);
    const selectedTemplateId = useSelector(selectSelectedTemplateId);

    // Helper function to replace template placeholders with sample data
    const fillTemplateWithSampleData = (htmlCode: string, templateType: string) => {
        // Different sample data for each template type
        const sampleDataByType: Record<string, Record<string, string>> = {
            'formal': {
                '{{full_name}}': 'Saicharan Vankadari',
                '{{email}}': 'abc@gmail.com',
                '{{phone}}': 'xxx-xxx-xxxx',
                '{{address}}': '[Your City, State, ZIP Code]',
                '{{company_name}}': '[Company Name]',
                '{{hiring_manager}}': 'Hiring Manager',
                '{{job_title}}': 'Senior Systems Administrator',
                '{{opening_paragraph}}': 'With over 8 years of experience in enterprise IT infrastructure, cloud operations, and endpoint management—backed by a perfect 4.0 GPA in my MS in Information Technology from the University of Cincinnati—I am excited to apply for the Senior Systems Administrator role at [Company Name]. My track record includes leading infrastructure projects, reducing downtime by up to 25%, and achieving 95%+ user satisfaction while managing large-scale Windows, Azure Entra ID, Intune, and virtualization environments.',
                '{{body_paragraph_1}}': 'At Pascua Yaqui Tribe (Senior System Administrator, 10/2024–present), I deliver Level 2/3 support to 300+ users, resolve 1,200+ tickets annually via SCCM and ServiceNow (improving SLA times by 35%), and have deployed over 400 devices using MDT/SCCM and Intune. I also administer Azure Entra ID for secure identity management and coordinate cross-departmental moves and vendor collaborations to maintain critical system uptime.',
                '{{body_paragraph_2}}': 'Previously, as Cloud Operations Engineer at the University of Cincinnati, I enforced Azure Security Center policies (boosting security posture by 25%), mentored juniors (improving team performance by 15%), and maintained 90% first-call resolution for complex Windows Server, Active Directory, Group Policy, and Exchange issues. Earlier roles at ITalent Digital and Cloud4C involved maintaining 60+ servers, automating provisioning with PowerShell, setting up Zabbix monitoring (reducing outage impact by 25%), and supporting 2,000+ users with O365/Azure AD.',
                '{{closing_paragraph}}': 'Certifications including Microsoft Azure Administrator Associate, Windows Server Hybrid Administrator Associate, VMware Certified Technical Associate, and ITIL Foundation further equip me to drive efficiency, compliance, and innovation at [Company Name]. I am particularly drawn to [specific company aspect, e.g., your focus on cloud transformation / hybrid environments / user-centric IT support], and I am eager to contribute my expertise to your team. I would welcome the opportunity to discuss how my background aligns with your needs. Thank you for your consideration—I look forward to the possibility of speaking with you soon.'
            },
            'modern': {
                '{{full_name}}': 'Saicharan Vankadari',
                '{{email}}': 'abc@gmail.com',
                '{{phone}}': 'xxx-xxx-xxxx',
                '{{address}}': '',
                '{{company_name}}': '',
                '{{hiring_manager}}': 'Hiring Manager',
                '{{job_title}}': 'Senior Systems Administrator or Cloud Infrastructure Engineer',
                '{{opening_paragraph}}': 'I am writing to express my strong interest in a Senior Systems Administrator or Cloud Infrastructure Engineer position at your organization. With over 6 years of hands-on experience in enterprise infrastructure design, VMware vSphere management, cloud operations, and scripting automation, I am confident in my ability to deliver measurable results and drive operational excellence for your team.',
                '{{body_paragraph_1}}': 'In my current role as Senior System Administrator at Pascua Yaqui Tribe, I manage 90 Windows Servers and 35 VMware vSphere/ESXi hosts, maintaining 99.9% uptime for over 1,700 users. I have successfully overseen 180+ virtual machines, optimized data center performance by 28%, and managed 450TB of backup data using Veeam and Commvault with a 99.5% recovery success rate. My PowerShell automation initiatives have reduced manual effort by 40 hours per week, and I have maintained a 94% same-day ticket resolution rate across 550 annual end-user requests.',
                '{{body_paragraph_2}}': 'Across my career, I have built deep expertise in Microsoft Azure, Active Directory, Intune, Entra ID, and hybrid cloud environments, complemented by strong skills in Terraform, Ansible, Python, and PowerShell. I hold several industry certifications including Microsoft Certified: Azure Administrator Associate, VMware Certified Technical Associate – Data Center Virtualization, and Nutanix Certified Associate, reflecting my commitment to staying current with evolving technologies.',
                '{{closing_paragraph}}': 'I am particularly proud of my ability to bridge technical execution with organizational impact — whether through designing disaster recovery frameworks, mentoring junior administrators, or creating comprehensive SOPs that improve team efficiency. My 4.0 GPA in my Master of Science in Information Technology from the University of Cincinnati further demonstrates my dedication to technical mastery. I would welcome the opportunity to discuss how my background aligns with your team\'s goals. Thank you for your time and consideration — I look forward to speaking with you.'
            },
            'creative': {
                '{{full_name}}': 'Saicharan Vankadari',
                '{{email}}': 'abc@gmail.com',
                '{{phone}}': 'xxx-xxx-xxxx',
                '{{address}}': 'Cincinnati, OH',
                '{{company_name}}': '[Company Name]',
                '{{hiring_manager}}': 'Hiring Manager',
                '{{job_title}}': 'Systems Administrator / Infrastructure',
                '{{opening_paragraph}}': 'I am writing to express my interest in the Systems Administrator / Infrastructure role at your organization. With over 8 years of experience supporting enterprise IT environments, cloud infrastructure, and Windows-based systems, I bring strong expertise in Active Directory, Windows Server administration, Microsoft 365, Azure, virtualization, and enterprise endpoint management.',
                '{{body_paragraph_1}}': 'Currently, as a Senior System Administrator at Pascua Yaqui Tribe, I support 300+ end users and manage Windows Server environments, Azure Entra ID, Intune, SCCM, and enterprise virtualization platforms. I have led infrastructure projects, improved SLA resolution times by 35%, and successfully deployed and managed hundreds of endpoints using standardized imaging and automation. My experience also includes identity lifecycle management, Group Policy administration, DNS/DHCP troubleshooting, backup and disaster recovery planning, and maintaining high system availability in fast-paced environments.',
                '{{body_paragraph_2}}': 'Previously, at the University of Cincinnati, I worked as a Cloud Operations Engineer where I strengthened Azure security posture, implemented compliance configurations, and resolved complex Windows Server, Active Directory, Exchange, and networking issues. I also have hands-on experience managing enterprise Office 365 environments, RBAC cleanup initiatives, virtualization (VMware/Hyper-V/Nutanix), and PowerShell automation for provisioning and system maintenance.',
                '{{closing_paragraph}}': 'I hold a Master of Science in Information Technology (GPA 4.0) and multiple certifications including Microsoft Azure Administrator Associate and Windows Server Hybrid Administrator Associate. My background combines strong technical troubleshooting skills, structured documentation practices, and a customer-focused approach to IT operations. I would welcome the opportunity to bring my infrastructure expertise, cloud experience, and proactive problem-solving skills to your team. Thank you for your time and consideration. I look forward to the opportunity to discuss how I can contribute to your organization.'
            }
        };

        const sampleData = sampleDataByType[templateType] || sampleDataByType['formal'];

        let filledHtml = htmlCode;
        Object.entries(sampleData).forEach(([placeholder, value]) => {
            filledHtml = filledHtml.replace(new RegExp(placeholder.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g'), value);
        });

        // Inject preview styles — same approach as AIGeneratedCoverLetter
        const fontSize = '22px';
        const padding = '36px';
        const previewStyles = `
            <style>
                * {
                    box-sizing: border-box !important;
                    max-width: 100% !important;
                }
                html, body {
                    margin: 0 !important;
                    padding: 0 !important;
                    width: 100% !important;
                    height: 100% !important;
                    overflow: hidden !important;
                    background: #fff !important;
                }
                body {
                    padding: ${fontSize === '22px' ? padding : '36px'} !important;
                    font-size: ${fontSize} !important;
                    line-height: 1.7 !important;
                    color: #000 !important;
                    word-break: break-word !important;
                    display: flex !important;
                    flex-direction: column !important;
                    justify-content: space-between !important;
                }
                /* Force ALL containers to use full width */
                div, section, article, main, header, footer {
                    width: 100% !important;
                    max-width: 100% !important;
                }
                .container, .wrapper, .letter-body, .letter-container,
                .content, .inner, .page, .document, .letter {
                    width: 100% !important;
                    max-width: 100% !important;
                    padding-left: 0 !important;
                    padding-right: 0 !important;
                    margin-left: 0 !important;
                    margin-right: 0 !important;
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

        return filledHtml;
    };

    useEffect(() => {
        const loadTemplates = async () => {
            const token = await getToken();
            if (token) {
                dispatch(fetchTemplates(token));
            }
        };
        loadTemplates();
    }, [dispatch, getToken]);

    const handleTemplateSelect = (templateId: number) => {
        dispatch(selectTemplate(templateId));
        navigate('/cover-letters/resumes');
    };

    return (
        <div className="min-h-screen bg-[#F3F1E4] font-[Inter,sans-serif]">
            <DashboardNavbar />
            <main className="max-w-[1440px] xl:max-w-[1600px] 2xl:max-w-[1920px] mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-12">
                {/* Wizard Progress Indicator */}
                <div className="mb-8 flex items-center justify-center">
                    <div className="flex items-center gap-4">
                        {/* Step 1 - Choose Template (Active) */}
                        <div className="flex flex-col items-center">
                            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[#10B981] shadow-lg overflow-hidden">
                                <img
                                    src="https://res.cloudinary.com/dinjlr7se/image/upload/v1772104513/Adobe_Express_-_file_14_1_oxu4b3.png"
                                    alt="Choose Template"
                                    className="h-10 w-10 object-contain"
                                />
                            </div>
                            <span className="mt-2 text-sm font-semibold text-[#10B981]">Choose Template</span>
                        </div>

                        {/* Connector Line */}
                        <div className="h-0.5 w-24 bg-gray-300"></div>

                        {/* Step 2 - Resume Selection (Inactive) */}
                        <div className="flex flex-col items-center">
                            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-gray-200 overflow-hidden">
                                <img
                                    src="https://res.cloudinary.com/dinjlr7se/image/upload/v1772104479/Adobe_Express_-_file_17_1_bljfev.png"
                                    alt="Resume Selection"
                                    className="h-10 w-10 object-contain opacity-50"
                                />
                            </div>
                            <span className="mt-2 text-sm font-medium text-gray-400">Resume Selection</span>
                        </div>

                        {/* Connector Line */}
                        <div className="h-0.5 w-24 bg-gray-300"></div>

                        {/* Step 3 - Job Description (Inactive) */}
                        <div className="flex flex-col items-center">
                            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-gray-200 overflow-hidden">
                                <img
                                    src="https://res.cloudinary.com/dinjlr7se/image/upload/v1772104479/Adobe_Express_-_file_18_1_d50nxl.png"
                                    alt="Job Description"
                                    className="h-10 w-10 object-contain opacity-50"
                                />
                            </div>
                            <span className="mt-2 text-sm font-medium text-gray-400">Job Description</span>
                        </div>
                    </div>
                </div>

                {/* Header */}
                <div className="mb-8 text-center">
                    <h1 className="mb-2 text-5xl font-bold text-gray-900">
                        Kickstart Your Cover Letter
                    </h1>
                    <p className="text-lg text-gray-600">
                        Start with a template and whip up a cover letter that opens doors.
                    </p>
                </div>

                {/* Loading State */}
                {status === 'loading' && (
                    <div className="flex items-center justify-center py-12">
                        <div className="h-12 w-12 animate-spin rounded-full border-4 border-[#10B981] border-t-transparent"></div>
                    </div>
                )}

                {/* Error State */}
                {status === 'failed' && error && (
                    <div className="rounded-lg bg-red-50 p-4 text-center">
                        <p className="text-red-800">{error}</p>
                    </div>
                )}

                {/* Templates Grid */}
                {status === 'succeeded' && (
                    <>
                        <div style={{
                            display: 'grid',
                            gridTemplateColumns: 'repeat(3, 1fr)',
                            gap: '24px',
                            marginBottom: '32px',
                        }} className="templates-sel-grid">
                            {templates.map((template) => (
                                <TemplateCard
                                    key={template.id}
                                    template={template}
                                    isSelected={template.id === selectedTemplateId}
                                    onUse={handleTemplateSelect}
                                />
                            ))}
                        </div>

                        {/* Navigation Buttons */}
                        <div className="flex justify-center gap-4">
                            <button
                                onClick={() => navigate('/cover-letters')}
                                className="rounded-xl border-2 border-gray-300 bg-white px-8 py-3 text-sm font-semibold text-gray-700 transition-colors hover:bg-gray-50"
                            >
                                Back to cover letter
                            </button>
                            <button
                                onClick={() => selectedTemplateId && navigate('/cover-letters/resumes')}
                                disabled={!selectedTemplateId}
                                className={`rounded-xl px-8 py-3 text-sm font-semibold text-white transition-colors ${selectedTemplateId
                                    ? 'bg-[#10B981] hover:bg-[#059669]'
                                    : 'cursor-not-allowed bg-gray-300'
                                    }`}
                            >
                                Next
                            </button>
                        </div>
                    </>
                )}

                {/* Empty State */}
                {
                    status === 'succeeded' && templates.length === 0 && (
                        <div className="rounded-lg bg-gray-100 p-12 text-center">
                            <p className="text-gray-600">No templates available</p>
                        </div>
                    )
                }
            </main >

            {/* Responsive styles */}
            <style>{`
                /* Mobile first */
                .templates-sel-grid {
                    grid-template-columns: 1fr !important;
                }

                /* Tablet */
                @media (min-width: 641px) and (max-width: 1023px) {
                    .templates-sel-grid {
                        grid-template-columns: repeat(2, 1fr) !important;
                    }
                }

                /* Desktop */
                @media (min-width: 1024px) {
                    .templates-sel-grid {
                        grid-template-columns: repeat(3, 1fr) !important;
                    }
                }
            `}</style>
        </div >
    );
};
