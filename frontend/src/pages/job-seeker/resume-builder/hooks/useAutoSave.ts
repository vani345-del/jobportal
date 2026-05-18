import { useEffect, useRef, useCallback } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { useAuth } from '@clerk/clerk-react';
import axios from 'axios';
import type { RootState, AppDispatch } from '../../../../store';
import {
    selectResumeId,
    selectResumeFileName,
    selectResumeContent,
    selectHasUnsavedChanges,
    setSaving,
    setSaved,
    setSaveError,
    setPreviewContent,
    selectIsSaving,
    selectSaveError,
    selectSelectedFont,
    selectSectionOrder,
    markDirty,
    type ResumeContent,
} from '../../../../store/slices/resume-builder/editorSlice';
import { resumeBuilderApi, type UpdateResumeDto } from '../api/resumeBuilderApi';

export type SaveStatus = 'idle' | 'saving' | 'saved' | 'error';

const MAX_DOCUMENT_NAME_LENGTH = 80;

/**
 * Maps Redux save state to user-friendly status text
 */
const getSaveStatusText = (isSaving: boolean, saveError: string | null): string => {
    if (isSaving) return 'Saving...';
    if (saveError && !saveError.startsWith('Retrying')) return 'Error';
    if (saveError && saveError.startsWith('Retrying')) return saveError;
    return 'Saved';
};

interface UseAutoSaveOptions {
    /** Debounce delay in milliseconds (default: 2000ms) */
    debounceMs?: number;
    /** Maximum number of retry attempts (default: 3) */
    maxRetries?: number;
    /** Whether auto-save is enabled (default: true) */
    enabled?: boolean;
}

/**
 * Converts ResumeContent to UpdateResumeDto format for API calls.
 * Cleans up empty URLs to prevent validation errors.
 */
const contentToDto = (content: ResumeContent): UpdateResumeDto => {
    // Clean personal info - remove empty URLs
    const cleanedPersonalInfo = { ...content.personal_info } as any;
    if (!cleanedPersonalInfo.linkedin || cleanedPersonalInfo.linkedin.trim() === '') {
        delete cleanedPersonalInfo.linkedin;
    }
    if (!cleanedPersonalInfo.github || cleanedPersonalInfo.github.trim() === '') {
        delete cleanedPersonalInfo.github;
    }
    if (!cleanedPersonalInfo.website || cleanedPersonalInfo.website.trim() === '') {
        delete cleanedPersonalInfo.website;
    }

    // Clean projects - remove empty URLs
    const cleanedProjects = content.projects?.map((project: any) => {
        const cleaned = { ...project };
        if (!cleaned.url || cleaned.url.trim() === '') {
            delete cleaned.url;
        }
        return cleaned;
    });

    // Clean certifications - remove empty URLs
    const cleanedCertifications = content.certifications?.map((cert: any) => {
        const cleaned = { ...cert };
        if (!cleaned.credential_url || cleaned.credential_url.trim() === '') {
            delete cleaned.credential_url;
        }
        return cleaned;
    });

    const DEFAULT_CATEGORY = 'Skills';
    const buildExtendedCategoryOrder = (): Array<{ cat: string; skills: string[] }> | undefined => {
        const skills = content.skills;
        const categoryOrder = content.skills_category_order;
        if (!skills || skills.length === 0) return undefined;
        const categoryMap = new Map<string, string[]>();
        for (const skill of skills) {
            const cat = (((skill as any).category || DEFAULT_CATEGORY).trim()) || DEFAULT_CATEGORY;
            if (!categoryMap.has(cat)) categoryMap.set(cat, []);
            categoryMap.get(cat)!.push((skill as any).name || '');
        }
        const allCats = Array.from(categoryMap.keys());
        const orderedCats = categoryOrder && categoryOrder.length > 0
            ? [...categoryOrder.filter((c) => categoryMap.has(c)), ...allCats.filter((c) => !categoryOrder.includes(c))]
            : allCats;
        if (orderedCats.length === 0) return undefined;
        return orderedCats.map((cat) => ({ cat, skills: categoryMap.get(cat) || [] }));
    };

    return {
        headline: content.personal_info.headline,
        about: content.summary,
        personal_info: cleanedPersonalInfo,
        experiences: content.experiences,
        educations: content.educations,
        skills: content.skills,
        skills_category_order: buildExtendedCategoryOrder(),
        projects: cleanedProjects,
        certifications: cleanedCertifications,
        publications: content.publications,
    };
};

