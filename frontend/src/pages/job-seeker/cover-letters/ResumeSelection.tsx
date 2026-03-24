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
    deleteResume,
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
} from '../../../store/slices/cover-letters/wizardSlice';
import { WizardNavigation } from './components/WizardNavigation';
import { useWizardNavigation } from './hooks/useWizardNavigation';
import type { AppDispatch } from '../../../store';

const mapResumeToContent = (resume: BuilderResume | null, fallbackName: string): ResumeContent | null => {
    if (!resume) return null;

    const user = (resume.user || {}) as any;
    const r = resume as any;
    const safeHeadline = resume.headline || fallbackName || '';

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
    const [resumeDetail, setResumeDetail] = useState<BuilderResume | null>(null);
    const [templateHtml, setTemplateHtml] = useState<string | null>(null);
    const [templateType, setTemplateType] = useState<string>('resume');
    const [previewScale, setPreviewScale] = useState(0.38);
    const previewContainerRef = useRef<HTMLDivElement | null>(null);

    useEffect(() => {
        let mounted = true;

        const loadResumeAndTemplate = async () => {
            try {
                const token = await getToken();
                if (!token) return;

                const resumeResponse = await resumeBuilderApi.fetchResume(resumeId, token);
                const fullResume = resumeResponse.data?.data;
                if (!mounted || !fullResume) return;

                setResumeDetail(fullResume);

                const resolvedTemplateId = fullResume.template_id || templateId;
                if (!resolvedTemplateId) {
                    setTemplateHtml(null);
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

        const baseWidth = 793;
        const resize = () => {
            const w = el.clientWidth - 22;
            const s = w / baseWidth;
            if (Number.isFinite(s) && s > 0) setPreviewScale(s);
        };

        resize();
        const observer = new ResizeObserver(resize);
        observer.observe(el);
        return () => observer.disconnect();
    }, []);

    const content = useMemo(
        () => mapResumeToContent(resumeDetail, fallbackName),
        [fallbackName, resumeDetail],
    );

    const { renderedHtml } = useTemplateRenderer(templateHtml, content, undefined, templateType);

    if (!renderedHtml) {
        return (
            <div style={{ position: 'absolute', top: '10px', left: '10px', right: '14px', bottom: '64px', display: 'flex', flexDirection: 'column', gap: '8px', padding: '16px', background: '#ffffff', border: '1px solid #EEF2F7', borderRadius: '8px' }}>
                {[100, 75, 92, 86, 66, 84, 74, 95].map((width, idx) => (
                    <div key={idx} style={{ height: '8px', width: `${width}%`, background: '#E5E7EB', borderRadius: '999px' }} />
                ))}
            </div>
        );
    }

    return (
        <div ref={previewContainerRef} style={{ position: 'absolute', top: '10px', left: '10px', right: '14px', bottom: '64px', overflow: 'hidden', background: 'white', border: '1px solid #EEF2F7', borderRadius: '8px' }}>
            <iframe
                srcDoc={renderedHtml}
                title={`Resume ${resumeId} Preview`}
                sandbox="allow-same-origin allow-scripts"
                className="absolute top-0 left-0 border-none bg-white pointer-events-none"
                style={{
                    width: '793px',
                    height: '1122px',
                    transform: `scale(${previewScale})`,
                    transformOrigin: 'top left',
                    overflow: 'hidden',
                }}
            />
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
    const { currentStep, goToStep, canProceed } = useWizardNavigation();

    const [fileError, setFileError] = useState<string | null>(null);
    const [isDragging, setIsDragging] = useState(false);

    useEffect(() => {
        const loadResumes = async () => {
            const token = await getToken();
            if (token) {
                dispatch(fetchResumes(token));
            }
        };
        loadResumes();
    }, [dispatch, getToken]);

    const handleResumeSelect = (resumeId: number) => {
        dispatch(selectResume(resumeId));
        navigate('/cover-letters/job-details');
    };

    const handleResumeDelete = async (resumeId: number) => {
        const token = await getToken();
        if (token) {
            dispatch(deleteResume({ resumeId, token }));
        }
    };

    const handleFileSelect = async (file: File) => {
        // Reset errors
        setFileError(null);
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
            <main className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-12">

                {/* Wizard Progress */}
                <div className="mb-6">
                    <WizardNavigation
                        currentStep={currentStep}
                        canProceed={canProceed()}
                        onBack={() => goToStep('template')}
                        showBack={false}
                        showNext={false}
                    />
                </div>

                {/* Header – matches Figma */}
                <div className="mb-6 text-center">
                </div>

                {/* Container for responsive reordering */}
                <div className="flex flex-col">
                    {/* Resume Cards Section */}
                    <div className="order-2 lg:order-1">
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
                        {status === 'succeeded' && resumes.length > 0 && (
                            <div className="mb-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
                                {resumes.map((resume) => (
                                    <div key={resume.id} style={{ display: 'flex', flexDirection: 'column' }}>
                                        <div style={{ marginBottom: '8px', paddingLeft: '2px', paddingRight: '2px' }}>
                                            <p
                                                style={{
                                                    margin: 0,
                                                    fontSize: '14px',
                                                    fontWeight: 700,
                                                    color: '#1F2937',
                                                    whiteSpace: 'nowrap',
                                                    overflow: 'hidden',
                                                    textOverflow: 'ellipsis',
                                                }}
                                                title={resume.headline || resume.file_name || 'Resume'}
                                            >
                                                {resume.headline || resume.file_name?.replace(/\.[^/.]+$/, '') || 'Resume'}
                                            </p>
                                        </div>
                                        {/* Card – same flat style as template cards */}
                                        <div
                                            style={{
                                                aspectRatio: '3/4',
                                                background: '#fff',
                                                overflow: 'hidden',
                                                position: 'relative',
                                                boxShadow: resume.id === selectedResumeId
                                                    ? '0 0 0 3px #10B981, 0 1px 4px rgba(0,0,0,0.06)'
                                                    : '0 1px 4px rgba(0,0,0,0.06)',
                                                borderRadius: '12px',
                                                transition: 'box-shadow 0.2s',
                                                cursor: 'pointer',
                                            }}
                                            onClick={() => handleResumeSelect(resume.id)}
                                        >
                                            {/* Delete button (only for uploaded) */}
                                            {resume.is_manual && (
                                                <button
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        if (window.confirm('Delete this resume?')) handleResumeDelete(resume.id);
                                                    }}
                                                    style={{ position: 'absolute', top: 8, right: 8, zIndex: 10, padding: '6px', borderRadius: '50%', background: 'rgba(255,255,255,0.9)', border: 'none', cursor: 'pointer', color: '#9ca3af' }}
                                                    title="Delete"
                                                >
                                                    <svg width="14" height="14" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                                                    </svg>
                                                </button>
                                            )}

                                            {/* Resume content – render real template for builder resumes */}
                                            {!resume.is_manual && resume.template_id ? (
                                                <ResumeTemplatePreviewCard
                                                    resumeId={resume.id}
                                                    fallbackName={resume.headline || resume.file_name?.replace(/\.[^/.]+$/, '') || 'Resume'}
                                                    templateId={resume.template_id}
                                                    getToken={getToken}
                                                />
                                            ) : resume.parsed_text && !resume.parsing_failed ? (
                                                <div style={{
                                                    position: 'absolute',
                                                    top: '10px',
                                                    left: '10px',
                                                    right: '14px',
                                                    bottom: '64px',
                                                    overflow: 'hidden',
                                                    border: '1px solid #EEF2F7',
                                                    borderRadius: '8px',
                                                    background: 'white',
                                                }}>
                                                    <div style={{
                                                        position: 'absolute',
                                                        top: 0,
                                                        left: 0,
                                                        width: '245%',
                                                        height: '245%',
                                                        transform: 'scale(0.36)',
                                                        transformOrigin: 'top left',
                                                        background: 'white',
                                                        padding: '30px',
                                                        overflow: 'hidden',
                                                        fontFamily: 'Georgia, serif',
                                                    }}>
                                                        <div style={{ fontSize: '28px', fontWeight: 700, color: '#111827', marginBottom: '6px', borderBottom: '2px solid #111827', paddingBottom: '8px' }}>
                                                            {resume.headline || resume.file_name?.replace(/\.[^/.]+$/, '') || 'Resume'}
                                                        </div>
                                                        <div style={{ fontSize: '14px', color: resume.is_manual ? '#059669' : '#3B82F6', marginBottom: '16px', fontFamily: 'inter, sans-serif' }}>
                                                            {resume.is_manual
                                                                ? 'Uploaded Resume (Saved)'
                                                                : resume.template_id
                                                                    ? 'Resume Template (Saved/Completed)'
                                                                    : 'Resume Builder Resume (Saved/Completed)'}
                                                        </div>
                                                        <div style={{ fontSize: '18px', lineHeight: 1.5, color: '#374151', wordBreak: 'break-word' }}>
                                                            {resume.parsed_text
                                                                .split('\n')
                                                                .map(l => l.trimEnd())
                                                                .reduce<string[]>((acc, line) => {
                                                                    if (line === '' && acc.length > 0 && acc[acc.length - 1] === '') return acc;
                                                                    acc.push(line); return acc;
                                                                }, [])
                                                                .map((line, i) => line === ''
                                                                    ? <div key={i} style={{ height: '10px' }} />
                                                                    : <p key={i} style={{ margin: '0 0 4px 0' }}>{line}</p>
                                                                )
                                                            }
                                                        </div>
                                                    </div>
                                                </div>
                                            ) : (
                                                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', padding: '24px', textAlign: 'center' }}>
                                                    <svg width="48" height="48" fill="none" stroke="#d1d5db" viewBox="0 0 24 24" style={{ marginBottom: '12px' }}>
                                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                                                    </svg>
                                                    <div style={{ fontWeight: 600, color: '#374151', fontSize: '14px', marginBottom: '4px' }}>{resume.headline || resume.file_name || 'Resume'}</div>
                                                    <div style={{ color: '#9ca3af', fontSize: '12px' }}>
                                                        {resume.is_manual
                                                            ? 'Uploaded Resume (Saved)'
                                                            : resume.template_id
                                                                ? 'Resume Template (Saved/Completed)'
                                                                : 'Resume Builder Resume (Saved/Completed)'}
                                                    </div>
                                                    {resume.parsing_failed && (
                                                        <div style={{ marginTop: '8px', fontSize: '11px', color: '#d97706', background: '#fffbeb', padding: '4px 10px', borderRadius: '999px' }}>⚠️ Parsing failed</div>
                                                    )}
                                                </div>
                                            )}

                                            {/* Transparent click overlay */}
                                            <div style={{ position: 'absolute', inset: 0 }} />

                                            {/* Select pill – inside card at bottom (like template cards) */}
                                            <div style={{ position: 'absolute', bottom: '16px', left: '50%', transform: 'translateX(-50%)', width: 'calc(100% - 32px)', maxWidth: '180px', zIndex: 5 }}>
                                                <button
                                                    onClick={(e) => { e.stopPropagation(); handleResumeSelect(resume.id); }}
                                                    style={{
                                                        width: '100%', padding: '10px 0',
                                                        background: '#059669', color: 'white',
                                                        border: 'none', borderRadius: '24px',
                                                        fontSize: '13px', fontWeight: 700,
                                                        cursor: 'pointer',
                                                        boxShadow: '0 4px 12px rgba(5,150,105,0.3)',
                                                        transition: 'all 0.2s',
                                                    }}
                                                >
                                                    {resume.id === selectedResumeId ? 'Selected ✓' : 'Select'}
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}

                        {status === 'succeeded' && resumes.length === 0 && (
                            <div className="mb-8 rounded-lg border border-amber-200 bg-amber-50 p-4 text-center text-amber-900">
                                No saved or completed resumes found. Only saved/completed resumes are shown here.
                            </div>
                        )}
                    </div>

                    {/* Upload Zone Section */}
                    <div className="order-1 lg:order-2 mb-8">
                        <input
                            ref={fileInputRef}
                            type="file"
                            accept=".pdf,.docx,.doc"
                            onChange={handleFileInputChange}
                            className="hidden"
                        />
                        <div
                            onDragOver={handleDragOver}
                            onDragLeave={handleDragLeave}
                            onDrop={handleDrop}
                            onClick={() => fileInputRef.current?.click()}
                            className={`cursor-pointer rounded-2xl border-2 border-dashed p-8 sm:p-12 text-center transition-all ${isDragging
                                ? 'border-[#10B981] bg-[#D1F4E0]'
                                : 'border-[#10B981] bg-[#E8F9F0] hover:bg-[#D1F4E0]'
                                }`}
                        >
                            {uploadStatus === 'uploading' ? (
                                <div className="flex flex-col items-center">
                                    <div className="mb-4 h-12 w-12 animate-spin rounded-full border-4 border-[#10B981] border-t-transparent" />
                                    <p className="text-[#10B981] font-semibold">Uploading...</p>
                                </div>
                            ) : (
                                <>
                                    {/* Upload icon */}
                                    <div className="mb-3 flex justify-center">
                                        <div className="flex h-16 w-16 items-center justify-center rounded-2xl border-2 border-dashed border-[#10B981] bg-white">
                                            <svg className="h-8 w-8 text-[#10B981]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
                                            </svg>
                                        </div>
                                    </div>
                                    <p className="mb-3 text-sm sm:text-base font-semibold text-[#10B981]">
                                        Drag and drop your resume here, or click to select file
                                    </p>
                                    <div className="flex items-center justify-center gap-3 text-xs sm:text-sm text-gray-600">
                                        <div className="flex items-center gap-1 rounded-full bg-white px-3 py-1 shadow-sm border border-gray-200">
                                            <svg className="h-4 w-4 text-red-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
                                            </svg>
                                            <span>PDF File</span>
                                        </div>
                                        <div className="flex items-center gap-1 rounded-full bg-white px-3 py-1 shadow-sm border border-gray-200">
                                            <svg className="h-4 w-4 text-blue-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
                                            </svg>
                                            <span>DOCX File</span>
                                        </div>
                                    </div>
                                </>
                            )}
                        </div>

                        {(fileError || uploadError) && (
                            <div className="mt-3 rounded-md bg-red-50 p-3 text-sm text-red-800">
                                {fileError || uploadError}
                            </div>
                        )}
                    </div>
                </div>

                {/* Back / Next */}
                <div className="flex justify-center gap-4">
                    <button
                        onClick={() => navigate('/cover-letters/templates')}
                        className="rounded-xl border-2 border-gray-300 bg-white px-8 py-3 text-sm font-semibold text-gray-700 transition-colors hover:bg-gray-50"
                    >
                        Back
                    </button>
                    <button
                        onClick={() => selectedResumeId && navigate('/cover-letters/job-details')}
                        disabled={!selectedResumeId}
                        className={`rounded-xl px-8 py-3 text-sm font-semibold text-white transition-colors ${selectedResumeId ? 'bg-[#10B981] hover:bg-[#059669]' : 'cursor-not-allowed bg-gray-300'}`}
                    >
                        Next
                    </button>
                </div>
            </main>
        </div>
    );
};
