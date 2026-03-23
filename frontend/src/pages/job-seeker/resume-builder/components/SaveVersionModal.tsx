import React, { useState, useEffect, useRef } from 'react';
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
    onRefreshPreview,
}) => {
    const dispatch = useDispatch<AppDispatch>();
    const { getToken } = useAuth();
    const versionError = useSelector((state: RootState) => state.resumeVersions?.error ?? null);

    const [versionName, setVersionName] = useState('');
    const [versionDescription, setVersionDescription] = useState('');
    const [nameError, setNameError] = useState('');
    const [submitError, setSubmitError] = useState('');
    const [isSubmitting, setIsSubmitting] = useState(false);
    const lastSubmitClickRef = useRef(0);

    const getFreshToken = async (): Promise<string | null> => {
        try {
            const fresh = await getToken({ skipCache: true } as any);
            if (fresh) return fresh;
        } catch {
            // Fall through to default token retrieval.
        }
        return getToken();
    };

    // Reset form when modal opens
    useEffect(() => {
        if (isOpen) {
            setVersionName('');
            setVersionDescription('');
            setNameError('');
            setSubmitError('');
            setIsSubmitting(false);
        }
    }, [isOpen]);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();

        // Guard against accidental rapid double-submit.
        const now = Date.now();
        if (isSubmitting || now - lastSubmitClickRef.current < 1500) {
            return;
        }
        lastSubmitClickRef.current = now;

        if (!versionName.trim()) {
            setNameError('Version name is required');
            return;
        }

        setNameError('');
        setSubmitError('');
        setIsSubmitting(true);

        // Capture form values before closing
        const name = versionName.trim();
        const description = versionDescription.trim() || undefined;

        try {
            const token = await getFreshToken();
            if (!token) throw new Error('No auth token');

            // Ensure backend has the latest working content before creating snapshot
            if (triggerSave) {
                await triggerSave();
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
                if (onRefreshPreview) {
                    try {
                        await onRefreshPreview();
                    } catch {
                        // Non-blocking: version save should still succeed even if preview refresh fails.
                    }
                }
                onClose();
                onSuccess?.();
            } else {
                setSubmitError('Could not save this version. Please try again.');
                onError?.();
            }
        } catch (err: any) {
            const message = String(err?.message || '').toLowerCase();
            if (message.includes('expired') || message.includes('unauthorized') || message.includes('401')) {
                setSubmitError('Your session expired. Please refresh the page and sign in again, then save version.');
            } else {
                setSubmitError('Could not save this version. Please check your connection and retry.');
            }
            onError?.();
        } finally {
            setIsSubmitting(false);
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
                if (isSubmitting) return;
                if (e.target === e.currentTarget) onClose();
            }}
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

                    {(submitError || versionError) && !nameError && (
                        <p style={{ margin: '-12px 0 16px', fontSize: '13px', color: '#ef4444' }}>
                            {submitError || versionError}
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
