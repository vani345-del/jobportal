import React, { useEffect, useState, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { useAuth } from '@clerk/clerk-react';
import {
    fetchCoverLetterById,
    selectCurrentCoverLetter,
    selectCoverLettersStatus,
    selectCoverLettersError,
    switchTemplate,
    updateCoverLetter,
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

const FONT_OPTIONS = [
    { label: 'Inter', value: 'Inter, sans-serif' },
    { label: 'Georgia', value: 'Georgia, serif' },
    { label: 'Times New Roman', value: '"Times New Roman", serif' },
    { label: 'Arial', value: 'Arial, sans-serif' },
    { label: 'Roboto', value: 'Roboto, sans-serif' },
    { label: 'Merriweather', value: 'Merriweather, serif' },
];

export const CoverLetterEditor: React.FC = () => {
    const { id } = useParams<{ id: string }>();
    const navigate = useNavigate();
    const dispatch = useDispatch<AppDispatch>();
    const { getToken } = useAuth();

    const coverLetter = useSelector(selectCurrentCoverLetter);
    const status = useSelector(selectCoverLettersStatus);
    const error = useSelector(selectCoverLettersError);
    const templates = useSelector(selectTemplates);

    const { content, saveStatus } = useEditorState();

    const [isSwitchingTemplate, setIsSwitchingTemplate] = useState(false);
    const [selectedFont, setSelectedFont] = useState(FONT_OPTIONS[0].value);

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
            dispatch(
                loadContent({
                    coverLetterId: coverLetter.id,
                    content: coverLetter.generated_content,
                })
            );
        }
    }, [coverLetter, dispatch]);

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

    const handleFinishNow = async () => {
        if (!coverLetter) return;

        try {
            const token = await getToken();
            if (!token) return;

            // Save current content before navigating
            await dispatch(
                updateCoverLetter({
                    id: coverLetter.id,
                    dto: { generated_content: content },
                    token,
                })
            ).unwrap();

            navigate(`/cover-letters/success/${coverLetter.id}`);
        } catch (error) {
            // Navigate anyway even if save fails
            navigate(`/cover-letters/success/${coverLetter.id}`);
        }
    };

    if (status === 'loading') {
        return (
            <div className="flex min-h-screen items-center justify-center bg-[#F3F1E4]">
                <div className="text-center">
                    <div className="mb-4 inline-block h-12 w-12 animate-spin rounded-full border-4 border-emerald-200 border-t-emerald-600"></div>
                    <p className="text-gray-600">Loading cover letter...</p>
                </div>
            </div>
        );
    }

    if (status === 'failed' || !coverLetter) {
        return (
            <div className="flex min-h-screen items-center justify-center bg-[#F3F1E4] px-4">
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
        );
    }

    return (
        <div className="cover-letter-editor min-h-screen bg-white">
            {/* Header Bar */}
            <div style={{
                background: 'white',
                borderBottom: '1px solid #e5e7eb',
                padding: '12px 24px',
                position: 'sticky',
                top: 0,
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
                            <div>
                                <h1 style={{ fontSize: '16px', fontWeight: 700, color: '#1f2937', margin: 0 }}>Cover Letter</h1>
                                <p style={{ fontSize: '12px', color: '#9ca3af', margin: 0 }}>
                                    ✏️ {coverLetter.company_name} • {saveStatus || 'Ready'}
                                </p>
                            </div>
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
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

                            {/* Finish Now Button */}
                            <button
                                onClick={handleFinishNow}
                                style={{
                                    background: '#10B981',
                                    color: 'white',
                                    border: 'none',
                                    borderRadius: '8px',
                                    padding: '10px 24px',
                                    fontSize: '14px',
                                    fontWeight: 600,
                                    cursor: 'pointer',
                                    transition: 'background 0.15s',
                                }}
                                onMouseEnter={(e) => (e.target as HTMLElement).style.background = '#059669'}
                                onMouseLeave={(e) => (e.target as HTMLElement).style.background = '#10B981'}
                            >
                                Finish Now
                            </button>
                        </div>
                    </div>
                </div>
            </div>

            {/* Editor Layout — Two Column */}
            <div style={{ width: '100%' }}>
                <div style={{
                    display: 'grid',
                    gridTemplateColumns: 'minmax(450px, 45%) 1fr',
                    minHeight: 'calc(100vh - 65px)',
                }}>
                    {/* Left: Editor Panel */}
                    <div style={{ background: '#fff' }}>
                        <EditorPanel
                            content={content}
                            onContentChange={handleContentChange}
                            saveStatus={saveStatus}
                        />
                    </div>

                    {/* Right: Preview Panel */}
                    <div style={{
                        background: '#F3F1E4',
                    }} key={`preview-${coverLetter.template_id}`}>
                        <PreviewPanel
                            key={`preview-panel-${coverLetter.template_id}`}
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
        </div>
    );
};
