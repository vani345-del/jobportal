import React, { useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useAuth } from '@clerk/clerk-react';
import type { AppDispatch } from '../../../../store';
import { createVersion } from '../../../../store/slices/resume-builder/versionsSlice';
import { loadResume, markDirty, selectPersonalInfo, setPreviewLoading, type ResumeContent } from '../../../../store/slices/resume-builder/editorSlice';
import { selectResumeTemplates } from '../../../../store/slices/resume-builder/templatesSlice';
import { sampleResumeContents } from '../data/sampleResumes';
import { getAvailableSections } from '../utils/templateParser';
import { resumeBuilderApi } from '../api/resumeBuilderApi';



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

/**
 * Canonical section orders keyed by TEMPLATE ID (not array index).
 * These are applied when the user clicks "Load Example" so the editor always
 * shows sections in the correct order for that template, regardless of what
 * extractSectionOrderFromTemplate returns.
 *
 * Template 165 — John Smith (Classic Enterprise)
 *   summary → educations → skills → experiences → projects → certifications → publications
 * Template 166 — Sarah Johnson (hidden/Modern US Tech)
 *   Use HTML parsing (template hidden; entry here is a safe fallback)
 * Template 167 — Michael Chen (Full Stack Portfolio)
 *   summary → skills → experiences → projects → educations → certifications → publications
 * Template 201 — Olivia Bennett (Executive Elegance)
 *   summary → experiences → educations → skills → certifications → projects → publications
 * Template 204 — Sara Johnson (Charlotte)
 *   summary → experiences → educations → skills → projects → certifications → publications
 *
 * All 7 known sections must be listed so the template effect in ResumeEditor
 * doesn't append "missing" sections at unexpected positions.
 */
const TEMPLATE_ID_SECTION_ORDERS: Record<number, string[]> = {
    165: ['summary', 'educations', 'skills', 'experiences', 'projects', 'certifications', 'publications'],
    166: ['summary', 'experiences', 'educations', 'skills', 'projects', 'certifications', 'publications'],
    167: ['summary', 'skills', 'experiences', 'projects', 'educations', 'certifications', 'publications'],
    201: ['summary', 'experiences', 'educations', 'skills', 'certifications', 'projects', 'publications'],
    202: ['summary', 'experiences', 'educations', 'skills', 'certifications', 'projects', 'publications'],
    204: ['summary', 'experiences', 'educations', 'skills', 'projects', 'certifications', 'publications'],
};

