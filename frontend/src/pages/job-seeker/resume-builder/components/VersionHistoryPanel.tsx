import React, { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useAuth } from '@clerk/clerk-react';
import type { AppDispatch, RootState } from '../../../../store';
import {
    fetchVersions,
    fetchVersionContent,
    updateVersion,
    deleteVersion,
} from '../../../../store/slices/resume-builder/versionsSlice';
import { restoreVersion, setSaved, setPreviewLoading } from '../../../../store/slices/resume-builder/editorSlice';
import { resumeBuilderApi } from '../api/resumeBuilderApi';

interface VersionHistoryPanelProps {
    isOpen: boolean;
    onClose: () => void;
    resumeId: number;
    templateId: number;
    onSuccess?: () => void;
    onError?: () => void;
    onRefreshPreview?: () => Promise<void>;
    triggerSave?: () => Promise<void>;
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

function formatDate(iso: string): string {
    try {
        const raw = (iso || '').trim();
        const hasExplicitTimezone = /([zZ]|[+-]\d{2}:?\d{2})$/.test(raw);
        const normalizedIso = hasExplicitTimezone
            ? raw
            : raw.includes('T') || raw.includes(' ')
                ? `${raw.replace(' ', 'T')}Z`
                : `${raw}T00:00:00Z`;

        // For DB timestamps without timezone, treat them as UTC and then
        // convert to the user's local timezone for display.
        const date = new Date(normalizedIso);
        if (Number.isNaN(date.getTime())) {
            return iso;
        }

        return date.toLocaleDateString(undefined, {
            year: 'numeric',
            month: 'short',
            day: 'numeric',
        }) + ' at ' + date.toLocaleTimeString(undefined, {
            hour: '2-digit',
            minute: '2-digit',
            hour12: true,
            timeZoneName: 'short',
        });
    } catch {
        return iso;
    }
}

interface EditState {
    versionId: number;
    name: string;
    description: string;
    isSubmitting: boolean;
    error: string;
}

interface DeleteState {
    versionId: number;
    isSubmitting: boolean;
}

const VersionHistoryPanel: React.FC<VersionHistoryPanelProps> = ({
    isOpen,
    onClose,
    resumeId,
    templateId,
    onSuccess,
    onError,
    onRefreshPreview,
    triggerSave,
}) => {
    const dispatch = useDispatch<AppDispatch>();
    const { getToken } = useAuth();
    const { versions, status, error: _error } = useSelector((state: RootState) => state.resumeVersions) ?? { versions: [], status: 'idle' as const, error: null };

    const [editState, setEditState] = useState<EditState | null>(null);
    const [deleteState, setDeleteState] = useState<DeleteState | null>(null);
    const [restoringId, setRestoringId] = useState<number | null>(null);

    const handleClosePanel = () => {
        if (restoringId !== null) return;
        onClose();
    };

    const getFreshToken = async (): Promise<string | null> => {
        try {
            const fresh = await getToken({ skipCache: true } as any);
            if (fresh) return fresh;
        } catch {
            // Fall through to default token retrieval.
        }
        return getToken();
    };

    useEffect(() => {
        if (isOpen) {
            getFreshToken().then((token) => {
                if (token) dispatch(fetchVersions({ resumeId, token }));
            });
            setEditState(null);
            setDeleteState(null);
            setRestoringId(null);
        }
    }, [isOpen, resumeId]);

    const handleRestore = async (versionId: number) => {
        setRestoringId(versionId);
        try {
            const token = await getFreshToken();
            if (!token) throw new Error('No auth token');
            const result = await dispatch(fetchVersionContent({ resumeId, versionId, token }));
            if (fetchVersionContent.fulfilled.match(result)) {
                const raw = result.payload;
                // Strip IDs from cloned entities so the backend treats them as new inserts
                const stripId = ({ id, ...rest }: any) => rest;
                const content = {
                    personal_info: {
                        ...raw.personal_info,
                        github: raw.personal_info?.github || '',
                    },
                    summary: raw.summary || '',
                    experiences: (raw.experiences || []).map(stripId),
                    educations: (raw.educations || []).map(stripId),
                    skills: raw.skills || [],
                    projects: (raw.projects || []).map(stripId),
                    certifications: (raw.certifications || []).map(stripId),
                    publications: (raw.publications || []).map(stripId),
                };

                // 1. Close panel immediately and show loading on preview
                setRestoringId(null);
                    onClose();
                dispatch(setPreviewLoading(true));

                // 2. Update Redux with restored content so the editor reflects it
                dispatch(restoreVersion({ resumeId, templateId, content }));

                // 3. Persist to DB — this is the source of truth
                try {
                    await resumeBuilderApi.updateResume(resumeId, {
                        headline: content.personal_info?.headline,
                        about: content.summary,
                        personal_info: content.personal_info,
                        experiences: content.experiences,
                        educations: content.educations,
                        skills: content.skills,
                        projects: content.projects,
                        certifications: content.certifications,
                        publications: content.publications,
                    }, token);
                    // Mark as saved so auto-save doesn't trigger
                    dispatch(setSaved());

                    if (onRefreshPreview) {
                        try {
                            await onRefreshPreview();
                        } catch {
                            // Non-blocking: restored content is already persisted and reflected in Redux.
                        }
                    }
                    onSuccess?.();
                } catch (persistError) {
                    console.error('Failed to persist restored version to DB:', (persistError as any)?.response?.data || persistError);

                    // Fallback to shared save pipeline (with retry behavior) if direct persist fails.
                    try {
                        if (triggerSave) {
                            await triggerSave();
                            dispatch(setSaved());

                            if (onRefreshPreview) {
                                try {
                                    await onRefreshPreview();
                                } catch {
                                    // Non-blocking: fallback save already completed.
                                }
                            }
                            onSuccess?.();
                        } else {
                            onError?.();
                        }
                    } catch {
                        onError?.();
                    }
                } finally {
                    dispatch(setPreviewLoading(false));
                }

                return;
            } else {
                onError?.();
            }
        } catch {
            onError?.();
        } finally {
            setRestoringId(null);
        }
    };

    const handleEditOpen = (versionId: number, name: string, description: string | null) => {
        setDeleteState(null);
        setEditState({ versionId, name, description: description ?? '', isSubmitting: false, error: '' });
    };

    const handleEditSave = async () => {
        if (!editState) return;
        if (!editState.name.trim()) {
            setEditState({ ...editState, error: 'Version name is required' });
            return;
        }
        setEditState({ ...editState, isSubmitting: true, error: '' });
        try {
            const token = await getFreshToken();
            if (!token) throw new Error('No auth token');
            const result = await dispatch(
                updateVersion({
                    resumeId,
                    versionId: editState.versionId,
                    dto: {
                        version_name: editState.name.trim(),
                        version_description: editState.description.trim() || undefined,
                    },
                    token,
                })
            );
            if (updateVersion.fulfilled.match(result)) {
                setEditState(null);
            } else {
                setEditState((s) => s ? { ...s, isSubmitting: false, error: 'Failed to update version' } : null);
            }
        } catch {
            setEditState((s) => s ? { ...s, isSubmitting: false, error: 'Failed to update version' } : null);
        }
    };

    const handleDeleteOpen = (versionId: number) => {
        setEditState(null);
        setDeleteState({ versionId, isSubmitting: false });
    };

    const handleDeleteConfirm = async () => {
        if (!deleteState) return;
        setDeleteState({ ...deleteState, isSubmitting: true });
        try {
            const token = await getFreshToken();
            if (!token) throw new Error('No auth token');
            await dispatch(deleteVersion({ resumeId, versionId: deleteState.versionId, token }));
            setDeleteState(null);
        } catch {
            setDeleteState((s) => s ? { ...s, isSubmitting: false } : null);
        }
    };

    if (!isOpen) return null;

    return (
        <>
            {/* Backdrop */}
            <div
                onClick={handleClosePanel}
                style={{
                    position: 'fixed',
                    inset: 0,
                    background: 'rgba(0,0,0,0.3)',
                    zIndex: 10999,
                }}
            />

            {/* Slide-in panel */}
            <div
                style={{
                    position: 'fixed',
                    top: 0,
                    right: 0,
                    height: '100vh',
                    width: '380px',
                    maxWidth: '95vw',
                    background: '#fff',
                    boxShadow: '-4px 0 24px rgba(0,0,0,0.15)',
                    zIndex: 11000,
                    display: 'flex',
                    flexDirection: 'column',
                    overflow: 'hidden',
                }}
            >
                {/* Header */}
                <div
                    style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        padding: '20px 24px 16px',
                        borderBottom: '1px solid #e5e7eb',
                        flexShrink: 0,
                    }}
                >
                    <h2 style={{ margin: 0, fontSize: '18px', fontWeight: 600 }}>Version History</h2>
                    <button
                        onClick={handleClosePanel}
                        disabled={restoringId !== null}
                        style={{
                            background: 'none',
                            border: 'none',
                            cursor: restoringId !== null ? 'not-allowed' : 'pointer',
                            fontSize: '20px',
                            color: restoringId !== null ? '#9ca3af' : '#6b7280',
                            lineHeight: 1,
                            padding: '2px 6px',
                        }}
                        aria-label="Close panel"
                    >
                        ×
                    </button>
                </div>

