import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { useAuth } from '@clerk/clerk-react';
import { useToast } from '../../../context/ToastContext';
import type { RootState } from '../../../store';
import DashboardNavbar from '../../../components/layout/DashboardNavbar';
import { TemplateCard } from './components/TemplateCard';
import {
    fetchTemplates,
    selectTemplates,
    selectTemplatesStatus,
} from '../../../store/slices/cover-letters/templatesSlice';
import {
    fetchUserCoverLetters,
    selectCoverLetters,
    selectCoverLettersStatus,
    deleteCoverLetter,
} from '../../../store/slices/cover-letters/coverLettersSlice';
import type { AppDispatch } from '../../../store';
import { selectTemplate, selectSelectedTemplateId, resetWizard } from '../../../store/slices/cover-letters/wizardSlice';
import { coverLettersApi } from './api/coverLettersApi';

const sampleDataByType: Record<string, Record<string, string>> = {
    formal: {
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
    modern: {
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
        '{{opening_paragraph}}': 'With over 8 years of experience in enterprise IT infrastructure, cloud operations, and endpoint management, I am excited to apply for the Senior Systems Administrator role at Northstar Systems.',
        '{{body_paragraph_1}}': 'I deliver Level 2/3 support to 300+ users, resolve critical tickets with strong SLA outcomes, and deploy hundreds of managed endpoints with modern device management workflows.',
        '{{body_paragraph_2}}': 'I also partner across teams to improve security posture, streamline operations, and maintain high first-call resolution for complex infrastructure issues.',
        '{{closing_paragraph}}': 'Thank you for your consideration. I look forward to speaking with you about how I can contribute to your team.',
    },
    creative: {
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
        '{{opening_paragraph}}': 'I am excited to apply for the Cloud Infrastructure Engineer role and bring hands-on experience in cloud operations, automation, and enterprise reliability.',
        '{{body_paragraph_1}}': 'In my current role, I manage large-scale Windows and virtualization environments with high uptime and measurable operational improvements.',
        '{{body_paragraph_2}}': 'I have led automation and optimization initiatives that reduced manual effort while improving resilience and recovery readiness.',
        '{{closing_paragraph}}': 'I would welcome the opportunity to discuss how my background aligns with your team goals. Thank you for your time.',
    },
};

const fillTemplateWithCardPreviewContent = (htmlCode: string, templateType: string): string => {
    const sampleData = sampleDataByType[templateType] || sampleDataByType.formal;
    let filledHtml = htmlCode;

    Object.entries(sampleData).forEach(([placeholder, value]) => {
        filledHtml = filledHtml.replace(new RegExp(placeholder, 'g'), value);
    });

    const previewStyles = `
        <style>
            * { box-sizing: border-box !important; max-width: 100% !important; }
            html, body {
                margin: 0 !important; padding: 0 !important;
                width: 100% !important; min-height: 100% !important;
                overflow: auto !important; background: #fff !important;
            }
            body {
                padding: 20px !important;
                font-size: 15px !important;
                line-height: 1.6 !important;
                color: #111827 !important;
                word-break: break-word !important;
            }
            p { margin-bottom: 14px !important; font-size: 15px !important; }
            h1 { margin-bottom: 10px !important; font-size: 24px !important; }
            h2 { margin-bottom: 10px !important; font-size: 20px !important; }
        </style>
    `;

    if (filledHtml.includes('</head>')) {
        filledHtml = filledHtml.replace('</head>', previewStyles + '</head>');
    } else {
        filledHtml = previewStyles + filledHtml;
    }

    return filledHtml;
};

export const AIGeneratedCoverLetter: React.FC = () => {
    const navigate = useNavigate();
    const dispatch = useDispatch<AppDispatch>();
    const { getToken } = useAuth();
    const { showToast } = useToast();
    const agentManaged = useSelector((state: RootState) => state.agentManaged);

    const templates = useSelector(selectTemplates);
    const templatesStatus = useSelector(selectTemplatesStatus);
    const coverLetters = useSelector(selectCoverLetters);
    const coverLettersStatus = useSelector(selectCoverLettersStatus);
    const selectedTemplateId = useSelector(selectSelectedTemplateId);
    const [defaultTemplateId, setDefaultTemplateId] = useState<number | null>(null);
    const [searchQuery, setSearchQuery] = useState('');
    const [statusFilter, setStatusFilter] = useState<'all' | 'draft' | 'completed'>('all');
    const [sortOrder, setSortOrder] = useState<'newest' | 'oldest' | 'name_asc' | 'name_desc'>('newest');
    const [showDefaultTemplateModal, setShowDefaultTemplateModal] = useState(false);
    const [localSelectedTemplateId, setLocalSelectedTemplateId] = useState<number | null>(null);
    const [isSavingDefault, setIsSavingDefault] = useState(false);



    useEffect(() => {
        const loadData = async () => {
            const token = await getToken();
            if (token) {
                dispatch(fetchTemplates(token));
                dispatch(fetchUserCoverLetters(token));
                try {
                    const response = await coverLettersApi.fetchDefaultTemplate(token);
                    setDefaultTemplateId(response.data.data.default_clt_id ?? null);
                } catch (error) {
                    console.warn('Failed to load default cover letter template id:', error);
                }
            }
        };
        loadData();
    }, [dispatch, getToken]);

    const defaultTemplateName = useMemo(() => {
        if (!defaultTemplateId) return null;
        return templates.find((template) => template.id === defaultTemplateId)?.name || null;
    }, [templates, defaultTemplateId]);

    useEffect(() => {
        if (templates.length === 0) return;

        const hasDefault = !!defaultTemplateId && templates.some((template) => template.id === defaultTemplateId);
        if (hasDefault) {
            setLocalSelectedTemplateId(defaultTemplateId);
            return;
        }

        setLocalSelectedTemplateId(templates[0].id);
    }, [templates, defaultTemplateId]);

    const selectedTemplateForDefaultModal = useMemo(() => {
        return templates.find((template) => template.id === localSelectedTemplateId) || null;
    }, [templates, localSelectedTemplateId]);

    const persistDefaultTemplate = async () => {
        if (!localSelectedTemplateId || isSavingDefault) return;

        setIsSavingDefault(true);
        try {
            const token = await getToken();
            if (!token) return;

            const response = await coverLettersApi.setDefaultTemplate(localSelectedTemplateId, token);
            const updatedDefaultTemplateId = response.data.data.default_clt_id ?? localSelectedTemplateId;
            setDefaultTemplateId(updatedDefaultTemplateId);
            setLocalSelectedTemplateId(updatedDefaultTemplateId);
            setShowDefaultTemplateModal(false);
        } catch (error) {
            console.error('Failed to set default cover letter template:', error);
        } finally {
            setIsSavingDefault(false);
        }
    };

    const filteredLetters = useMemo(() => {
        let list = [...coverLetters];

        if (statusFilter !== 'all') {
            list = list.filter((cl) => {
                const normalizedStatus = (cl.status || '').toLowerCase();
                const mappedStatus = normalizedStatus === 'completed' ? 'completed' : 'draft';
                return mappedStatus === statusFilter;
            });
        }

        if (searchQuery.trim()) {
            const q = searchQuery.toLowerCase();
            list = list.filter(cl =>
                (cl.job_title || '').toLowerCase().includes(q) ||
                (cl.company_name || '').toLowerCase().includes(q)
            );
        }
        switch (sortOrder) {
            case 'newest': list.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()); break;
            case 'oldest': list.sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime()); break;
            case 'name_asc': list.sort((a, b) => (a.job_title || '').localeCompare(b.job_title || '')); break;
            case 'name_desc': list.sort((a, b) => (b.job_title || '').localeCompare(a.job_title || '')); break;
        }
        return list;
    }, [coverLetters, statusFilter, searchQuery, sortOrder]);

    const formatDate = (dateString: string) => {
        const date = new Date(dateString);
        const now = new Date();
        const diffInSeconds = Math.floor((now.getTime() - date.getTime()) / 1000);

        if (diffInSeconds < 60) return 'Just now';

        const diffInMinutes = Math.floor(diffInSeconds / 60);
        if (diffInMinutes < 60) return `${diffInMinutes} minute${diffInMinutes > 1 ? 's' : ''} ago`;

        const diffInHours = Math.floor(diffInMinutes / 60);
        if (diffInHours < 24) return `${diffInHours} hour${diffInHours > 1 ? 's' : ''} ago`;

        const diffInDays = Math.floor(diffInHours / 24);
        if (diffInDays < 30) return `${diffInDays} day${diffInDays > 1 ? 's' : ''} ago`;

        const diffInMonths = Math.floor(diffInDays / 30);
        return `${diffInMonths} month${diffInMonths > 1 ? 's' : ''} ago`;
    };


    const avatarGradients = [
        'linear-gradient(135deg, #FF9966, #FF5E62)',
        'linear-gradient(135deg, #4F46E5, #7C3AED)',
        'linear-gradient(135deg, #F59E0B, #EF4444)',
    ];

    return (
        <div style={{ minHeight: '100vh', background: '#F3F1E4', fontFamily: 'var(--font-jakarta)' }}>
            <DashboardNavbar />

            <div style={{ maxWidth: '1440px', margin: '0 auto', padding: '24px 24px' }} className="landing-container">

                {/* ═══════════ HERO SECTION ═══════════ */}
                <div style={{
                    position: 'relative',
                    overflow: 'hidden',
                    border: '1px solid #097E5A',
                    borderRadius: '16px',
                    background: 'linear-gradient(180deg, #FFFFFF 0%, #C2FFEC 100%)',
                    padding: '32px 24px',
                    marginBottom: '48px',
                }}>
                    {/* Paper decoration — top left */}
                    <img
                        src="https://res.cloudinary.com/dinjlr7se/image/upload/v1772103828/Group_4_tuicfu.png"
                        alt=""
                        className="hero-paper"
                        style={{
                            position: 'absolute',
                            top: '0',
                            left: '0',
                            width: '80px',
                            opacity: 0.85,
                            pointerEvents: 'none',
                            zIndex: 1,
                        }}
                    />

                    {/* Star decoration */}
                    <img
                        src="https://res.cloudinary.com/dinjlr7se/image/upload/v1771600032/circle_1_ozdbj9.png"
                        alt=""
                        style={{
                            position: 'absolute',
                            top: '16px',
                            left: '90px',
                            width: '24px',
                            height: '24px',
                            opacity: 0.7,
                            pointerEvents: 'none',
                            zIndex: 2,
                        }}
                    />

                    <div style={{
                        display: 'grid',
                        gridTemplateColumns: '1fr',
                        gap: '24px',
                        alignItems: 'center',
                        position: 'relative',
                        zIndex: 3,
                    }} className="hero-grid">
                        {/* Left content */}
                        <div style={{ paddingLeft: '16px' }}>
                            <h1 style={{
                                fontSize: '32px',
                                fontWeight: 700,
                                fontFamily: 'var(--font-jakarta)',
                                color: '#111827',
                                lineHeight: 1.3,
                                marginBottom: '12px',
                                letterSpacing: '-0.5px',
                            }}>
                                AI <span style={{ color: '#059669', fontStyle: 'italic' }}>Cover Letter</span> Generator !
                            </h1>
                            <p style={{
                                fontSize: '14px',
                                color: '#6b7280',
                                lineHeight: 1.6,
                                marginBottom: '20px',
                                maxWidth: '420px',
                            }}>
                                Generate tailored, job-specific cover letters in seconds — personalized to match every role you apply for.
                            </p>
                            <button
                                onClick={() => {
                                    if (agentManaged?.isManagedByAgent) {
                                        showToast('Your assigned career agent is currently managing this feature on your behalf.', 'error');
                                        return;
                                    }
                                    navigate('/cover-letters/templates');
                                }}
                                style={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '8px',
                                    background: agentManaged?.isManagedByAgent ? '#e5e7eb' : '#059669',
                                    color: agentManaged?.isManagedByAgent ? '#9ca3af' : 'white',
                                    border: 'none',
                                    borderRadius: '10px',
                                    padding: '12px 28px',
                                    fontSize: '14px',
                                    fontWeight: 600,
                                    cursor: agentManaged?.isManagedByAgent ? 'not-allowed' : 'pointer',
                                    boxShadow: agentManaged?.isManagedByAgent ? 'none' : '0 4px 12px rgba(5,150,105,0.3)',
                                    opacity: agentManaged?.isManagedByAgent ? 0.5 : 1,
                                    transition: 'all 0.2s',
                                }}
                            >
                                <svg width="16" height="16" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
                                </svg>
                                {agentManaged?.isManagedByAgent ? 'Handled by Agent' : 'Generate Cover Letter'}
                            </button>
                        </div>

                        {/* Right: Mesh + Main illustration */}
                        <div className="hero-right" style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', position: 'relative', minHeight: '180px' }}>
                            {/* Mesh background — fills the entire right section */}
                            <img
                                src="https://res.cloudinary.com/dinjlr7se/image/upload/v1772103715/Group_3_iecrts.png"
                                alt=""
                                style={{
                                    position: 'absolute',
                                    top: 0,
                                    right: 0,
                                    width: '100%',
                                    height: '100%',
                                    objectFit: 'cover',
                                    opacity: 0.85,
                                    pointerEvents: 'none',
                                    zIndex: 0,
                                }}
                            />
                            {/* Main illustration on top — reduced size */}
                            <img
                                src="https://res.cloudinary.com/dinjlr7se/image/upload/w_400,q_auto:good,f_auto/v1772103715/Group_uksc83.png"
                                alt="Cover Letter Illustration"
                                style={{
                                    position: 'relative',
                                    zIndex: 2,
                                    width: '80px',
                                    filter: 'drop-shadow(0 4px 10px rgba(0,0,0,0.1))',
                                    pointerEvents: 'none',
                                }}
                            />
                        </div>
                    </div>
                </div>

                <section style={{ marginBottom: '40px' }}>
                    <div style={{
                        borderRadius: '16px',
                        border: '1px solid #BBF7D0',
                        background: '#ECFDF5',
                        padding: '20px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '16px',
                        flexWrap: 'wrap',
                    }}>
                        <div>
                            <h3 style={{ margin: 0, fontSize: '18px', fontWeight: 700, color: '#065F46' }}>Default Cover Letter Template</h3>
                            <p style={{ margin: '6px 0 0', color: '#047857', fontSize: '13px' }}>
                                {defaultTemplateName
                                    ? `Current default: ${defaultTemplateName}`
                                    : 'Set your default template for one-click cover letter generation.'}
                            </p>
                        </div>
                        <button
                            onClick={() => {
                                if (agentManaged?.isManagedByAgent) {
                                    showToast('Your assigned career agent is currently managing this feature on your behalf.', 'error');
                                    return;
                                }
                                setShowDefaultTemplateModal(true);
                            }}
                            disabled={agentManaged?.isManagedByAgent}
                            style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '8px',
                                background: agentManaged?.isManagedByAgent ? '#e5e7eb' : '#059669',
                                color: agentManaged?.isManagedByAgent ? '#9ca3af' : 'white',
                                border: 'none',
                                borderRadius: '10px',
                                padding: '10px 20px',
                                fontSize: '13px',
                                fontWeight: 700,
                                cursor: agentManaged?.isManagedByAgent ? 'not-allowed' : 'pointer',
                                boxShadow: agentManaged?.isManagedByAgent ? 'none' : '0 4px 10px rgba(5,150,105,0.25)',
                                opacity: agentManaged?.isManagedByAgent ? 0.5 : 1,
                            }}
                        >
                            {agentManaged?.isManagedByAgent ? 'Handled by Agent' : (defaultTemplateId ? 'Change Default Template' : 'Set Default Template')}
                        </button>
                    </div>
                </section>

                {/* ═══════════ COVER LETTER TEMPLATES ═══════════ */}
                <section style={{ marginBottom: '48px' }}>
                    {templatesStatus === 'loading' ? (
                        <div style={{ display: 'flex', justifyContent: 'center', padding: '48px 0' }}>
                            <div style={{
                                width: '40px', height: '40px', borderRadius: '50%',
                                border: '4px solid #d1fae5', borderTopColor: '#059669',
                                animation: 'spin 1s linear infinite',
                            }} />
                        </div>
                    ) : templatesStatus === 'succeeded' && templates.length > 0 ? (
                        <section style={{ marginBottom: '64px' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
                                <div>
                                    <h2 style={{ fontSize: '24px', fontWeight: 800, color: '#111827', margin: 0 }}>Choose a Template</h2>
                                    <p style={{ color: '#6B7280', fontSize: '14px', marginTop: '4px' }}>Select a professional layout for your cover letter</p>
                                </div>
                            </div>

                            <div className="templates-grid" style={{
                                display: 'grid',
                                gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))',
                                gap: '24px',
                            }}>
                                {templates.map((template, idx) => (
                                    <TemplateCard
                                        key={template.id}
                                        template={template}
                                        isSelected={selectedTemplateId === template.id}
                                        initialExpanded={idx === 0}
                                        disabled={agentManaged?.isManagedByAgent}
                                        onUse={(id) => {
                                            if (agentManaged?.isManagedByAgent) {
                                                showToast('Your assigned career agent is currently managing this feature on your behalf.', 'error');
                                                return;
                                            }
                                            dispatch(resetWizard());
                                            dispatch(selectTemplate(id));
                                            navigate('/cover-letters/resumes');
                                        }}
                                    />
                                ))}
                            </div>
                        </section>
                    ) : (
                        <div style={{
                            background: '#f9fafb', border: '2px dashed #d1d5db', borderRadius: '16px',
                            padding: '48px', textAlign: 'center',
                        }}>
                            <p style={{ color: '#6b7280' }}>No templates available</p>
                        </div>
                    )}
                </section>

                {/* ═══════════ MY COVER LETTERS ═══════════ */}
                <section style={{ paddingBottom: '48px' }}>
                    {/* Title row */}
                    <div style={{ marginBottom: '16px' }}>
                        <h2 style={{ fontSize: '22px', fontWeight: 700, color: '#111827', margin: 0 }}>My Cover Letters</h2>
                    </div>

                    {/* Search + Filter + Sort toolbar */}
                    <div className="cl-toolbar" style={{
                        display: 'flex',
                        flexWrap: 'wrap',
                        gap: '10px',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        marginBottom: '24px',
                    }}>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', alignItems: 'center' }}>
                            <svg width="14" height="14" fill="none" stroke="#9ca3af" viewBox="0 0 24 24" style={{ flexShrink: 0 }}>
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 4h18M7 12h10M10 20h4" />
                            </svg>

                            <div style={{ position: 'relative', flexShrink: 0 }}>
                                <select
                                    value={statusFilter}
                                    onChange={(e) => setStatusFilter(e.target.value as 'all' | 'draft' | 'completed')}
                                    style={{
                                        appearance: 'none',
                                        background: 'white',
                                        border: '1px solid #e5e7eb',
                                        borderRadius: '10px',
                                        fontSize: '13px',
                                        color: '#374151',
                                        padding: '8px 30px 8px 10px',
                                        minWidth: '140px',
                                        cursor: 'pointer',
                                    }}
                                >
                                    <option value="all">All Status</option>
                                    <option value="draft">Draft</option>
                                    <option value="completed">Completed</option>
                                </select>
                                <svg style={{ position: 'absolute', right: '9px', top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none' }} width="12" height="12" fill="none" stroke="#6b7280" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                                </svg>
                            </div>

                            {statusFilter !== 'all' && (
                                <button
                                    onClick={() => {
                                        setStatusFilter('all');
                                    }}
                                    style={{
                                        border: '1px solid #e5e7eb',
                                        background: '#fff',
                                        color: '#374151',
                                        borderRadius: '10px',
                                        fontSize: '12px',
                                        fontWeight: 600,
                                        padding: '8px 10px',
                                        cursor: 'pointer',
                                    }}
                                >
                                    Reset Status
                                </button>
                            )}
                        </div>

                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', alignItems: 'center' }}>
                            {/* Search — fixed compact width */}
                            <div style={{ position: 'relative', width: '220px', flexShrink: 0 }}>
                                <input
                                    type="text"
                                    placeholder="Search by role or company..."
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                    style={{
                                        width: '100%',
                                        boxSizing: 'border-box',
                                        padding: '8px 12px 8px 34px',
                                        border: '1px solid #e5e7eb',
                                        borderRadius: '10px',
                                        background: 'white',
                                        fontSize: '13px',
                                        outline: 'none',
                                    }}
                                />
                                <svg style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none' }} width="15" height="15" fill="none" stroke="#9ca3af" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                                </svg>
                            </div>

                            {/* Sort by order */}
                            <div style={{ position: 'relative', flexShrink: 0 }}>
                                <select
                                    value={sortOrder}
                                    onChange={(e) => setSortOrder(e.target.value as 'newest' | 'oldest' | 'name_asc' | 'name_desc')}
                                    style={{
                                        appearance: 'none',
                                        background: 'white',
                                        border: '1px solid #e5e7eb',
                                        borderRadius: '10px',
                                        fontSize: '13px',
                                        color: '#374151',
                                        padding: '8px 32px 8px 10px',
                                        minWidth: '160px',
                                        cursor: 'pointer',
                                    }}
                                >
                                    <option value="newest">Sort: Newest first</option>
                                    <option value="oldest">Sort: Oldest first</option>
                                    <option value="name_asc">Sort: Name A-Z</option>
                                    <option value="name_desc">Sort: Name Z-A</option>
                                </select>
                                <svg style={{ position: 'absolute', right: '10px', top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none' }} width="12" height="12" fill="none" stroke="#6b7280" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                                </svg>
                            </div>
                        </div>
                    </div>

                    {coverLettersStatus === 'loading' ? (
                        <div style={{ display: 'flex', justifyContent: 'center', padding: '80px 0' }}>
                            <div style={{
                                width: '40px', height: '40px', borderRadius: '50%',
                                border: '4px solid #d1fae5', borderTopColor: '#059669',
                                animation: 'spin 1s linear infinite',
                            }} />
                        </div>
                    ) : coverLetters.length > 0 ? (
                        <>
                            {filteredLetters.length === 0 ? (
                                <div style={{ background: 'white', borderRadius: '16px', border: '1px solid #f3f4f6', padding: '40px', textAlign: 'center' }}>
                                    <p style={{ color: '#6b7280', fontSize: '14px' }}>
                                        {searchQuery.trim() || statusFilter !== 'all'
                                            ? 'No cover letters match your current search/filter.'
                                            : 'No cover letters available.'}
                                    </p>
                                </div>
                            ) : (
                                <div className="cover-letters-grid" style={{
                                    display: 'grid',
                                    gridTemplateColumns: 'repeat(3, 1fr)',
                                    gap: '16px',
                                }}>
                                    {filteredLetters.slice(0, 8).map((letter, idx) => {
                                        const gradient = avatarGradients[idx % 3];

                                        return (
                                            <div key={letter.id} style={{
                                                background: 'white',
                                                borderRadius: '20px',
                                                padding: '16px',
                                                border: '1px solid #f3f4f6',
                                                display: 'flex',
                                                flexDirection: 'column',
                                                transition: 'box-shadow 0.2s',
                                                minWidth: 0,
                                            }}>
                                                {/* Header row */}
                                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px', marginBottom: '14px' }}>
                                                    <div style={{ display: 'flex', gap: '10px', minWidth: 0, flex: 1 }}>
                                                        <div style={{
                                                            width: '42px', height: '42px', borderRadius: '12px', flexShrink: 0,
                                                            display: 'flex', alignItems: 'center', justifyContent: 'center',
                                                            fontSize: '17px', fontWeight: 700, color: 'white',
                                                            background: gradient,
                                                        }}>
                                                            {letter.job_title.charAt(0).toUpperCase()}
                                                        </div>
                                                        <div style={{ minWidth: 0, flex: 1 }}>
                                                            <h3 style={{ fontSize: '14px', fontWeight: 700, color: '#111827', margin: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                                                {letter.job_title}
                                                            </h3>
                                                            <p style={{ fontSize: '12px', color: '#9ca3af', margin: '2px 0 0', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                                                {letter.company_name} • {formatDate(letter.created_at)}
                                                            </p>
                                                        </div>
                                                    </div>
                                                    {letter.template_name && (
                                                        <span style={{
                                                            fontSize: '9px', fontWeight: 800, textTransform: 'uppercase',
                                                            letterSpacing: '0.5px', padding: '3px 8px', borderRadius: '20px',
                                                            color: '#059669', background: '#ecfdf5', border: '1px solid #059669',
                                                            whiteSpace: 'nowrap', flexShrink: 0, alignSelf: 'flex-start',
                                                        }}>
                                                            {letter.template_name}
                                                        </span>
                                                    )}
                                                </div>

                                                {/* View Preview Container */}
                                                <div style={{
                                                    display: 'flex', justifyContent: 'center', alignItems: 'center',
                                                    minHeight: '120px',
                                                    border: '2px dashed #d1d5db',
                                                    borderRadius: '12px',
                                                    marginBottom: '16px',
                                                    background: '#FAF3F3',
                                                }}>
                                                    <button
                                                        onClick={() => navigate(`/cover-letters/editor/${letter.id}`)}
                                                        style={{
                                                            display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px',
                                                            background: 'transparent', border: 'none', cursor: 'pointer',
                                                            fontSize: '13px', color: '#6b7280', fontWeight: 500,
                                                        }}
                                                    >
                                                        <svg width="14" height="14" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" /></svg>
                                                        View Preview
                                                    </button>
                                                </div>

                                                {/* Edit now + Delete */}
                                                <div style={{ display: 'flex', gap: '8px', marginBottom: '10px' }}>
                                                    <button
                                                        onClick={() => navigate(`/cover-letters/editor/${letter.id}`)}
                                                        style={{
                                                            flex: 1, padding: '10px',
                                                            border: '1.5px solid #e5e7eb', borderRadius: '12px',
                                                            background: 'white', fontSize: '13px', fontWeight: 600,
                                                            color: '#374151', cursor: 'pointer',
                                                            display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px',
                                                            transition: 'background 0.15s',
                                                        }}
                                                    >
                                                        <svg width="14" height="14" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" /></svg>
                                                        Edit now
                                                    </button>
                                                    <button
                                                        onClick={async () => {
                                                            if (window.confirm('Are you sure you want to delete this cover letter?')) {
                                                                const token = await getToken();
                                                                if (token) dispatch(deleteCoverLetter({ id: letter.id, token }));
                                                            }
                                                        }}
                                                        style={{
                                                            width: '44px', height: '44px', padding: '0',
                                                            background: 'white', border: '1.5px solid #e5e7eb', borderRadius: '12px',
                                                            color: '#EF4444', cursor: 'pointer',
                                                            display: 'flex', alignItems: 'center', justifyContent: 'center',
                                                        }}
                                                        title="Delete cover letter"
                                                    >
                                                        <svg width="16" height="16" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                                                    </button>
                                                </div>

                                                {/* Download */}
                                                <button
                                                    onClick={() => navigate(`/cover-letters/success/${letter.id}`)}
                                                    style={{
                                                        width: '100%', padding: '10px',
                                                        background: '#059669', border: 'none', borderRadius: '12px',
                                                        fontSize: '13px', fontWeight: 600, color: 'white',
                                                        cursor: 'pointer',
                                                        display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px',
                                                        transition: 'background 0.15s',
                                                    }}
                                                >
                                                    Download
                                                    <svg width="14" height="14" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" /></svg>
                                                </button>
                                            </div>
                                        );
                                    })}
                                </div>
                            )}
                        </>
                    ) : (
                        <div style={{
                            background: 'white', borderRadius: '20px', border: '2px dashed #d1d5db',
                            padding: '48px', textAlign: 'center',
                        }}>
                            <svg style={{ width: '48px', height: '48px', margin: '0 auto 12px', color: '#d1d5db' }} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                            </svg>
                            <p style={{ color: '#6b7280', marginBottom: '16px' }}>No cover letters generated yet.</p>
                            <button
                                onClick={() => {
                                    if (agentManaged?.isManagedByAgent) {
                                        showToast('Your assigned career agent is currently managing this feature on your behalf.', 'error');
                                        return;
                                    }
                                    navigate('/cover-letters/templates');
                                }}
                                style={{
                                    background: agentManaged?.isManagedByAgent ? '#e5e7eb' : '#059669', color: agentManaged?.isManagedByAgent ? '#9ca3af' : 'white', border: 'none',
                                    borderRadius: '12px', padding: '12px 24px', fontSize: '14px',
                                    fontWeight: 600, cursor: agentManaged?.isManagedByAgent ? 'not-allowed' : 'pointer',
                                    opacity: agentManaged?.isManagedByAgent ? 0.5 : 1,
                                }}
                            >
                                {agentManaged?.isManagedByAgent ? 'Handled by Agent' : 'Create Your First Cover Letter'}
                            </button>
                        </div>
                    )}
                </section>
            </div>

            {showDefaultTemplateModal && (
                <div style={{
                    position: 'fixed',
                    inset: 0,
                    zIndex: 10050,
                    background: 'rgba(17, 24, 39, 0.35)',
                    backdropFilter: 'blur(10px)',
                    WebkitBackdropFilter: 'blur(10px)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    padding: '4px 8px',
                }}>
                    <div style={{
                        width: 'min(1600px, calc(100vw - 24px))',
                        height: 'min(96dvh, 940px)',
                        maxHeight: '96dvh',
                        overflow: 'hidden',
                        borderRadius: '16px',
                        background: 'white',
                        border: '1px solid #e5e7eb',
                        boxShadow: '0 25px 50px rgba(0,0,0,0.25)',
                        display: 'flex',
                        flexDirection: 'column',
                    }}>
                        <div style={{ borderBottom: '1px solid #e5e7eb', padding: '16px 24px', display: 'flex', justifyContent: 'space-between', gap: '12px' }}>
                            <div>
                                <h2 style={{ margin: 0, fontSize: '28px', fontWeight: 700, color: '#111827' }}>Set Default Cover Letter Template</h2>
                                <p style={{ margin: '4px 0 0', fontSize: '14px', color: '#6b7280' }}>Choose one template to become your default for one-click cover letter generation.</p>
                            </div>
                            <button onClick={() => setShowDefaultTemplateModal(false)} style={{ border: 'none', background: 'transparent', cursor: 'pointer', color: '#9ca3af', fontSize: '28px', lineHeight: 1 }}>
                                ×
                            </button>
                        </div>

                        <div style={{ padding: '12px 20px', display: 'flex', gap: '12px', flex: 1, minHeight: 0, overflow: 'hidden' }} className="default-modal-layout">
                            <div style={{ width: '400px', maxWidth: '100%', overflowY: 'auto', border: '1px solid #e5e7eb', borderRadius: '8px', background: 'white' }} className="default-modal-list">
                                {templates.map((template) => {
                                    const isSelected = template.id === localSelectedTemplateId;
                                    const isDefault = template.id === defaultTemplateId;
                                    return (
                                        <button
                                            key={template.id}
                                            onClick={() => setLocalSelectedTemplateId(template.id)}
                                            style={{
                                                width: '100%',
                                                textAlign: 'left',
                                                border: isSelected ? '2px solid #10B981' : '0',
                                                borderBottom: '1px solid #e5e7eb',
                                                borderRadius: isSelected ? '8px' : '0',
                                                background: isSelected ? 'rgba(16,185,129,0.08)' : 'white',
                                                padding: '14px 16px',
                                                cursor: 'pointer',
                                            }}
                                        >
                                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '6px', flexWrap: 'wrap' }}>
                                                <h3 style={{ margin: 0, fontSize: '18px', fontWeight: 700, color: isSelected ? '#10B981' : '#111827' }}>{template.name}</h3>
                                                <span style={{ fontSize: '10px', fontWeight: 700, padding: '2px 8px', borderRadius: '999px', background: '#D1FAE5', color: '#047857' }}>
                                                    {(template.template_type || 'STANDARD').toUpperCase()}
                                                </span>
                                                {isDefault && (
                                                    <span style={{ fontSize: '10px', fontWeight: 700, padding: '2px 8px', borderRadius: '999px', background: '#CCFBF1', color: '#0f766e' }}>
                                                        DEFAULT
                                                    </span>
                                                )}
                                            </div>
                                            <p style={{
                                                margin: 0,
                                                fontSize: '14px',
                                                color: isSelected ? '#047857' : '#6b7280',
                                                lineHeight: 1.4,
                                                display: '-webkit-box',
                                                WebkitLineClamp: 2,
                                                WebkitBoxOrient: 'vertical',
                                                overflow: 'hidden',
                                            }}>
                                                {template.description}
                                            </p>
                                        </button>
                                    );
                                })}
                            </div>

                            <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }} className="default-modal-preview">
                                {selectedTemplateForDefaultModal ? (
                                    <>
                                        <div style={{ flex: 1, minHeight: 0, position: 'relative', border: '1px solid #e5e7eb', borderRadius: '6px', overflow: 'hidden', background: 'white' }}>
                                            <iframe
                                                srcDoc={fillTemplateWithCardPreviewContent(selectedTemplateForDefaultModal.html_code, selectedTemplateForDefaultModal.template_type)}
                                                title="Default Cover Letter Preview"
                                                sandbox="allow-same-origin allow-scripts"
                                                style={{ width: '100%', height: '100%', border: 'none', background: 'white' }}
                                            />
                                        </div>
                                    </>
                                ) : null}
                            </div>
                        </div>

                        <div style={{ borderTop: '1px solid #f3f4f6', padding: '12px 24px', display: 'flex', justifyContent: 'center', gap: '12px' }}>
                            <button
                                onClick={() => setShowDefaultTemplateModal(false)}
                                style={{ border: '2px solid #d1d5db', background: 'white', color: '#374151', borderRadius: '12px', padding: '10px 24px', fontSize: '14px', fontWeight: 600, cursor: 'pointer' }}
                            >
                                Close
                            </button>
                            <button
                                onClick={persistDefaultTemplate}
                                disabled={!localSelectedTemplateId || isSavingDefault}
                                style={{
                                    border: '2px solid',
                                    borderColor: localSelectedTemplateId && localSelectedTemplateId !== defaultTemplateId && !isSavingDefault ? '#10B981' : '#d1d5db',
                                    background: localSelectedTemplateId && localSelectedTemplateId !== defaultTemplateId && !isSavingDefault ? 'white' : '#f3f4f6',
                                    color: localSelectedTemplateId && localSelectedTemplateId !== defaultTemplateId && !isSavingDefault ? '#047857' : '#9ca3af',
                                    borderRadius: '12px',
                                    padding: '10px 24px',
                                    fontSize: '14px',
                                    fontWeight: 700,
                                    cursor: localSelectedTemplateId && !isSavingDefault ? 'pointer' : 'not-allowed',
                                }}
                            >
                                {localSelectedTemplateId === defaultTemplateId ? 'Default Template' : (isSavingDefault ? 'Setting Default...' : 'Set as Default')}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* ═══════════ RESPONSIVE STYLES ═══════════ */}
            <style>{`
                @keyframes spin {
                    to { transform: rotate(360deg); }
                }
                .landing-container { padding-left: 16px !important; padding-right: 16px !important; }
                .hero-grid { grid-template-columns: 1fr !important; }
                .hero-right { display: none !important; }
                .hero-paper { width: 80px !important; }
                .templates-grid { grid-template-columns: 1fr !important; gap: 10px !important; }
                .cover-letters-grid { grid-template-columns: 1fr !important; }
                @media (max-width: 480px) {
                    .cl-toolbar { justify-content: stretch !important; }
                    .cl-toolbar > div { width: 100% !important; flex-shrink: 1 !important; }
                }
                @media (min-width: 641px) and (max-width: 1023px) {
                    .landing-container { padding-left: 32px !important; padding-right: 32px !important; }
                    .templates-grid { grid-template-columns: repeat(2, 1fr) !important; gap: 20px !important; }
                    .cover-letters-grid { grid-template-columns: repeat(2, 1fr) !important; }
                }
                @media (min-width: 768px) {
                    .hero-grid { grid-template-columns: 1fr 1fr !important; }
                    .hero-right { display: flex !important; }
                    .hero-paper { width: 140px !important; }
                    .templates-grid { grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)) !important; gap: 24px !important; }
                }
                @media (min-width: 1024px) {
                    .landing-container { padding-left: 40px !important; padding-right: 40px !important; }
                    .templates-grid { grid-template-columns: repeat(3, 1fr) !important; }
                    .cover-letters-grid { grid-template-columns: repeat(3, 1fr) !important; }
                }
                @media (min-width: 1280px) {
                    .landing-container { padding-left: 64px !important; padding-right: 64px !important; }
                }
                @media (max-width: 1023px) {
                    .default-modal-layout { flex-direction: column !important; }
                    .default-modal-list { width: 100% !important; max-height: 180px; }
                    .default-modal-preview { min-height: 0 !important; flex: 1 !important; }
                }
                @media (min-width: 1024px) {
                    .default-modal-preview { min-height: 0 !important; }
                }
                @media (max-width: 640px) {
                    .default-modal-layout { padding: 8px !important; gap: 8px !important; }
                    .default-modal-list { max-height: 150px !important; }
                }
            `}</style>
        </div>
    );
};
