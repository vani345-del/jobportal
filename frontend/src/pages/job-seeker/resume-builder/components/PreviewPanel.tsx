import React, { useRef, useEffect, useState, useCallback } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import type { RootState, AppDispatch } from '../../../../store';
import { useTemplateRenderer } from '../hooks/useTemplateRenderer';
import TemplateCard from './TemplateCard';
import {
    fetchResumeTemplates,
    selectResumeTemplates,
    selectResumeTemplatesStatus,
} from '../../../../store/slices/resume-builder/templatesSlice';
import {
    selectPreviewContent,
    selectIsPreviewLoading,
    selectSelectedFont,
    selectTemplateId,
    selectHiddenSections,
    selectSectionOrder,
    selectResumeId,
    selectCompleteness,
    setSelectedFont,
    setTemplateId,
} from '../../../../store/slices/resume-builder/editorSlice';
import type { ResumeContent } from '../types';
import { useAuth } from '@clerk/clerk-react';
import { resumeBuilderApi } from '../api/resumeBuilderApi';

/**
 * A4 document dimensions in pixels at 96 DPI
 * A4 is 210mm x 297mm = 8.27in x 11.69in
 * At 96 DPI: 794px x 1123px
 */
const A4_WIDTH = 794;
const A4_HEIGHT = 1123;

interface FontOption {
    value: string;
    name: string;
    description: string;
    atsLabel: 'Excellent ATS' | 'Good ATS';
    familyType: 'Sans-serif' | 'Serif';
    previewFamily: string;
    importUrl?: string;
}

const FONT_OPTIONS: FontOption[] = [
    {
        value: 'Liberation Sans',
        name: 'Liberation Sans',
        description: 'Top ATS choice, Arial equivalent',
        atsLabel: 'Excellent ATS',
        familyType: 'Sans-serif',
        previewFamily: '"Liberation Sans", Arial, sans-serif',
    },
    {
        value: 'Noto Sans',
        name: 'Noto Sans',
        description: 'Default font, excellent for all ATS systems',
        atsLabel: 'Excellent ATS',
        familyType: 'Sans-serif',
        previewFamily: '"Noto Sans", sans-serif',
        importUrl: 'https://fonts.googleapis.com/css2?family=Noto+Sans:wght@400;500;700&display=swap',
    },
    {
        value: 'DejaVu Sans',
        name: 'DejaVu Sans',
        description: 'Helvetica equivalent, clean and professional',
        atsLabel: 'Excellent ATS',
        familyType: 'Sans-serif',
        previewFamily: '"DejaVu Sans", Helvetica, Arial, sans-serif',
    },
    {
        value: 'Roboto',
        name: 'Roboto',
        description: 'Modern professional look, great readability',
        atsLabel: 'Excellent ATS',
        familyType: 'Sans-serif',
        previewFamily: '"Roboto", sans-serif',
        importUrl: 'https://fonts.googleapis.com/css2?family=Roboto:wght@300;400;500;700&display=swap',
    },
    {
        value: 'Liberation Serif',
        name: 'Liberation Serif (Times New Roman equivalent)',
        description: 'Times New Roman equivalent, traditional style',
        atsLabel: 'Good ATS',
        familyType: 'Serif',
        previewFamily: '"Liberation Serif", "Times New Roman", serif',
    },
    {
        value: 'Noto Serif',
        name: 'Noto Serif',
        description: 'Professional serif, conservative industries',
        atsLabel: 'Good ATS',
        familyType: 'Serif',
        previewFamily: '"Noto Serif", serif',
        importUrl: 'https://fonts.googleapis.com/css2?family=Noto+Serif:wght@400;500;700&display=swap',
    },
    {
        value: 'DejaVu Serif',
        name: 'DejaVu Serif',
        description: 'Classic serif, traditional look',
        atsLabel: 'Good ATS',
        familyType: 'Serif',
        previewFamily: '"DejaVu Serif", "Times New Roman", serif',
    },
    {
        value: 'Latin Modern Roman',
        name: 'Latin Modern Roman',
        description: 'Classic LaTeX font, academic and professional',
        atsLabel: 'Good ATS',
        familyType: 'Serif',
        previewFamily: '"Latin Modern Roman", "Times New Roman", serif',
    },
];

