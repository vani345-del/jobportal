import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@clerk/clerk-react';
import DashboardNavbar from '../../../components/layout/DashboardNavbar';
import { resumeBuilderApi, type Resume as BuilderResume } from '../resume-builder/api/resumeBuilderApi';
import { useTemplateRenderer } from '../resume-builder/hooks/useTemplateRenderer';
import type { ResumeContent } from '../resume-builder/types';
import {
    fetchResumes,
    uploadResume,
    selectResumes,
    selectResumesStatus,
    selectResumesError,
    selectUploadStatus,
    selectUploadError,
    clearUploadError,
} from '../../../store/slices/cover-letters/resumesSlice';
import {
    selectResume,
    selectSelectedResumeId,
    selectEntryPointSource,
    setContextTrackedJobId,
    setAutoPopulatedJobDetails,
    setEntryPointSource,
} from '../../../store/slices/cover-letters/wizardSlice';
import { WizardNavigation } from './components/WizardNavigation';
import { useWizardNavigation } from './hooks/useWizardNavigation';
import type { AppDispatch } from '../../../store';
import { shouldClearContextOnResumeStep } from './flowRouting';

const mapResumeToContent = (resume: BuilderResume | null, fallbackName: string): ResumeContent | null => {
    if (!resume) return null;

    const user = (resume.user || {}) as any;
    const r = resume as any;
    const safeHeadline = resume.headline || fallbackName || '';

    const parseSkillsCategoryOrder = (value: unknown): string[] | undefined => {
        if (!value) return undefined;
        const extractCats = (arr: any[]): string[] =>
            arr.map((item) => {
                if (typeof item === 'string') return item.trim();
                if (item && typeof item === 'object' && 'cat' in item) return String((item as any).cat).trim();
                return '';
            }).filter(Boolean);
        if (Array.isArray(value)) {
            const cleaned = extractCats(value);
            return cleaned.length > 0 ? cleaned : undefined;
        }
        if (typeof value === 'string') {
            try {
                const parsed = JSON.parse(value);
                if (Array.isArray(parsed)) {
                    const cleaned = extractCats(parsed);
                    return cleaned.length > 0 ? cleaned : undefined;
                }
            } catch {
                return undefined;
            }
        }
        return undefined;
    };

    return {
        personal_info: {
            first_name: r.first_name || user.first_name || '',
            last_name: r.last_name || user.last_name || '',
            headline: safeHeadline,
            phone: r.mobile_no || user.contact_number || '',
            email: r.email || user.email || '',
            linkedin: r.linkedin_url || user.linkedin_url || '',
            github: r.github_url || user.github_url || '',
            website: r.website_url || user.website_url || '',
            address: r.city || [user.city, user.state, user.country].filter(Boolean).join(', ') || '',
        },
        summary: resume.about || '',
        experiences: (resume.experiences || []).map((exp: any) => ({
            id: exp.id,
            company: exp.company_name || exp.company || '',
            role: exp.job_role?.name || exp.role || exp.job_title || '',
            start_date: exp.start_date || '',
            end_date: exp.end_date || '',
            is_current: Boolean(exp.is_current),
            description: exp.description || '',
        })),
        educations: (resume.educations || []).map((edu: any) => ({
            id: edu.id,
            institution: edu.institution_name || edu.institution || '',
            degree: edu.degree || '',
            field_of_study: edu.field_of_study || '',
            start_date: edu.start_date || '',
            end_date: edu.end_date || '',
            gpa: edu.gpa || '',
            location: edu.location || '',
            description: edu.description || '',
        })),
        skills: (resume.profile_skills || []).map((s: any) => ({
            name: s.skill?.name || s.skill_name || s.name || '',
            category: s.resume_category || s.category || 'Skills',
            rating: s.proficiency || s.rating || undefined,
        })),
        skills_category_order: parseSkillsCategoryOrder((resume as any).skills_category_order),
        projects: (resume.projects || []).map((proj: any) => ({
            id: proj.id,
            name: proj.title || proj.name || '',
            description: proj.description || '',
            url: proj.project_url || proj.url || '',
            start_date: proj.start_date || '',
            end_date: proj.end_date || '',
        })),
        certifications: (resume.certifications || []).map((cert: any) => ({
            id: cert.id,
            name: cert.name || '',
            issuer: cert.issuer || '',
            issue_date: cert.issue_date || '',
            expiry_date: cert.expiry_date || '',
            credential_id: cert.credential_id || '',
            credential_url: cert.credential_url || '',
        })),
        publications: (resume.publications || []).map((pub: any) => ({
            id: pub.id,
            title: pub.title || '',
            publisher: pub.publisher || pub.journal || '',
            publication_date: pub.publication_date || pub.issue_date || '',
            url: pub.url || '',
            description: pub.description || pub.abstract || '',
        })),
    };
};

