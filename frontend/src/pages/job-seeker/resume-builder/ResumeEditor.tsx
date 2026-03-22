import React, { useEffect, useState, useCallback, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useSelector, useDispatch } from 'react-redux';
import { useAuth } from '@clerk/clerk-react';
import type { RootState, AppDispatch } from '../../../store';
import DashboardNavbar from '../../../components/layout/DashboardNavbar';

import { SuccessToast } from '../my-jobs/components/SuccessToast';
import {
    loadResume,
    selectResumeContent,
    selectResumeId,
    selectTemplateId,
    selectHasUnsavedChanges,
    selectSaveError,
    setCompleteness,
    clearSaveError,
    setPreviewContent,
    setPreviewLoading,
    type ResumeContent,
} from '../../../store/slices/resume-builder/editorSlice';
import {
    fetchResumeTemplates,
    selectResumeTemplates,
    selectResumeTemplatesStatus,
} from '../../../store/slices/resume-builder/templatesSlice';
import { resumeBuilderApi, RESUME_AUTH_EXPIRED_EVENT } from './api/resumeBuilderApi';
import { useAutoSave } from './hooks/useAutoSave';
import { useEditHistory } from './hooks/useEditHistory';
import { useCompletenessCalculator } from './hooks/useCompletenessCalculator';
import EditorPanel from './components/EditorPanel';
import PreviewPanel from './components/PreviewPanel';
import CompletenessIndicator from './components/CompletenessIndicator';
import SaveVersionModal from './components/SaveVersionModal';
import LoadExampleModal from './components/LoadExampleModal';
import VersionHistoryPanel from './components/VersionHistoryPanel';

/**
 * Initial empty resume content for edit history initialization.
 */
const initialContent: ResumeContent = {
    personal_info: {
        first_name: '',
        last_name: '',
        headline: '',
        phone: '',
        email: '',
        linkedin: '',
        github: '',
        website: '',
        address: '',
    },
    summary: '',
    experiences: [],
    educations: [],
    skills: [],
    projects: [],
    certifications: [],
    publications: [],
};

const resolveHeadline = (resumeHeadline?: string | null, currentPosition?: string | null): string => {
    const headline = (resumeHeadline || '').trim();
    if (!headline || /^new resume$/i.test(headline) || /^untitled resume$/i.test(headline)) {
        return (currentPosition || '').trim();
    }
    return headline;
};

const withCountryCode = (phone?: string | null): string => {
    const raw = (phone || '').trim();
    if (!raw) return '';
    if (raw.startsWith('+')) return raw;

    const digits = raw.replace(/\D/g, '');
    if (!digits) return raw;

    // Register phone input usually stores international digits without '+'
    if (/^00\d+$/.test(raw)) {
        return `+${raw.slice(2)}`;
    }

    // If a reasonably complete number is present, show it in international form
    if (digits.length >= 8) {
        return `+${digits}`;
    }

    return raw;
};

const normalizeEducationFromApi = (edu: any) => {
    const rawDescription = (edu?.description || '').toString().trim();
    const rawGpa = (edu?.gpa ?? '').toString().trim();
    const inferredGpa = rawGpa || (/^gpa\s*[:\-]/i.test(rawDescription) ? rawDescription.replace(/^gpa\s*[:\-]?\s*/i, '') : '');
    const cleanedDescription = /^gpa\s*[:\-]/i.test(rawDescription) ? '' : rawDescription;

    return {
        id: edu.id,
        institution: edu.school_name || '',
        degree: edu.degree || '',
        field_of_study: edu.field_of_study?.name || edu.field_of_study || '',
        start_date: edu.start_date || '',
        end_date: edu.end_date || '',
        gpa: inferredGpa,
        location: edu.location || '',
        description: cleanedDescription,
    };
};

/**
 * ResumeEditor Page Component
 *
 * Main editor interface for creating and editing resumes.
 * Redesigned to match cover letter editor layout.
 */
