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
    selectTemplatesStatus,
} from '../../../store/slices/cover-letters/templatesSlice';
import { EditorPanel } from './components/EditorPanel';
import { PreviewPanel } from './components/PreviewPanel';
import { useAutoSave } from './hooks/useAutoSave';
import { coverLettersApi } from './api/coverLettersApi';
import type { AppDispatch } from '../../../store';
import DashboardNavbar from '../../../components/layout/DashboardNavbar';

const MAX_DOCUMENT_NAME_LENGTH = 35;
const NAME_TOO_LONG_ERROR = '35 characters exceeded, please enter a shorter name';

const normalizeNamePart = (value?: string | null): string => {
    return (value || '')
        .replace(/[\r\n]/g, ' ')
        .replace(/\s+/g, ' ')
        .replace(/[\\/:*?"<>|]/g, '')
        .trim();
};

const buildDefaultCoverLetterName = (company?: string | null, jobRole?: string | null): string => {
    const safeCompany = normalizeNamePart(company);
    const safeJobRole = normalizeNamePart(jobRole);
    const raw = [safeCompany, safeJobRole].filter(Boolean).join('_') || safeJobRole || safeCompany || 'Cover Letter';
    return raw.slice(0, MAX_DOCUMENT_NAME_LENGTH);
};

const parseContentDispositionFilename = (contentDisposition: string | null): string | null => {
    if (!contentDisposition) return null;

    const utf8Match = contentDisposition.match(/filename\*=UTF-8''([^;]+)/i);
    if (utf8Match?.[1]) {
        try {
            return decodeURIComponent(utf8Match[1]);
        } catch {
            return utf8Match[1];
        }
    }

    const plainMatch = contentDisposition.match(/filename="?([^\"]+)"?/i);
    return plainMatch?.[1] || null;
};

const normalizeDownloadSegment = (value?: string | null, fallback = ''): string => {
    const normalized = (value || '')
        .replace(/[\\/:*?"<>|]+/g, '')
        .replace(/\s+/g, '_')
        .replace(/_+/g, '_')
        .replace(/^_+|_+$/g, '');
    return normalized || fallback;
};

const buildCoverLetterDownloadBaseName = (
    content: Record<string, string>,
    jobRole?: string | null,
): string => {
    const fullName = normalizeDownloadSegment(
        content.full_name || `${content.first_name || ''} ${content.last_name || ''}`,
        'User'
    );
    const role = normalizeDownloadSegment(jobRole || content.job_title, 'Role');
    return [fullName, 'CoverLetter', role].join('_');
};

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
    const templatesStatus = useSelector(selectTemplatesStatus);

    const { content, saveStatus, isSaving } = useEditorState();

    const [isSwitchingTemplate, setIsSwitchingTemplate] = useState(false);
    const [isAIMagicLoading, setIsAIMagicLoading] = useState(false);
    const [coverLetterName, setCoverLetterName] = useState('');
    const [isEditingName, setIsEditingName] = useState(false);
    const [isSavingDraftManual, setIsSavingDraftManual] = useState(false);
    const [isSavingCompletedManual, setIsSavingCompletedManual] = useState(false);
    const [isPreparingDownload, setIsPreparingDownload] = useState<'pdf' | 'docx' | null>(null);
    const [showDownloadMenu, setShowDownloadMenu] = useState(false);
    const [selectedDownloadFormat, setSelectedDownloadFormat] = useState<'pdf' | 'docx'>('pdf');
    const [selectedFont, setSelectedFont] = useState('Noto Sans');
    const [nameValidationError, setNameValidationError] = useState<string | null>(null);
    const downloadMenuRef = useRef<HTMLDivElement>(null);
    const nameInputRef = useRef<HTMLInputElement>(null);
    const nameManuallyEditedRef = useRef(false);
    const [showExistingMessage, setShowExistingMessage] = useState(
        Boolean((location.state as { fromExistingCoverLetterByJob?: boolean } | null)?.fromExistingCoverLetterByJob)
    );
    const [isInitialLoadDone, setIsInitialLoadDone] = useState(false);

    // Undo/Redo history
    const historyRef = useRef<Record<string, string>[]>([]);
    const historyIndexRef = useRef(-1);
    const isUndoRedoRef = useRef(false);

    // Enable auto-save
    useAutoSave();

    // Fetch cover letter on mount
    useEffect(() => {
        const fetchData = async () => {
            setIsInitialLoadDone(false);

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
            } finally {
                setIsInitialLoadDone(true);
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
            const defaultName = buildDefaultCoverLetterName(coverLetter.company_name, coverLetter.job_title);
            const loadedName = normalizeNamePart(coverLetter.job_title);
            setCoverLetterName((loadedName || defaultName).slice(0, MAX_DOCUMENT_NAME_LENGTH));
            setNameValidationError(null);
            nameManuallyEditedRef.current = false;
        }
    }, [coverLetter, dispatch]);

    const validateName = (value: string): string | null => {
        const trimmed = value.trim();
        if (!trimmed) return 'Name cannot be empty';
        if (trimmed.length > MAX_DOCUMENT_NAME_LENGTH) return NAME_TOO_LONG_ERROR;
        return null;
    };

    const ensureValidNameBeforePersist = (): string | null => {
        let candidate = coverLetterName.trim();

        if (!candidate && !nameManuallyEditedRef.current) {
            candidate = buildDefaultCoverLetterName(coverLetter?.company_name, coverLetter?.job_title);
            setCoverLetterName(candidate);
        }

        const validationError = validateName(candidate);
        if (validationError) {
            setNameValidationError(validationError);
            return null;
        }

        if (candidate !== coverLetterName) {
            setCoverLetterName(candidate);
        }
        setNameValidationError(null);
        return candidate;
    };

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
    const isDownloadBusy = Boolean(
        isAIMagicLoading ||
        isSwitchingTemplate ||
        isPreparingDownload ||
        isSavingDraftManual ||
        isSavingCompletedManual
    );

    const handleSaveWithStatus = async (nextStatus: 'draft' | 'completed'): Promise<boolean> => {
        if (!coverLetter) return false;

        const validName = ensureValidNameBeforePersist();
        if (!validName) return false;

        try {
            if (nextStatus === 'draft') {
                setIsSavingDraftManual(true);
            } else {
                setIsSavingCompletedManual(true);
            }

            const token = await getToken();
            if (!token) return false;

            await dispatch(
                updateCoverLetter({
                    id: coverLetter.id,
                    dto: {
                        generated_content: content,
                        title: validName,
                        status: nextStatus,
                    },
                    token,
                })
            ).unwrap();
            return true;
        } catch (error) {
            console.error('Failed to save cover letter title/content:', error);
            return false;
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
        if (!coverLetter || isDownloadBusy) return;

        const saved = await handleSaveWithStatus('completed');
        if (!saved) return;
        setShowDownloadMenu(false);
        setIsPreparingDownload(format);
        try {
            const token = await getToken();
            if (!token) {
                navigate('/sign-in');
                return;
            }

            const response = format === 'pdf'
                ? await coverLettersApi.downloadPDF(coverLetter.id, token)
                : await coverLettersApi.downloadDOCX(coverLetter.id, token);

            const blob = response.data as Blob;
            const ext = format === 'pdf' ? 'pdf' : 'docx';
            const responseHeaders = (response.headers || {}) as Record<string, string | undefined>;
            const contentDisposition = responseHeaders['content-disposition'] || responseHeaders['Content-Disposition'] || null;
            const serverFilename = parseContentDispositionFilename(contentDisposition);
            const fallbackName = `${buildCoverLetterDownloadBaseName(content, coverLetterName || coverLetter.job_title)}.${ext}`;
            const safeName = serverFilename || fallbackName;

            downloadFile(blob, safeName);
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

    const canSaveNameInline = !validateName(coverLetterName);

    if (!isInitialLoadDone || (status === 'loading' && !coverLetter)) {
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

    if ((isInitialLoadDone && status === 'failed' && !coverLetter) || (isInitialLoadDone && !coverLetter)) {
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
                                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                    <input
                                        ref={nameInputRef}
                                        type="text"
                                        value={coverLetterName}
                                        onChange={(e) => {
                                            nameManuallyEditedRef.current = true;
                                            setCoverLetterName(e.target.value);
                                            setNameValidationError(validateName(e.target.value));
                                        }}
                                        placeholder="cover_letter_name"
                                        disabled={!isEditingName}
                                        style={{
                                            width: '220px',
                                            border: isEditingName ? '1px solid #10B981' : '1px solid #d1d5db',
                                            borderRadius: '6px',
                                            padding: '6px 10px',
                                            fontSize: '14px',
                                            fontWeight: 700,
                                            color: '#1f2937',
                                            background: isEditingName ? '#ffffff' : '#f9fafb',
                                            outline: 'none',
                                        }}
                                        onKeyDown={(e) => {
                                            if (e.key === 'Enter') {
                                                if (!canSaveNameInline) {
                                                    setNameValidationError(validateName(coverLetterName));
                                                    return;
                                                }
                                                setIsEditingName(false);
                                                handleSaveWithStatus('completed');
                                            }
                                        }}
                                    />
                                    {!isEditingName ? (
                                        <button
                                            onClick={() => { setIsEditingName(true); setTimeout(() => nameInputRef.current?.focus(), 50); }}
                                            title="Edit name"
                                            style={{ background: 'none', border: 'none', cursor: 'pointer', padding: '4px', color: '#6b7280', display: 'flex' }}
                                        >
                                            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                                <path strokeLinecap="round" strokeLinejoin="round" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                                            </svg>
                                        </button>
                                    ) : canSaveNameInline ? (
                                        <button
                                            onClick={() => { setIsEditingName(false); handleSaveWithStatus('completed'); }}
                                            title="Save name"
                                            style={{ background: '#10B981', border: 'none', borderRadius: '6px', cursor: 'pointer', padding: '5px 10px', color: 'white', fontSize: '12px', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '4px' }}
                                        >
                                            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                                                <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                                            </svg>
                                            Save
                                        </button>
                                    ) : null}
                                </div>
                                <p style={{ fontSize: '12px', color: '#9ca3af', margin: 0, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                    File name for PDF/DOCX • {saveStatus || 'Ready'}
                                </p>
                                {nameValidationError && (
                                    <p style={{ fontSize: '12px', color: '#dc2626', margin: '4px 0 0 0' }}>
                                        {nameValidationError}
                                    </p>
                                )}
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

                            <div ref={downloadMenuRef} style={{ position: 'relative', flexShrink: 0 }}>
                                <button
                                    onClick={() => { if (!isDownloadBusy) setShowDownloadMenu((prev) => !prev); }}
                                    disabled={isDownloadBusy}
                                    style={{
                                        background: isDownloadBusy ? '#6ee7b7' : '#10B981',
                                        color: 'white',
                                        border: 'none',
                                        borderRadius: '6px',
                                        padding: '6px 16px',
                                        fontSize: '14px',
                                        fontWeight: 500,
                                        cursor: isDownloadBusy ? 'not-allowed' : 'pointer',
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
                                            top: 'calc(100% + 8px)',
                                            right: 0,
                                            width: '280px',
                                            background: 'white',
                                            border: '1px solid #e5e7eb',
                                            borderRadius: '14px',
                                            boxShadow: '0 12px 32px rgba(0,0,0,0.12)',
                                            zIndex: 120,
                                            overflow: 'hidden',
                                            padding: '16px',
                                        }}
                                    >
                                        <p style={{ fontSize: '13px', fontWeight: 700, color: '#111827', margin: '0 0 8px 0' }}>File type</p>

                                        {/* Selected format display */}
                                        <div style={{
                                            display: 'flex',
                                            alignItems: 'center',
                                            gap: '10px',
                                            padding: '10px 12px',
                                            border: '1px solid #d1d5db',
                                            borderRadius: '8px',
                                            background: '#f9fafb',
                                            marginBottom: '12px',
                                        }}>
                                            <div style={{ width: '28px', height: '28px', background: selectedDownloadFormat === 'pdf' ? '#fee2e2' : '#dbeafe', borderRadius: '6px', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                                                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={selectedDownloadFormat === 'pdf' ? '#ef4444' : '#3b82f6'} strokeWidth="1.5">
                                                    <path strokeLinecap="round" strokeLinejoin="round" d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
                                                </svg>
                                            </div>
                                            <span style={{ fontSize: '13px', fontWeight: 600, color: '#111827', flex: 1 }}>
                                                {selectedDownloadFormat === 'pdf' ? 'PDF Standard' : 'Word (DOCX)'}
                                            </span>
                                            {selectedDownloadFormat === 'pdf' && (
                                                <span style={{ fontSize: '11px', fontWeight: 600, color: 'white', background: '#10B981', padding: '1px 7px', borderRadius: '20px' }}>Suggested</span>
                                            )}
                                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#6b7280" strokeWidth="2">
                                                <path strokeLinecap="round" strokeLinejoin="round" d="M6 9l6 6 6-6" />
                                            </svg>
                                        </div>

                                        {/* PDF Option */}
                                        <button
                                            onClick={() => setSelectedDownloadFormat('pdf')}
                                            style={{
                                                width: '100%',
                                                display: 'flex',
                                                alignItems: 'center',
                                                gap: '12px',
                                                padding: '12px',
                                                border: selectedDownloadFormat === 'pdf' ? '2px solid #10B981' : '1px solid #e5e7eb',
                                                borderRadius: '10px',
                                                background: selectedDownloadFormat === 'pdf' ? '#f0fdf4' : 'white',
                                                cursor: 'pointer',
                                                marginBottom: '8px',
                                                textAlign: 'left',
                                            }}
                                        >
                                            <div style={{ width: '36px', height: '36px', background: '#fee2e2', borderRadius: '8px', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                                                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#ef4444" strokeWidth="1.5">
                                                    <path strokeLinecap="round" strokeLinejoin="round" d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
                                                </svg>
                                            </div>
                                            <div style={{ flex: 1 }}>
                                                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                                    <span style={{ fontSize: '13px', fontWeight: 700, color: '#111827' }}>PDF</span>
                                                    <span style={{ fontSize: '11px', fontWeight: 600, color: 'white', background: '#10B981', padding: '1px 7px', borderRadius: '20px' }}>Suggested</span>
                                                </div>
                                                <span style={{ fontSize: '11px', color: '#6b7280' }}>Best for job applications</span>
                                            </div>
                                            {selectedDownloadFormat === 'pdf' && (
                                                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#10B981" strokeWidth="2.5">
                                                    <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                                                </svg>
                                            )}
                                        </button>

                                        {/* DOCX Option */}
                                        <button
                                            onClick={() => setSelectedDownloadFormat('docx')}
                                            style={{
                                                width: '100%',
                                                display: 'flex',
                                                alignItems: 'center',
                                                gap: '12px',
                                                padding: '12px',
                                                border: selectedDownloadFormat === 'docx' ? '2px solid #10B981' : '1px solid #e5e7eb',
                                                borderRadius: '10px',
                                                background: selectedDownloadFormat === 'docx' ? '#f0fdf4' : 'white',
                                                cursor: 'pointer',
                                                marginBottom: '14px',
                                                textAlign: 'left',
                                            }}
                                        >
                                            <div style={{ width: '36px', height: '36px', background: '#dbeafe', borderRadius: '8px', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                                                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#3b82f6" strokeWidth="1.5">
                                                    <path strokeLinecap="round" strokeLinejoin="round" d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
                                                </svg>
                                            </div>
                                            <div style={{ flex: 1 }}>
                                                <span style={{ fontSize: '13px', fontWeight: 700, color: '#111827', display: 'block' }}>Word (DOCX)</span>
                                                <span style={{ fontSize: '11px', color: '#6b7280' }}>Editable in Microsoft Word</span>
                                            </div>
                                            {selectedDownloadFormat === 'docx' && (
                                                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#10B981" strokeWidth="2.5">
                                                    <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                                                </svg>
                                            )}
                                        </button>

                                        {/* Download button — downloads selected format */}
                                        <button
                                            onClick={() => handleDownload(selectedDownloadFormat)}
                                            style={{
                                                width: '100%',
                                                padding: '12px',
                                                background: '#10B981',
                                                color: 'white',
                                                border: 'none',
                                                borderRadius: '10px',
                                                fontSize: '14px',
                                                fontWeight: 700,
                                                cursor: 'pointer',
                                            }}
                                        >
                                            Download {selectedDownloadFormat.toUpperCase()}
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
                            htmlTemplate={coverLetter!.template?.html_code || ''}
                            content={content}
                            fontFamily={selectedFont}
                            selectedFont={selectedFont}
                            onFontChange={setSelectedFont}
                            templates={templates}
                            templatesStatus={templatesStatus}
                            currentTemplateId={coverLetter!.template_id}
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