const ResumeTemplatePreviewCard: React.FC<{
    resumeId: number;
    fallbackName: string;
    templateId: number;
    getToken: () => Promise<string | null>;
}> = ({ resumeId, fallbackName, templateId, getToken }) => {
    const baseWidth = 793;
    const baseHeight = 1122;
    const [resumeDetail, setResumeDetail] = useState<BuilderResume | null>(null);
    const [templateHtml, setTemplateHtml] = useState<string | null>(null);
    const [templateType, setTemplateType] = useState<string>('resume');
    const [isPreviewLoading, setIsPreviewLoading] = useState(true);
    const [previewScale, setPreviewScale] = useState(0.22);
    const previewContainerRef = useRef<HTMLDivElement | null>(null);

    useEffect(() => {
        let mounted = true;

        const loadResumeAndTemplate = async () => {
            if (mounted) {
                setIsPreviewLoading(true);
                setResumeDetail(null);
                setTemplateHtml(null);
            }

            try {
                const token = await getToken();
                if (!token) {
                    if (mounted) setIsPreviewLoading(false);
                    return;
                }

                const resumeResponse = await resumeBuilderApi.fetchResume(resumeId, token);
                const fullResume = resumeResponse.data?.data;
                if (!mounted || !fullResume) {
                    if (mounted) setIsPreviewLoading(false);
                    return;
                }

                setResumeDetail(fullResume);

                const resolvedTemplateId = fullResume.template_id || templateId;
                if (!resolvedTemplateId) {
                    setTemplateHtml(null);
                    setIsPreviewLoading(false);
                    return;
                }

                const templateResponse = await resumeBuilderApi.fetchTemplateById(resolvedTemplateId, token);
                const tmpl = templateResponse.data?.data;
                if (mounted && tmpl?.html_code) {
                    setTemplateHtml(tmpl.html_code);
                    setTemplateType(tmpl.template_type || 'resume');
                }
            } catch {
                if (mounted) {
                    setResumeDetail(null);
                    setTemplateHtml(null);
                }
            } finally {
                if (mounted) {
                    setIsPreviewLoading(false);
                }
            }
        };

        void loadResumeAndTemplate();

        return () => {
            mounted = false;
        };
    }, [getToken, resumeId, templateId]);

    useEffect(() => {
        const el = previewContainerRef.current;
        if (!el) return;

        const resize = () => {
            const w = el.clientWidth - 12;
            const h = el.clientHeight - 12;
            const s = Math.min(w / baseWidth, h / baseHeight);
            if (Number.isFinite(s) && s > 0) setPreviewScale(s);
        };

        resize();
        const observer = new ResizeObserver(resize);
        observer.observe(el);
        return () => observer.disconnect();
    }, [baseHeight, baseWidth]);

    const content = useMemo(
        () => mapResumeToContent(resumeDetail, fallbackName),
        [fallbackName, resumeDetail],
    );

    const { renderedHtml } = useTemplateRenderer(templateHtml, content, undefined, templateType);

    return (
        <div
            ref={previewContainerRef}
            style={{
                position: 'absolute',
                top: 0,
                left: 0,
                right: 0,
                bottom: 0,
                overflow: 'hidden',
                background: 'white',
            }}
        >
            {isPreviewLoading ? (
                <div className="animate-pulse" style={{ display: 'flex', flexDirection: 'column', gap: '8px', padding: '16px', height: '100%', boxSizing: 'border-box' }}>
                    <div style={{ height: '16px', width: '62%', background: '#E5E7EB', borderRadius: '999px', marginBottom: '6px' }} />
                    {[100, 76, 88, 92, 66, 84, 74, 95].map((width, idx) => (
                        <div key={idx} style={{ height: '8px', width: `${width}%`, background: '#E5E7EB', borderRadius: '999px' }} />
                    ))}
                </div>
            ) : !renderedHtml ? (
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', padding: '24px', textAlign: 'center' }}>
                    <svg width="40" height="40" fill="none" stroke="#d1d5db" viewBox="0 0 24 24" style={{ marginBottom: '8px' }}>
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                    </svg>
                    <div style={{ fontWeight: 600, color: '#374151', fontSize: '13px' }}>{fallbackName}</div>
                </div>
            ) : (
                <iframe
                    srcDoc={renderedHtml}
                    title={`Resume ${resumeId} Preview`}
                    sandbox="allow-same-origin allow-scripts"
                    scrolling="no"
                    style={{
                        position: 'absolute',
                        top: 0,
                        left: 0,
                        border: 'none',
                        background: 'white',
                        pointerEvents: 'none',
                        width: `${baseWidth}px`,
                        height: `${baseHeight}px`,
                        transform: `scale(${previewScale})`,
                        transformOrigin: 'top left',
                        display: 'block',
                        overflow: 'hidden',
                    }}
                />
            )}
        </div>
    );
};

