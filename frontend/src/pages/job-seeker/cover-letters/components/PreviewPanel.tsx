import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useSelector } from 'react-redux';
import { useTemplateRenderer } from '../hooks/useTemplateRenderer';
import { selectPreviewContent, selectIsPreviewLoading } from '../../../../store/slices/cover-letters/editorSlice';

interface PreviewPanelProps {
    htmlTemplate: string;
    onRefreshPreview?: () => void;
    fontFamily?: string;
    selectedFont?: string;
    onFontChange?: (font: string) => void;
    templates?: any[];
    templatesStatus?: 'idle' | 'loading' | 'succeeded' | 'failed';
    currentTemplateId?: number;
    onTemplateSwitch?: (templateId: number) => void;
    isSwitchingTemplate?: boolean;
    onUndo?: () => void;
    onRedo?: () => void;
    canUndo?: boolean;
    canRedo?: boolean;
}

export const FONT_OPTIONS = [
    {
        value: '',
        name: 'Template Default',
        description: 'Keep the original AI generated font',
        atsLabel: 'Default',
        familyType: 'Template',
        previewFamily: '',
    },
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

const A4_WIDTH = 794;
const A4_HEIGHT = 1123;

export const getFontFamilyCss = (font?: string, fallback?: string): string => {
    if (!font) return '';
    const option = FONT_OPTIONS.find((item) => item.value === font);
    return option?.previewFamily || fallback || 'Arial, sans-serif';
};

const getTemplateTypeBadge = (templateType?: string): { label: string; bgColor: string; textColor: string } => {
    const type = (templateType || '').toLowerCase();
    if (type === 'modern' || type.includes('modern')) {
        return { label: 'MODERN', bgColor: '#e0fbf1', textColor: '#10b981' };
    }
    if (type === 'classic' || type.includes('classic') || type === 'formal' || type.includes('formal')) {
        return { label: 'CLASSIC', bgColor: '#e0fbf1', textColor: '#10b981' };
    }
    if (type === 'creative' || type.includes('creative')) {
        return { label: 'CREATIVE', bgColor: '#fef3c7', textColor: '#b45309' };
    }
    return { label: (templateType || 'STANDARD').toUpperCase(), bgColor: '#F3F4F6', textColor: '#374151' };
};

export const PreviewPanel: React.FC<PreviewPanelProps> = ({
    htmlTemplate,
    onRefreshPreview,
    fontFamily = 'Inter, sans-serif',
    selectedFont = 'Inter, sans-serif',
    onFontChange,
    templates = [],
    templatesStatus = 'idle',
    currentTemplateId,
    onTemplateSwitch,
    isSwitchingTemplate = false,
    onUndo,
    onRedo,
    canUndo = false,
    canRedo = false,
}) => {
    const previewContent = useSelector(selectPreviewContent) || {};
    const isPreviewLoading = useSelector(selectIsPreviewLoading);
    const containerRef = useRef<HTMLDivElement>(null);
    const [scale, setScale] = useState(1);
    const [isTemplateModalOpen, setIsTemplateModalOpen] = useState(false);
    const [isFontPickerOpen, setIsFontPickerOpen] = useState(false);
    const renderedHTML = useTemplateRenderer(htmlTemplate, previewContent);
    const selectedFontOption = FONT_OPTIONS.find((item) => item.value === selectedFont) || FONT_OPTIONS[0];
    const effectiveFontFamily = getFontFamilyCss(selectedFont, fontFamily);

    const calculateScale = useCallback(() => {
        if (!containerRef.current) return;
        const containerWidth = containerRef.current.clientWidth;
        const horizontalPadding = 64;
        const availableWidth = containerWidth - horizontalPadding;
        const scaleByWidth = availableWidth / A4_WIDTH;
        const newScale = Math.min(scaleByWidth, 0.95);
        setScale(Math.max(newScale, 0.2));
    }, []);

    useEffect(() => {
        calculateScale();
        const handleResize = () => calculateScale();
        window.addEventListener('resize', handleResize);
        return () => window.removeEventListener('resize', handleResize);
    }, [calculateScale]);

    useEffect(() => {
        const resizeObserver = new ResizeObserver(() => calculateScale());
        if (containerRef.current) {
            resizeObserver.observe(containerRef.current);
        }
        return () => resizeObserver.disconnect();
    }, [calculateScale]);

    useEffect(() => {
        if (!isTemplateModalOpen && !isFontPickerOpen) return;

        const originalBodyOverflow = document.body.style.overflow;
        const originalBodyPaddingRight = document.body.style.paddingRight;
        const scrollbarCompensation = window.innerWidth - document.documentElement.clientWidth;

        document.body.style.overflow = 'hidden';
        if (scrollbarCompensation > 0) {
            document.body.style.paddingRight = `${scrollbarCompensation}px`;
        }

        return () => {
            document.body.style.overflow = originalBodyOverflow;
            document.body.style.paddingRight = originalBodyPaddingRight;
        };
    }, [isFontPickerOpen, isTemplateModalOpen]);

    // Debug template changes
    React.useEffect(() => {
        console.log('📋 PreviewPanel template updated:', {
            currentTemplateId,
            htmlTemplateLength: htmlTemplate?.length || 0,
            renderedHTMLLength: renderedHTML?.length || 0,
            hasTemplate: !!htmlTemplate,
            templateStartsWith: htmlTemplate?.substring(0, 50) || 'N/A'
        });
    }, [htmlTemplate, currentTemplateId, renderedHTML]);

    // Build a fallback preview from content fields when no HTML template is available
    const renderFallbackPreview = () => {
        const fullName = [previewContent.first_name, previewContent.last_name].filter(Boolean).join(' ') || previewContent.full_name || 'Your Name';
        const jobTitle = previewContent.job_title || 'Your Title';
        const email = previewContent.email || '';
        const phone = previewContent.phone || '';
        const address = previewContent.address || '';
        const linkedin = previewContent.linkedin || '';
        const website = previewContent.website || '';
        const hiringManager = [previewContent.hiring_manager_first, previewContent.hiring_manager_last].filter(Boolean).join(' ') || previewContent.hiring_manager || 'Hiring Manager';
        const companyName = previewContent.company_name || 'Company';
        const companyAddress = previewContent.company_address || '';

        return (
            <div style={{ fontFamily: effectiveFontFamily || 'Arial, sans-serif', color: '#1f2937', lineHeight: 1.7, fontSize: '13px' }}>
                {/* Header */}
                <div style={{
                    background: '#f8fafc',
                    color: '#111827',
                    padding: '30px 50px 24px',
                    borderRadius: '8px 8px 0 0',
                    marginBottom: '24px',
                }}>
                    <h2 style={{ fontSize: '22px', fontWeight: 700, margin: 0 }}>{fullName}</h2>
                    <p style={{ fontSize: '13px', opacity: 0.9, margin: '4px 0 8px' }}>{jobTitle}</p>
                    <div style={{ fontSize: '11px', opacity: 0.85, display: 'flex', flexWrap: 'wrap', gap: '12px' }}>
                        {phone && <span>📱 {phone}</span>}
                        {email && <span>📧 {email}</span>}
                        {address && <span>📍 {address}</span>}
                        {linkedin && <span>🔗 {linkedin}</span>}
                        {website && <span>🌐 {website}</span>}
                    </div>
                </div>

                {/* Date */}
                <div style={{ padding: '0 50px 45px' }}>
                    <p style={{ color: '#9ca3af', fontSize: '12px', marginBottom: '16px' }}>
                        {previewContent.date || new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}
                    </p>

                    {/* Recipient */}
                    <div style={{ marginBottom: '16px' }}>
                        <p style={{ fontWeight: 600, color: '#1f2937', margin: '0 0 2px' }}>{hiringManager}</p>
                        <p style={{ color: '#6b7280', margin: '0 0 2px' }}>{companyName}</p>
                        {companyAddress && <p style={{ color: '#6b7280', margin: 0 }}>{companyAddress}</p>}
                    </div>

                    {/* Greeting */}
                    <p style={{ marginBottom: '16px' }}>Dear {hiringManager},</p>

                    {/* Paragraphs */}
                    {previewContent.opening_paragraph && (
                        <p style={{ marginBottom: '14px', textAlign: 'justify', whiteSpace: 'pre-wrap' }}>{previewContent.opening_paragraph}</p>
                    )}
                    {previewContent.body_paragraph_1 && (
                        <p style={{ marginBottom: '14px', textAlign: 'justify', whiteSpace: 'pre-wrap' }}>{previewContent.body_paragraph_1}</p>
                    )}
                    {previewContent.body_paragraph_2 && (
                        <p style={{ marginBottom: '14px', textAlign: 'justify', whiteSpace: 'pre-wrap' }}>{previewContent.body_paragraph_2}</p>
                    )}
                    {previewContent.closing_paragraph && (
                        <p style={{ marginBottom: '14px', textAlign: 'justify', whiteSpace: 'pre-wrap' }}>{previewContent.closing_paragraph}</p>
                    )}

                    {/* Signature */}
                    <div style={{ marginTop: '24px' }}>
                        <p style={{ margin: '0 0 4px' }}>Kind regards,</p>
                        <p style={{ fontWeight: 600, margin: 0 }}>{fullName}</p>
                    </div>
                </div>
            </div>
        );
    };

    const getIframeContent = () => {
        if (!renderedHTML || renderedHTML === '<p>Loading preview...</p>') return '';

        let result = renderedHTML;

        const baseFontFamily = effectiveFontFamily || '"Inter", "Roboto", "Helvetica Neue", "Arial", sans-serif';
        const fontStyles = effectiveFontFamily ? `font-family: ${effectiveFontFamily} !important;` : `font-family: ${baseFontFamily};`;
        const allElementsFontStyle = effectiveFontFamily ? `p, h1, h2, h3, h4, h5, h6, span, div, li, a { font-family: ${effectiveFontFamily} !important; }` : '';

        const previewStyles = `
            <style>
                body { 
                    background: #fff !important;
                    ${fontStyles}
                    margin: 0 !important;
                    padding: 45px 50px !important;
                    box-sizing: border-box !important;
                }
                * { max-width: 100% !important; box-sizing: border-box !important; }
                ${allElementsFontStyle}
            </style>
        `;

        if (result.includes('</head>')) {
            result = result.replace('</head>', previewStyles + '</head>');
        } else {
            result = previewStyles + result;
        }

        return result;
    };

    return (
        <div
            ref={containerRef}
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
                    <button
                        type="button"
                        onClick={() => setIsFontPickerOpen(true)}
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
                    >
                        <span style={{ fontSize: '14px', fontWeight: 600, color: '#6b7280' }}>Aa</span>
                        <span style={{ fontSize: '13px', color: '#111827', maxWidth: '250px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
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
                    </button>

                    <button
                        onClick={() => setIsTemplateModalOpen(true)}
                        disabled={isSwitchingTemplate}
                        style={{
                            background: '#f9fafb',
                            border: '1px solid #e5e7eb',
                            borderRadius: '6px',
                            padding: '6px 12px',
                            cursor: isSwitchingTemplate ? 'not-allowed' : 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '6px',
                            fontSize: '13px',
                            color: '#374151',
                            opacity: isSwitchingTemplate ? 0.6 : 1,
                        }}
                    >
                        Change Template
                    </button>

                    <div style={{ width: '1px', height: '24px', background: '#e5e7eb', margin: '0 4px' }} />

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

                    <div style={{ width: '1px', height: '24px', background: '#e5e7eb', margin: '0 4px' }} />

                    {onRefreshPreview && (
                        <button
                            type="button"
                            onClick={onRefreshPreview}
                            disabled={isPreviewLoading}
                            style={{
                                background: isPreviewLoading ? '#f3f4f6' : '#fff',
                                border: '1px solid #e5e7eb',
                                borderRadius: '6px',
                                padding: '6px 12px',
                                cursor: isPreviewLoading ? 'not-allowed' : 'pointer',
                                display: 'flex',
                                alignItems: 'center',
                                gap: '6px',
                                fontSize: '13px',
                                fontWeight: 500,
                                color: '#374151',
                            }}
                            title="Fetch latest from backend"
                        >
                            <svg 
                                width="14" 
                                height="14" 
                                viewBox="0 0 24 24" 
                                fill="none" 
                                stroke="currentColor" 
                                strokeWidth="2"
                                style={isPreviewLoading ? { animation: 'spin 1s linear infinite' } : {}}
                            >
                                <path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                            </svg>
                            {isPreviewLoading ? 'Refreshing...' : 'Refresh Preview'}
                        </button>
                    )}
                </div>
            </div>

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
                    {/* Always render the content underneath */}
                    {renderedHTML && renderedHTML !== '<p>Loading preview...</p>' ? (
                        <iframe
                            srcDoc={getIframeContent()}
                            title="Cover Letter Preview"
                            sandbox="allow-scripts"
                            style={{
                                width: '100%',
                                height: '100%',
                                minHeight: A4_HEIGHT + 'px',
                                border: 'none',
                                display: 'block',
                            }}
                        />
                    ) : (
                        <div style={{ padding: '40px', minHeight: A4_HEIGHT }}>
                            {renderFallbackPreview()}
                        </div>
                    )}

                    {/* Transparent overlay while loading */}
                    {isPreviewLoading && (
                        <div style={{
                            position: 'absolute',
                            top: 0,
                            left: 0,
                            right: 0,
                            bottom: 0,
                            backgroundColor: 'rgba(255, 255, 255, 0.7)',
                            backdropFilter: 'blur(2px)',
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'center',
                            justifyContent: 'center',
                            zIndex: 10,
                            minHeight: A4_HEIGHT + 'px',
                        }}>
                            <div className="h-10 w-10 animate-spin rounded-full border-4 border-emerald-200 border-t-emerald-600"></div>
                            <span style={{ marginTop: '16px', color: '#1f2937', fontSize: '14px', fontWeight: 500 }}>Syncing changes...</span>
                        </div>
                    )}
                </div>
            </div>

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
                                <div style={{ fontSize: '12px', color: '#64748b' }}>ATS-friendly fonts with live preview.</div>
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
                                            onFontChange?.(font.value);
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
                                            onFontChange?.(font.value);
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

            {isTemplateModalOpen && (
                <div style={{
                    position: 'fixed',
                    top: 0,
                    left: 0,
                    right: 0,
                    bottom: 0,
                    backgroundColor: 'rgba(0,0,0,0.5)',
                    zIndex: 10050,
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
                        <div style={{
                            padding: '20px 24px',
                            borderBottom: '1px solid #e5e7eb',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                        }}>
                            <div>
                                <h2 style={{ margin: 0, fontSize: '20px', fontWeight: 600, color: '#111827' }}>Change Template</h2>
                                <p style={{ margin: '4px 0 0 0', fontSize: '14px', color: '#6b7280' }}>Your content will be preserved when switching templates.</p>
                            </div>
                            <button
                                onClick={() => setIsTemplateModalOpen(false)}
                                style={{
                                    background: 'none',
                                    border: 'none',
                                    cursor: 'pointer',
                                    color: '#6b7280',
                                    padding: '8px',
                                    opacity: 1,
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
                            gap: '16px',
                        }}>
                            {templatesStatus === 'loading' ? (
                                <div style={{ gridColumn: '1 / -1', display: 'flex', justifyContent: 'center', padding: '40px' }}>
                                    <div className="h-8 w-8 animate-spin rounded-full border-4 border-[#10B981] border-t-transparent"></div>
                                </div>
                            ) : templates.length > 0 ? (
                                templates.map((template) => {
                                    const isActiveTemplate = Number(template.id) === Number(currentTemplateId);
                                    const badge = getTemplateTypeBadge(template.template_type);
                                    return (
                                        <div
                                            key={template.id}
                                            style={{
                                                border: isActiveTemplate ? '2px solid #10B981' : '1px solid #e5e7eb',
                                                borderRadius: '8px',
                                                overflow: 'hidden',
                                                opacity: isSwitchingTemplate ? 0.7 : 1,
                                                pointerEvents: isSwitchingTemplate ? 'none' : 'auto',
                                                boxShadow: isActiveTemplate ? '0 0 0 2px rgba(16, 185, 129, 0.15)' : 'none',
                                            }}
                                        >
                                            <div
                                                onClick={async () => {
                                                    if (isSwitchingTemplate) return;
                                                    if (Number(template.id) === Number(currentTemplateId)) {
                                                        setIsTemplateModalOpen(false);
                                                        return;
                                                    }
                                                    await onTemplateSwitch?.(template.id);
                                                    setIsTemplateModalOpen(false);
                                                }}
                                                className={`cursor-pointer p-4 transition-all w-full border-b border-gray-200 last:border-b-0 ${isActiveTemplate
                                                    ? 'border-2 border-[#10B981] rounded-md shadow-sm relative z-10'
                                                    : 'border-x-0 border-t-0 hover:bg-gray-50'
                                                    }`}
                                            >
                                                <div className="flex items-center gap-3 mb-2">
                                                    <h3 className={`text-[18px] font-bold m-0 ${isActiveTemplate ? 'text-[#10B981]' : 'text-gray-900'}`}>
                                                        {template.name}
                                                    </h3>
                                                    <span
                                                        className="px-2 py-0.5 rounded-full text-[10px] font-bold tracking-wider uppercase"
                                                        style={{ backgroundColor: badge.bgColor, color: badge.textColor }}
                                                    >
                                                        {badge.label}
                                                    </span>
                                                </div>

                                                <p className={`text-[14px] leading-relaxed ${isActiveTemplate ? 'text-[#10B981] mb-0' : 'text-gray-500 mb-0'}`}>
                                                    {template.description || 'Clean and professional cover letter template.'}
                                                </p>
                                            </div>
                                        </div>
                                    );
                                })
                            ) : (
                                <p style={{ gridColumn: '1 / -1', textAlign: 'center', color: '#6b7280', padding: '40px 0' }}>
                                    No templates found.
                                </p>
                            )}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};
