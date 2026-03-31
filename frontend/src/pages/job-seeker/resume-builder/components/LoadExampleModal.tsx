import React, { useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useAuth } from '@clerk/clerk-react';
import type { AppDispatch } from '../../../../store';
import { createVersion } from '../../../../store/slices/resume-builder/versionsSlice';
import { loadResume, markDirty, selectPersonalInfo, setPreviewLoading } from '../../../../store/slices/resume-builder/editorSlice';
import { selectResumeTemplates } from '../../../../store/slices/resume-builder/templatesSlice';
import { sampleResumeContents } from '../data/sampleResumes';



interface LoadExampleModalProps {
    isOpen: boolean;
    onClose: () => void;
    resumeId: number;
    templateId: number;
    triggerSave?: () => Promise<void>;
    onSuccess?: () => void;
    onError?: (warning?: boolean) => void;
}

const buttonStyle: React.CSSProperties = {
    background: '#fff',
    border: '1px solid #e5e7eb',
    borderRadius: '6px',
    padding: '6px 16px',
    fontSize: '14px',
    fontWeight: 500,
    cursor: 'pointer',
};

const normalizeSampleContentForEditor = (content: any) => {
    const normalizedEducations = (content.educations || []).map((edu: any) => {
        const rawGpa = (edu?.gpa || '').toString().trim();
        const rawDescription = (edu?.description || '').toString().trim();

        // Backward compatibility for older sample data where GPA was stored in description.
        const inferredGpa = rawGpa || (/^gpa\s*[:\-]/i.test(rawDescription) ? rawDescription : '');
        const cleanedDescription = inferredGpa && /^gpa\s*[:\-]/i.test(rawDescription) ? '' : rawDescription;

        return {
            ...edu,
            gpa: inferredGpa,
            description: cleanedDescription,
        };
    });

    return {
        ...content,
        educations: normalizedEducations,
    };
};

const LoadExampleModal: React.FC<LoadExampleModalProps> = ({
    isOpen,
    onClose,
    resumeId,
    templateId,
    triggerSave,
    onSuccess,
    onError,
}) => {
    const dispatch = useDispatch<AppDispatch>();
    const templates = useSelector(selectResumeTemplates);
    const currentPersonalInfo = useSelector(selectPersonalInfo);
    const { getToken } = useAuth();
    const [isLoading, setIsLoading] = useState(false);
    const lastConfirmClickRef = useRef(0);

    const handleConfirm = async () => {
        // Guard against accidental rapid double-clicks/taps.
        const now = Date.now();
        if (isLoading || now - lastConfirmClickRef.current < 1500) {
            return;
        }
        lastConfirmClickRef.current = now;

        // Capture values before closing
        const capturedPersonalInfo = currentPersonalInfo;
        const capturedTemplateIndex = templates.findIndex(t => t.id === templateId);

        // Close modal immediately — work happens in the background
        setIsLoading(true);
        dispatch(setPreviewLoading(true));
        onClose();

        try {
            let saveFailedAfterLoad = false;

            // Try to create a version snapshot before overwriting content
            try {
                const token = await getToken();
                if (token) {
                    if (triggerSave) {
                        try { await triggerSave(); } catch { /* proceed anyway */ }
                    }
                    await dispatch(
                        createVersion({
                            resumeId,
                            dto: { version_name: 'Auto-save before loading example' },
                            token,
                        })
                    );
                }
            } catch {
                // Best effort — don't block the example load
            }

            // Determine sample index based on the template's index in the Redux templates array
            const targetIndex = capturedTemplateIndex >= 0
                ? (capturedTemplateIndex % sampleResumeContents.length)
                : 0;

            // Load the selected example but preserve the current resume's personal info
            const sampleContent = normalizeSampleContentForEditor(sampleResumeContents[targetIndex]);
            dispatch(
                loadResume({
                    resumeId,
                    templateId,
                    content: {
                        ...sampleContent,
                        personal_info: {
                            ...capturedPersonalInfo,
                            headline: sampleContent.personal_info.headline,
                        },
                    },
                })
            );

            // Mark as dirty so save can persist the sample data to DB
            dispatch(markDirty());

            // Save once in-place. Preview is already updated through Redux loadResume.
            if (triggerSave) {
                try {
                    await triggerSave();
                } catch {
                    saveFailedAfterLoad = true;
                }
            }

            if (saveFailedAfterLoad) {
                onError?.(true);
            } else {
                onSuccess?.();
            }
        } catch {
            onError?.();
        } finally {
            dispatch(setPreviewLoading(false));
            setIsLoading(false);
        }
    };

    if (!isOpen) return null;

    return (
        <div
            style={{
                position: 'fixed',
                inset: 0,
                background: 'rgba(0,0,0,0.4)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                zIndex: 1000,
            }}
            onClick={(e) => {
                if (isLoading) return;
                if (e.target === e.currentTarget) onClose();
            }}
        >
            <div
                style={{
                    background: '#fff',
                    borderRadius: '10px',
                    padding: '28px 32px',
                    width: '460px',
                    maxWidth: '95vw',
                    boxShadow: '0 8px 32px rgba(0,0,0,0.18)',
                }}
            >
                <h2 style={{ margin: '0 0 12px', fontSize: '18px', fontWeight: 600 }}>
                    Load Example Resume
                </h2>

                {/* Warning banner */}
                <div
                    style={{
                        background: '#fef3c7',
                        border: '1px solid #f59e0b',
                        borderRadius: '6px',
                        padding: '10px 14px',
                        marginBottom: '20px',
                        fontSize: '13px',
                        color: '#92400e',
                    }}
                >
                    ⚠️ This content will be loaded as an example. Your current data will be safely saved in autosave history.
                </div>

                {/* Actions */}
                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
                    <button
                        type="button"
                        onClick={onClose}
                        disabled={isLoading}
                        style={buttonStyle}
                    >
                        Cancel
                    </button>
                    <button
                        type="button"
                        onClick={handleConfirm}
                        disabled={isLoading}
                        style={{
                            ...buttonStyle,
                            background: '#111827',
                            color: '#fff',
                            border: '1px solid #111827',
                            opacity: isLoading ? 0.5 : 1,
                            cursor: isLoading ? 'not-allowed' : 'pointer',
                        }}
                    >
                        {isLoading ? 'Loading...' : 'Load Example'}
                    </button>
                </div>
            </div>
        </div>
    );
};

export default LoadExampleModal;
