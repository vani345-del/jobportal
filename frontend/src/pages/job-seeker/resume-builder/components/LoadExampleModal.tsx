import React, { useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useAuth } from '@clerk/clerk-react';
import type { AppDispatch } from '../../../../store';
import { createVersion } from '../../../../store/slices/resume-builder/versionsSlice';
import { loadResume, markDirty, selectPersonalInfo } from '../../../../store/slices/resume-builder/editorSlice';
import { selectResumeTemplates } from '../../../../store/slices/resume-builder/templatesSlice';
import { sampleResumeContents } from '../data/sampleResumes';



interface LoadExampleModalProps {
    isOpen: boolean;
    onClose: () => void;
    resumeId: number;
    templateId: number;
    triggerSave?: () => Promise<void>;
    onRefreshPreview?: () => Promise<void>;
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

const LoadExampleModal: React.FC<LoadExampleModalProps> = ({
    isOpen,
    onClose,
    resumeId,
    templateId,
    triggerSave,
    onRefreshPreview: _onRefreshPreview,
    onSuccess,
    onError,
}) => {
    const dispatch = useDispatch<AppDispatch>();
    const templates = useSelector(selectResumeTemplates);
    const currentPersonalInfo = useSelector(selectPersonalInfo);
    const { getToken } = useAuth();
    const [isLoading, setIsLoading] = useState(false);

    const handleConfirm = async () => {
        setIsLoading(true);

        try {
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
            const templateIndex = templates.findIndex(t => t.id === templateId);
            const targetIndex = templateIndex >= 0
                ? (templateIndex % sampleResumeContents.length)
                : 0;

            // Load the selected example but preserve the current resume's personal info
            const sampleContent = sampleResumeContents[targetIndex];
            dispatch(
                loadResume({
                    resumeId,
                    templateId,
                    content: {
                        ...sampleContent,
                        personal_info: {
                            ...currentPersonalInfo,
                            headline: sampleContent.personal_info.headline,
                        },
                    },
                })
            );

            // Mark as dirty so auto-save persists the sample data to DB
            dispatch(markDirty());
            onSuccess?.();
        } catch {
            onError?.();
        } finally {
            // Always close the modal and reset loading state, even if something threw
            setIsLoading(false);
            onClose();
        }
    };

    const handleClose = () => {
        if (!isLoading) {
            onClose();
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
            onClick={(e) => { if (e.target === e.currentTarget) handleClose(); }}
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
                    ⚠️ Loading an example will replace your current resume content. Your template will be preserved.
                </div>



                {/* Actions */}
                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
                    <button
                        type="button"
                        onClick={handleClose}
                        style={buttonStyle}
                        disabled={isLoading}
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