                {/* Body */}
                <div style={{ flex: 1, overflowY: 'auto', padding: '16px 24px' }}>
                    {status === 'loading' && (
                        <p style={{ color: '#6b7280', fontSize: '14px', textAlign: 'center', marginTop: '32px' }}>
                            Loading versions...
                        </p>
                    )}

                    {status === 'failed' && (
                        <p style={{ color: '#6b7280', fontSize: '14px', textAlign: 'center', marginTop: '32px' }}>
                            Could not load version history. Please close and try again.
                        </p>
                    )}

                    {(status === 'succeeded' || status === 'idle') && versions.length === 0 && (
                        <p style={{ color: '#6b7280', fontSize: '14px', textAlign: 'center', marginTop: '32px' }}>
                            No saved versions yet.
                        </p>
                    )}

                    {versions.map((version) => {
                        const isEditing = editState?.versionId === version.id;
                        const isDeleting = deleteState?.versionId === version.id;
                        const isRestoring = restoringId === version.id;

                        return (
                            <div
                                key={version.id}
                                style={{
                                    borderBottom: '1px solid #f3f4f6',
                                    paddingBottom: '16px',
                                    marginBottom: '16px',
                                }}
                            >
                                {/* Version info */}
                                <div style={{ marginBottom: '8px' }}>
                                    <p style={{ margin: '0 0 2px', fontSize: '14px', fontWeight: 600, color: '#111827' }}>
                                        {version.version_name}
                                    </p>
                                    {version.version_description && (
                                        <p style={{ margin: '0 0 4px', fontSize: '13px', color: '#4b5563', lineHeight: 1.4, whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
                                            {version.version_description}
                                        </p>
                                    )}
                                    <p style={{ margin: 0, fontSize: '12px', color: '#9ca3af' }}>
                                        {formatDate(version.created_on)}
                                    </p>
                                </div>

                                {/* Action buttons (shown when not editing/deleting) */}
                                {!isEditing && !isDeleting && (
                                    <div style={{ display: 'flex', gap: '8px' }}>
                                        <button
                                            onClick={() => handleRestore(version.id)}
                                            disabled={isRestoring || restoringId !== null}
                                            style={{
                                                ...buttonStyle,
                                                fontSize: '13px',
                                                padding: '4px 12px',
                                                opacity: isRestoring ? 0.7 : 1,
                                            }}
                                        >
                                            {isRestoring ? 'Restoring...' : 'Restore'}
                                        </button>
                                        <button
                                            onClick={() => handleEditOpen(version.id, version.version_name, version.version_description)}
                                            style={{ ...buttonStyle, fontSize: '13px', padding: '4px 12px' }}
                                        >
                                            Edit
                                        </button>
                                        <button
                                            onClick={() => handleDeleteOpen(version.id)}
                                            style={{
                                                ...buttonStyle,
                                                fontSize: '13px',
                                                padding: '4px 12px',
                                                color: '#ef4444',
                                                borderColor: '#fca5a5',
                                            }}
                                        >
                                            Delete
                                        </button>
                                    </div>
                                )}

                                {/* Inline edit form */}
                                {isEditing && editState && (
                                    <div style={{ marginTop: '8px' }}>
                                        <input
                                            type="text"
                                            value={editState.name}
                                            onChange={(e) => setEditState({ ...editState, name: e.target.value, error: '' })}
                                            maxLength={150}
                                            placeholder="Version name"
                                            style={{
                                                width: '100%',
                                                padding: '6px 10px',
                                                border: editState.error ? '1px solid #ef4444' : '1px solid #e5e7eb',
                                                borderRadius: '6px',
                                                fontSize: '13px',
                                                boxSizing: 'border-box',
                                                marginBottom: '6px',
                                                outline: 'none',
                                            }}
                                        />
                                        {editState.error && (
                                            <p style={{ margin: '0 0 6px', fontSize: '12px', color: '#ef4444' }}>
                                                {editState.error}
                                            </p>
                                        )}
                                        <textarea
                                            value={editState.description}
                                            onChange={(e) => setEditState({ ...editState, description: e.target.value })}
                                            maxLength={500}
                                            rows={2}
                                            placeholder="Description (optional)"
                                            style={{
                                                width: '100%',
                                                padding: '6px 10px',
                                                border: '1px solid #e5e7eb',
                                                borderRadius: '6px',
                                                fontSize: '13px',
                                                resize: 'vertical',
                                                boxSizing: 'border-box',
                                                marginBottom: '8px',
                                                outline: 'none',
                                                fontFamily: 'inherit',
                                            }}
                                        />
                                        <div style={{ display: 'flex', gap: '8px' }}>
                                            <button
                                                onClick={handleEditSave}
                                                disabled={editState.isSubmitting}
                                                style={{
                                                    ...buttonStyle,
                                                    fontSize: '13px',
                                                    padding: '4px 12px',
                                                    background: '#111827',
                                                    color: '#fff',
                                                    border: '1px solid #111827',
                                                    opacity: editState.isSubmitting ? 0.7 : 1,
                                                }}
                                            >
                                                {editState.isSubmitting ? 'Saving...' : 'Save'}
                                            </button>
                                            <button
                                                onClick={() => setEditState(null)}
                                                disabled={editState.isSubmitting}
                                                style={{ ...buttonStyle, fontSize: '13px', padding: '4px 12px' }}
                                            >
                                                Cancel
                                            </button>
                                        </div>
                                    </div>
                                )}

                                {/* Inline delete confirmation */}
                                {isDeleting && deleteState && (
                                    <div style={{ marginTop: '8px' }}>
                                        <p style={{ margin: '0 0 8px', fontSize: '13px', color: '#374151' }}>
                                            Delete this version? This cannot be undone.
                                        </p>
                                        <div style={{ display: 'flex', gap: '8px' }}>
                                            <button
                                                onClick={handleDeleteConfirm}
                                                disabled={deleteState.isSubmitting}
                                                style={{
                                                    ...buttonStyle,
                                                    fontSize: '13px',
                                                    padding: '4px 12px',
                                                    background: '#ef4444',
                                                    color: '#fff',
                                                    border: '1px solid #ef4444',
                                                    opacity: deleteState.isSubmitting ? 0.7 : 1,
                                                }}
                                            >
                                                {deleteState.isSubmitting ? 'Deleting...' : 'Confirm Delete'}
                                            </button>
                                            <button
                                                onClick={() => setDeleteState(null)}
                                                disabled={deleteState.isSubmitting}
                                                style={{ ...buttonStyle, fontSize: '13px', padding: '4px 12px' }}
                                            >
                                                Cancel
                                            </button>
                                        </div>
                                    </div>
                                )}
                            </div>
                        );
                    })}
                </div>
            </div>
        </>
    );
};

export default VersionHistoryPanel;
