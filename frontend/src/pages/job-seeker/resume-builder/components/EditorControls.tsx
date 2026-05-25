import React, { useState, useRef, useEffect } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@clerk/clerk-react';
import type { RootState, AppDispatch } from '../../../../store';
import {
    selectResumeId,
    selectTemplateId,
    selectSelectedFont,
    selectSectionOrder,
    selectHiddenSections,
    selectIsSaving,
    selectHasUnsavedChanges,
    selectResumeFileName,
    setSelectedFont,
    setTemplateId,
} from '../../../../store/slices/resume-builder/editorSlice';
import {
    selectResumeTemplates,
} from '../../../../store/slices/resume-builder/templatesSlice';
import { resumeBuilderApi } from '../api/resumeBuilderApi';
import { useAutoSave } from '../hooks/useAutoSave';
import UpgradeModal from '../../../../components/modals/UpgradeModal';
import toast from 'react-hot-toast';

/**
 * Available fonts for the resume.
 */
const AVAILABLE_FONTS = [
    'Roboto',
    'Arial',
    'Times New Roman',
    'Georgia',
    'Verdana',
    'Helvetica',
    'Calibri',
    'Cambria',
    'Garamond',
    'Trebuchet MS',
    'Palatino Linotype',
];

/**
 * Per-template-ID default font display names (for templates with unique/CDN fonts).
 * Selecting the default resets selectedFont to '' so the template's own CSS takes over.
 */
const TEMPLATE_ID_DEFAULT_FONT: Record<number, string> = {
    165: 'Times New Roman',
    167: 'Computer Modern',
    201: 'EB Garamond / Source Sans 3',
    202: 'EB Garamond / Source Sans 3',
};

/**
 * Per-template-type default font display names.
 */
const TEMPLATE_TYPE_DEFAULT_FONT: Record<string, string> = {
    professional: 'Cambria',
};

/**
 * Returns the display name of the native font for a given template.
 */
function getTemplateDefaultFontLabel(
    templateId: number | null | undefined,
    templateType: string | undefined,
): string {
    if (templateId && TEMPLATE_ID_DEFAULT_FONT[templateId]) {
        return TEMPLATE_ID_DEFAULT_FONT[templateId];
    }
    if (templateType && TEMPLATE_TYPE_DEFAULT_FONT[templateType]) {
        return TEMPLATE_TYPE_DEFAULT_FONT[templateType];
    }
    return 'Arial';
}

