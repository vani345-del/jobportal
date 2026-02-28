import React, { useState } from 'react';
import { useTemplateRenderer } from '../hooks/useTemplateRenderer';

interface PreviewPanelProps {
    htmlTemplate: string;
    content: Record<string, string>;
    fontFamily?: string;
    selectedFont?: string;
    onFontChange?: (font: string) => void;
    templates?: any[];
    currentTemplateId?: number;
    onTemplateSwitch?: (templateId: number) => void;
    isSwitchingTemplate?: boolean;
    onUndo?: () => void;
    onRedo?: () => void;
    canUndo?: boolean;
    canRedo?: boolean;
}

const FONT_OPTIONS = [
    { label: 'Inter', value: 'Inter, sans-serif' },
    { label: 'Georgia', value: 'Georgia, serif' },
    { label: 'Times New Roman', value: '"Times New Roman", serif' },
    { label: 'Arial', value: 'Arial, sans-serif' },
    { label: 'Roboto', value: 'Roboto, sans-serif' },
    { label: 'Merriweather', value: 'Merriweather, serif' },
];

export const PreviewPanel: React.FC<PreviewPanelProps> = ({
    htmlTemplate,
    content,
    fontFamily = 'Inter, sans-serif',
    selectedFont = 'Inter, sans-serif',
    onFontChange,
    templates = [],
    currentTemplateId,
    onTemplateSwitch,
    isSwitchingTemplate = false,
    onUndo,
    onRedo,
    canUndo = false,
    canRedo = false,
}) => {
    const [showFontDropdown, setShowFontDropdown] = useState(false);
    const [showTemplateDropdown, setShowTemplateDropdown] = useState(false);
    const renderedHTML = useTemplateRenderer(htmlTemplate, content);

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
        const fullName = [content.first_name, content.last_name].filter(Boolean).join(' ') || content.full_name || 'Your Name';
        const jobTitle = content.job_title || 'Your Title';
        const email = content.email || '';
        const phone = content.phone || '';
        const address = content.address || '';
        const linkedin = content.linkedin || '';
        const website = content.website || '';
        const hiringManager = [content.hiring_manager_first, content.hiring_manager_last].filter(Boolean).join(' ') || content.hiring_manager || 'Hiring Manager';
        const companyName = content.company_name || 'Company';
        const companyAddress = content.company_address || '';

        return (
            <div style={{ fontFamily, color: '#1f2937', lineHeight: 1.7, fontSize: '13px' }}>
                {/* Header */}
                <div style={{
                    background: 'linear-gradient(135deg, #065f46, #10B981)',
                    color: 'white',
                    padding: '24px 28px',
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
                <div style={{ padding: '0 28px' }}>
                    <p style={{ color: '#9ca3af', fontSize: '12px', marginBottom: '16px' }}>
                        {new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}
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
                    {content.opening_paragraph && (
                        <p style={{ marginBottom: '14px', textAlign: 'justify' }}>{content.opening_paragraph}</p>
                    )}
                    {content.body_paragraph_1 && (
                        <p style={{ marginBottom: '14px', textAlign: 'justify' }}>{content.body_paragraph_1}</p>
                    )}
                    {content.body_paragraph_2 && (
                        <p style={{ marginBottom: '14px', textAlign: 'justify' }}>{content.body_paragraph_2}</p>
                    )}
                    {content.closing_paragraph && (
                        <p style={{ marginBottom: '14px', textAlign: 'justify' }}>{content.closing_paragraph}</p>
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

        const previewStyles = `
            <style>
                body { 
                    background: #fff !important;
                    font-family: ${fontFamily} !important;
                    margin: 0 !important;
                    padding: 40px !important;
                    box-sizing: border-box !important;
                }
                * { max-width: 100% !important; box-sizing: border-box !important; }
                p, h1, h2, h3, h4, h5, h6, span, div, li, a { font-family: ${fontFamily} !important; }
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
        <div style={{
            padding: '32px 48px',
            background: '#F3F1E4',
            display: 'flex',
            flexDirection: 'column',
        }}>
            {/* Toolbar */}
            <div style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'flex-end',
                gap: '12px',
                marginBottom: '24px',
                flexWrap: 'wrap',
            }}>
                {/* Font Selection */}
                <div style={{ position: 'relative' }}>
                    <button
                        onClick={(e) => {
                            e.stopPropagation();
                            setShowFontDropdown(!showFontDropdown);
                            setShowTemplateDropdown(false);
                        }}
                        style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '6px',
                            padding: '6px 12px',
                            border: '1px solid #e5e7eb',
                            borderRadius: '8px',
                            background: 'white',
                            fontSize: '13px',
                            color: '#374151',
                            cursor: 'pointer',
                            fontWeight: 500,
                        }}
                    >
                        <span style={{ fontSize: '14px', fontWeight: 700 }}>Aa</span>
                        Font
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#9ca3af" strokeWidth="2">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                        </svg>
                    </button>
                    {showFontDropdown && (
                        <div
                            onClick={(e) => e.stopPropagation()}
                            style={{
                                position: 'absolute',
                                top: '100%',
                                left: 0,
                                marginTop: '4px',
                                background: 'white',
                                border: '1px solid #e5e7eb',
                                borderRadius: '10px',
                                boxShadow: '0 8px 24px rgba(0,0,0,0.12)',
                                width: '200px',
                                zIndex: 100,
                                overflow: 'hidden',
                            }}
                        >
                            {FONT_OPTIONS.map((font) => (
                                <button
                                    key={font.value}
                                    onClick={() => {
                                        onFontChange?.(font.value);
                                        setShowFontDropdown(false);
                                    }}
                                    style={{
                                        display: 'block',
                                        width: '100%',
                                        padding: '10px 16px',
                                        border: 'none',
                                        background: selectedFont === font.value ? '#ecfdf5' : 'white',
                                        fontSize: '13px',
                                        color: selectedFont === font.value ? '#059669' : '#374151',
                                        fontFamily: font.value,
                                        cursor: 'pointer',
                                        textAlign: 'left',
                                        fontWeight: selectedFont === font.value ? 600 : 400,
                                    }}
                                >
                                    {font.label}
                                    {selectedFont === font.value && ' ✓'}
                                </button>
                            ))}
                        </div>
                    )}
                </div>

                {/* Change Template */}
                <div style={{ position: 'relative' }}>
                    <button
                        onClick={(e) => {
                            e.stopPropagation();
                            setShowTemplateDropdown(!showTemplateDropdown);
                            setShowFontDropdown(false);
                        }}
                        disabled={isSwitchingTemplate}
                        style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '6px',
                            padding: '6px 12px',
                            border: '1px solid #e5e7eb',
                            borderRadius: '8px',
                            background: 'white',
                            fontSize: '13px',
                            color: '#374151',
                            cursor: isSwitchingTemplate ? 'wait' : 'pointer',
                            fontWeight: 500,
                            opacity: isSwitchingTemplate ? 0.6 : 1,
                        }}
                    >
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#6b7280" strokeWidth="2">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.066 2.573c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.573 1.066c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.066-2.573c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                            <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                        </svg>
                        {isSwitchingTemplate ? 'Switching...' : 'Template'}
                    </button>
                    {showTemplateDropdown && templates.length > 0 && (
                        <div
                            onClick={(e) => e.stopPropagation()}
                            style={{
                                position: 'absolute',
                                top: '100%',
                                left: 0,
                                marginTop: '4px',
                                background: 'white',
                                border: '1px solid #e5e7eb',
                                borderRadius: '10px',
                                boxShadow: '0 8px 24px rgba(0,0,0,0.12)',
                                width: '220px',
                                zIndex: 100,
                                overflow: 'hidden',
                            }}
                        >
                            {templates.map((template) => (
                                <button
                                    key={template.id}
                                    onClick={() => {
                                        console.log('🎨 Template button clicked:', {
                                            templateId: template.id,
                                            templateName: template.name,
                                            isCurrentTemplate: currentTemplateId === template.id
                                        });
                                        if (currentTemplateId !== template.id) {
                                            onTemplateSwitch?.(template.id);
                                        }
                                        setShowTemplateDropdown(false);
                                    }}
                                    style={{
                                        display: 'block',
                                        width: '100%',
                                        padding: '10px 16px',
                                        border: 'none',
                                        background: currentTemplateId === template.id ? '#ecfdf5' : 'white',
                                        fontSize: '13px',
                                        color: currentTemplateId === template.id ? '#059669' : '#374151',
                                        cursor: 'pointer',
                                        textAlign: 'left',
                                        fontWeight: currentTemplateId === template.id ? 600 : 400,
                                    }}
                                >
                                    {template.name}
                                    {currentTemplateId === template.id && ' ✓'}
                                </button>
                            ))}
                        </div>
                    )}
                </div>

                {/* Separator */}
                <div style={{ width: '1px', height: '20px', background: '#e5e7eb', margin: '0 4px' }} />

                {/* Undo */}
                <button
                    onClick={onUndo}
                    disabled={!canUndo}
                    title="Undo"
                    style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '4px',
                        padding: '6px 10px',
                        border: '1px solid #e5e7eb',
                        borderRadius: '8px',
                        background: 'white',
                        fontSize: '13px',
                        color: !canUndo ? '#d1d5db' : '#374151',
                        cursor: !canUndo ? 'not-allowed' : 'pointer',
                        fontWeight: 500,
                    }}
                >
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M3 10h10a5 5 0 015 5v2M3 10l4-4M3 10l4 4" />
                    </svg>
                </button>

                {/* Redo */}
                <button
                    onClick={onRedo}
                    disabled={!canRedo}
                    title="Redo"
                    style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '4px',
                        padding: '6px 10px',
                        border: '1px solid #e5e7eb',
                        borderRadius: '8px',
                        background: 'white',
                        fontSize: '13px',
                        color: !canRedo ? '#d1d5db' : '#374151',
                        cursor: !canRedo ? 'not-allowed' : 'pointer',
                        fontWeight: 500,
                    }}
                >
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M21 10H11a5 5 0 00-5 5v2M21 10l-4-4M21 10l-4 4" />
                    </svg>
                </button>
            </div>

            {/* Live indicator */}
            <div style={{
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                marginBottom: '12px',
            }}>
                <div style={{
                    width: '8px',
                    height: '8px',
                    borderRadius: '50%',
                    background: '#10B981',
                    animation: 'pulse 2s infinite',
                }} />
                <span style={{ fontSize: '12px', color: '#6b7280', fontWeight: 500 }}>Live Preview</span>
            </div>

            {/* Preview Content */}
            <div style={{
                background: 'white',
                borderRadius: '12px',
                overflow: 'hidden',
                boxShadow: '0 4px 24px rgba(0,0,0,0.08)',
                fontFamily,
                display: 'flex',
                flexDirection: 'column',
            }}>
                {renderedHTML && renderedHTML !== '<p>Loading preview...</p>' ? (
                    <div style={{ width: '100%', display: 'flex', justifyContent: 'center', backgroundColor: '#e5e7eb', padding: '24px' }}>
                        <div style={{ width: '100%', maxWidth: '850px', backgroundColor: 'white', boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06)' }}>
                            <iframe
                                key={`iframe-${currentTemplateId}`}
                                srcDoc={getIframeContent()}
                                title="Cover Letter Preview"
                                sandbox="allow-same-origin allow-scripts"
                                style={{ width: '100%', height: '800px', border: 'none', display: 'block' }}
                            />
                        </div>
                    </div>
                ) : (
                    <div style={{ padding: '40px' }}>
                        {renderFallbackPreview()}
                    </div>
                )}
            </div>

            <style>{`
                @keyframes pulse {
                    0%, 100% { opacity: 1; }
                    50% { opacity: 0.4; }
                }
            `}</style>
        </div>
    );
};
