import React, { useState, useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useAuth } from '@clerk/clerk-react';
import type { AppDispatch, RootState } from '../../../../store';
import { createVersion } from '../../../../store/slices/resume-builder/versionsSlice';
import type { ResumeContent } from '../../../../store/slices/resume-builder/editorSlice';

interface SaveVersionModalProps {
    isOpen: boolean;
    onClose: () => void;
    resumeId: number;
    currentContent: ResumeContent;
    templateId: number;
    triggerSave?: () => Promise<void>;
    onSuccess?: () => void;
    onError?: () => void;
    onRefreshPreview?: () => Promise<void>;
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

const SaveVersionModal: React.FC<SaveVersionModalProps> = ({
    isOpen,
    onClose,
    resumeId,
    currentContent: _currentContent,
    templateId: _templateId,
    triggerSave,
    onSuccess,
    onError,
    onRefreshPreview: _onRefreshPreview,
}) => {
    const dispatch = useDispatch<AppDispatch>();
    const { getToken } = useAuth();
    const versionError = useSelector((state: RootState) => state.resumeVersions?.error ?? null);

    const [versionName, setVersionName] = useState('');
    const [versionDescription, setVersionDescription] = useState('');
    const [nameError, setNameError] = useState('');
    const [isSubmitting, setIsSubmitting] = useState(false);

    // Reset form when modal opens
    useEffect(() => {
        if (isOpen) {
            setVersionName('');
            setVersionDescription('');
            setNameError('');
            setIsSubmitting(false);
        }
    }, [isOpen]);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();

        if (!versionName.trim()) {
            setNameError('Version name is required');
            return;
        }

        setNameError('');

        // Capture form values before closing
        const name = versionName.trim();
        const description = versionDescription.trim() || undefined;

        // Close modal immediately — saving happens in the background
        onClose();

        // Run the save in the background (preview loading overlay will show via isSaving)
        try {
            const token = await getToken();
            if (!token) throw new Error('No auth token');

            // Flush any pending editor saves so the backend has the latest data
            if (triggerSave) {
                try { await triggerSave(); } catch { /* proceed anyway */ }
            }

            const result = await dispatch(
                createVersion({
                    resumeId,
                    dto: {
                        version_name: name,
                        version_description: description,
                    },
                    token,
                })
            );

            if (createVersion.fulfilled.match(result)) {
                onSuccess?.();
            } else {
                onError?.();
            }
        } catch {
            onError?.();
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
            onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
        >
            <div
                style={{
                    background: '#fff',
                    borderRadius: '10px',
                    padding: '28px 32px',
                    width: '440px',
                    maxWidth: '95vw',
                    boxShadow: '0 8px 32px rgba(0,0,0,0.18)',
                }}
            >
                <h2 style={{ margin: '0 0 20px', fontSize: '18px', fontWeight: 600 }}>
                    Save Version
                </h2>

                <form onSubmit={handleSubmit} noValidate>
                    <div style={{ marginBottom: '16px' }}>
                        <label
                            htmlFor="version-name"
                            style={{ display: 'block', fontSize: '14px', fontWeight: 500, marginBottom: '6px' }}
                        >
                            Version name <span style={{ color: '#ef4444' }}>*</span>
                        </label>
                        <input
                            id="version-name"
                            type="text"
                            value={versionName}
                            onChange={(e) => {
                                setVersionName(e.target.value);
                                if (nameError) setNameError('');
                            }}
                            maxLength={150}
                            placeholder="e.g. Before interview round 2"
                            style={{
                                width: '100%',
                                padding: '8px 12px',
                                border: nameError ? '1px solid #ef4444' : '1px solid #e5e7eb',
                                borderRadius: '6px',
                                fontSize: '14px',
                                boxSizing: 'border-box',
                                outline: 'none',
                            }}
                        />
                        {nameError && (
                            <p style={{ margin: '4px 0 0', fontSize: '13px', color: '#ef4444' }}>
                                {nameError}
                            </p>
                        )}
                    </div>

                    <div style={{ marginBottom: '24px' }}>
                        <label
                            htmlFor="version-description"
                            style={{ display: 'block', fontSize: '14px', fontWeight: 500, marginBottom: '6px' }}
                        >
                            Description <span style={{ color: '#9ca3af', fontWeight: 400 }}>(optional)</span>
                        </label>
                        <textarea
                            id="version-description"
                            value={versionDescription}
                            onChange={(e) => setVersionDescription(e.target.value)}
                            maxLength={500}
                            rows={3}
                            placeholder="What changed in this version?"
                            style={{
                                width: '100%',
                                padding: '8px 12px',
                                border: '1px solid #e5e7eb',
                                borderRadius: '6px',
                                fontSize: '14px',
                                resize: 'vertical',
                                boxSizing: 'border-box',
                                outline: 'none',
                                fontFamily: 'inherit',
                            }}
                        />
                    </div>

                    {versionError && !nameError && (
                        <p style={{ margin: '-12px 0 16px', fontSize: '13px', color: '#ef4444' }}>
                            {versionError}
                        </p>
                    )}

                    <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
                        <button
                            type="button"
                            onClick={onClose}
                            style={buttonStyle}
                            disabled={isSubmitting}
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            style={{
                                ...buttonStyle,
                                background: '#111827',
                                color: '#fff',
                                border: '1px solid #111827',
                                opacity: isSubmitting ? 0.7 : 1,
                            }}
                            disabled={isSubmitting}
                        >
                            {isSubmitting ? 'Saving...' : 'Save Version'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};

export default SaveVersionModal;
