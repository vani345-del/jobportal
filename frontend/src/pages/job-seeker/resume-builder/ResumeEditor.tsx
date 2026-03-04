import React, { useEffect, useState, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useSelector, useDispatch } from 'react-redux';
import { useAuth } from '@clerk/clerk-react';
import type { RootState, AppDispatch } from '../../../store';

import { SuccessToast } from '../my-jobs/components/SuccessToast';
import {
    loadResume,
    selectResumeContent,
    selectTemplateId,
    selectHasUnsavedChanges,
    selectSaveError,
    setCompleteness,
    setSaveError,
    type ResumeContent,
} from '../../../store/slices/resume-builder/editorSlice';
import {
    fetchResumeTemplates,
    selectResumeTemplates,
    selectResumeTemplatesStatus,
} from '../../../store/slices/resume-builder/templatesSlice';
import { resumeBuilderApi } from './api/resumeBuilderApi';
import { useAutoSave } from './hooks/useAutoSave';
import { useEditHistory } from './hooks/useEditHistory';
import { useCompletenessCalculator } from './hooks/useCompletenessCalculator';
import EditorPanel from './components/EditorPanel';
import PreviewPanel from './components/PreviewPanel';
import CompletenessIndicator from './components/CompletenessIndicator';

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
    const [showDownloadMenu, setShowDownloadMenu] = useState(false);
    const [isDownloadingPDF, setIsDownloadingPDF] = useState(false);
    const [isDownloadingDOCX, setIsDownloadingDOCX] = useState(false);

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

    const handleDownloadPDF = async () => {
        if (!id) return;
        setIsDownloadingPDF(true);
        setShowDownloadMenu(false);
        try {
            const token = await getToken();
            if (!token) throw new Error('Authentication required');
            const blob = await resumeBuilderApi.downloadPDF(parseInt(id), token);
            const url = window.URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url;
            link.download = `resume.pdf`;
            document.body.appendChild(link);
            link.click();
            link.remove();
            window.URL.revokeObjectURL(url);
            setToast({ message: 'PDF downloaded successfully!', type: 'success' });
        } catch (err: any) {
            setToast({ message: err.message || 'Failed to download PDF', type: 'error' });
        } finally {
            setIsDownloadingPDF(false);
        }
    };

    const handleDownloadDOCX = async () => {
        if (!id) return;
        setIsDownloadingDOCX(true);
        setShowDownloadMenu(false);
        try {
            const token = await getToken();
            if (!token) throw new Error('Authentication required');
            const blob = await resumeBuilderApi.downloadDOCX(parseInt(id), token);
            const url = window.URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url;
            link.download = `resume.docx`;
            document.body.appendChild(link);
            link.click();
            link.remove();
            window.URL.revokeObjectURL(url);
            setToast({ message: 'Word document downloaded successfully!', type: 'success' });
        } catch (err: any) {
            setToast({ message: err.message || 'Failed to download Word document', type: 'error' });
        } finally {
            setIsDownloadingDOCX(false);
        }
    };

    // Close download menu when clicking outside
    useEffect(() => {
        if (!showDownloadMenu) return;
        const handler = () => setShowDownloadMenu(false);
        document.addEventListener('mousedown', handler);
        return () => document.removeEventListener('mousedown', handler);
    }, [showDownloadMenu]);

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
                const resumeContent: ResumeContent = {
                    personal_info: {
                        first_name: user.first_name || '',
                        last_name: user.last_name || '',
                        headline: resume.headline || user.current_position || '',
                        phone: user.contact_number || '',
                        email: user.email || '',
                        linkedin: user.linkedin_url || '',
                        website: user.website_url || '',
                        address: user.location || '',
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
                    educations: (resume.educations || []).map((edu: any) => ({
                        id: edu.id,
                        institution: edu.school_name || '',
                        degree: edu.degree || '',
                        field_of_study: edu.field_of_study?.name || edu.field_of_study || '',
                        start_date: edu.start_date || '',
                        end_date: edu.end_date || '',
                        description: edu.description || '',
                    })),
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
                        publisher: pub.publisher || '',
                        publication_date: pub.publication_date || '',
                        url: pub.url || '',
                        description: pub.description || '',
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

    /**
     * Handle back navigation.
     */
    const handleBack = () => {
        navigate('/resume-builder/templates');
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

                            {/* Menu Button */}
                            <button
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

                            {/* Save Button */}
                            <button
                                onClick={() => triggerSave()}
                                disabled={saveStatus === 'Saving...'}
                                style={{
                                    background: 'white',
                                    border: '1px solid #e5e7eb',
                                    borderRadius: '6px',
                                    padding: '6px 16px',
                                    fontSize: '14px',
                                    fontWeight: 500,
                                    cursor: saveStatus === 'Saving...' ? 'not-allowed' : 'pointer',
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '6px',
                                    color: saveStatus === 'Saving...' ? '#9ca3af' : '#374151',
                                }}
                            >
                                {saveStatus === 'Saving...' ? 'Saving...' : 'Save'}
                                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M8 7H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-3m-1 4l-3 3m0 0l-3-3m3 3V4" />
                                </svg>
                            </button>

                            {/* Download Button → navigates to styled download page */}
                            <button
                                onClick={() => navigate(`/resume-builder/success/${id}`)}
                                style={{
                                    background: '#10B981',
                                    color: 'white',
                                    border: 'none',
                                    borderRadius: '6px',
                                    padding: '6px 16px',
                                    fontSize: '14px',
                                    fontWeight: 500,
                                    cursor: 'pointer',
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '6px',
                                    transition: 'background 0.15s',
                                    whiteSpace: 'nowrap',
                                    flexShrink: 0,
                                }}
                                onMouseEnter={(e) => (e.currentTarget as HTMLElement).style.background = '#059669'}
                                onMouseLeave={(e) => (e.currentTarget as HTMLElement).style.background = '#10B981'}
                            >
                                Download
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
                    <button
                        onClick={() => {
                            dispatch(setSaveError(null as unknown as string));
                            triggerSave();
                        }}
                        className="rounded-md bg-red-500 px-3 py-1.5 text-xs font-medium text-white hover:bg-red-600"
                    >
                        Retry
                    </button>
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