const getFontOption = (font?: string): FontOption | undefined => {
    return FONT_OPTIONS.find((item) => item.value === font);
};

const getFontImportCss = (font?: string): string => {
    const option = getFontOption(font);
    if (!option?.importUrl) return '';
    return `@import url('${option.importUrl}');`;
};

const getFontFamilyCss = (font?: string): string => {
    return getFontOption(font)?.previewFamily || 'Arial, sans-serif';
};

const FONT_IMPORTS_CSS = Array.from(
    new Set(FONT_OPTIONS.map((font) => font.importUrl).filter(Boolean) as string[])
)
    .map((url) => `@import url('${url}');`)
    .join('\n');

interface PreviewPanelProps {
    /** Template HTML with {{placeholder}} syntax. If not provided, reads from Redux. */
    templateHtml?: string | null;
    /** Resume content data. If not provided, reads from Redux. */
    content?: ResumeContent | null;
    /** Selected font family. If not provided, reads from Redux. */
    selectedFont?: string;
    /** Can undo */
    canUndo?: boolean;
    /** Can redo */
    canRedo?: boolean;
    /** Undo handler */
    onUndo?: () => void;
    /** Redo handler */
    onRedo?: () => void;
    /** Refresh preview handler — saves to DB, fetches, and updates previewContent */
    onRefreshPreview?: () => void;
}

/**
 * PreviewPanel component for the Resume Builder.
 * 
 * Renders the selected template HTML with user-entered data injected into placeholders.
 * Displays the preview in an iframe with proper A4 document scaling.
 * 
 * Features:
 * - Real-time preview updates on content changes
 * - Proper A4 document proportions with responsive scaling
 * - Font application from Redux state or props
 * - XSS-safe rendering via useTemplateRenderer hook
 * 
 * Requirements: 5.1, 5.2, 5.3, 5.4
 */