const sanitizeFileName = (value: string): string => {
    return value
        // Strip file extensions first to prevent double-extension (e.g. "Krishna.pdf.pdf")
        .replace(/(\.(pdf|docx|doc|txt))+$/i, '')
        .replace(/[\\/:*?"<>|]+/g, '')
        .replace(/\s+/g, '_')
        .replace(/_+/g, '_')
        .trim();
};

const parseContentDispositionFilename = (contentDisposition?: string): string | null => {
    if (!contentDisposition) return null;
    const utf8Match = contentDisposition.match(/filename\*=UTF-8''([^;]+)/i);
    if (utf8Match?.[1]) {
        try {
            return decodeURIComponent(utf8Match[1]);
        } catch {
            return utf8Match[1];
        }
    }
    const plainMatch = contentDisposition.match(/filename="?([^"]+)"?/i);
    return plainMatch?.[1] || null;
};

interface EditorControlsProps {
    /** Whether undo is available */
    canUndo: boolean;
    /** Whether redo is available */
    canRedo: boolean;
    /** Callback for undo action */
    onUndo: () => void;
    /** Callback for redo action */
    onRedo: () => void;
}

/**
 * EditorControls Component
 * 
 * Provides controls for the resume editor:
 * - Font Selection dropdown
 * - Change Template dropdown
 * - Undo/Redo buttons
 * - Save button (save as draft)
 * - Finish button (finalize and generate PDF)
 * 
 * Requirements: 6.1, 6.3, 6.5, 6.8, 6.9
 */
const EditorControls: React.FC<EditorControlsProps> = ({
    canUndo,
    canRedo,
    onUndo,
    onRedo,
}) => {
    const dispatch = useDispatch<AppDispatch>();
    const navigate = useNavigate();
    const { getToken } = useAuth();
    const { triggerSave } = useAutoSave();

    // Redux state
    const resumeId = useSelector((state: RootState) => selectResumeId(state));
    const resumeFileName = useSelector((state: RootState) => selectResumeFileName(state));
    const currentTemplateId = useSelector((state: RootState) => selectTemplateId(state));
    const selectedFont = useSelector((state: RootState) => selectSelectedFont(state));
    const sectionOrder = useSelector((state: RootState) => selectSectionOrder(state));
    const hiddenSections = useSelector((state: RootState) => selectHiddenSections(state));
    const isSaving = useSelector((state: RootState) => selectIsSaving(state));
    const hasUnsavedChanges = useSelector((state: RootState) => selectHasUnsavedChanges(state));
    const templates = useSelector((state: RootState) => selectResumeTemplates(state));

    // Derive the template's native/default font label for the "Default" option
    const currentTemplate = templates.find((t) => Number(t.id) === Number(currentTemplateId));
    const defaultFontLabel = getTemplateDefaultFontLabel(
        currentTemplateId ?? undefined,
        currentTemplate?.template_type,
    );

    // Local state
    const [isFinishing, setIsFinishing] = useState(false);
    const [isSwitchingTemplate, setIsSwitchingTemplate] = useState(false);
    const [finishError, setFinishError] = useState<string | null>(null);
    const [isPreparingDownload, setIsPreparingDownload] = useState<'pdf' | 'docx' | null>(null);
    const [showDownloadMenu, setShowDownloadMenu] = useState(false);
    const [showUpgradeModal, setShowUpgradeModal] = useState(false);
    const downloadMenuRef = useRef<HTMLDivElement>(null);

    // Close download menu on outside click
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

    /**
     * Handle font selection change.
     * Requirement 6.1: Font Selection dropdown
     */
    const handleFontChange = (event: React.ChangeEvent<HTMLSelectElement>) => {
        dispatch(setSelectedFont(event.target.value));
    };

    /**
     * Handle template change.
     * Requirement 6.3: Change Template dropdown
     */
    const handleTemplateChange = async (event: React.ChangeEvent<HTMLSelectElement>) => {
        const newTemplateId = parseInt(event.target.value, 10);
        if (isNaN(newTemplateId) || newTemplateId === currentTemplateId || !resumeId) {
            return;
        }

        setIsSwitchingTemplate(true);
        try {
            const token = await getToken();
            if (!token) throw new Error('Authentication required');
            await resumeBuilderApi.switchTemplate(resumeId, { template_id: newTemplateId }, token);
            
            // Find the new template HTML from templates array
            const newTemplate = templates.find((t) => Number(t.id) === Number(newTemplateId));
            
            // Update Redux state with new template ID and HTML
            // This will trigger section order update via the Redux action
            if (newTemplate) {
                dispatch(setTemplateId({ templateId: newTemplateId, templateHtml: newTemplate.html_code }));
            } else {
                // Fallback: just update template ID without HTML
                dispatch(setTemplateId({ templateId: newTemplateId }));
            }
        } catch (error) {
            console.error('Failed to switch template:', error);
        } finally {
            setIsSwitchingTemplate(false);
        }
    };

    /**
     * Handle save button click.
     * Requirement 6.8: Save button saves current resume as draft
     */
    const handleSave = () => {
        triggerSave();
    };

    /**
     * Handle finish button click.
     * Requirement 6.9: Finish button saves, generates PDF, and redirects
     */
    const handleFinish = async () => {
        if (!resumeId) return;

        setIsFinishing(true);
        setFinishError(null);
        try {
            // First save any pending changes
            await triggerSave();
            const token = await getToken();
            if (!token) throw new Error('Authentication required');

            // Then finalize the resume
            await resumeBuilderApi.finishResume(resumeId, token);

            // Navigate to success page
            navigate(`/resume-builder/success/${resumeId}`);
        } catch (error: any) {
            console.error('Failed to finish resume:', error);
            setFinishError(error.response?.data?.message || 'Failed to generate PDF. Please try again.');
            setIsFinishing(false);
        }
    };

    /**
     * Handle retry finish after error.
     */
    const handleRetryFinish = () => {
        setFinishError(null);
        handleFinish();
    };

    /**
     * Handle download in PDF or DOCX format.
     */
    const handleDownload = async (format: 'pdf' | 'docx') => {
        const isEnabled = false;
        if (format === 'docx' && !isEnabled) {
            toast('Documents are coming soon, meanwhile download the PDF only', {
                icon: '⏳',
                style: {
                    borderRadius: '10px',
                    background: '#333',
                    color: '#fff',
                },
            });
            return;
        }

        if (!resumeId) return;
        setShowDownloadMenu(false);
        setIsPreparingDownload(format);
        try {
            await triggerSave();
            const token = await getToken();
            if (!token) throw new Error('Authentication required');

            const response = format === 'pdf'
                ? await resumeBuilderApi.downloadPDF(resumeId, token, selectedFont, sectionOrder, hiddenSections)
                : await resumeBuilderApi.downloadDOCX(resumeId, token, selectedFont, sectionOrder, hiddenSections);

            const mimeType = format === 'pdf'
                ? 'application/pdf'
                : 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
            const blob = new Blob([response.data], { type: mimeType });
            const url = URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url;
            const cd = (response.headers as Record<string, string | undefined>)['content-disposition']
                || (response.headers as Record<string, string | undefined>)['Content-Disposition'];
            const headerName = parseContentDispositionFilename(cd);
            const fallbackName = sanitizeFileName(resumeFileName || 'Resume') || 'Resume';
            link.download = headerName || `${fallbackName}.${format}`;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            URL.revokeObjectURL(url);
        } catch (error: any) {
            console.error('Download error:', error);
            const errorMessage = error.response?.data?.message || `Failed to download ${format.toUpperCase()}. Please try again.`;
            
            // Check if it's a limit reached error
            if (errorMessage.includes('limit') || errorMessage.includes('upgrade') || error.response?.status === 400) {
                setShowUpgradeModal(true);
            } else {
                setFinishError(errorMessage);
            }
        } finally {
            setIsPreparingDownload(null);
        }
    };

    // Common button styles
    const buttonBaseStyle: React.CSSProperties = {
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '8px 16px',
        borderRadius: '6px',
        fontSize: '14px',
        fontWeight: 500,
        cursor: 'pointer',
        transition: 'all 0.15s ease',
        border: 'none',
    };

    const iconButtonStyle: React.CSSProperties = {
        ...buttonBaseStyle,
        padding: '8px',
        width: '36px',
        height: '36px',
    };

    const selectStyle: React.CSSProperties = {
        padding: '8px 12px',
        borderRadius: '6px',
        border: '1px solid #d1d5db',
        fontSize: '14px',
        backgroundColor: 'white',
        cursor: 'pointer',
        minWidth: '140px',
    };

    return (
        <div
            className="editor-controls-container"
            style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '12px 24px',
                backgroundColor: 'white',
                borderBottom: '1px solid #e5e7eb',
                gap: '16px',
                flexWrap: 'wrap',
            }}
        >
            {/* Responsive styles for EditorControls */}
            <style>
                {`
                    @media (max-width: 767px) {
                        .editor-controls-container {
                            padding: 12px 16px !important;
                            flex-direction: column !important;
                            align-items: stretch !important;
                            gap: 12px !important;
                        }
                        .editor-controls-container > div {
                            width: 100% !important;
                            justify-content: space-between !important;
                        }
                        .editor-controls-container select {
                            flex: 1 !important;
                            min-width: 0 !important;
                        }
                    }
                `}
            </style>
            {/* Left side: Font and Template selectors */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                {/* Font Selection - Requirement 6.1 */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <label
                        htmlFor="font-select"
                        style={{
                            fontSize: '14px',
                            fontWeight: 500,
                            color: '#374151',
                        }}
                    >
                        Font:
                    </label>
                    <select
                        id="font-select"
                        value={selectedFont}
                        onChange={handleFontChange}
                        style={selectStyle}
                        aria-label="Select font"
                    >
                        {/* Template default font — value '' resets to the template's own CSS font */}
                        <option value="">
                            {defaultFontLabel} (Default)
                        </option>
                        <option disabled style={{ color: '#9ca3af', fontSize: '11px' }}>──────────────</option>
                        {AVAILABLE_FONTS.map((font) => (
                            <option key={font} value={font} style={{ fontFamily: font }}>
                                {font}
                            </option>
                        ))}
                    </select>
                </div>

                {/* Template Selection - Requirement 6.3 */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <label
                        htmlFor="template-select"
                        style={{
                            fontSize: '14px',
                            fontWeight: 500,
                            color: '#374151',
                        }}
                    >
                        Template:
                    </label>
                    <select
                        id="template-select"
                        value={currentTemplateId ?? ''}
                        onChange={handleTemplateChange}
                        disabled={isSwitchingTemplate}
                        style={{
                            ...selectStyle,
                            opacity: isSwitchingTemplate ? 0.6 : 1,
                        }}
                        aria-label="Select template"
                    >
                        {templates.map((template) => (
                            <option key={template.id} value={template.id}>
                                {template.template_name}
                            </option>
                        ))}
                    </select>
                </div>
            </div>

            {/* Right side: Undo/Redo and Save/Finish buttons */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                {/* Undo Button - Requirement 6.5 */}
                <button
                    onClick={onUndo}
                    disabled={!canUndo}
                    style={{
                        ...iconButtonStyle,
                        backgroundColor: canUndo ? '#f3f4f6' : '#f9fafb',
                        color: canUndo ? '#374151' : '#9ca3af',
                        cursor: canUndo ? 'pointer' : 'not-allowed',
                    }}
                    title="Undo"
                    aria-label="Undo"
                >
                    <svg
                        width="18"
                        height="18"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                    >
                        <path d="M3 7v6h6" />
                        <path d="M21 17a9 9 0 0 0-9-9 9 9 0 0 0-6 2.3L3 13" />
                    </svg>
                </button>

                {/* Redo Button - Requirement 6.5 */}
                <button
                    onClick={onRedo}
                    disabled={!canRedo}
                    style={{
                        ...iconButtonStyle,
                        backgroundColor: canRedo ? '#f3f4f6' : '#f9fafb',
                        color: canRedo ? '#374151' : '#9ca3af',
                        cursor: canRedo ? 'pointer' : 'not-allowed',
                    }}
                    title="Redo"
                    aria-label="Redo"
                >
                    <svg
                        width="18"
                        height="18"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                    >
                        <path d="M21 7v6h-6" />
                        <path d="M3 17a9 9 0 0 1 9-9 9 9 0 0 1 6 2.3l3 2.7" />
                    </svg>
                </button>

                {/* Divider */}
                <div
                    style={{
                        width: '1px',
                        height: '24px',
                        backgroundColor: '#e5e7eb',
                        margin: '0 8px',
                    }}
                />

                {/* Save Button - Requirement 6.8 */}
                <button
                    onClick={handleSave}
                    disabled={isSaving || !hasUnsavedChanges}
                    style={{
                        ...buttonBaseStyle,
                        backgroundColor: hasUnsavedChanges && !isSaving ? '#f3f4f6' : '#f9fafb',
                        color: hasUnsavedChanges && !isSaving ? '#374151' : '#9ca3af',
                        cursor: hasUnsavedChanges && !isSaving ? 'pointer' : 'not-allowed',
                    }}
                    aria-label="Save draft"
                >
                    {isSaving ? (
                        <>
                            <svg
                                width="16"
                                height="16"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="2"
                                style={{
                                    marginRight: '6px',
                                    animation: 'spin 1s linear infinite',
                                }}
                            >
                                <circle cx="12" cy="12" r="10" strokeOpacity="0.25" />
                                <path d="M12 2a10 10 0 0 1 10 10" />
                            </svg>
                            Saving...
                        </>
                    ) : (
                        'Save'
                    )}
                </button>

                {/* Download Dropdown - matching cover letter editor style */}
                <div ref={downloadMenuRef} style={{ position: 'relative', flexShrink: 0 }}>
                    <button
                        onClick={() => {
                            if (!isFinishing && !isPreparingDownload && resumeId) {
                                setShowDownloadMenu((prev) => !prev);
                            }
                        }}
                        disabled={isFinishing || !!isPreparingDownload || !resumeId}
                        style={{
                            ...buttonBaseStyle,
                            backgroundColor: (isFinishing || isPreparingDownload) ? '#6ee7b7' : '#10B981',
                            color: 'white',
                            cursor: (isFinishing || isPreparingDownload || !resumeId) ? 'not-allowed' : 'pointer',
                            opacity: (isFinishing || isPreparingDownload || !resumeId) ? 0.7 : 1,
                        }}
                        aria-label="Download resume"
                    >
                        {isPreparingDownload ? `Downloading ${isPreparingDownload.toUpperCase()}...` : 'Download'}
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" style={{ marginLeft: '4px' }}>
                            <path strokeLinecap="round" strokeLinejoin="round" d="M6 9l6 6 6-6" />
                        </svg>
                    </button>

                    {showDownloadMenu && !isPreparingDownload && (
                        <div
                            style={{
                                position: 'absolute',
                                top: 'calc(100% + 6px)',
                                right: 0,
                                width: '320px',
                                background: 'white',
                                border: '1px solid #e5e7eb',
                                borderRadius: '14px',
                                boxShadow: '0 10px 28px rgba(0, 0, 0, 0.14)',
                                zIndex: 120,
                                padding: '16px',
                            }}
                        >
                            <p style={{ fontSize: '11px', fontWeight: 700, color: '#374151', marginBottom: '12px', textTransform: 'uppercase', letterSpacing: '0.06em', margin: '0 0 12px 0' }}>
                                Choose Format
                            </p>
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                                {/* PDF Card */}
                                <div style={{ border: '1px solid #e5e7eb', borderRadius: '10px', padding: '14px', display: 'flex', flexDirection: 'column', gap: '8px', alignItems: 'center' }}>
                                    <div style={{ width: '36px', height: '36px', background: '#fee2e2', borderRadius: '8px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#ef4444" strokeWidth="1.5">
                                            <path strokeLinecap="round" strokeLinejoin="round" d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
                                        </svg>
                                    </div>
                                    <span style={{ fontSize: '13px', fontWeight: 700, color: '#111827', textAlign: 'center' }}>Download PDF</span>
                                    <span style={{ fontSize: '11px', color: '#6b7280', textAlign: 'center', lineHeight: 1.4 }}>Best for sharing — preserves formatting across all devices.</span>
                                    <button
                                        onClick={() => handleDownload('pdf')}
                                        style={{ width: '100%', padding: '8px', background: '#10B981', color: 'white', border: 'none', borderRadius: '8px', fontSize: '12px', fontWeight: 700, cursor: 'pointer' }}
                                    >
                                        Get PDF
                                    </button>
                                </div>
                                {/* DOCX Card */}
                                <div style={{ border: '1px solid #e5e7eb', borderRadius: '10px', padding: '14px', display: 'flex', flexDirection: 'column', gap: '8px', alignItems: 'center' }}>
                                    <div style={{ width: '36px', height: '36px', background: '#dbeafe', borderRadius: '8px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#3b82f6" strokeWidth="1.5">
                                            <path strokeLinecap="round" strokeLinejoin="round" d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
                                        </svg>
                                    </div>
                                    <span style={{ fontSize: '13px', fontWeight: 700, color: '#111827', textAlign: 'center' }}>Download Word</span>
                                    <span style={{ fontSize: '11px', color: '#6b7280', textAlign: 'center', lineHeight: 1.4 }}>Editable .docx format for manual tweaks in Word or Google Docs.</span>
                                    <button
                                        onClick={() => handleDownload('docx')}
                                        style={{ width: '100%', padding: '8px', background: 'white', color: '#374151', border: '1px solid #e5e7eb', borderRadius: '8px', fontSize: '12px', fontWeight: 700, cursor: 'pointer' }}
                                    >
                                        Get WORD
                                    </button>
                                </div>
                            </div>
                        </div>
                    )}
                </div>

                {/* Finish Button - Requirement 6.9 */}
                <button
                    onClick={handleFinish}
                    disabled={isFinishing || !resumeId}
                    style={{
                        ...buttonBaseStyle,
                        backgroundColor: isFinishing ? '#4f46e5' : '#6366f1',
                        color: 'white',
                        cursor: isFinishing || !resumeId ? 'not-allowed' : 'pointer',
                        opacity: isFinishing || !resumeId ? 0.7 : 1,
                    }}
                    aria-label="Finish and generate PDF"
                >
                    {isFinishing ? (
                        <>
                            <svg
                                width="16"
                                height="16"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="2"
                                style={{
                                    marginRight: '6px',
                                    animation: 'spin 1s linear infinite',
                                }}
                            >
                                <circle cx="12" cy="12" r="10" strokeOpacity="0.25" />
                                <path d="M12 2a10 10 0 0 1 10 10" />
                            </svg>
                            Finishing...
                        </>
                    ) : (
                        'Finish'
                    )}
                </button>
            </div>

            {/* Spin animation keyframes */}
            <style>
                {`
                    @keyframes spin {
                        from { transform: rotate(0deg); }
                        to { transform: rotate(360deg); }
                    }
                `}
            </style>

            {/* PDF Generation Error Modal - Requirement 14.3 */}
            {finishError && (
                <div
                    style={{
                        position: 'fixed',
                        top: 0,
                        left: 0,
                        right: 0,
                        bottom: 0,
                        backgroundColor: 'rgba(0, 0, 0, 0.5)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        zIndex: 9999,
                    }}
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby="finish-error-title"
                >
                    <div
                        style={{
                            backgroundColor: 'white',
                            borderRadius: '16px',
                            padding: '24px',
                            maxWidth: '400px',
                            width: '90%',
                            boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1)',
                        }}
                    >
                        <div
                            style={{
                                width: '56px',
                                height: '56px',
                                backgroundColor: '#fee2e2',
                                borderRadius: '50%',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                margin: '0 auto 16px',
                            }}
                        >
                            <svg
                                width="28"
                                height="28"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="#ef4444"
                                strokeWidth="2"
                            >
                                <path
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
                                />
                            </svg>
                        </div>
                        <h2
                            id="finish-error-title"
                            style={{
                                fontSize: '18px',
                                fontWeight: 600,
                                color: '#111827',
                                textAlign: 'center',
                                marginBottom: '8px',
                            }}
                        >
                            PDF Generation Failed
                        </h2>
                        <p
                            style={{
                                fontSize: '14px',
                                color: '#6b7280',
                                textAlign: 'center',
                                marginBottom: '24px',
                            }}
                        >
                            {finishError}
                        </p>
                        <div
                            style={{
                                display: 'flex',
                                gap: '12px',
                                justifyContent: 'center',
                            }}
                        >
                            <button
                                onClick={() => setFinishError(null)}
                                style={{
                                    padding: '10px 20px',
                                    backgroundColor: '#f3f4f6',
                                    color: '#374151',
                                    border: 'none',
                                    borderRadius: '8px',
                                    fontSize: '14px',
                                    fontWeight: 500,
                                    cursor: 'pointer',
                                }}
                            >
                                Cancel
                            </button>
                            <button
                                onClick={handleRetryFinish}
                                style={{
                                    padding: '10px 20px',
                                    backgroundColor: '#6366f1',
                                    color: 'white',
                                    border: 'none',
                                    borderRadius: '8px',
                                    fontSize: '14px',
                                    fontWeight: 500,
                                    cursor: 'pointer',
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '6px',
                                }}
                            >
                                <svg
                                    width="16"
                                    height="16"
                                    viewBox="0 0 24 24"
                                    fill="none"
                                    stroke="currentColor"
                                    strokeWidth="2"
                                >
                                    <path d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                                </svg>
                                Try Again
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Upgrade Modal for Download Limits */}
            <UpgradeModal
                isOpen={showUpgradeModal}
                onClose={() => setShowUpgradeModal(false)}
                message="You've reached your resume download limit. Upgrade to download more resumes!"
                featureType="resume"
            />
        </div>
    );
};

export default EditorControls;
