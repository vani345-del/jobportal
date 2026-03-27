import React, { useEffect, useMemo, useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { useAuth } from '@clerk/clerk-react';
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

export const AIGeneratedCoverLetter: React.FC = () => {
    const navigate = useNavigate();
    const dispatch = useDispatch<AppDispatch>();
    const { getToken } = useAuth();

    const templates = useSelector(selectTemplates);
    const templatesStatus = useSelector(selectTemplatesStatus);
    const coverLetters = useSelector(selectCoverLetters);
    const coverLettersStatus = useSelector(selectCoverLettersStatus);
    const selectedTemplateId = useSelector(selectSelectedTemplateId);
    const [defaultTemplateId, setDefaultTemplateId] = useState<number | null>(null);
    const [searchQuery, setSearchQuery] = useState('');
    const [sortOrder, setSortOrder] = useState<'newest' | 'oldest' | 'name_asc' | 'name_desc'>('newest');
    const [sortOpen, setSortOpen] = useState(false);
    const sortRef = useRef<HTMLDivElement>(null);

    // Close sort dropdown on outside click
    useEffect(() => {
        const handler = (e: MouseEvent) => {
            if (sortRef.current && !sortRef.current.contains(e.target as Node)) {
                setSortOpen(false);
            }
        };
        document.addEventListener('mousedown', handler);
        return () => document.removeEventListener('mousedown', handler);
    }, []);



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

    const filteredLetters = useMemo(() => {
        let list = [...coverLetters];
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
    }, [coverLetters, searchQuery, sortOrder]);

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
        <div style={{ minHeight: '100vh', background: '#F3F1E4', fontFamily: 'Inter, sans-serif' }}>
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
                                fontFamily: 'Plu Jankta Sans, sans-serif',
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
                                onClick={() => navigate('/cover-letters/templates')}
                                style={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '8px',
                                    background: '#059669',
                                    color: 'white',
                                    border: 'none',
                                    borderRadius: '10px',
                                    padding: '12px 28px',
                                    fontSize: '14px',
                                    fontWeight: 600,
                                    cursor: 'pointer',
                                    boxShadow: '0 4px 12px rgba(5,150,105,0.3)',
                                    transition: 'all 0.2s',
                                }}
                            >
                                <svg width="16" height="16" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
                                </svg>
                                Generate Cover Letter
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
                            onClick={() => navigate('/cover-letters/templates?mode=default')}
                            style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '8px',
                                background: '#059669',
                                color: 'white',
                                border: 'none',
                                borderRadius: '10px',
                                padding: '10px 20px',
                                fontSize: '13px',
                                fontWeight: 700,
                                cursor: 'pointer',
                                boxShadow: '0 4px 10px rgba(5,150,105,0.25)',
                            }}
                        >
                            {defaultTemplateId ? 'Change Default Template' : 'Set Default Template'}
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
                                        onUse={(id) => {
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

                    {/* Search + Sort toolbar — right-aligned, compact */}
                    <div className="cl-toolbar" style={{
                        display: 'flex',
                        flexWrap: 'wrap',
                        gap: '10px',
                        alignItems: 'center',
                        justifyContent: 'flex-end',
                        marginBottom: '24px',
                    }}>
                        {/* Search — fixed compact width */}
                        <div style={{ position: 'relative', width: '220px', flexShrink: 0 }}>
                            <input
                                type="text"
                                placeholder="Search..."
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

                        {/* Sort dropdown — fixed width, never shrinks below label */}
                        <div ref={sortRef} style={{ position: 'relative', flexShrink: 0 }}>
                            <button
                                onClick={() => setSortOpen(o => !o)}
                                title="Sort"
                                style={{
                                    display: 'flex', alignItems: 'center', gap: '6px',
                                    padding: '9px 14px', background: 'white',
                                    border: '1px solid #e5e7eb', borderRadius: '10px',
                                    fontSize: '13px', color: '#374151', cursor: 'pointer',
                                    whiteSpace: 'nowrap',
                                }}
                            >
                                <svg width="15" height="15" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 4h13M3 8h9m-9 4h6m4 0l4-4m0 0l4 4m-4-4v12" />
                                </svg>
                                {sortOrder === 'newest' ? 'Newest' : sortOrder === 'oldest' ? 'Oldest' : sortOrder === 'name_asc' ? 'A–Z' : 'Z–A'}
                                <svg width="12" height="12" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                                </svg>
                            </button>
                            {sortOpen && (
                                <div style={{
                                    position: 'absolute', top: 'calc(100% + 6px)', right: 0,
                                    background: 'white', border: '1px solid #e5e7eb', borderRadius: '10px',
                                    boxShadow: '0 4px 16px rgba(0,0,0,0.1)', zIndex: 50, minWidth: '160px', overflow: 'hidden',
                                }}>
                                    {([['newest', 'Newest first'], ['oldest', 'Oldest first'], ['name_asc', 'Name A–Z'], ['name_desc', 'Name Z–A']] as const).map(([val, label]) => (
                                        <button
                                            key={val}
                                            onClick={() => { setSortOrder(val); setSortOpen(false); }}
                                            style={{
                                                display: 'block', width: '100%', textAlign: 'left',
                                                padding: '10px 14px', border: 'none',
                                                background: sortOrder === val ? '#f0fdf4' : 'transparent',
                                                fontSize: '13px', color: sortOrder === val ? '#059669' : '#374151',
                                                fontWeight: sortOrder === val ? 600 : 400, cursor: 'pointer',
                                            }}
                                        >
                                            {label}
                                        </button>
                                    ))}
                                </div>
                            )}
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
                                    <p style={{ color: '#6b7280', fontSize: '14px' }}>No cover letters match "<strong>{searchQuery}</strong>"</p>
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
                                onClick={() => navigate('/cover-letters/templates')}
                                style={{
                                    background: '#059669', color: 'white', border: 'none',
                                    borderRadius: '12px', padding: '12px 24px', fontSize: '14px',
                                    fontWeight: 600, cursor: 'pointer',
                                }}
                            >
                                Create Your First Cover Letter
                            </button>
                        </div>
                    )}
                </section>
            </div>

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
            `}</style>
        </div>
    );
};