/**
 * Calculates exponential backoff delay for retry attempts.
 * Uses delays of 1s, 2s, 4s for attempts 0, 1, 2.
 */
const getBackoffDelay = (attempt: number): number => {
    return Math.pow(2, attempt) * 1000; // 1s, 2s, 4s
};

const getValidFileNameForPersist = (value?: string | null): string | undefined => {
    const trimmed = (value || '').trim();
    if (!trimmed) return undefined;
    if (trimmed.length > MAX_DOCUMENT_NAME_LENGTH) return undefined;
    return trimmed;
};

/**
 * Hook for debounced auto-save functionality with retry logic.
 * 
 * Features:
 * - Debounces rapid changes to prevent excessive API calls
 * - Tracks save status (idle, saving, saved, error)
 * - Implements retry with exponential backoff on failure (1s, 2s, 4s)
 * - Dispatches Redux actions to update save state
 * 
 * @param options - Configuration options for auto-save behavior
 * @returns Object containing save status and manual save trigger
 * 
 * @example
 * ```tsx
 * const { saveStatus, triggerSave } = useAutoSave({ debounceMs: 2000 });
 * ```
 */
export const useAutoSave = (options: UseAutoSaveOptions = {}) => {
    const { debounceMs = 2000, maxRetries = 3, enabled = true } = options;

    const dispatch = useDispatch<AppDispatch>();
    const { getToken } = useAuth();

    const resumeId = useSelector((state: RootState) => selectResumeId(state));
    const resumeFileName = useSelector((state: RootState) => selectResumeFileName(state));
    const content = useSelector((state: RootState) => selectResumeContent(state));
    const selectedFont = useSelector((state: RootState) => selectSelectedFont(state));
    const sectionOrder = useSelector((state: RootState) => selectSectionOrder(state));
    const hasUnsavedChanges = useSelector((state: RootState) => selectHasUnsavedChanges(state));
    const isSaving = useSelector(selectIsSaving);
    const saveError = useSelector(selectSaveError);

    // Refs to track state across async operations
    const debounceTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const retryTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const retryCountRef = useRef(0);
    const contentRef = useRef(content);
    const fileNameRef = useRef(resumeFileName);
    const fontRef = useRef(selectedFont);
    const sectionOrderRef = useRef(sectionOrder);
    const isSavingRef = useRef(false);
    const inFlightSavePromiseRef = useRef<Promise<void> | null>(null);

    // Keep content ref updated
    useEffect(() => {
        contentRef.current = content;
    }, [content]);

    useEffect(() => {
        fileNameRef.current = resumeFileName;
    }, [resumeFileName]);

    useEffect(() => {
        fontRef.current = selectedFont;
    }, [selectedFont]);

    useEffect(() => {
        sectionOrderRef.current = sectionOrder;
    }, [sectionOrder]);

    /**
     * Performs the actual save operation with retry logic.
     */
    const performSave = useCallback(async (): Promise<void> => {
        if (!resumeId) {
            return Promise.resolve();
        }

        // If a save is already running (auto-save or manual save), wait for it.
        // This prevents races where download starts before the latest content is persisted.
        if (inFlightSavePromiseRef.current) {
            return inFlightSavePromiseRef.current;
        }

        const saveOperation = (async () => {
            isSavingRef.current = true;
            dispatch(setSaving());

            let attempt = 0;
            while (attempt <= maxRetries) {
                try {
                    const token = await getToken();
                    if (!token) {
                        throw new Error('Not authenticated');
                    }

                    // Snapshot the exact state being sent so we can detect
                    // new changes that arrive while the API call is in-flight.
                    const capturedContent = contentRef.current;
                    const capturedFileName = fileNameRef.current;
                    const capturedFont = fontRef.current;
                    const capturedSectionOrder = sectionOrderRef.current;

                    const dto = contentToDto(capturedContent);
                    dto.file_name = getValidFileNameForPersist(capturedFileName);
                    dto.font_name = capturedFont || undefined;
                    dto.section_order = capturedSectionOrder.length > 0
                        ? capturedSectionOrder
                        : undefined;
                    await resumeBuilderApi.updateResume(resumeId, dto, token);

                    // Detect if the user made new changes while the API call was in-flight.
                    // Redux/Immer always produces new object references on mutation, so a
                    // strict reference inequality is a reliable dirty check.
                    const hasNewChanges =
                        contentRef.current !== capturedContent ||
                        fileNameRef.current !== capturedFileName ||
                        fontRef.current !== capturedFont ||
                        sectionOrderRef.current !== capturedSectionOrder;

                    // Success - reset retry count and update state
                    retryCountRef.current = 0;
                    dispatch(setSaved());
                    // Auto-refresh preview with the content that was just saved
                    dispatch(setPreviewContent(contentRef.current));

                    // If the user edited during the save, re-mark dirty so the debounce
                    // auto-save effect fires again and persists the latest content.
                    // This prevents the "last edits lost" race condition.
                    if (hasNewChanges) {
                        dispatch(markDirty());
                    }
                    return;
                } catch (error: unknown) {
                    console.error('=== Auto-save Error ===');
                    console.error('Error object:', error);
                    console.error('Error type:', typeof error);

                    if (error instanceof Error) {
                        console.error('Error message:', error.message);
                        console.error('Error stack:', error.stack);
                    }

                    if (axios.isAxiosError(error)) {
                        console.error('Axios error response:', error.response?.data);
                        console.error('Axios error status:', error.response?.status);
                        console.error('Axios error headers:', error.response?.headers);
                    }

                    console.error('Content being saved:', contentRef.current);
                    console.error('Resume ID:', resumeId);

                    const errorMessage = error instanceof Error ? error.message : 'Failed to save changes';

                    if (attempt < maxRetries) {
                        const delay = getBackoffDelay(attempt);
                        attempt += 1;
                        retryCountRef.current = attempt;

                        // Keep saving state during retry
                        dispatch(setSaveError(`Retrying... (attempt ${retryCountRef.current}/${maxRetries})`));

                        await new Promise<void>((resolve) => {
                            retryTimeoutRef.current = setTimeout(() => {
                                resolve();
                            }, delay);
                        });
                        continue;
                    }

                    // Max retries exceeded - report final error
                    retryCountRef.current = 0;
                    dispatch(setSaveError(errorMessage));
                    throw error;
                }
            }
        })();

        inFlightSavePromiseRef.current = saveOperation.finally(() => {
            inFlightSavePromiseRef.current = null;
            if (retryCountRef.current === 0) {
                isSavingRef.current = false;
            }
        });

        return inFlightSavePromiseRef.current;
    }, [resumeId, dispatch, getToken, maxRetries]);

    /**
     * Triggers a manual save operation.
     */
    const triggerSave = useCallback(async (): Promise<void> => {
        // Clear any pending debounce
        if (debounceTimeoutRef.current) {
            clearTimeout(debounceTimeoutRef.current);
            debounceTimeoutRef.current = null;
        }
        return performSave();
    }, [performSave]);

    // Auto-save effect with debouncing
    useEffect(() => {
        if (!enabled || !hasUnsavedChanges || !resumeId) {
            return;
        }

        // Clear existing debounce timeout
        if (debounceTimeoutRef.current) {
            clearTimeout(debounceTimeoutRef.current);
        }

        // Schedule debounced save
        debounceTimeoutRef.current = setTimeout(() => {
            performSave();
        }, debounceMs);

        // Cleanup on unmount or dependency change
        return () => {
            if (debounceTimeoutRef.current) {
                clearTimeout(debounceTimeoutRef.current);
                debounceTimeoutRef.current = null;
            }
        };
    }, [enabled, hasUnsavedChanges, resumeId, debounceMs, performSave]);

    // Periodic auto-save every 2 minutes as a safety net
    useEffect(() => {
        if (!enabled || !resumeId) return;

        const intervalId = setInterval(() => {
            if (hasUnsavedChanges && contentRef.current && !isSavingRef.current) {
                performSave();
            }
        }, 120000); // 2 minutes

        return () => clearInterval(intervalId);
    }, [enabled, resumeId, performSave, hasUnsavedChanges]);

    // Cleanup retry timeout on unmount
    useEffect(() => {
        return () => {
            if (retryTimeoutRef.current) {
                clearTimeout(retryTimeoutRef.current);
                retryTimeoutRef.current = null;
            }
        };
    }, []);

    return {
        /** Manually trigger a save operation */
        triggerSave,
        /** Current save status text */
        saveStatus: getSaveStatusText(isSaving, saveError),
    };
};
