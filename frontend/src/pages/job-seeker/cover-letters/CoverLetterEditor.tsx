import React, { useEffect, useState, useRef } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { useAuth } from '@clerk/clerk-react';
import {
    fetchCoverLetterById,
    selectCurrentCoverLetter,
    selectCoverLettersStatus,
    selectCoverLettersError,
    switchTemplate,
    updateCoverLetter,
    aiRegenerateCoverLetter,
} from '../../../store/slices/cover-letters/coverLettersSlice';
import {
    loadContent,
    updateContent,
    resetEditor,
} from '../../../store/slices/cover-letters/editorSlice';
import { useEditorState } from './hooks/useEditorState';
import {
    fetchTemplates,
    selectTemplates,
} from '../../../store/slices/cover-letters/templatesSlice';
import { EditorPanel } from './components/EditorPanel';
import { PreviewPanel } from './components/PreviewPanel';
import { useAutoSave } from './hooks/useAutoSave';
import type { AppDispatch } from '../../../store';
import DashboardNavbar from '../../../components/layout/DashboardNavbar';

export const CoverLetterEditor: React.FC = () => {
    const { id } = useParams<{ id: string }>();
    const navigate = useNavigate();
    const location = useLocation();
    const dispatch = useDispatch<AppDispatch>();
    const { getToken } = useAuth();

    const coverLetter = useSelector(selectCurrentCoverLetter);
    const status = useSelector(selectCoverLettersStatus);
    const error = useSelector(selectCoverLettersError);
    const templates = useSelector(selectTemplates);

    const { content, saveStatus, isSaving } = useEditorState();

    const [isSwitchingTemplate, setIsSwitchingTemplate] = useState(false);
    const [isAIMagicLoading, setIsAIMagicLoading] = useState(false);
    const [coverLetterName, setCoverLetterName] = useState('');
    const [isSavingDraftManual, setIsSavingDraftManual] = useState(false);
    const [isSavingCompletedManual, setIsSavingCompletedManual] = useState(false);
    const [isPreparingDownload, setIsPreparingDownload] = useState<'pdf' | 'docx' | null>(null);
    const [showDownloadMenu, setShowDownloadMenu] = useState(false);
    const [selectedFont, setSelectedFont] = useState('Noto Sans');
    const downloadMenuRef = useRef<HTMLDivElement>(null);
    const [showExistingMessage, setShowExistingMessage] = useState(
        Boolean((location.state as { fromExistingCoverLetterByJob?: boolean } | null)?.fromExistingCoverLetterByJob)
    );

    // Undo/Redo history
    const historyRef = useRef<Record<string, string>[]>([]);
    const historyIndexRef = useRef(-1);
    const isUndoRedoRef = useRef(false);

    // Enable auto-save
    useAutoSave();

    // Fetch cover letter on mount
    useEffect(() => {
        const fetchData = async () => {
            if (!id) {
                navigate('/cover-letters/my-cover-letters');
                return;
            }

            try {
                const token = await getToken();
                if (!token) {
                    navigate('/sign-in');
                    return;
                }

                await dispatch(fetchCoverLetterById({ id: parseInt(id), token })).unwrap();
            } catch (error) {
                console.error('Failed to fetch cover letter:', error);
            }
        };

        fetchData();
    }, [id, dispatch, getToken, navigate]);

    // Load content into editor when cover letter is fetched
    useEffect(() => {
        if (coverLetter) {
            const currentDate = new Date().toLocaleDateString('en-US', {
                year: 'numeric',
                month: 'long',
                day: 'numeric',
            });
            dispatch(
                loadContent({
                    coverLetterId: coverLetter.id,
                    content: {
                        ...coverLetter.generated_content,
                        date: coverLetter.generated_content?.date || currentDate,
                    },
                })
            );
            setCoverLetterName(coverLetter.job_title || 'Cover Letter');
        }
    }, [coverLetter, dispatch]);

    useEffect(() => {
        const handleClickOutside = (e: MouseEvent) => {
            if (downloadMenuRef.current && !downloadMenuRef.current.contains(e.target as Node)) {
                setShowDownloadMenu(false);
            }
        };

        if (showDownloadMenu) {
            document.addEventListener('mousedown', handleClickOutside);
        }

        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, [showDownloadMenu]);

    // Fetch templates
    useEffect(() => {
        const fetchTemplatesList = async () => {
            if (templates.length === 0) {
                try {
                    const token = await getToken();
                    if (token) {
                        await dispatch(fetchTemplates(token)).unwrap();
                    }
                } catch (error) {
                    console.error('Failed to fetch templates:', error);
                }
            }
        };
        fetchTemplatesList();
    }, [dispatch, getToken, templates.length]);

    // Cleanup editor on unmount
    useEffect(() => {
        return () => {
            dispatch(resetEditor());
        };
    }, [dispatch]);

    // Monitor coverLetter changes (for template switching)
    useEffect(() => {
        console.log('📊 CoverLetter state updated:', {
            coverLetterId: coverLetter?.id,
            templateId: coverLetter?.template_id,
            templateName: coverLetter?.template?.name,
            htmlCodeLength: coverLetter?.template?.html_code?.length || 0
        });
    }, [coverLetter?.template_id, coverLetter?.template?.name]);

    // Force re-render when template changes
    useEffect(() => {
        console.log('🔄 Template ID changed, component should re-render');
    }, [coverLetter?.template_id]);

    // Track content history for undo/redo
    useEffect(() => {
        if (isUndoRedoRef.current) {
            isUndoRedoRef.current = false;
            return;
        }
        if (content && Object.keys(content).length > 0) {
            // Remove future states if we're in the middle of history
            if (historyIndexRef.current < historyRef.current.length - 1) {
                historyRef.current = historyRef.current.slice(0, historyIndexRef.current + 1);
            }
            historyRef.current.push({ ...content });
            historyIndexRef.current = historyRef.current.length - 1;

            // Keep history manageable
            if (historyRef.current.length > 50) {
                historyRef.current.shift();
                historyIndexRef.current--;
            }
        }
    }, [content]);

    const handleContentChange = (field: string, value: string) => {
        dispatch(updateContent({ field, value }));
    };

    const handleUndo = () => {
        if (historyIndexRef.current > 0) {
            historyIndexRef.current--;
            isUndoRedoRef.current = true;
            const prevState = historyRef.current[historyIndexRef.current];
            dispatch(loadContent({ coverLetterId: coverLetter?.id || 0, content: prevState }));
        }
    };

    const handleRedo = () => {
        if (historyIndexRef.current < historyRef.current.length - 1) {
            historyIndexRef.current++;
            isUndoRedoRef.current = true;
            const nextState = historyRef.current[historyIndexRef.current];
            dispatch(loadContent({ coverLetterId: coverLetter?.id || 0, content: nextState }));
        }
    };

    const handleTemplateSwitch = async (templateId: number) => {
        console.log('🔄 Template switch initiated:', {
            currentTemplateId: coverLetter?.template_id,
            newTemplateId: templateId,
            currentTemplate: coverLetter?.template?.name
        });

        if (!coverLetter || templateId === coverLetter.template_id) {
            console.log('⚠️ Template switch skipped - same template or no cover letter');
            return;
        }

        setIsSwitchingTemplate(true);
        try {
            const token = await getToken();
            if (!token) {
                console.log('❌ No auth token available');
                navigate('/sign-in');
                return;
            }

            console.log('📤 Dispatching switchTemplate action...');
            // Switch template - this preserves the AI-generated content
            const result = await dispatch(
                switchTemplate({ id: coverLetter.id, templateId, token })
            ).unwrap();

            console.log('✅ Template switched successfully:', {
                newTemplateId: result.template_id,
                newTemplateName: result.template?.name,
                htmlCodeLength: result.template?.html_code?.length || 0
            });
            // Redux state is updated, component will re-render with new template
        } catch (error: any) {
            console.error('❌ Failed to switch template:', {
                error: error.message,
                payload: error.payload
            });
        } finally {
            setIsSwitchingTemplate(false);
        }
    };

    const isBusy = Boolean(
        isSaving ||
        isAIMagicLoading ||
        isSwitchingTemplate ||
        isPreparingDownload ||
        isSavingDraftManual ||
        isSavingCompletedManual
    );

    const handleSaveWithStatus = async (nextStatus: 'draft' | 'completed') => {
        if (!coverLetter || !coverLetterName.trim()) return;

        try {
            if (nextStatus === 'draft') {
                setIsSavingDraftManual(true);
            } else {
                setIsSavingCompletedManual(true);
            }

            const token = await getToken();
            if (!token) return;

            await dispatch(
                updateCoverLetter({
                    id: coverLetter.id,
                    dto: {
                        generated_content: content,
                        title: coverLetterName.trim(),
                        status: nextStatus,
                    },
                    token,
                })
            ).unwrap();
        } catch (error) {
            console.error('Failed to save cover letter title/content:', error);
        } finally {
            setIsSavingDraftManual(false);
            setIsSavingCompletedManual(false);
        }
    };

    const downloadFile = (blob: Blob, filename: string) => {
        const url = URL.createObjectURL(blob);
        const anchor = document.createElement('a');
        anchor.href = url;
        anchor.download = filename;
        document.body.appendChild(anchor);
        anchor.click();
        anchor.remove();
        URL.revokeObjectURL(url);
    };

    const handleDownload = async (format: 'pdf' | 'docx') => {
        if (!coverLetter || isBusy) return;

        await handleSaveWithStatus('completed');
        setShowDownloadMenu(false);
        setIsPreparingDownload(format);
        try {
            const token = await getToken();
            if (!token) {
                navigate('/sign-in');
                return;
            }

            const response = format === 'pdf'
                ? await fetch(`${(import.meta.env.VITE_API_URL || 'http://localhost:3000').replace(/\/$/, '')}/api/cover-letters/${coverLetter.id}/download/pdf`, {
                    method: 'POST',
                    headers: { Authorization: `Bearer ${token}` },
                })
                : await fetch(`${(import.meta.env.VITE_API_URL || 'http://localhost:3000').replace(/\/$/, '')}/api/cover-letters/${coverLetter.id}/download/docx`, {
                    method: 'POST',
                    headers: { Authorization: `Bearer ${token}` },
                });

            if (!response.ok) {
                throw new Error('Download failed');
            }

            const blob = await response.blob();
            const ext = format === 'pdf' ? 'pdf' : 'docx';
            const safeName = (coverLetterName || 'cover_letter').trim().replace(/\s+/g, '_');

            downloadFile(blob, `${safeName}.${ext}`);
        } catch (error) {
            console.error('Download error:', error);
        } finally {
            setIsPreparingDownload(null);
        }
    };

    const handleAIMagic = async () => {
        if (!coverLetter || isBusy) return;
        setIsAIMagicLoading(true);
        try {
            const token = await getToken();
            if (!token) {
                navigate('/sign-in');
                return;
            }

            await handleSaveWithStatus('draft');

            const regenerated = await dispatch(
                aiRegenerateCoverLetter({ id: coverLetter.id, token })
            ).unwrap();

            dispatch(
                loadContent({
                    coverLetterId: coverLetter.id,
                    content: {
                        ...regenerated.generated_content,
                        date: regenerated.generated_content?.date || content.date,
                    },
                })
            );
        } catch (error) {
            console.error('AI Magic failed:', error);
        } finally {
            setIsAIMagicLoading(false);
        }
    };

    if (status === 'loading') {
        return (
            <div className="min-h-screen bg-[#F3F1E4]">
                <DashboardNavbar />
                <div className="flex min-h-[calc(100vh-80px)] items-center justify-center">
                    <div className="text-center">
                        <div className="mb-4 inline-block h-12 w-12 animate-spin rounded-full border-4 border-emerald-200 border-t-emerald-600"></div>
                        <p className="text-gray-600">Loading cover letter...</p>
                    </div>
                </div>
            </div>
        );
    }

    if (status === 'failed' || !coverLetter) {
        return (
            <div className="min-h-screen bg-[#F3F1E4] px-4">
                <DashboardNavbar />
                <div className="flex min-h-[calc(100vh-80px)] items-center justify-center">
                    <div className="text-center">
                        <div className="mb-4 flex justify-center">
                            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-red-100">
                                <svg className="h-8 w-8 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                                </svg>
                            </div>
                        </div>
                        <h2 className="mb-2 text-2xl font-bold text-gray-900">Failed to Load Cover Letter</h2>
                        <p className="mb-6 text-gray-600">{error || 'You do not have access to this cover letter'}</p>
                        <button
                            onClick={() => navigate('/cover-letters/my-cover-letters')}
                            className="rounded-lg bg-emerald-600 px-6 py-2 text-sm font-medium text-white hover:bg-emerald-700"
                        >
                            Back to My Cover Letters
                        </button>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className="cover-letter-editor min-h-screen bg-white">
            <DashboardNavbar />
            {/* Header Bar */}
            <div style={{
                background: 'white',
                borderBottom: '1px solid #e5e7eb',
                padding: '12px 24px',
                position: 'sticky',
                top: '80px',
                zIndex: 50,
            }}>
                <div style={{ maxWidth: '1920px', margin: '0 auto' }}>
                    {/* Top row: Back + Title + Finish Now */}
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                            <button
                                onClick={() => navigate('/cover-letters/my-cover-letters')}
                                style={{
                                    background: 'none',
                                    border: 'none',
                                    cursor: 'pointer',
                                    padding: '4px',
                                    color: '#6b7280',
                                    display: 'flex',
                                    alignItems: 'center',
                                }}
                            >
                                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
                                </svg>
                            </button>
                            <div style={{ minWidth: 0, overflow: 'hidden' }}>
                                <input
                                    type="text"
                                    value={coverLetterName}
                                    onChange={(e) => setCoverLetterName(e.target.value)}
                                    placeholder="cover_letter_name"
                                    style={{
                                        width: '100%',
                                        border: '1px solid #d1d5db',
                                        borderRadius: '6px',
                                        padding: '6px 10px',
                                        fontSize: '14px',
                                        fontWeight: 700,
                                        color: '#1f2937',
                                        background: '#ffffff',
                                    }}
                                />
                                <p style={{ fontSize: '12px', color: '#9ca3af', margin: 0, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                    File name for PDF/DOCX • {saveStatus || 'Ready'}
                                </p>
                            </div>
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                            <button
                                onClick={() => handleSaveWithStatus('draft')}
                                disabled={isBusy}
                                style={{
                                    background: 'white',
                                    border: '1px solid #e5e7eb',
                                    borderRadius: '6px',
                                    padding: '6px 16px',
                                    fontSize: '14px',
                                    fontWeight: 500,
                                    cursor: isBusy ? 'not-allowed' : 'pointer',
                                    color: isBusy ? '#9ca3af' : '#374151',
                                }}
                            >
                                {isSavingDraftManual ? 'Saving Draft...' : 'Save Draft'}
                            </button>

                            <button
                                onClick={() => handleSaveWithStatus('completed')}
                                disabled={isBusy}
                                style={{
                                    background: 'white',
                                    border: '1px solid #e5e7eb',
                                    borderRadius: '6px',
                                    padding: '6px 16px',
                                    fontSize: '14px',
                                    fontWeight: 500,
                                    cursor: isBusy ? 'not-allowed' : 'pointer',
                                    color: isBusy ? '#9ca3af' : '#374151',
                                }}
                            >
                                {isSavingCompletedManual ? 'Saving...' : 'Save'}
                            </button>

                            {/* Three dot menu placeholder */}
                            <button style={{
                                background: '#f3f4f6',
                                border: 'none',
                                borderRadius: '8px',
                                padding: '8px',
                                cursor: 'pointer',
                                display: 'flex',
                            }}>
                                <svg width="18" height="18" viewBox="0 0 24 24" fill="#6b7280">
                                    <circle cx="12" cy="5" r="1.5" />
                                    <circle cx="12" cy="12" r="1.5" />
                                    <circle cx="12" cy="19" r="1.5" />
                                </svg>
                            </button>

                            <div ref={downloadMenuRef} style={{ position: 'relative', flexShrink: 0 }}>
                                <button
                                    onClick={() => {
                                        if (!isBusy) {
                                            setShowDownloadMenu((prev) => !prev);
                                        }
                                    }}
                                    disabled={isBusy}
                                    style={{
                                        background: isBusy ? '#6ee7b7' : '#10B981',
                                        color: 'white',
                                        border: 'none',
                                        borderRadius: '6px',
                                        padding: '6px 16px',
                                        fontSize: '14px',
                                        fontWeight: 500,
                                        cursor: isBusy ? 'not-allowed' : 'pointer',
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: '6px',
                                    }}
                                >
                                    {isPreparingDownload ? `Downloading ${isPreparingDownload.toUpperCase()}...` : 'Download'}
                                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                        <path strokeLinecap="round" strokeLinejoin="round" d="M6 9l6 6 6-6" />
                                    </svg>
                                </button>

                                {showDownloadMenu && !isPreparingDownload && (
                                    <div
                                        style={{
                                            position: 'absolute',
                                            top: 'calc(100% + 6px)',
                                            right: 0,
                                            width: '220px',
                                            background: 'white',
                                            border: '1px solid #e5e7eb',
                                            borderRadius: '10px',
                                            boxShadow: '0 10px 24px rgba(0, 0, 0, 0.12)',
                                            zIndex: 120,
                                            overflow: 'hidden',
                                        }}
                                    >
                                        <button
                                            onClick={() => handleDownload('pdf')}
                                            style={{
                                                width: '100%',
                                                textAlign: 'left',
                                                border: 'none',
                                                background: '#f0fdf4',
                                                color: '#065f46',
                                                padding: '10px 14px',
                                                cursor: 'pointer',
                                                fontSize: '13px',
                                                fontWeight: 600,
                                            }}
                                        >
                                            PDF (Recommended)
                                        </button>
                                        <button
                                            onClick={() => handleDownload('docx')}
                                            style={{
                                                width: '100%',
                                                textAlign: 'left',
                                                border: 'none',
                                                borderTop: '1px solid #ecfeff',
                                                background: 'white',
                                                color: '#1f2937',
                                                padding: '10px 14px',
                                                cursor: 'pointer',
                                                fontSize: '13px',
                                                fontWeight: 500,
                                            }}
                                        >
                                            DOCX
                                        </button>
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {showExistingMessage && (
                <div className="border-b border-emerald-200 bg-emerald-50 px-4 py-3">
                    <div className="mx-auto flex w-full max-w-[1920px] items-center justify-between gap-4">
                        <p className="text-sm font-semibold text-emerald-900">
                            You already created this cover letter for this job. We opened your existing one.
                        </p>
                        <button
                            type="button"
                            onClick={() => setShowExistingMessage(false)}
                            className="rounded-md border border-emerald-300 bg-white px-3 py-1 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
                        >
                            Dismiss
                        </button>
                    </div>
                </div>
            )}

            {/* Editor Layout — Two Column */}
            <div style={{ width: '100%', height: 'calc(100vh - 145px)', overflow: 'hidden' }}>
                <div className="editor-layout" style={{
                    display: 'grid',
                    gridTemplateColumns: '1fr 1fr',
                    height: '100%',
                    overflow: 'hidden',
                }}>
                    {/* Left: Editor Panel */}
                    <div style={{ background: '#fff', height: '100%', overflow: 'auto', minWidth: 0 }}>
                        <EditorPanel
                            content={content}
                            onContentChange={handleContentChange}
                            saveStatus={saveStatus}
                            onAIMagicClick={handleAIMagic}
                            isAIMagicLoading={isAIMagicLoading}
                        />
                    </div>

                    {/* Right: Preview Panel */}
                    <div className="preview-panel-container" style={{
                        background: '#F3F1E4',
                        height: '100%',
                        overflow: 'hidden',
                        minWidth: 0,
                        position: 'relative',
                    }}>
                        <PreviewPanel
                            htmlTemplate={coverLetter.template?.html_code || ''}
                            content={content}
                            fontFamily={selectedFont}
                            selectedFont={selectedFont}
                            onFontChange={setSelectedFont}
                            templates={templates}
                            currentTemplateId={coverLetter.template_id}
                            onTemplateSwitch={handleTemplateSwitch}
                            isSwitchingTemplate={isSwitchingTemplate}
                            onUndo={handleUndo}
                            onRedo={handleRedo}
                            canUndo={historyIndexRef.current > 0}
                            canRedo={historyIndexRef.current < historyRef.current.length - 1}
                        />
                    </div>
                </div>
            </div>

            <style>
                {`
                    @media (max-width: 1024px) {
                        .cover-letter-editor .editor-layout {
                            grid-template-columns: 1fr !important;
                        }
                        .cover-letter-editor .preview-panel-container {
                            display: none;
                        }
                    }
                `}
            </style>
        </div>
    );
};