export const ResumeEditor: React.FC = () => {
    const { id } = useParams<{ id: string }>();
    const navigate = useNavigate();
    const { getToken } = useAuth();
    const dispatch = useDispatch<AppDispatch>();

    // Local state
    const [isLoading, setIsLoading] = useState(true);
    const [loadError, setLoadError] = useState<string | null>(null);
    const [templateHtml, setTemplateHtml] = useState<string | null>(null);
    const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);
    const [showSaveVersionModal, setShowSaveVersionModal] = useState(false);
    const [showLoadExampleModal, setShowLoadExampleModal] = useState(false);
    const [showVersionHistoryPanel, setShowVersionHistoryPanel] = useState(false);
    const [showMobileMenu, setShowMobileMenu] = useState(false);
    const [isPreparingDownload, setIsPreparingDownload] = useState(false);
    const [isSavingDraftManual, setIsSavingDraftManual] = useState(false);
    const mobileMenuRef = useRef<HTMLDivElement>(null);


    // Redux state
    const content = useSelector((state: RootState) => selectResumeContent(state));
    const templateId = useSelector((state: RootState) => selectTemplateId(state));
    const hasUnsavedChanges = useSelector((state: RootState) => selectHasUnsavedChanges(state));
    const saveError = useSelector((state: RootState) => selectSaveError(state));
    const templates = useSelector((state: RootState) => selectResumeTemplates(state));
    const templatesStatus = useSelector((state: RootState) => selectResumeTemplatesStatus(state));

    // Hooks
    const { triggerSave, saveStatus } = useAutoSave({ debounceMs: 2000, enabled: !isLoading });
    const { canUndo, canRedo, undo, redo, pushState } = useEditHistory(initialContent);
    const { percentage } = useCompletenessCalculator(content);

    // Update completeness in Redux when it changes
    useEffect(() => {
        dispatch(setCompleteness(percentage));
    }, [percentage, dispatch]);

    // Close mobile menu on outside click
    useEffect(() => {
        const handleClickOutside = (e: MouseEvent) => {
            if (mobileMenuRef.current && !mobileMenuRef.current.contains(e.target as Node)) {
                setShowMobileMenu(false);
            }
        };
        if (showMobileMenu) {
            document.addEventListener('mousedown', handleClickOutside);
        }
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, [showMobileMenu]);

    // Redirect to login when repeated 401 responses indicate an expired session.
    useEffect(() => {
        const handleAuthExpired = () => {
            setToast({ message: 'Session expired. Redirecting to login...', type: 'error' });
            setTimeout(() => {
                navigate('/login');
            }, 900);
        };

        window.addEventListener(RESUME_AUTH_EXPIRED_EVENT, handleAuthExpired as EventListener);
        return () => {
            window.removeEventListener(RESUME_AUTH_EXPIRED_EVENT, handleAuthExpired as EventListener);
        };
    }, [navigate]);



    /**
     * Browser beforeunload event handler for unsaved changes.
     */
    useEffect(() => {
        const handleBeforeUnload = (event: BeforeUnloadEvent) => {
            if (hasUnsavedChanges) {
                event.preventDefault();
                event.returnValue = 'You have unsaved changes. Are you sure you want to leave?';
                return event.returnValue;
            }
        };

        window.addEventListener('beforeunload', handleBeforeUnload);

        return () => {
            window.removeEventListener('beforeunload', handleBeforeUnload);
        };
    }, [hasUnsavedChanges]);

    /**
     * Load resume data on mount.
     */
    useEffect(() => {
        const loadResumeData = async () => {
            if (!id) {
                setLoadError('No resume ID provided');
                setIsLoading(false);
                return;
            }

            const resumeId = parseInt(id, 10);
            if (isNaN(resumeId)) {
                setLoadError('Invalid resume ID');
                setIsLoading(false);
                return;
            }

            try {
                setIsLoading(true);
                setLoadError(null);

                // Fetch resume data
                const token = await getToken();
                if (!token) {
                    setLoadError('Authentication required');
                    setIsLoading(false);
                    return;
                }
                const response = await resumeBuilderApi.fetchResume(resumeId, token);
                const resume = response.data.data;

                // Transform API response to ResumeContent format
                const user = (resume.user || {}) as any;
                const r = resume as any;
                const resumeContent: ResumeContent = {
                    personal_info: {
                        // Prefer resume-own columns; fall back to user profile only if resume column is empty
                        first_name: r.first_name || user.first_name || '',
                        last_name: r.last_name || user.last_name || '',
                        headline: resolveHeadline(resume.headline, user.current_position),
                        phone: withCountryCode(r.mobile_no || user.contact_number || ''),
                        email: r.email || user.email || '',
                        linkedin: r.linkedin_url || user.linkedin_url || '',
                        github: r.github_url || user.github_url || '',
                        website: r.website_url || user.website_url || '',
                        address: r.city || [user.city, user.state, user.country].filter(Boolean).join(', ') || '',
                    },
                    summary: resume.about || '',
                    experiences: (resume.experiences || []).map((exp: any) => ({
                        id: exp.id,
                        company: exp.company_name || '',
                        role: exp.job_role?.name || exp.role || '',
                        start_date: exp.start_date || '',
                        end_date: exp.end_date || '',
                        is_current: exp.is_current || false,
                        description: exp.description || '',
                    })),
                    educations: (resume.educations || []).map((edu: any) => normalizeEducationFromApi(edu)),
                    skills: resume.profile_skills?.map((s: any) => {
                        if (typeof s === 'string') {
                            return { name: s, category: 'Skills' };
                        }
                        return {
                            name: s.skill?.name || s.skill_name || '',
                            category: s.resume_category || 'Skills',
                            rating: s.proficiency || undefined,
                        };
                    }) || [],
                    projects: (resume.projects || []).map((proj: any) => ({
                        id: proj.id,
                        name: proj.title || '',
                        description: proj.description || '',
                        url: proj.project_url || '',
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

                // Extract template ID safely from populated relation or direct property
                const resolvedTemplateId = resume.template?.id || (resume as any).template_id || 1;

                // Load resume into Redux
                dispatch(
                    loadResume({
                        resumeId,
                        templateId: resolvedTemplateId,
                        content: resumeContent,
                    })
                );

                // Initialize edit history with loaded content
                pushState(resumeContent);
            } catch (error: any) {
                console.error('Failed to load resume:', error);
                if (error.response?.status === 403) {
                    setToast({ message: 'Access denied. You do not have permission to view this resume.', type: 'error' });
                    setTimeout(() => {
                        navigate('/resume-builder');
                    }, 100);
                    return;
                } else if (error.response?.status === 404) {
                    setLoadError('Resume not found.');
                } else {
                    setLoadError(error.response?.data?.message || 'Failed to load resume');
                }
            } finally {
                setIsLoading(false);
            }
        };

        loadResumeData();
    }, [id, dispatch, pushState, navigate, getToken]);

    /**
     * Fetch templates if not already loaded.
     */
    useEffect(() => {
        const loadTemplates = async () => {
            // Fetch templates if idle, failed, or if we have a templateId but no matching template
            const missingTemplate = templateId && templatesStatus === 'succeeded' && !templates.find(t => Number(t.id) === Number(templateId));

            if (templatesStatus === 'idle' || (templatesStatus === 'failed' && templates.length === 0) || missingTemplate) {
                const token = await getToken();
                if (token) {
                    dispatch(fetchResumeTemplates(token));
                }
            }
        };
        loadTemplates();
    }, [templatesStatus, templates.length, dispatch, getToken]);

    /**
     * Update template HTML when templateId or templates change.
     */
    useEffect(() => {
        console.log('ResumeEditor - Template update effect triggered:', {
            templateId,
            templatesLength: templates.length,
            templates: templates.map(t => ({ id: t.id, name: t.template_name })),
        });

        if (templateId !== null && templates.length > 0) {
            // Use loose equality or Number() to avoid type mismatch (string vs number)
            const template = templates.find((t) => Number(t.id) === Number(templateId));
            console.log('ResumeEditor - Template found:', {
                templateId,
                foundTemplate: !!template,
                templateName: template?.template_name,
                htmlLength: template?.html_code?.length,
            });

            if (template) {
                setTemplateHtml(template.html_code);
                console.log('ResumeEditor - Template HTML set successfully');
            } else {
                console.warn('ResumeEditor - Template not found for ID:', templateId);
            }
        } else {
            console.log('ResumeEditor - Skipping template update:', {
                hasTemplateId: templateId !== null,
                hasTemplates: templates.length > 0,
            });
        }
    }, [templateId, templates]);

    /**
     * Handle undo action.
     */
    const handleUndo = useCallback(() => {
        undo();
    }, [undo]);

    /**
     * Handle redo action.
     */
    const handleRedo = useCallback(() => {
        redo();
    }, [redo]);

    // Resume ID from Redux (numeric)
    const resumeId = useSelector((state: RootState) => selectResumeId(state));

    /**
     * Handle refresh preview: save → fetch from DB → update previewContent.
     */
    const handleRefreshPreview = useCallback(async () => {
        if (!resumeId) return;
        try {
            dispatch(setPreviewLoading(true));

            // Save first — but don't let save failure block the refresh
            try {
                await triggerSave();
            } catch (saveErr) {
                console.warn('Save failed during refresh, continuing with fetch:', saveErr);
            }

            const token = await getToken();
            if (!token) {
                dispatch(setPreviewLoading(false));
                return;
            }
            const response = await resumeBuilderApi.fetchResume(resumeId, token);
            const resume = response.data.data;
            const user = (resume.user || {}) as any;
            const r = resume as any;
            const dbContent: ResumeContent = {
                personal_info: {
                    // Prefer resume-own columns; fall back to user profile only if resume column is empty
                    first_name: r.first_name || user.first_name || '',
                    last_name: r.last_name || user.last_name || '',
                    headline: resolveHeadline(resume.headline, user.current_position),
                    phone: withCountryCode(r.mobile_no || user.contact_number || ''),
                    email: r.email || user.email || '',
                    linkedin: r.linkedin_url || user.linkedin_url || '',
                    github: r.github_url || user.github_url || '',
                    website: r.website_url || user.website_url || '',
                    address: r.city || user.location || '',
                },
                summary: resume.about || '',
                experiences: (resume.experiences || []).map((exp: any) => ({
                    id: exp.id,
                    company: exp.company_name || '',
                    role: exp.job_role?.name || exp.role || '',
                    start_date: exp.start_date || '',
                    end_date: exp.end_date || '',
                    is_current: exp.is_current || false,
                    description: exp.description || '',
                })),
                educations: (resume.educations || []).map((edu: any) => normalizeEducationFromApi(edu)),
                skills: resume.profile_skills?.map((s: any) => {
                    if (typeof s === 'string') {
                        return { name: s, category: 'Skills' };
                    }
                    return {
                        name: s.skill?.name || s.skill_name || '',
                        category: s.resume_category || 'Skills',
                        rating: s.proficiency || undefined,
                    };
                }) || [],
                projects: (resume.projects || []).map((proj: any) => ({
                    id: proj.id,
                    name: proj.title || '',
                    description: proj.description || '',
                    url: proj.project_url || '',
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
            dispatch(setPreviewContent(dbContent));
        } catch (error) {
            console.error('Failed to refresh preview:', error);
            setToast({ message: 'Failed to refresh preview. Please try again.', type: 'error' });
        } finally {
            dispatch(setPreviewLoading(false));
        }
    }, [resumeId, dispatch, triggerSave, getToken]);

    /**
     * Handle back navigation.
     */
    const handleBack = () => {
        navigate('/resume-builder/templates');
    };

    const handleSaveDraft = async () => {
        if (isSavingDraftManual) return;
        setIsSavingDraftManual(true);
        try {
            await triggerSave();
            setToast({ message: 'Draft saved successfully', type: 'success' });
        } catch {
            setToast({ message: 'Failed to save draft. Please try again.', type: 'error' });
        } finally {
            setIsSavingDraftManual(false);
        }
    };

    // Loading state
    if (isLoading) {
        return (
            <div className="flex h-screen items-center justify-center bg-gray-50">
                <div className="text-center">
                    <div className="mx-auto mb-4 h-12 w-12 animate-spin rounded-full border-4 border-gray-200 border-t-indigo-600" />
                    <p className="text-sm text-gray-500">Loading resume...</p>
                </div>
            </div>
        );
    }

    // Error state
    if (loadError) {
        return (
            <div className="flex h-screen items-center justify-center bg-gray-50">
                <div className="mx-auto max-w-sm rounded-xl bg-white p-8 text-center shadow-lg">
                    <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-red-100">
                        <svg className="h-6 w-6 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                        </svg>
                    </div>
                    <h2 className="mb-2 text-lg font-semibold text-gray-900">Error Loading Resume</h2>
                    <p className="mb-6 text-sm text-gray-500">{loadError}</p>
                    <button onClick={handleBack} className="rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-indigo-700">
                        Back to Templates
                    </button>
                </div>
            </div>
        );
    }

    return (
        <div className="resume-editor min-h-screen bg-white">
            <DashboardNavbar />

            {/* Header Bar - Matching Cover Letter Editor */}
            <div style={{
                background: 'white',
                borderBottom: '1px solid #e5e7eb',
                padding: '12px 24px',
                position: 'sticky',
                top: 0,
                zIndex: 50,
                width: '100%',
            }}>
                <div style={{ maxWidth: '1920px', margin: '0 auto' }}>
                    {/* Top row: Back + Title + Finish Now */}
                    <div className="header-controls" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0, flex: '1 1 auto' }}>
                            <button
                                onClick={handleBack}
                                style={{
                                    background: 'none',
                                    border: 'none',
                                    cursor: 'pointer',
                                    padding: '4px',
                                    color: '#6b7280',
                                    display: 'flex',
                                    alignItems: 'center',
                                    flexShrink: 0,
                                }}
                            >
                                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
                                </svg>
                            </button>
                            <div style={{ minWidth: 0, overflow: 'hidden' }}>
                                <h1 style={{ fontSize: '16px', fontWeight: 700, color: '#1f2937', margin: 0, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>Resume</h1>
                                <p style={{ fontSize: '12px', color: '#9ca3af', margin: 0, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                    ✏️ {content.personal_info?.first_name || 'Untitled'} {content.personal_info?.last_name || ''} • {saveStatus || 'Ready'}
                                </p>
                            </div>
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexShrink: 0 }}>
                            {/* Completeness Indicator */}
                            <div style={{ marginRight: '10px' }}>
                                <CompletenessIndicator percentage={percentage} />
                            </div>

                            {/* Desktop buttons — hidden on mobile */}
                            <div className="desktop-header-buttons" style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                                {/* Save Draft Button */}
                                <button
                                    onClick={handleSaveDraft}
                                    disabled={saveStatus === 'Saving...' || isSavingDraftManual}
                                    style={{
                                        background: 'white',
                                        border: '1px solid #e5e7eb',
                                        borderRadius: '6px',
                                        padding: '6px 16px',
                                        fontSize: '14px',
                                        fontWeight: 500,
                                        cursor: (saveStatus === 'Saving...' || isSavingDraftManual) ? 'not-allowed' : 'pointer',
                                        color: (saveStatus === 'Saving...' || isSavingDraftManual) ? '#9ca3af' : '#374151',
                                    }}
                                >
                                    {isSavingDraftManual ? 'Saving Draft...' : 'Save Draft'}
                                </button>

                                {/* Save Version Button */}
                                <button
                                    onClick={() => setShowSaveVersionModal(true)}
                                    style={{
                                        background: 'white',
                                        border: '1px solid #e5e7eb',
                                        borderRadius: '6px',
                                        padding: '6px 16px',
                                        fontSize: '14px',
                                        fontWeight: 500,
                                        cursor: 'pointer',
                                        color: '#374151',
                                    }}
                                >
                                    Save Version
                                </button>

                                {/* Load Examples Button */}
                                <button
                                    onClick={() => setShowLoadExampleModal(true)}
                                    style={{
                                        background: 'white',
                                        border: '1px solid #e5e7eb',
                                        borderRadius: '6px',
                                        padding: '6px 16px',
                                        fontSize: '14px',
                                        fontWeight: 500,
                                        cursor: 'pointer',
                                        color: '#374151',
                                    }}
                                >
                                    Load Examples
                                </button>

                                {/* History Button */}
                                <button
                                    onClick={() => setShowVersionHistoryPanel(true)}
                                    style={{
                                        background: 'white',
                                        border: '1px solid #e5e7eb',
                                        borderRadius: '6px',
                                        padding: '6px 16px',
                                        fontSize: '14px',
                                        fontWeight: 500,
                                        cursor: 'pointer',
                                        color: '#374151',
                                    }}
                                >
                                    History
                                </button>
                            </div>

                            {/* Mobile three-dots menu — visible only on small screens */}
                            <div className="mobile-menu-wrapper" ref={mobileMenuRef} style={{ position: 'relative', display: 'none' }}>
                                <button
                                    onClick={() => setShowMobileMenu(!showMobileMenu)}
                                    style={{
                                        background: 'white',
                                        border: '1px solid #e5e7eb',
                                        borderRadius: '6px',
                                        padding: '8px',
                                        cursor: 'pointer',
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        color: '#374151',
                                    }}
                                >
                                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                        <path strokeLinecap="round" strokeLinejoin="round" d="M12 5v.01M12 12v.01M12 19v.01M12 6a1 1 0 110-2 1 1 0 010 2zm0 7a1 1 0 110-2 1 1 0 010 2zm0 7a1 1 0 110-2 1 1 0 010 2z" />
                                    </svg>
                                </button>
                                {showMobileMenu && (
                                    <div style={{
                                        position: 'absolute',
                                        top: '100%',
                                        right: 0,
                                        marginTop: '4px',
                                        background: 'white',
                                        border: '1px solid #e5e7eb',
                                        borderRadius: '8px',
                                        boxShadow: '0 4px 12px rgba(0,0,0,0.1)',
                                        zIndex: 100,
                                        minWidth: '180px',
                                        overflow: 'hidden',
                                    }}>
                                        {[
                                            { label: 'Save Draft', action: handleSaveDraft },
                                            { label: 'Save Version', action: () => setShowSaveVersionModal(true) },
                                            { label: 'Load Examples', action: () => setShowLoadExampleModal(true) },
                                            { label: 'History', action: () => setShowVersionHistoryPanel(true) },
                                        ].map((item) => (
                                            <button
                                                key={item.label}
                                                onClick={() => { setShowMobileMenu(false); item.action(); }}
                                                style={{
                                                    display: 'block',
                                                    width: '100%',
                                                    textAlign: 'left',
                                                    padding: '10px 16px',
                                                    background: 'none',
                                                    border: 'none',
                                                    borderBottom: '1px solid #f3f4f6',
                                                    fontSize: '14px',
                                                    color: '#374151',
                                                    cursor: 'pointer',
                                                }}
                                            >
                                                {item.label}
                                            </button>
                                        ))}
                                    </div>
                                )}
                            </div>

                            {/* Download Button → navigates to styled download page */}
                            <button
                                onClick={async () => {
                                    if (isPreparingDownload) {
                                        return;
                                    }
                                    setIsPreparingDownload(true);
                                    try {
                                        await triggerSave();
                                        navigate(`/resume-builder/success/${id}`);
                                    } catch {
                                        setToast({ message: 'Unable to save latest changes. Please try again before download.', type: 'error' });
                                    } finally {
                                        setIsPreparingDownload(false);
                                    }
                                }}
                                disabled={isPreparingDownload}
                                style={{
                                    background: isPreparingDownload ? '#6ee7b7' : '#10B981',
                                    color: 'white',
                                    border: 'none',
                                    borderRadius: '6px',
                                    padding: '6px 16px',
                                    fontSize: '14px',
                                    fontWeight: 500,
                                    cursor: isPreparingDownload ? 'not-allowed' : 'pointer',
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '6px',
                                    transition: 'background 0.15s',
                                    whiteSpace: 'nowrap',
                                    flexShrink: 0,
                                }}
                                onMouseEnter={(e) => {
                                    if (!isPreparingDownload) {
                                        (e.currentTarget as HTMLElement).style.background = '#059669';
                                    }
                                }}
                                onMouseLeave={(e) => {
                                    if (!isPreparingDownload) {
                                        (e.currentTarget as HTMLElement).style.background = '#10B981';
                                    }
                                }}
                            >
                                {isPreparingDownload ? 'Preparing...' : 'Download'}
                                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                                </svg>
                            </button>
                        </div>
                    </div>
                </div>
            </div>

            {/* Save Error Notification */}
            {saveError && !saveError.startsWith('Retrying') && (
                <div className="flex items-center justify-between bg-red-50 border-b border-red-200 px-6 py-3" role="alert">
                    <div className="flex items-center gap-3">
                        <svg className="h-5 w-5 text-red-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <circle cx="12" cy="12" r="10" />
                            <line x1="12" y1="8" x2="12" y2="12" />
                            <line x1="12" y1="16" x2="12.01" y2="16" />
                        </svg>
                        <span className="text-sm font-medium text-red-800">
                            Failed to save changes. Your data is preserved.
                        </span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <button
                            onClick={async () => {
                                dispatch(clearSaveError());
                                try {
                                    await triggerSave();
                                } catch {
                                    // Keep existing UX: errors are surfaced by save state and toast paths
                                }
                            }}
                            className="rounded-md bg-red-500 px-3 py-1.5 text-xs font-medium text-white hover:bg-red-600"
                        >
                            Retry
                        </button>
                        <button
                            onClick={() => dispatch(clearSaveError())}
                            style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#ef4444', fontSize: '18px', lineHeight: 1, padding: '0 4px' }}
                            aria-label="Dismiss"
                        >
                            ×
                        </button>
                    </div>
                </div>
            )}

            {/* Editor Layout — Two Column (Matching Cover Letter Editor) */}
            <div style={{ width: '100%', height: 'calc(100vh - 65px)', overflow: 'hidden' }}>
                <div className="editor-layout" style={{
                    display: 'grid',
                    gridTemplateColumns: '1fr 1fr',
                    height: '100%',
                    overflow: 'hidden',
                }}>
                    {/* Left: Editor Panel */}
                    <div style={{ background: '#fff', height: '100%', overflow: 'auto', minWidth: 0 }}>
                        <EditorPanel />
                    </div>

                    {/* Right: Preview Panel */}
                    <div className="preview-panel-container" style={{
                        background: '#F3F1E4',
                        height: '100%',
                        overflow: 'hidden',
                        minWidth: 0,
                    }}>
                        {(() => {
                            console.log('ResumeEditor - Rendering PreviewPanel with:', {
                                hasTemplateHtml: !!templateHtml,
                                templateHtmlLength: templateHtml?.length,
                                templateHtmlPreview: templateHtml?.substring(0, 100),
                            });
                            return null;
                        })()}
                        <PreviewPanel
                            templateHtml={templateHtml}
                            canUndo={canUndo}
                            canRedo={canRedo}
                            onUndo={handleUndo}
                            onRedo={handleRedo}
                            onRefreshPreview={handleRefreshPreview}
                        />
                    </div>
                </div>
            </div>

            {/* Toast Notification */}
            {toast && (
                <SuccessToast
                    message={toast.message}
                    type={toast.type}
                    onClose={() => setToast(null)}
                />
            )}

            {/* Full-page loading feedback for manual Save Draft */}
            {isSavingDraftManual && (
                <div
                    style={{
                        position: 'fixed',
                        inset: 0,
                        background: 'rgba(255,255,255,0.7)',
                        zIndex: 12000,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                    }}
                    aria-live="polite"
                >
                    <div style={{ textAlign: 'center', color: '#111827' }}>
                        <div className="mx-auto mb-3 h-10 w-10 animate-spin rounded-full border-4 border-gray-200 border-t-emerald-600" />
                        <p style={{ margin: 0, fontSize: '14px', fontWeight: 600 }}>Saving your draft...</p>
                    </div>
                </div>
            )}

            {/* Save Version Modal */}
            <SaveVersionModal
                isOpen={showSaveVersionModal}
                onClose={() => setShowSaveVersionModal(false)}
                resumeId={parseInt(id ?? '0', 10)}
                currentContent={content}
                templateId={templateId ?? 1}
                triggerSave={triggerSave}
                onSuccess={() => setToast({ message: 'Version saved successfully', type: 'success' })}
                onError={() => setToast({ message: 'Failed to save version. Please try again.', type: 'error' })}
                onRefreshPreview={handleRefreshPreview}
            />

            {/* Load Example Modal */}
            <LoadExampleModal
                isOpen={showLoadExampleModal}
                onClose={() => setShowLoadExampleModal(false)}
                resumeId={parseInt(id ?? '0', 10)}
                templateId={templateId ?? 1}
                triggerSave={triggerSave}
                onSuccess={() => setToast({ message: 'Example loaded successfully', type: 'success' })}
                onError={(warning) =>
                    setToast(
                        warning
                            ? { message: 'Example loaded, but auto-save failed.', type: 'error' }
                            : { message: 'Failed to load example. Please try again.', type: 'error' }
                    )
                }
            />

            {/* Version History Panel */}
            <VersionHistoryPanel
                isOpen={showVersionHistoryPanel}
                onClose={() => setShowVersionHistoryPanel(false)}
                resumeId={parseInt(id ?? '0', 10)}
                templateId={templateId ?? 1}
                onSuccess={() => setToast({ message: 'Version restored successfully', type: 'success' })}
                onError={() => setToast({ message: 'Failed to restore version. Please try again.', type: 'error' })}
                onRefreshPreview={handleRefreshPreview}
            />

            {/* Responsive Styles */}
            <style>
                {`
                    @media (max-width: 1024px) {
                        .resume-editor .editor-layout {
                            grid-template-columns: 1fr !important;
                        }
                        .resume-editor .preview-panel-container {
                            display: none;
                        }
                    }
                    @media (max-width: 768px) {
                        .resume-editor .header-controls {
                            flex-direction: column;
                            align-items: stretch !important;
                        }
                        .resume-editor .header-controls > div {
                            width: 100%;
                            justify-content: space-between;
                        }
                    }
                `}
            </style>
        </div>
    );
};

export default ResumeEditor;