const normalizeSampleContentForEditor = (content: any, templateHtml?: string) => {
    const normalizedEducations = (content.educations || []).map((edu: any) => {
        const rawGpa = (edu?.gpa || '').toString().trim();
        const rawDescription = (edu?.description || '').toString().trim();

        // Backward compatibility for older sample data where GPA was stored in description.
        const gpaLineRegex = /^[\s\u2022\-*]*gpa\s*[:\-]?\s*(.+)$/im;
        const gpaMatch = gpaLineRegex.exec(rawDescription);
        let inferredGpa = rawGpa || (gpaMatch ? gpaMatch[1].trim() : '');
        
        // Remove /10, /4.0, /4, /10.0, etc from GPA
        if (inferredGpa) {
            inferredGpa = inferredGpa.replace(/\s*\/\s*\d+(?:\.\d+)?\s*$/, '').trim();
        }

        const cleanedDescription = rawDescription
            .split('\n')
            .filter(line => !/^[\s\u2022\-*]*gpa\s*[:\-]?/i.test(line.trim()))
            .join('\n')
            .trim();

        let finalInstitution = (edu?.institution || '').toString().trim();
        let finalDegree = (edu?.degree || '').toString().trim();
        let finalLocation = (edu?.location || '').toString().trim();

        // If degree contains multiple commas, e.g., "B.Tech in Computer Science, KL University, machilipatnam"
        if (finalDegree && finalDegree.includes(',')) {
            const parts = finalDegree.split(',').map((p: string) => p.trim());
            finalDegree = parts[0];
            if (!finalInstitution && parts.length > 1) {
                finalInstitution = parts[1];
            }
            if (!finalLocation && parts.length > 2) {
                finalLocation = parts.slice(2).join(', ');
            }
        }

        // If institution contains a comma and location is empty, e.g., "KL University, machilipatnam"
        if (finalInstitution && !finalLocation && finalInstitution.includes(',')) {
            const parts = finalInstitution.split(',').map((p: string) => p.trim());
            finalInstitution = parts[0];
            finalLocation = parts.slice(1).join(', ');
        }

        return {
            ...edu,
            institution: finalInstitution,
            degree: finalDegree,
            location: finalLocation,
            gpa: inferredGpa,
            description: cleanedDescription,
        };
    });

    const normalizedContent = {
        ...content,
        educations: normalizedEducations,
    };

    // If template HTML is provided, filter content to only include sections that exist in the template
    if (templateHtml) {
        const availableSections = getAvailableSections(templateHtml);
        
        // Only populate sections that exist in the template
        // Keep personal_info always (it's not a section placeholder)
        const filteredContent: any = {
            personal_info: normalizedContent.personal_info,
        };

        // Check each section and only include if it exists in the template
        if (availableSections.has('summary')) {
            filteredContent.summary = normalizedContent.summary || '';
        } else {
            filteredContent.summary = ''; // Empty if not in template
        }

        if (availableSections.has('experiences')) {
            filteredContent.experiences = normalizedContent.experiences || [];
        } else {
            filteredContent.experiences = [];
        }

        if (availableSections.has('educations')) {
            filteredContent.educations = normalizedContent.educations || [];
        } else {
            filteredContent.educations = [];
        }

        if (availableSections.has('skills')) {
            filteredContent.skills = normalizedContent.skills || [];
        } else {
            filteredContent.skills = [];
        }

        if (availableSections.has('projects')) {
            filteredContent.projects = normalizedContent.projects || [];
        } else {
            filteredContent.projects = [];
        }

        if (availableSections.has('certifications')) {
            filteredContent.certifications = normalizedContent.certifications || [];
        } else {
            filteredContent.certifications = [];
        }

        if (availableSections.has('publications')) {
            filteredContent.publications = normalizedContent.publications || [];
        } else {
            filteredContent.publications = [];
        }

        return filteredContent;
    }

    return normalizedContent;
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
        // Map template ID → sample data index
        // 165 → 0 (John Smith), 166 → 1 (Sarah Johnson/hidden), 167 → 2 (Michael Chen),
        // 201 → 3 (Olivia Bennett), 202 → 3 (Olivia Bennett — same design as 201), 204 → 4 (Sara Johnson)
        const TEMPLATE_SAMPLE_MAP: Record<number, number> = { 165: 0, 166: 1, 167: 2, 201: 3, 202: 3, 204: 4 };
        
        // Get the current template HTML for parsing
        const currentTemplate = templates.find(t => t.id === templateId);
        const templateHtml = currentTemplate?.html_code || null;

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

            // Determine sample data index from the explicit template-ID map;
            // fall back to 0 (John Smith) for unknown templates.
            const capturedTemplateIndex = templates.findIndex(t => t.id === templateId);
            const targetIndex = TEMPLATE_SAMPLE_MAP[templateId] !== undefined
                ? TEMPLATE_SAMPLE_MAP[templateId]
                : capturedTemplateIndex >= 0
                ? (capturedTemplateIndex % sampleResumeContents.length)
                : 0;

            // Canonical section order keyed by template ID (stable, not array-index dependent)
            const exampleSectionOrder = TEMPLATE_ID_SECTION_ORDERS[templateId] ?? undefined;

            // Load the selected example but preserve the current resume's personal info
            // Pass templateHtml to filter sample data to only include sections in the template
            const sampleContent = normalizeSampleContentForEditor(
                sampleResumeContents[targetIndex],
                templateHtml || undefined
            );
            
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
                    templateHtml: templateHtml || undefined,
                    savedSectionOrder: exampleSectionOrder,
                })
            );

            // Mark as dirty so save can persist the sample data to DB
            dispatch(markDirty());

            // IMPORTANT: Do NOT use triggerSave() here. triggerSave reads contentRef.current
            // from useAutoSave, which is updated by a useEffect that runs AFTER the next render.
            // Calling triggerSave synchronously after dispatch(loadResume(...)) means the ref
            // still holds the OLD content (old skills), so the DB gets saved with stale data.
            // Instead, we directly call the API with the exact sample content we just loaded.
            try {
                const saveToken = await getToken();
                if (saveToken) {
                    const contentToSave: ResumeContent = {
                        ...sampleContent,
                        personal_info: {
                            ...capturedPersonalInfo,
                            headline: sampleContent.personal_info.headline,
                        },
                    };
                    // Clean personal info URLs
                    const cleanedPersonalInfo = { ...contentToSave.personal_info } as any;
                    if (!cleanedPersonalInfo.linkedin?.trim()) delete cleanedPersonalInfo.linkedin;
                    if (!cleanedPersonalInfo.github?.trim()) delete cleanedPersonalInfo.github;
                    if (!cleanedPersonalInfo.website?.trim()) delete cleanedPersonalInfo.website;

                    await resumeBuilderApi.updateResume(resumeId, {
                        headline: contentToSave.personal_info.headline,
                        about: contentToSave.summary,
                        personal_info: cleanedPersonalInfo,
                        experiences: contentToSave.experiences,
                        educations: contentToSave.educations,
                        skills: contentToSave.skills,
                        skills_category_order: contentToSave.skills_category_order && contentToSave.skills_category_order.length > 0
                            ? contentToSave.skills_category_order
                            : undefined,
                        projects: contentToSave.projects,
                        certifications: contentToSave.certifications,
                        publications: contentToSave.publications,
                        section_order: exampleSectionOrder && exampleSectionOrder.length > 0
                            ? exampleSectionOrder
                            : undefined,
                    }, saveToken);
                } else {
                    saveFailedAfterLoad = true;
                }
            } catch {
                saveFailedAfterLoad = true;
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