export const ResumeSelection: React.FC = () => {
    const dispatch = useDispatch<AppDispatch>();
    const navigate = useNavigate();
    const { getToken } = useAuth();
    const fileInputRef = useRef<HTMLInputElement>(null);

    const resumes = useSelector(selectResumes);
    const status = useSelector(selectResumesStatus);
    const error = useSelector(selectResumesError);
    const uploadStatus = useSelector(selectUploadStatus);
    const uploadError = useSelector(selectUploadError);
    const selectedResumeId = useSelector(selectSelectedResumeId);
    const entryPointSource = useSelector(selectEntryPointSource);
    const { currentStep, goToStep, canProceed } = useWizardNavigation();

    const [isMobile, setIsMobile] = useState(window.innerWidth < 768);
    const [expandedResumeId, setExpandedResumeId] = useState<number | null>(null);

    useEffect(() => {
        const handler = () => setIsMobile(window.innerWidth < 768);
        window.addEventListener('resize', handler);
        return () => window.removeEventListener('resize', handler);
    }, []);

    // On mount: if not a context flow, clear any stale auto-populated data
    useEffect(() => {
        if (shouldClearContextOnResumeStep(entryPointSource)) {
            dispatch(setContextTrackedJobId(null));
            dispatch(setAutoPopulatedJobDetails(null));
            dispatch(setEntryPointSource('standalone'));
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const [fileError, setFileError] = useState<string | null>(null);
    const [isDragging, setIsDragging] = useState(false);
    const [manualDropdownOpen, setManualDropdownOpen] = useState(true);
    const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);

    // Split resumes into builder (non-manual) and manual
    const builderResumes = useMemo(() => resumes.filter(r => !r.is_manual), [resumes]);
    const manualResumes = useMemo(() => resumes.filter(r => r.is_manual), [resumes]);

    useEffect(() => {
        const loadResumes = async () => {
            const token = await getToken();
            if (token) {
                dispatch(fetchResumes(token));
            }
        };
        loadResumes();
    }, [dispatch, getToken]);

    // After upload succeeds, auto-select the newly uploaded resume and record filename
    useEffect(() => {
        if (uploadStatus === 'succeeded' && resumes.length > 0) {
            const newest = resumes[0];
            if (newest?.is_manual) {
                dispatch(selectResume(newest.id));
                setUploadedFileName(newest.file_name || newest.headline || 'Resume');
            }
        }
    }, [uploadStatus, resumes, dispatch]);

    // Auto-expand first builder resume on mobile when loaded
    useEffect(() => {
        if (isMobile && builderResumes.length > 0 && expandedResumeId === null) {
            setExpandedResumeId(builderResumes[0].id);
        }
    }, [isMobile, builderResumes, expandedResumeId]);

    // Select a resume (builder card or manual dropdown) — just store id, don't navigate
    const handleResumeSelect = (resumeId: number) => {
        dispatch(selectResume(resumeId));
    };


    const handleFileSelect = async (file: File) => {
        // Reset errors and previous upload state
        setFileError(null);
        setUploadedFileName(null);
        dispatch(clearUploadError());

        // Validate file size (max 5MB)
        const maxSize = 5 * 1024 * 1024;
        if (file.size > maxSize) {
            setFileError('File size exceeds 5MB limit');
            return;
        }

        // Validate file type
        const allowedTypes = [
            'application/pdf',
            'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
            'application/msword',
        ];
        if (!allowedTypes.includes(file.type)) {
            setFileError('Only PDF and DOCX files are allowed');
            return;
        }

        // Upload file
        const token = await getToken();
        if (token) {
            dispatch(uploadResume({ file, token }));
        }

        // Reset file input
        if (fileInputRef.current) {
            fileInputRef.current.value = '';
        }
    };

    const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            handleFileSelect(file);
        }
    };

    const handleDragOver = (e: React.DragEvent) => {
        e.preventDefault();
        setIsDragging(true);
    };

    const handleDragLeave = (e: React.DragEvent) => {
        e.preventDefault();
        setIsDragging(false);
    };

    const handleDrop = (e: React.DragEvent) => {
        e.preventDefault();
        setIsDragging(false);
        const file = e.dataTransfer.files?.[0];
        if (file) {
            handleFileSelect(file);
        }
    };

    return (
        <div className="min-h-screen bg-[#F3F1E4] font-[Inter,sans-serif]">
            <DashboardNavbar />
            <main className="max-w-360 mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-6 lg:py-8">

                {/* Wizard Progress */}
                <div className="mb-4 sm:mb-5">
                    <WizardNavigation
                        currentStep={currentStep}
                        canProceed={canProceed()}
                        onBack={() => goToStep('template')}
                        showBack={false}
                        showNext={false}
                        compact
                        hideActions
                    />
                </div>

                {/* Header */}
                <div className="mb-5 sm:mb-6 text-center">
                    <h1 className="mb-1.5 text-xl sm:text-3xl lg:text-4xl font-bold text-gray-900">
                        Choose your resume for details ✨
                    </h1>
                    <p className="text-xs sm:text-sm text-gray-500 max-w-md mx-auto">
                        Just a few clicks, we'll help you craft a professional, personalized letter that shows off your skills—and maybe even makes recruiters smile
                    </p>
                </div>

                <div className="flex flex-col gap-6">
                    {/* ── Section 1: Resume Builder Resumes (existing) ── */}
                    <div>
                        {/* Loading */}
                        {status === 'loading' && (
                            <div className="flex items-center justify-center py-12">
                                <div className="h-12 w-12 animate-spin rounded-full border-4 border-[#10B981] border-t-transparent" />
                            </div>
                        )}

                        {/* Error */}
                        {status === 'failed' && error && (
                            <div className="mb-6 rounded-lg bg-red-50 p-4 text-center">
                                <p className="text-red-800">{error}</p>
                            </div>
                        )}

                        {/* Resume Cards */}
                        {status === 'succeeded' && builderResumes.length > 0 && (
                            <>
                                {/* ── MOBILE: accordion list ── */}
                                {isMobile ? (
                                    <div className="mb-8 flex flex-col gap-3">
                                        {builderResumes.map((resume) => {
                                            const isExpanded = expandedResumeId === resume.id;
                                            const isSelected = resume.id === selectedResumeId;
                                            const name = resume.file_name?.replace(/\.[^/.]+$/, '') || resume.headline || 'Resume';
                                            return (
                                                <div key={resume.id} style={{
                                                    background: 'white', borderRadius: '16px',
                                                    border: isSelected ? '2px solid #10B981' : '1px solid #e5e7eb',
                                                    overflow: 'hidden', transition: 'border-color 0.2s',
                                                }}>
                                                    {/* Header: name left */}
                                                    <div style={{ padding: '14px 16px 8px' }}>
                                                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
                                                            <span style={{
                                                                fontSize: '15px', fontWeight: 700, color: '#111827',
                                                                overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', display: 'block',
                                                                minWidth: 0,
                                                            }}>
                                                                {name}
                                                            </span>
                                                            {resume.is_default && (
                                                                <span style={{
                                                                    fontSize: '10px', fontWeight: 700, color: '#047857', background: '#d1fae5',
                                                                    padding: '2px 8px', borderRadius: '999px', textTransform: 'uppercase', letterSpacing: '0.04em',
                                                                    flexShrink: 0,
                                                                }}>
                                                                    Default
                                                                </span>
                                                            )}
                                                        </div>
                                                    </div>
                                                    {/* Preview toggle row */}
                                                    <div style={{ padding: '0 16px 14px' }}>
                                                        <button
                                                            onClick={() => setExpandedResumeId(isExpanded ? null : resume.id)}
                                                            style={{
                                                                display: 'flex', alignItems: 'center', gap: '6px',
                                                                background: 'transparent', border: 'none', cursor: 'pointer', padding: 0,
                                                            }}
                                                        >
                                                            <svg width="16" height="16" fill="none" stroke="#059669" viewBox="0 0 24 24">
                                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                                                            </svg>
                                                            <span style={{ fontSize: '13px', fontWeight: 600, color: '#059669' }}>
                                                                {isExpanded ? 'Hide' : 'Preview'}
                                                            </span>
                                                        </button>
                                                    </div>
                                                    {/* Expandable preview */}
                                                    {isExpanded && (
                                                        <div style={{ padding: '0 16px 16px' }}>
                                                            <div style={{ width: '100%', aspectRatio: '3 / 4', overflow: 'hidden', borderRadius: '10px', border: '1px solid #e5e7eb', background: '#fff', position: 'relative', marginBottom: '10px' }}>
                                                                {!resume.is_manual && resume.template_id ? (
                                                                    <ResumeTemplatePreviewCard
                                                                        resumeId={resume.id}
                                                                        fallbackName={name}
                                                                        templateId={resume.template_id}
                                                                        getToken={getToken}
                                                                    />
                                                                ) : (
                                                                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', padding: '24px', textAlign: 'center' }}>
                                                                        <svg width="40" height="40" fill="none" stroke="#d1d5db" viewBox="0 0 24 24" style={{ marginBottom: '8px' }}>
                                                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                                                                        </svg>
                                                                        <div style={{ fontWeight: 600, color: '#374151', fontSize: '13px' }}>{name}</div>
                                                                    </div>
                                                                )}
                                                            </div>
                                                            <button
                                                                onClick={() => handleResumeSelect(resume.id)}
                                                                style={{
                                                                    width: '100%', padding: '9px 0',
                                                                    background: isSelected ? '#059669' : '#10B981',
                                                                    color: 'white', border: 'none', borderRadius: '12px',
                                                                    fontSize: '14px', fontWeight: 700, cursor: 'pointer',
                                                                    boxShadow: '0 4px 12px rgba(5,150,105,0.25)',
                                                                }}
                                                            >
                                                                {isSelected ? 'Selected ✓' : 'Select Resume'}
                                                            </button>
                                                        </div>
                                                    )}
                                                </div>
                                            );
                                        })}
                                    </div>
                                ) : (
                                    /* ── DESKTOP: grid cards ── */
                                    <div className="mb-8 grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
                                        {builderResumes.map((resume) => (
                                            <div
                                                key={resume.id}
                                                className={`bg-white rounded-xl border p-3 transition-all cursor-pointer ${resume.id === selectedResumeId ? 'border-[#10B981] shadow-md' : 'border-gray-200 hover:shadow-md'}`}
                                                onClick={() => handleResumeSelect(resume.id)}
                                            >
                                                <div className="flex items-center gap-2 min-w-0">
                                                    <h4 className="text-[15px] font-bold text-gray-900 truncate min-w-0">
                                                        {resume.file_name?.replace(/\.[^/.]+$/, '') || resume.headline || 'Resume'}
                                                    </h4>
                                                    {resume.is_default && (
                                                        <span className="shrink-0 text-[10px] font-bold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded uppercase tracking-wide">
                                                            Default
                                                        </span>
                                                    )}
                                                </div>

                                                <div
                                                    className="relative mt-3 mx-auto w-full max-w-62.5 aspect-3/4 bg-white rounded-lg border border-gray-200 overflow-hidden"
                                                >
                                                    {!resume.is_manual && resume.template_id ? (
                                                        <ResumeTemplatePreviewCard
                                                            resumeId={resume.id}
                                                            fallbackName={resume.file_name?.replace(/\.[^/.]+$/, '') || resume.headline || 'Resume'}
                                                            templateId={resume.template_id}
                                                            getToken={getToken}
                                                        />
                                                    ) : resume.parsed_text && !resume.parsing_failed ? (
                                                        <div style={{ position: 'absolute', inset: 0, overflow: 'hidden', background: 'white', padding: '14px' }}>
                                                            <div style={{ fontSize: '10px', fontWeight: 700, color: '#111827', marginBottom: '6px', borderBottom: '1px solid #e5e7eb', paddingBottom: '6px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                                                {resume.file_name?.replace(/\.[^/.]+$/, '') || resume.headline || 'Resume'}
                                                            </div>
                                                            <div style={{ fontSize: '8px', lineHeight: 1.35, color: '#374151', height: 'calc(100% - 24px)', overflow: 'hidden', wordBreak: 'break-word' }}>
                                                                {resume.parsed_text}
                                                            </div>
                                                        </div>
                                                    ) : (
                                                        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', padding: '24px', textAlign: 'center' }}>
                                                            <svg width="40" height="40" fill="none" stroke="#d1d5db" viewBox="0 0 24 24" style={{ marginBottom: '10px' }}>
                                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                                                            </svg>
                                                            <div style={{ fontWeight: 600, color: '#374151', fontSize: '12px' }}>{resume.file_name?.replace(/\.[^/.]+$/, '') || resume.headline || 'Resume'}</div>
                                                            {resume.parsing_failed && <div style={{ marginTop: '8px', fontSize: '10px', color: '#d97706', background: '#fffbeb', padding: '3px 8px', borderRadius: '999px' }}>Parsing failed</div>}
                                                        </div>
                                                    )}
                                                </div>

                                                <div className="mt-2 flex justify-center">
                                                    <button
                                                        onClick={(e) => { e.stopPropagation(); handleResumeSelect(resume.id); }}
                                                        className={`w-full max-w-44 rounded-full px-4 py-1.5 text-xs font-bold text-white transition-colors ${resume.id === selectedResumeId ? 'bg-panda-green' : 'bg-[#10B981] hover:bg-panda-green'}`}
                                                    >
                                                        {resume.id === selectedResumeId ? 'Selected' : 'Select'}
                                                    </button>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </>
                        )}

                        {status === 'succeeded' && builderResumes.length === 0 && (
                            <div className="mb-4 rounded-xl border border-gray-100 bg-gray-50 p-6 text-center">
                                <p className="text-sm font-semibold text-gray-500">No resumes found</p>
                            </div>
                        )}
                    </div>

                    {/* ── Section 2: Manual Resumes Dropdown + Upload ── */}
                    <div className="rounded-2xl border border-gray-200 bg-white overflow-hidden">
                        {/* Dropdown header */}
                        <button
                            type="button"
                            onClick={() => setManualDropdownOpen(prev => !prev)}
                            className="w-full flex items-center justify-between px-4 sm:px-6 py-4 text-left hover:bg-gray-50 transition-colors"
                        >
                            <div className="flex items-center gap-2 sm:gap-3 min-w-0">
                                <div className="w-8 h-8 rounded-full bg-purple-100 flex items-center justify-center shrink-0">
                                    <svg className="w-4 h-4 text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                                    </svg>
                                </div>
                                <span className="text-sm font-bold text-gray-800 truncate">Select from Manual Resumes</span>
                                {selectedResumeId && manualResumes.some(r => r.id === selectedResumeId) && (() => {
                                    const selected = manualResumes.find(r => r.id === selectedResumeId);
                                    const name = selected?.file_name?.replace(/\.[^/.]+$/, '') || selected?.headline || 'Resume';
                                    return (
                                        <span className="hidden sm:inline text-xs font-semibold text-[#10B981] bg-green-50 px-2 py-0.5 rounded-full truncate max-w-40">
                                            ✓ {name}
                                        </span>
                                    );
                                })()}
                            </div>
                            <svg className={`w-5 h-5 text-gray-400 transition-transform duration-200 shrink-0 ml-2 ${manualDropdownOpen ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                            </svg>
                        </button>

                        {/* Dropdown body */}
                        {manualDropdownOpen && (
                            <div className="border-t border-gray-100">
                                {/* Manual resume list */}
                                {manualResumes.length > 0 && (
                                    <div className="px-3 sm:px-4 py-2">
                                        {manualResumes.map((resume) => (
                                            <button
                                                key={resume.id}
                                                type="button"
                                                onClick={() => handleResumeSelect(resume.id)}
                                                className={`w-full flex items-center justify-between px-3 sm:px-4 py-3 rounded-xl mb-1 transition-all text-left ${resume.id === selectedResumeId ? 'bg-green-50 border border-[#10B981]' : 'hover:bg-gray-50 border border-transparent'}`}
                                            >
                                                <div className="flex items-center gap-3 min-w-0">
                                                    <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${resume.id === selectedResumeId ? 'bg-[#10B981]' : 'bg-gray-100'}`}>
                                                        <svg className={`w-4 h-4 ${resume.id === selectedResumeId ? 'text-white' : 'text-gray-500'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                                                        </svg>
                                                    </div>
                                                    <div className="min-w-0">
                                                        <div className="flex items-center gap-2 min-w-0">
                                                            <p className="text-sm font-semibold text-gray-800 truncate">{resume.file_name?.replace(/\.[^/.]+$/, '') || resume.headline || 'Uploaded Resume'}</p>
                                                            {resume.is_default && (
                                                                <span className="shrink-0 text-[10px] font-bold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded uppercase tracking-wide">
                                                                    Default
                                                                </span>
                                                            )}
                                                        </div>
                                                        {resume.file_name && <p className="text-xs text-gray-400 truncate">{resume.file_name}</p>}
                                                    </div>
                                                </div>
                                                {resume.id === selectedResumeId && (
                                                    <svg className="w-5 h-5 text-[#10B981] shrink-0 ml-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                                                    </svg>
                                                )}
                                            </button>
                                        ))}
                                    </div>
                                )}

                                {/* Upload section */}
                                <div className="px-3 sm:px-4 pb-4 pt-2">
                                    <input ref={fileInputRef} type="file" accept=".pdf,.docx,.doc" onChange={handleFileInputChange} className="hidden" />

                                    {uploadedFileName ? (
                                        <div className="cursor-pointer rounded-2xl border-2 border-dashed p-6 sm:p-10 text-center border-[#10B981] bg-[#E8F9F0]">
                                            <div className="mb-3 flex justify-center">
                                                <div className="flex h-14 w-14 items-center justify-center rounded-2xl border-2 border-dashed border-[#10B981] bg-white">
                                                    <svg className="h-7 w-7 text-[#10B981]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                                                    </svg>
                                                </div>
                                            </div>
                                            <p className="mb-1 text-sm font-semibold text-[#10B981]">Uploaded: {uploadedFileName}</p>
                                            <button type="button" onClick={() => { setUploadedFileName(null); dispatch(clearUploadError()); }} className="mt-2 text-xs text-panda-green underline hover:text-[#047857]">
                                                Upload another
                                            </button>
                                        </div>
                                    ) : (
                                        <div
                                            onDragOver={handleDragOver} onDragLeave={handleDragLeave} onDrop={handleDrop}
                                            onClick={() => fileInputRef.current?.click()}
                                            className={`cursor-pointer rounded-2xl border-2 border-dashed p-6 sm:p-10 text-center transition-all ${isDragging ? 'border-[#10B981] bg-[#D1F4E0]' : 'border-[#10B981] bg-[#E8F9F0] hover:bg-[#D1F4E0]'}`}
                                        >
                                            {uploadStatus === 'uploading' ? (
                                                <div className="flex flex-col items-center">
                                                    <div className="mb-4 h-10 w-10 animate-spin rounded-full border-4 border-[#10B981] border-t-transparent" />
                                                    <p className="text-[#10B981] font-semibold text-sm">Uploading...</p>
                                                </div>
                                            ) : (
                                                <>
                                                    <div className="mb-3 flex justify-center">
                                                        <div className="flex h-14 w-14 items-center justify-center rounded-2xl border-2 border-dashed border-[#10B981] bg-white">
                                                            <svg className="h-7 w-7 text-[#10B981]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
                                                            </svg>
                                                        </div>
                                                    </div>
                                                    <p className="mb-3 text-sm font-semibold text-[#10B981]">Drag & drop your resume, or tap to select</p>
                                                    <div className="flex flex-wrap items-center justify-center gap-2 text-xs text-gray-600">
                                                        <div className="flex items-center gap-1 rounded-full bg-white px-3 py-1 shadow-sm border border-gray-200">
                                                            <svg className="h-3.5 w-3.5 text-red-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
                                                            </svg>
                                                            <span>PDF</span>
                                                        </div>
                                                        <div className="flex items-center gap-1 rounded-full bg-white px-3 py-1 shadow-sm border border-gray-200">
                                                            <svg className="h-3.5 w-3.5 text-blue-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
                                                            </svg>
                                                            <span>DOCX</span>
                                                        </div>
                                                    </div>
                                                </>
                                            )}
                                        </div>
                                    )}

                                    {(fileError || uploadError) && (
                                        <div className="mt-3 rounded-md bg-red-50 p-3 text-sm text-red-800">{fileError || uploadError}</div>
                                    )}
                                </div>
                            </div>
                        )}
                    </div>

                </div>

                {/* Back / Continue */}
                <div className="flex justify-center gap-4 mt-8">
                    <button
                        onClick={() => navigate('/cover-letters/templates')}
                        className="rounded-xl border-2 border-gray-300 bg-white px-8 py-3 text-sm font-semibold text-gray-700 transition-colors hover:bg-gray-50"
                    >
                        Back
                    </button>
                    <button
                        onClick={() => selectedResumeId && navigate('/cover-letters/job-details')}
                        disabled={!selectedResumeId}
                        className={`rounded-xl px-8 py-3 text-sm font-semibold text-white transition-colors ${selectedResumeId ? 'bg-[#10B981] hover:bg-panda-green' : 'cursor-not-allowed bg-gray-300'}`}
                    >
                        Continue
                    </button>
                </div>
            </main>
        </div>
    );
};