const PreviewPanel: React.FC<PreviewPanelProps> = ({
    templateHtml: templateHtmlProp,
    content: contentProp,
    selectedFont: selectedFontProp,
    canUndo = false,
    canRedo = false,
    onUndo,
    onRedo,
    onRefreshPreview,
}) => {
    const navigate = useNavigate();
    const dispatch = useDispatch<AppDispatch>();
    const { getToken } = useAuth();
    const containerRef = useRef<HTMLDivElement>(null);
    const [scale, setScale] = useState(1);
    const [isAtsCardVisible, setIsAtsCardVisible] = useState(true);
    const [isTemplateModalOpen, setIsTemplateModalOpen] = useState(false);
    const [isSwitchingTemplate, setIsSwitchingTemplate] = useState(false);
    const [isFontPickerOpen, setIsFontPickerOpen] = useState(false);
    const [atsWarning, setAtsWarning] = useState(false);
    const lastTemplateSwitchClickRef = useRef(0);

    // Read from Redux if props not provided
    const reduxContent = useSelector((state: RootState) => selectPreviewContent(state));
    const reduxSelectedFont = useSelector((state: RootState) => selectSelectedFont(state));
    const hiddenSections = useSelector((state: RootState) => selectHiddenSections(state));
    const sectionOrder = useSelector((state: RootState) => selectSectionOrder(state));
    const templates = useSelector((state: RootState) => selectResumeTemplates(state));
    const templatesStatus = useSelector((state: RootState) => selectResumeTemplatesStatus(state));
    const isPreviewLoading = useSelector((state: RootState) => selectIsPreviewLoading(state));
    const templateId = useSelector((state: RootState) => selectTemplateId(state));
    const resumeId = useSelector((state: RootState) => selectResumeId(state));
    const completenessPercent = useSelector((state: RootState) => selectCompleteness(state));

    // Use props if provided, otherwise fall back to Redux
    const content = contentProp ?? reduxContent;
    const selectedFont = selectedFontProp ?? reduxSelectedFont;
    const templateHtml = templateHtmlProp ?? null;
    const selectedFontOption = getFontOption(selectedFont) || FONT_OPTIONS[0];

    // Debug: Log content changes
    console.log('PreviewPanel - Content updated:', {
        hasContent: !!content,
        firstName: content?.personal_info?.first_name,
        experiencesCount: content?.experiences?.length,
        skillsCount: content?.skills?.length,
    });

    // Use the template renderer hook to get sanitized HTML with placeholders replaced
    const { renderedHtml } = useTemplateRenderer(
        templateHtml,
        content,
        selectedFont,
        undefined,
        hiddenSections,
        sectionOrder,
    );

    // Debug: Log rendered HTML
    console.log('PreviewPanel - Rendered HTML:', {
        hasRenderedHtml: !!renderedHtml,
        renderedHtmlLength: renderedHtml?.length,
        renderedHtmlPreview: renderedHtml?.substring(0, 200),
    });

    /**
     * Calculate the scale factor to fit A4 document in the container
     * while maintaining proper proportions.
     */
    const calculateScale = useCallback(() => {
        if (!containerRef.current) return;

        const containerWidth = containerRef.current.clientWidth;

        // Calculate scale to fit width with padding on left and right
        const horizontalPadding = 64; // 32px on each side
        const availableWidth = containerWidth - horizontalPadding;
        const scaleByWidth = availableWidth / A4_WIDTH;

        // Use width-based scale only, allow vertical scrolling
        // Limit maximum scale to 0.95 for better appearance
        const newScale = Math.min(scaleByWidth, 0.95);
        setScale(Math.max(newScale, 0.2)); // Minimum scale of 0.2
    }, []);

    // Recalculate scale on mount and window resize
    useEffect(() => {
        calculateScale();

        const handleResize = () => {
            calculateScale();
        };

        window.addEventListener('resize', handleResize);
        return () => window.removeEventListener('resize', handleResize);
    }, [calculateScale]);

    // Load templates if needed when modal opens
    useEffect(() => {
        if (isTemplateModalOpen && templatesStatus === 'idle') {
            const loadTemplates = async () => {
                const token = await getToken();
                if (token) {
                    dispatch(fetchResumeTemplates(token));
                }
            };
            loadTemplates();
        }
    }, [isTemplateModalOpen, templatesStatus, dispatch, getToken]);

    const handleTemplateSelect = async (templateId: number) => {
        // Guard against accidental rapid double-clicks on template cards.
        const now = Date.now();
        if (isSwitchingTemplate || now - lastTemplateSwitchClickRef.current < 1500) {
            return;
        }
        lastTemplateSwitchClickRef.current = now;

        try {
            console.log('Template selected:', templateId);
            setIsSwitchingTemplate(true);

            if (!resumeId) {
                console.error('No resume ID in Redux');
                setIsSwitchingTemplate(false);
                setIsTemplateModalOpen(false);
                return;
            }

            const token = await getToken();
            if (!token) {
                console.error('No auth token');
                setIsSwitchingTemplate(false);
                setIsTemplateModalOpen(false);
                return;
            }

            await resumeBuilderApi.switchTemplate(resumeId, { template_id: templateId }, token);
            console.log('Template switched successfully');

            // Update Redux state with new template ID
            dispatch(setTemplateId(templateId));

            // Refresh preview from DB with new template
            if (onRefreshPreview) {
                try { await onRefreshPreview(); } catch { /* best effort */ }
            }

            // Close modal and stop loading
            setIsTemplateModalOpen(false);
            setIsSwitchingTemplate(false);
        } catch (error) {
            console.error('Error switching template:', error);
            setIsSwitchingTemplate(false);
            setIsTemplateModalOpen(false);
        }
    };

    // Recalculate when container size might change
    useEffect(() => {
        const resizeObserver = new ResizeObserver(() => {
            calculateScale();
        });

        if (containerRef.current) {
            resizeObserver.observe(containerRef.current);
        }

        return () => resizeObserver.disconnect();
    }, [calculateScale]);

    /**
     * Generate the complete HTML document for the iframe.
     * Includes font styling and proper document structure.
     */
    const getIframeContent = (): string => {
        if (!renderedHtml) {
            return getEmptyStateHtml();
        }

        // The useTemplateRenderer already injects styles, but we ensure font is applied
        let result = renderedHtml;

        // Only import Roboto from Google Fonts if selected
        const fontImport = getFontImportCss(selectedFont);
        const fontFamily = getFontFamilyCss(selectedFont);

        // Additional font override to ensure consistency
        const fontOverrideStyles = `
            <style>
                ${fontImport}
                body, * {
                    font-family: ${fontFamily} !important;
                }
                body {
                    margin: 0;
                    box-sizing: border-box;
                    background: white;
                    min-height: 100%;
                }
            </style>
        `;

        // Insert font override styles
        if (result.includes('</head>')) {
            result = result.replace('</head>', `${fontOverrideStyles}</head>`);
        } else if (result.includes('<body')) {
            result = result.replace('<body', `${fontOverrideStyles}<body`);
        } else {
            result = fontOverrideStyles + result;
        }

        return result;
    };

    /**
     * Generate HTML for the empty state when no template is selected.
     */
    const getEmptyStateHtml = (): string => {
        return `
            <!DOCTYPE html>
            <html>
            <head>
                <style>
                    body {
                        font-family: ${selectedFont}, Arial, sans-serif;
                        margin: 0;
                        padding: 40px;
                        background: white;
                        color: #6b7280;
                        display: flex;
                        flex-direction: column;
                        align-items: center;
                        justify-content: center;
                        min-height: calc(100vh - 80px);
                        text-align: center;
                    }
                    .icon {
                        width: 64px;
                        height: 64px;
                        margin-bottom: 16px;
                        opacity: 0.5;
                    }
                    h3 {
                        margin: 0 0 8px;
                        font-size: 18px;
                        color: #374151;
                    }
                    p {
                        margin: 0;
                        font-size: 14px;
                    }
                </style>
            </head>
            <body>
                <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
                    <path stroke-linecap="round" stroke-linejoin="round" d="M19.5 14.25v-2.625a3.375 3.375 0 00-3.375-3.375h-1.5A1.125 1.125 0 0113.5 7.125v-1.5a3.375 3.375 0 00-3.375-3.375H8.25m0 12.75h7.5m-7.5 3H12M10.5 2.25H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 00-9-9z" />
                </svg>
                <h3>No Template Selected</h3>
                <p>Select a template to see your resume preview</p>
            </body>
            </html>
        `;
    };

    return (
        <div
            ref={containerRef}
            className="preview-panel-container"
            style={{
                flex: 1,
                display: 'flex',
                flexDirection: 'column',
                backgroundColor: '#F3F1E4',
                overflowY: 'auto',
                overflowX: 'hidden',
                minHeight: 0,
                height: '100%',
                position: 'relative',
            }}
        >
            <style>{FONT_IMPORTS_CSS}</style>

            {/* ATS Score Card */}
            {isAtsCardVisible && (
                <div style={{
                    backgroundColor: '#F4FFFC',
                    border: '1px solid #10B981',
                    borderRadius: '8px',
                    padding: '16px',
                    margin: '16px 24px 0 24px',
                    position: 'relative',
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: '16px'
                }}>
                    <button
                        onClick={() => setIsAtsCardVisible(false)}
                        style={{
                            position: 'absolute',
                            top: '12px',
                            right: '12px',
                            background: 'none',
                            border: 'none',
                            cursor: 'pointer',
                            color: '#6b7280',
                            padding: '4px'
                        }}
                    >
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                        </svg>
                    </button>

                    <div style={{ width: '60px', height: '60px', flexShrink: 0 }}>
                        <img
                            src="https://res.cloudinary.com/dinjlr7se/image/upload/v1772459985/Adobe_Express_-_file_16_1_aat7ae.png"
                            alt="ATS Meter"
                            style={{ width: '100%', height: '100%', objectFit: 'contain' }}
                        />
                    </div>

                    <div style={{ flex: 1, paddingRight: '24px' }}>
                        <h3 style={{ margin: '0 0 4px 0', fontSize: '16px', fontWeight: 600, color: '#1f2937' }}>
                            Ensure your resume stands out from the crowd
                        </h3>
                        <p style={{ margin: '0 0 12px 0', fontSize: '13px', color: '#4b5563', lineHeight: 1.4 }}>
                            Unlock an AI resume review, ATS analysis, and job match score to improve your chances.
                        </p>
                        {atsWarning && (
                            <div style={{
                                background: '#fef3c7',
                                border: '1px solid #f59e0b',
                                borderRadius: '6px',
                                padding: '8px 12px',
                                marginBottom: '10px',
                                fontSize: '12px',
                                color: '#92400e',
                                lineHeight: 1.4,
                            }}>
                                ⚠️ Please fill at least <strong>90%</strong> of your resume before checking the ATS score. Currently at <strong>{completenessPercent}%</strong>.
                            </div>
                        )}
                        <button style={{
                            backgroundColor: '#10B981',
                            color: 'white',
                            border: 'none',
                            borderRadius: '6px',
                            padding: '6px 16px',
                            fontSize: '13px',
                            fontWeight: 500,
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '8px'
                        }}
                            onClick={() => {
                                if (!resumeId) return;
                                if (completenessPercent < 90) {
                                    setAtsWarning(true);
                                    setTimeout(() => setAtsWarning(false), 5000);
                                    return;
                                }
                                setAtsWarning(false);
                                navigate('/ats-check/generating', {
                                    state: {
                                        resume_id: resumeId,
                                        from_editor: true,
                                        editor_resume_id: resumeId,
                                    }
                                });
                            }}>
                            Check Score
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                <path strokeLinecap="round" strokeLinejoin="round" d="M5 12h14M12 5l7 7-7 7" />
                            </svg>
                        </button>
                    </div>
                </div>
            )}

            {/* Top Controls Bar - Matching Cover Letter Editor */}
            <div style={{
                padding: '16px 24px',
                borderBottom: '1px solid #e5e7eb',
                background: 'white',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: '8px',
            }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0, flexWrap: 'wrap' }}>
                    {/* Font Selection Dropdown */}
                    <div style={{ position: 'relative' }}>
                        <button
                            type="button"
                            onClick={() => setIsFontPickerOpen((prev) => !prev)}
                            style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: '8px',
                                background: '#f9fafb',
                                borderRadius: '6px',
                                padding: '6px 12px',
                                border: '1px solid #e5e7eb',
                                cursor: 'pointer',
                                maxWidth: '380px',
                            }}
                            title="Choose resume font"
                        >
                            <span style={{ fontSize: '14px', fontWeight: 600, color: '#6b7280' }}>Aa</span>
                            <span style={{
                                fontSize: '13px',
                                color: '#111827',
                                whiteSpace: 'nowrap',
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                                maxWidth: '280px',
                            }}>
                                {selectedFontOption.name}
                            </span>
                            <span style={{
                                fontSize: '11px',
                                color: selectedFontOption.atsLabel === 'Excellent ATS' ? '#166534' : '#1e40af',
                                background: selectedFontOption.atsLabel === 'Excellent ATS' ? '#dcfce7' : '#dbeafe',
                                padding: '2px 8px',
                                borderRadius: '999px',
                                fontWeight: 600,
                            }}>
                                {selectedFontOption.atsLabel}
                            </span>
                            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#6b7280" strokeWidth="2" style={{ marginLeft: 'auto' }}>
                                <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                            </svg>
                        </button>
                    </div>

                    {/* Change Template Button */}
                    <button
                        onClick={() => setIsTemplateModalOpen(true)}
                        style={{
                            background: '#f9fafb',
                            border: '1px solid #e5e7eb',
                            borderRadius: '6px',
                            padding: '6px 12px',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '6px',
                            fontSize: '13px',
                            color: '#374151',
                        }}
                    >
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                        </svg>
                        Change Template
                    </button>

                    <div style={{ width: '1px', height: '24px', background: '#e5e7eb', margin: '0 4px' }} />

                    {/* Undo/Redo Buttons */}
                    <button
                        onClick={onUndo}
                        disabled={!canUndo}
                        style={{
                            background: canUndo ? '#f3f4f6' : '#f9fafb',
                            border: 'none',
                            borderRadius: '6px',
                            padding: '8px',
                            cursor: canUndo ? 'pointer' : 'not-allowed',
                            display: 'flex',
                            alignItems: 'center',
                            opacity: canUndo ? 1 : 0.4,
                            flexShrink: 0,
                        }}
                        title="Undo"
                    >
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#6b7280" strokeWidth="2">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M9 14l-4-4m0 0l4-4m-4 4h12.5a2.5 2.5 0 010 5H13" />
                        </svg>
                    </button>
                    <button
                        onClick={onRedo}
                        disabled={!canRedo}
                        style={{
                            background: canRedo ? '#f3f4f6' : '#f9fafb',
                            border: 'none',
                            borderRadius: '6px',
                            padding: '8px',
                            cursor: canRedo ? 'pointer' : 'not-allowed',
                            display: 'flex',
                            alignItems: 'center',
                            opacity: canRedo ? 1 : 0.4,
                            flexShrink: 0,
                        }}
                        title="Redo"
                    >
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#6b7280" strokeWidth="2">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M15 14l4-4m0 0l-4-4m4 4H7a2.5 2.5 0 000 5h6.5" />
                        </svg>
                    </button>
                </div>

                {/* Refresh Preview Button */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
                    <button
                        onClick={onRefreshPreview}
                        disabled={isPreviewLoading}
                        style={{
                            background: '#10B981',
                            color: 'white',
                            border: 'none',
                            borderRadius: '6px',
                            padding: '6px 12px',
                            cursor: isPreviewLoading ? 'not-allowed' : 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '6px',
                            fontSize: '13px',
                            fontWeight: 500,
                            opacity: isPreviewLoading ? 0.6 : 1,
                        }}
                    >
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
                            style={{ animation: isPreviewLoading ? 'spin 1s linear infinite' : 'none' }}>
                            <path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                        </svg>
                        {isPreviewLoading ? 'Refreshing...' : 'Refresh Preview'}
                    </button>
                </div>
            </div>

            {/* Centered Font Selection Modal */}
            {isFontPickerOpen && (
                <div
                    style={{
                        position: 'fixed',
                        top: 0,
                        left: 0,
                        right: 0,
                        bottom: 0,
                        backgroundColor: 'rgba(15, 23, 42, 0.45)',
                        zIndex: 10050,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        padding: '20px',
                    }}
                    onClick={(e) => {
                        if (e.target === e.currentTarget) {
                            setIsFontPickerOpen(false);
                        }
                    }}
                >
                    <div style={{
                        width: 'min(920px, 95vw)',
                        maxHeight: '84vh',
                        background: '#fff',
                        borderRadius: '14px',
                        border: '1px solid #e5e7eb',
                        boxShadow: '0 18px 40px rgba(0, 0, 0, 0.22)',
                        overflow: 'hidden',
                        display: 'flex',
                        flexDirection: 'column',
                    }}>
                        <div style={{
                            padding: '16px 18px',
                            borderBottom: '1px solid #e5e7eb',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: '10px',
                            background: '#f8fafc',
                        }}>
                            <div>
                                <div style={{ fontSize: '18px', fontWeight: 700, color: '#0f172a' }}>Choose Font Family</div>
                                <div style={{ fontSize: '12px', color: '#64748b' }}>ATS-friendly fonts with live preview for resume and download.</div>
                            </div>
                            <button
                                type="button"
                                onClick={() => setIsFontPickerOpen(false)}
                                style={{
                                    border: '1px solid #e2e8f0',
                                    background: '#fff',
                                    borderRadius: '8px',
                                    padding: '6px 10px',
                                    cursor: 'pointer',
                                    color: '#475569',
                                    fontWeight: 600,
                                }}
                            >
                                Close
                            </button>
                        </div>

                        <div style={{ padding: '14px 16px', overflowY: 'auto' }}>
                            <div style={{ fontSize: '13px', fontWeight: 700, color: '#111827', marginBottom: '8px' }}>Sans-serif Fonts (Best for ATS)</div>
                            {FONT_OPTIONS.filter((font) => font.familyType === 'Sans-serif').map((font) => {
                                const isSelected = selectedFont === font.value;
                                return (
                                    <button
                                        key={font.value}
                                        type="button"
                                        onClick={() => {
                                            dispatch(setSelectedFont(font.value));
                                            setIsFontPickerOpen(false);
                                        }}
                                        style={{
                                            width: '100%',
                                            textAlign: 'left',
                                            border: isSelected ? '2px solid #2563eb' : '1px solid #e5e7eb',
                                            borderRadius: '10px',
                                            padding: '10px 12px',
                                            marginBottom: '8px',
                                            background: isSelected ? '#eff6ff' : '#ffffff',
                                            cursor: 'pointer',
                                        }}
                                    >
                                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px' }}>
                                            <div style={{ fontSize: '14px', fontWeight: 700, color: '#111827' }}>{font.name}</div>
                                            <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                                                <span style={{ fontSize: '11px', color: '#166534', background: '#dcfce7', padding: '2px 8px', borderRadius: '999px', fontWeight: 600 }}>{font.atsLabel}</span>
                                                <span style={{ fontSize: '11px', color: '#6b7280' }}>{font.familyType}</span>
                                            </div>
                                        </div>
                                        <div style={{ fontSize: '12px', color: '#6b7280', marginTop: '2px' }}>{font.description}</div>
                                        <div style={{ fontSize: '22px', lineHeight: 1.2, color: '#111827', marginTop: '6px', fontFamily: font.previewFamily }}>The quick brown fox jumps over the lazy dog</div>
                                    </button>
                                );
                            })}

                            <div style={{ fontSize: '13px', fontWeight: 700, color: '#111827', margin: '12px 0 8px' }}>Serif Fonts (Traditional)</div>
                            {FONT_OPTIONS.filter((font) => font.familyType === 'Serif').map((font) => {
                                const isSelected = selectedFont === font.value;
                                return (
                                    <button
                                        key={font.value}
                                        type="button"
                                        onClick={() => {
                                            dispatch(setSelectedFont(font.value));
                                            setIsFontPickerOpen(false);
                                        }}
                                        style={{
                                            width: '100%',
                                            textAlign: 'left',
                                            border: isSelected ? '2px solid #2563eb' : '1px solid #e5e7eb',
                                            borderRadius: '10px',
                                            padding: '10px 12px',
                                            marginBottom: '8px',
                                            background: isSelected ? '#eff6ff' : '#ffffff',
                                            cursor: 'pointer',
                                        }}
                                    >
                                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px' }}>
                                            <div style={{ fontSize: '14px', fontWeight: 700, color: '#111827' }}>{font.name}</div>
                                            <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                                                <span style={{ fontSize: '11px', color: '#1e40af', background: '#dbeafe', padding: '2px 8px', borderRadius: '999px', fontWeight: 600 }}>{font.atsLabel}</span>
                                                <span style={{ fontSize: '11px', color: '#6b7280' }}>{font.familyType}</span>
                                            </div>
                                        </div>
                                        <div style={{ fontSize: '12px', color: '#6b7280', marginTop: '2px' }}>{font.description}</div>
                                        <div style={{ fontSize: '22px', lineHeight: 1.2, color: '#111827', marginTop: '6px', fontFamily: font.previewFamily }}>The quick brown fox jumps over the lazy dog</div>
                                    </button>
                                );
                            })}
                        </div>
                    </div>
                </div>
            )}

            {/* Document Container with A4 Scaling */}
            <div style={{
                display: 'flex',
                justifyContent: 'center',
                alignItems: 'flex-start',
                padding: '32px',
                backgroundColor: '#F3F1E4',
                position: 'relative',
            }}>
                <div style={{
                    width: A4_WIDTH,
                    height: 'auto',
                    minHeight: A4_HEIGHT,
                    transform: `scale(${scale})`,
                    transformOrigin: 'top center',
                    backgroundColor: 'white',
                    boxShadow: '0 4px 24px rgba(0, 0, 0, 0.12)',
                    borderRadius: '4px',
                    overflow: 'hidden',
                    flexShrink: 0,
                    position: 'relative',
                }}>
                    {/* Loading Spinner Overlay — covers only the resume card */}
                    {isPreviewLoading && (
                        <div style={{
                            position: 'absolute',
                            top: 0,
                            left: 0,
                            right: 0,
                            bottom: 0,
                            backgroundColor: 'rgba(255, 255, 255, 0.82)',
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: '12px',
                            zIndex: 10,
                        }}>
                            <div className="h-10 w-10 animate-spin rounded-full border-4 border-[#10B981] border-t-transparent"></div>
                            <span style={{ fontSize: '14px', color: '#6b7280', fontWeight: 500 }}>
                                Refreshing preview...
                            </span>
                        </div>
                    )}

                    <iframe
                        srcDoc={getIframeContent()}
                        title="Resume Preview"
                        sandbox="allow-scripts allow-same-origin"
                        style={{
                            width: '100%',
                            height: '100%',
                            minHeight: A4_HEIGHT + 'px',
                            border: 'none',
                            display: 'block',
                        }}
                    />
                </div>
            </div>

            {/* Template Selection Modal */}
            {isTemplateModalOpen && (
                <div style={{
                    position: 'fixed',
                    top: 0,
                    left: 0,
                    right: 0,
                    bottom: 0,
                    backgroundColor: 'rgba(0,0,0,0.5)',
                    zIndex: 100,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    padding: '24px'
                }}>
                    <div style={{
                        backgroundColor: 'white',
                        borderRadius: '12px',
                        width: '100%',
                        maxWidth: '800px',
                        maxHeight: '90vh',
                        display: 'flex',
                        flexDirection: 'column',
                        overflow: 'hidden',
                        boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)',
                        position: 'relative'
                    }}>
                        {/* Loading Overlay */}
                        {isSwitchingTemplate && (
                            <div style={{
                                position: 'absolute',
                                top: 0,
                                left: 0,
                                right: 0,
                                bottom: 0,
                                backgroundColor: 'rgba(255, 255, 255, 0.95)',
                                zIndex: 10,
                                display: 'flex',
                                flexDirection: 'column',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: '16px'
                            }}>
                                <div className="h-12 w-12 animate-spin rounded-full border-4 border-[#10B981] border-t-transparent"></div>
                                <p style={{ fontSize: '14px', color: '#6b7280', fontWeight: 500 }}>Switching template...</p>
                            </div>
                        )}

                        <div style={{
                            padding: '20px 24px',
                            borderBottom: '1px solid #e5e7eb',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between'
                        }}>
                            <div>
                                <h2 style={{ margin: 0, fontSize: '20px', fontWeight: 600, color: '#111827' }}>Change Template</h2>
                                <p style={{ margin: '4px 0 0 0', fontSize: '14px', color: '#6b7280' }}>Your content will be preserved when switching templates.</p>
                            </div>
                            <button
                                onClick={() => setIsTemplateModalOpen(false)}
                                disabled={isSwitchingTemplate}
                                style={{
                                    background: 'none',
                                    border: 'none',
                                    cursor: isSwitchingTemplate ? 'not-allowed' : 'pointer',
                                    color: '#6b7280',
                                    padding: '8px',
                                    opacity: isSwitchingTemplate ? 0.5 : 1
                                }}
                            >
                                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                                </svg>
                            </button>
                        </div>

                        <div style={{
                            padding: '24px',
                            overflowY: 'auto',
                            display: 'grid',
                            gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))',
                            gap: '16px'
                        }}>
                            {templatesStatus === 'loading' ? (
                                <div style={{ gridColumn: '1 / -1', display: 'flex', justifyContent: 'center', padding: '40px' }}>
                                    <div className="h-8 w-8 animate-spin rounded-full border-4 border-[#10B981] border-t-transparent"></div>
                                </div>
                            ) : templates.length > 0 ? (
                                templates.map(template => {
                                    const isActiveTemplate = Number(template.id) === Number(templateId);
                                    return (
                                    <div key={template.id} style={{
                                        border: isActiveTemplate ? '2px solid #10B981' : '1px solid #e5e7eb',
                                        borderRadius: '8px',
                                        overflow: 'hidden',
                                        opacity: isSwitchingTemplate ? 0.5 : 1,
                                        pointerEvents: isSwitchingTemplate ? 'none' : 'auto',
                                        boxShadow: isActiveTemplate ? '0 0 0 2px rgba(16, 185, 129, 0.15)' : 'none',
                                    }}>
                                        <TemplateCard
                                            template={template}
                                            isSelected={isActiveTemplate}
                                            onClick={handleTemplateSelect}
                                        />
                                    </div>
                                )})
                            ) : (
                                <p style={{ gridColumn: '1 / -1', textAlign: 'center', color: '#6b7280', padding: '40px 0' }}>
                                    No templates found.
                                </p>
                            )}
                        </div>
                    </div>
                </div>
            )}

            {/* Animation keyframes */}
            <style>
                {`
                    @keyframes pulse {
                        0%, 100% { opacity: 1; }
                        50% { opacity: 0.4; }
                    }
                    @keyframes spin {
                        from { transform: rotate(0deg); }
                        to { transform: rotate(360deg); }
                    }
                `}
            </style>
        </div>
    );
};

export default PreviewPanel;
