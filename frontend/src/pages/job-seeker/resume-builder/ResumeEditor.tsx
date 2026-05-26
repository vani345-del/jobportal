import React, { useEffect, useState, useCallback, useRef } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { useSelector, useDispatch } from 'react-redux';
import { useAuth } from '@clerk/clerk-react';
import type { RootState, AppDispatch } from '../../../store';
import DashboardNavbar from '../../../components/layout/DashboardNavbar';

import { SuccessToast } from '../my-jobs/components/SuccessToast';
import UpgradeModal from '../../../components/modals/UpgradeModal';
import { useSubscriptionUsage } from '../../../hooks/useSubscriptionUsage';
import {
    loadResume,
    restoreVersion,
    setFileName,
    selectResumeFileName,
    selectResumeContent,
    selectResumeId,
    selectTemplateId,
    selectHasUnsavedChanges,
    selectSaveError,
    selectIsSaving,
    setCompleteness,
    clearSaveError,
    setPreviewContent,
    setPreviewLoading,
    selectIsPreviewLoading,
    selectSelectedFont,
    selectSectionOrder,
    selectHiddenSections,
    selectUserAddedSections,
    selectResumeLoadedAt,
    setSectionOrder,
    setUserAddedSections,
    syncTemplateHtml,
    markDirty,
    selectResumeOrigin,
    type ResumeContent,
} from '../../../store/slices/resume-builder/editorSlice';
import {
    fetchResumeTemplates,
    selectResumeTemplates,
    selectResumeTemplatesStatus,
} from '../../../store/slices/resume-builder/templatesSlice';
import { resumeBuilderApi, RESUME_AUTH_EXPIRED_EVENT } from './api/resumeBuilderApi';
import { TEMPLATE_TYPE_CANONICAL_ORDERS } from './utils/sampleData';
import { extractSectionOrderFromTemplate } from './utils/templateParser';
import { useAutoSave } from './hooks/useAutoSave';
import { useEditHistory } from './hooks/useEditHistory';
import { useCompletenessCalculator } from './hooks/useCompletenessCalculator';
import EditorPanel from './components/EditorPanel';
import PreviewPanel from './components/PreviewPanel';
import CompletenessIndicator from './components/CompletenessIndicator';
import SaveVersionModal from './components/SaveVersionModal';
import LoadExampleModal from './components/LoadExampleModal';
import VersionHistoryPanel from './components/VersionHistoryPanel';

/**
 * Initial empty resume content for edit history initialization.
 */
const initialContent: ResumeContent = {
    personal_info: {
        first_name: '',
        last_name: '',
        headline: '',
        phone: '',
        email: '',
        linkedin: '',
        github: '',
        website: '',
        address: '',
    },
    summary: '',
    experiences: [],
    educations: [],
    skills: [],
    skills_category_order: [],
    projects: [],
    certifications: [],
    publications: [],
};

const MAX_DOCUMENT_NAME_LENGTH = 80;
const NAME_TOO_LONG_ERROR = '80 characters exceeded, please enter a shorter name';

const isSystemDefaultResumeName = (value?: string | null): boolean => {
    const normalized = (value || '').trim().toLowerCase();
    return !normalized || normalized === 'my resume' || normalized === 'new resume' || normalized === 'untitled resume' || normalized === 'resume';
};

const normalizeForCompare = (value?: string | null): string => {
    return normalizeDefaultNameSegment(value).toLowerCase().replace(/_/g, '');
};

const isLegacyRoleBasedFileName = (
    fileName?: string | null,
    roleName?: string | null,
    companyName?: string | null,
): boolean => {
    const normalizedFileName = normalizeForCompare(fileName);
    const normalizedRoleName = normalizeForCompare(roleName);
    const normalizedCompany = normalizeForCompare(companyName);
    if (!normalizedFileName || !normalizedRoleName) return false;
    if (normalizedFileName === normalizedRoleName) return true;
    if (normalizedCompany && (normalizedFileName === `${normalizedRoleName}${normalizedCompany}` || normalizedFileName === `${normalizedRoleName}with${normalizedCompany}`)) {
        return true;
    }
    return false;
};

const isInvalidResumeFileNameValue = (value?: string | null): boolean => {
    const raw = (value || '').trim();
    if (!raw) return true;
    if (raw.length > MAX_DOCUMENT_NAME_LENGTH) return true;
    if (/\r|\n/.test(raw)) return true;
    return false;
};

const resolveRoleHeadline = (resumeHeadline?: string | null, currentPosition?: string | null): string => {
    const headline = (resumeHeadline || '').trim();
    if (!headline) return (currentPosition || '').trim();
    if (/^my resume$/i.test(headline) || /^new resume$/i.test(headline) || /^untitled resume$/i.test(headline)) {
        return (currentPosition || '').trim();
    }
    if (/_resume_/i.test(headline)) {
        return (currentPosition || '').trim();
    }
    return headline;
};

const normalizeDefaultNameSegment = (value?: string | null): string => {
    return (value || '')
        .toString()
        .trim()
        .replace(/[\r\n]/g, '')
        .replace(/[\\/:*?"<>|]/g, '')
        .replace(/\s+/g, '_')
        .replace(/_+/g, '_')
        .replace(/^_+|_+$/g, '')
        .trim();
};

const buildDefaultResumeName = (
    fullName?: string | null,
    role?: string | null,
    company?: string | null,
    includeCompany?: boolean,
): string => {
    const safeName = normalizeDefaultNameSegment(fullName) || 'User';
    const safeRole = normalizeDefaultNameSegment(role) || 'Resume';
    const safeCompany = normalizeDefaultNameSegment(company);

    const parts = [safeName, safeRole];
    if (includeCompany && safeCompany) {
        parts.push(safeCompany);
    }

    return parts.join('_').slice(0, MAX_DOCUMENT_NAME_LENGTH);
};

const getDownloadFilename = (headers: Record<string, string | undefined>, fallbackName: string, extension: string): string => {
    const contentDisposition = headers['content-disposition'] || headers['Content-Disposition'];
    if (contentDisposition) {
        const utf8Match = contentDisposition.match(/filename\*=UTF-8''([^;]+)/i);
        if (utf8Match?.[1]) {
            try {
                return decodeURIComponent(utf8Match[1]);
            } catch {
                return utf8Match[1];
            }
        }
        const plainMatch = contentDisposition.match(/filename="?([^\"]+)"?/i);
        if (plainMatch?.[1]) {
            return plainMatch[1];
        }
    }
    return `${fallbackName}.${extension}`;
};

const getPrimaryCompanyFromContent = (content: ResumeContent): string => {
    const firstExperienceCompany = content.experiences?.[0]?.company;
    return normalizeDefaultNameSegment(firstExperienceCompany);
};

const normalizeDownloadSegment = (value?: string | null, fallback = ''): string => {
    const normalized = (value || '')
        .replace(/[\\/:*?"<>|]+/g, '')
        .replace(/\s+/g, '_')
        .replace(/_+/g, '_')
        .replace(/^_+|_+$/g, '');
    return normalized || fallback;
};

const buildResumeDownloadBaseName = (
    content: ResumeContent,
    company?: string | null,
    fileName?: string | null,
    includeCompany?: boolean,
): string => {
    // Always generate download name from user's name + headline
    // The fileName field is for the editor display name, not the download filename
    const fullName = normalizeDownloadSegment(
        `${content.personal_info?.first_name || ''} ${content.personal_info?.last_name || ''}`,
        ''
    );
    const role = normalizeDownloadSegment(content.personal_info?.headline, '');

    // Build parts: name + role only. Never include company name in the download filename.
    // Format: "FirstName_LastName_Role" or "FirstName_LastName" if no role.
    const parts: string[] = [];
    if (fullName) parts.push(fullName);
    if (role) parts.push(role);

    // If we have at least name or role, use the generated name
    if (parts.length > 0) {
        return parts.join('_');
    }

    // Fallback: use the stored fileName if we have no personal info at all
    const override = (fileName || '').trim();
    if (override) {
        return normalizeDownloadSegment(override, 'Resume');
    }

    return 'Resume';
};

const withCountryCode = (phone?: string | null): string => {
    const raw = (phone || '').trim();
    if (!raw) return '';
    if (raw.startsWith('+')) return raw;

    const digits = raw.replace(/\D/g, '');
    if (!digits) return raw;

    // Register phone input usually stores international digits without '+'
    if (/^00\d+$/.test(raw)) {
        return `+${raw.slice(2)}`;
    }

    // If a reasonably complete number is present, show it in international form
    if (digits.length >= 8) {
        return `+${digits}`;
    }

    return raw;
};

const normalizeEducationFromApi = (edu: any) => {
    const rawDescription = (edu?.description || '').toString().trim();
    const rawGpa = (edu?.gpa ?? '').toString().trim();

    // Strip any "GPA: X.X" lines from description (legacy data may have stored GPA there)
    // and recover the GPA value if edu.gpa is missing (backward compatibility)
    const gpaLineRegex = /^[\s\u2022\-*]*gpa\s*[:\-]?\s*(.+)$/im;
    const gpaMatch = gpaLineRegex.exec(rawDescription);
    const inferredGpa = rawGpa || (gpaMatch ? gpaMatch[1].trim() : '');

    // Remove all GPA lines from description so they don't appear in bullet points
    const cleanedDescription = rawDescription
        .split('\n')
        .filter(line => !/^[\s\u2022\-*]*gpa\s*[:\-]?/i.test(line.trim()))
        .join('\n')
        .trim();

    return {
        id: edu.id,
        // Handle both raw entity (school_name) and pre-serialized response (institution)
        institution: edu.institution || edu.school_name || '',
        degree: edu.degree || '',
        // Handle both relation object (.name) and plain string
        field_of_study: edu.field_of_study?.name || (typeof edu.field_of_study === 'string' ? edu.field_of_study : '') || '',
        start_date: edu.start_date || '',
        end_date: edu.end_date || '',
        gpa: inferredGpa,
        location: edu.location || '',
        description: cleanedDescription,
    };
};


const parseSkillsCategoryOrderFull = (value: unknown): { categoryOrder: string[]; skillOrderMap: Record<string, string[]> } => {
    const empty = { categoryOrder: [], skillOrderMap: {} };
    if (!value) return empty;
    const arr: any[] = Array.isArray(value)
        ? value
        : (() => { try { const p = JSON.parse(value as string); return Array.isArray(p) ? p : []; } catch { return []; } })();
    const categoryOrder: string[] = [];
    const skillOrderMap: Record<string, string[]> = {};
    for (const item of arr) {
        if (typeof item === 'string' && item.trim()) {
            categoryOrder.push(item.trim());
        } else if (item && typeof item === 'object' && 'cat' in item) {
            const cat = String((item as any).cat).trim();
            if (cat) {
                categoryOrder.push(cat);
                if (Array.isArray((item as any).skills)) {
                    skillOrderMap[cat] = ((item as any).skills as any[]).map((s) => String(s).trim()).filter(Boolean);
                }
            }
        }
    }
    return { categoryOrder, skillOrderMap };
};

const parseSectionOrderValue = (value: unknown): string[] | undefined => {
    if (!value) return undefined;

    if (Array.isArray(value)) {
        const cleaned = value.filter((item) => typeof item === 'string' && item.trim().length > 0) as string[];
        return cleaned.length > 0 ? cleaned : undefined;
    }

    if (typeof value === 'string') {
        const trimmed = value.trim();
        if (!trimmed) return undefined;
        try {
            const parsed = JSON.parse(trimmed);
            if (Array.isArray(parsed)) {
                const cleaned = parsed.filter((item) => typeof item === 'string' && item.trim().length > 0) as string[];
                return cleaned.length > 0 ? cleaned : undefined;
            }
        } catch {
            return undefined;
        }
    }

    return undefined;
};

const areSectionOrdersEqual = (a?: string[], b?: string[]): boolean => {
    if (!a || !b) return false;
    if (a.length !== b.length) return false;
    return a.every((value, index) => value === b[index]);
};

/**
 * ResumeEditor Page Component
 *
 * Main editor interface for creating and editing resumes.
 * Redesigned to match cover letter editor layout.
 */
export const ResumeEditor: React.FC = () => {
    const { id } = useParams<{ id: string }>();
    const navigate = useNavigate();
    const location = useLocation();
    const { getToken } = useAuth();
    const dispatch = useDispatch<AppDispatch>();

    // Local state
    const [isLoading, setIsLoading] = useState(true);
    const [loadError, setLoadError] = useState<string | null>(null);
    const [templateHtml, setTemplateHtml] = useState<string | null>(null);
    const [toast, setToast] = useState<{ id: number; message: string; type: 'success' | 'error' } | null>(null);
    const [showSaveVersionModal, setShowSaveVersionModal] = useState(false);
    const [showLoadExampleModal, setShowLoadExampleModal] = useState(false);
    const [showVersionHistoryPanel, setShowVersionHistoryPanel] = useState(false);
    const [showUpgradeModal, setShowUpgradeModal] = useState(false);
    const [showMobileMenu, setShowMobileMenu] = useState(false);
    const [isPreparingDownload, setIsPreparingDownload] = useState<'pdf' | 'docx' | null>(null);
    const [isSavingCompletedManual, setIsSavingCompletedManual] = useState(false);
    const [showDownloadMenu, setShowDownloadMenu] = useState(false);
    const [selectedDownloadFormat, setSelectedDownloadFormat] = useState<'pdf' | 'docx'>('pdf');
    const [isEditingName, setIsEditingName] = useState(false);
    const [nameValidationError, setNameValidationError] = useState<string | null>(null);
    const [defaultNameContext, setDefaultNameContext] = useState<{ hasJobId: boolean; company: string }>({
        hasJobId: false,
        company: '',
    });
    const nameManuallyEditedRef = useRef(false);
    const mobileMenuRef = useRef<HTMLDivElement>(null);
    const downloadMenuRef = useRef<HTMLDivElement>(null);
    const nameInputRef = useRef<HTMLInputElement>(null);
    const toastCounterRef = useRef(0);


    // Redux state
    const content = useSelector((state: RootState) => selectResumeContent(state));
    const templateId = useSelector((state: RootState) => selectTemplateId(state));
    const resumeId = useSelector((state: RootState) => selectResumeId(state));
    const hasUnsavedChanges = useSelector((state: RootState) => selectHasUnsavedChanges(state));
    const saveError = useSelector((state: RootState) => selectSaveError(state));
    const templates = useSelector((state: RootState) => selectResumeTemplates(state));
    const templatesStatus = useSelector((state: RootState) => selectResumeTemplatesStatus(state));
    const selectedFont = useSelector((state: RootState) => selectSelectedFont(state));
    const resumeFileName = useSelector((state: RootState) => selectResumeFileName(state));
    const isPreviewLoading = useSelector((state: RootState) => selectIsPreviewLoading(state));
    const isSaveInProgress = useSelector((state: RootState) => selectIsSaving(state));
    const sectionOrder = useSelector((state: RootState) => selectSectionOrder(state));
    const hiddenSections = useSelector((state: RootState) => selectHiddenSections(state));
    const userAddedSections = useSelector((state: RootState) => selectUserAddedSections(state));
    const resumeLoadedAt = useSelector((state: RootState) => selectResumeLoadedAt(state));
    const resumeOrigin = useSelector((state: RootState) => selectResumeOrigin(state));
    const hasOpenOverlay = showSaveVersionModal || showLoadExampleModal || showVersionHistoryPanel;
    const isActionBusy = Boolean(isPreparingDownload || isPreviewLoading || isSaveInProgress || isSavingCompletedManual || hasOpenOverlay);
    const isDownloadActionBusy = Boolean(isPreparingDownload || isPreviewLoading || isSavingCompletedManual || hasOpenOverlay);
    const busyReason = isPreparingDownload
        ? `Downloading ${isPreparingDownload.toUpperCase()}...`
        : (isSaveInProgress || isSavingCompletedManual)
            ? 'Saving changes...'
            : hasOpenOverlay
                ? 'Complete the open dialog first...'
                : isPreviewLoading
                    ? 'Updating preview...'
                    : null;

    // Hooks
    const { triggerSave, saveStatus } = useAutoSave({ debounceMs: 2000, enabled: !isLoading });
    const { canUndo, canRedo, undo, redo, pushState, currentContent: historyContent } = useEditHistory(initialContent);
    const { percentage } = useCompletenessCalculator(content);
    const { usageStats, refetch: refetchUsage } = useSubscriptionUsage();

    // Refs to access latest values inside the unmount cleanup
    const triggerSaveRef = useRef(triggerSave);
    const hasUnsavedChangesRef = useRef(hasUnsavedChanges);
    // Tracks the current sectionOrder without being a dependency of the template useEffect,
    // preventing the effect from firing on every drag-reorder and overwriting user-added sections.
    const sectionOrderRef = useRef(sectionOrder);
    // Tracks only sections the user explicitly added via "Add optional sections" (not template-native).
    const userAddedSectionsRef = useRef(userAddedSections);
    // Tracks which resumeId's initial section order has already been processed by the template effect.
    // Using resumeId as the key (not a boolean) makes React StrictMode safe:
    // StrictMode doubles BOTH this reset effect AND the template effect, so the reset always
    // happens before the template effect re-runs — maintaining correct "first load vs template switch"
    // detection even in development mode.
    const lastProcessedResumeIdRef = useRef<number | null>(null);
    useEffect(() => { triggerSaveRef.current = triggerSave; }, [triggerSave]);
    useEffect(() => { hasUnsavedChangesRef.current = hasUnsavedChanges; }, [hasUnsavedChanges]);
    useEffect(() => { sectionOrderRef.current = sectionOrder; }, [sectionOrder]);
    useEffect(() => { userAddedSectionsRef.current = userAddedSections; }, [userAddedSections]);
    // Reset lastProcessedResumeIdRef whenever resumeId changes OR whenever a fresh
    // loadResume fires (even for the same resumeId/templateId — e.g. user navigated
    // away and back to the same resume). resumeLoadedAt is bumped by loadResume each
    // time so this effect fires for every load, not just resume-id switches.
    // Being a separate effect ensures it runs BEFORE the template effect in the same
    // commit (React runs effects in definition order). In StrictMode, React doubles
    // both effects together, so the reset always fires before the template effect. ✓
    useEffect(() => { lastProcessedResumeIdRef.current = null; }, [resumeId, resumeLoadedAt]);

    // On navigation-away (component unmount), flush any pending debounced save so changes like
    // phone number are persisted to the server before leaving the editor.
    useEffect(() => {
        return () => {
            if (hasUnsavedChangesRef.current) {
                void triggerSaveRef.current();
            }
        };
    }, []); // eslint-disable-line react-hooks/exhaustive-deps

    const showToast = useCallback((message: string, type: 'success' | 'error') => {
        toastCounterRef.current += 1;
        setToast({ id: toastCounterRef.current, message, type });
    }, []);

    // Update completeness in Redux when it changes
    useEffect(() => {
        dispatch(setCompleteness(percentage));
    }, [percentage, dispatch]);

    // Keep resume file name in the recommended default format when it is empty.
    // Skip if user has manually edited the name (even to clear it).
    useEffect(() => {
        if (nameManuallyEditedRef.current) {
            return;
        }

        const currentName = (resumeFileName || '').trim();

        // Only auto-update if the name is empty or is a system default
        // This prevents overriding user's custom names when headline changes
        if (currentName.length > 0 && !isSystemDefaultResumeName(currentName)) {
            return;
        }

        const fullName = `${content.personal_info?.first_name || ''} ${content.personal_info?.last_name || ''}`.trim();
        const recommended = buildDefaultResumeName(
            fullName,
            content.personal_info?.headline,
            defaultNameContext.company || getPrimaryCompanyFromContent(content),
            defaultNameContext.hasJobId,
        );

        if (recommended && recommended !== resumeFileName) {
            dispatch(setFileName(recommended));
        }
    }, [
        resumeFileName,
        content.personal_info?.first_name,
        content.personal_info?.last_name,
        content.personal_info?.headline,
        content.experiences,
        defaultNameContext.company,
        defaultNameContext.hasJobId,
        dispatch,
    ]);

    const validateName = useCallback((value: string): string | null => {
        const trimmed = value.trim();
        if (!trimmed) return 'Name cannot be empty';
        if (trimmed.length > MAX_DOCUMENT_NAME_LENGTH) return NAME_TOO_LONG_ERROR;
        return null;
    }, []);

    const ensureValidNameBeforePersist = useCallback((): string | null => {
        let candidate = (resumeFileName || '').trim();

        if (!candidate && !nameManuallyEditedRef.current) {
            const fullName = `${content.personal_info?.first_name || ''} ${content.personal_info?.last_name || ''}`.trim();
            candidate = buildDefaultResumeName(
                fullName,
                content.personal_info?.headline,
                defaultNameContext.company || getPrimaryCompanyFromContent(content),
                defaultNameContext.hasJobId,
            );
            if (candidate) {
                dispatch(setFileName(candidate));
            }
        }

        const validationError = validateName(candidate);
        if (validationError) {
            setNameValidationError(validationError);
            showToast(validationError, 'error');
            return null;
        }

        if (candidate !== resumeFileName) {
            dispatch(setFileName(candidate));
        }
        setNameValidationError(null);
        return candidate;
    }, [
        resumeFileName,
        content.personal_info?.headline,
        content.experiences,
        defaultNameContext.company,
        defaultNameContext.hasJobId,
        dispatch,
        validateName,
        showToast,
    ]);

    // Close mobile menu on outside click
    useEffect(() => {
        const handleClickOutside = (e: MouseEvent) => {
            if (mobileMenuRef.current && !mobileMenuRef.current.contains(e.target as Node)) {
                setShowMobileMenu(false);
            }
            if (downloadMenuRef.current && !downloadMenuRef.current.contains(e.target as Node)) {
                setShowDownloadMenu(false);
            }
        };
        if (showMobileMenu || showDownloadMenu) {
            document.addEventListener('mousedown', handleClickOutside);
        }
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, [showMobileMenu, showDownloadMenu]);

    // Redirect to login when repeated 401 responses indicate an expired session.
    useEffect(() => {
        const handleAuthExpired = () => {
            showToast('Session expired. Redirecting to login...', 'error');
            setTimeout(() => {
                navigate('/login');
            }, 900);
        };

        window.addEventListener(RESUME_AUTH_EXPIRED_EVENT, handleAuthExpired as EventListener);
        return () => {
            window.removeEventListener(RESUME_AUTH_EXPIRED_EVENT, handleAuthExpired as EventListener);
        };
    }, [navigate, showToast]);



    /**
     * Browser beforeunload event handler for unsaved changes.
     */
    useEffect(() => {
        const handleBeforeUnload = (event: BeforeUnloadEvent) => {
            if (hasUnsavedChanges) {
                event.preventDefault();
                event.returnValue = 'You have unsaved changes. Are you sure you want to leave?';
                return event.returnValue;
            }
        };

        window.addEventListener('beforeunload', handleBeforeUnload);

        return () => {
            window.removeEventListener('beforeunload', handleBeforeUnload);
        };
    }, [hasUnsavedChanges]);

    /**
     * Load resume data on mount.
     */
    useEffect(() => {
        const loadResumeData = async () => {
            if (!id) {
                setLoadError('No resume ID provided');
                setIsLoading(false);
                return;
            }

            const resumeId = parseInt(id, 10);
            if (isNaN(resumeId)) {
                setLoadError('Invalid resume ID');
                setIsLoading(false);
                return;
            }

            try {
                setIsLoading(true);
                setLoadError(null);

                // Fetch resume data
                const token = await getToken();
                if (!token) {
                    setLoadError('Authentication required');
                    setIsLoading(false);
                    return;
                }
                const response = await resumeBuilderApi.fetchResume(resumeId, token);
                const resume = response.data.data;

                // Transform API response to ResumeContent format
                const user = (resume.user || {}) as any;
                const r = resume as any;
                const resolvedRoleName = resolveRoleHeadline(r.headline, user.current_position);
                const resumeNameSource = (r.file_name || '').toString().trim()
                    // Strip known file extensions so uploaded resumes show "Sai_Kiran" not "Sai_Kiran.pdf"
                    .replace(/\.(pdf|docx|doc|txt)$/i, '');

                const stateCompany = normalizeDefaultNameSegment((location.state as any)?.companyName);
                const experienceCompany = normalizeDefaultNameSegment((resume.experiences || [])[0]?.company_name);
                const targetCompany = stateCompany || experienceCompany;
                const hasJobId = Number(r.job_id || (location.state as any)?.jobId || 0) > 0 || r.resume_origin === 'ai_generated';
                const fullName = `${r.first_name || user.first_name || ''} ${r.last_name || user.last_name || ''}`.trim();

                // Only auto-generate name if file_name is empty, invalid, or a system default
                // This preserves user's custom names while providing fallback for new/legacy resumes
                const shouldApplyDefaultResumeName =
                    !resumeNameSource || // Empty
                    isSystemDefaultResumeName(resumeNameSource) || // System default like "My Resume"
                    isLegacyRoleBasedFileName(resumeNameSource, resolvedRoleName, targetCompany) || // Legacy role-based name
                    isInvalidResumeFileNameValue(resumeNameSource); // Invalid (too long, etc)

                const resolvedResumeName = shouldApplyDefaultResumeName
                    ? buildDefaultResumeName(fullName, resolvedRoleName, targetCompany, hasJobId)
                    : resumeNameSource.slice(0, MAX_DOCUMENT_NAME_LENGTH);

                setDefaultNameContext({ hasJobId, company: targetCompany });
                const { categoryOrder: dbSkillsCategoryOrder, skillOrderMap: dbSkillOrderMap } = parseSkillsCategoryOrderFull((r as any).skills_category_order);

                const resumeContent: ResumeContent = {
                    personal_info: {
                        // Prefer resume-own columns; fall back to user profile only if resume column is empty
                        first_name: r.first_name || user.first_name || '',
                        last_name: r.last_name || user.last_name || '',
                        headline: resolvedRoleName,
                        phone: withCountryCode(r.mobile_no || user.contact_number || ''),
                        email: r.email || user.email || '',
                        linkedin: r.linkedin_url || user.linkedin_url || '',
                        github: r.github_url || user.github_url || '',
                        website: r.website_url || user.website_url || '',
                        address: r.city || [user.city, user.state, user.country].filter(Boolean).join(', ') || '',
                    },
                    summary: resume.about || '',
                    experiences: (resume.experiences || []).map((exp: any) => ({
                        id: exp.id,
                        company: exp.company_name || '',
                        role: exp.job_role?.name || exp.role || '',
                        start_date: exp.start_date || '',
                        end_date: exp.end_date || '',
                        is_current: exp.is_current || false,
                        description: exp.description || '',
                    })).sort((a: any, b: any) => {
                        // Sort: is_current first, then newest start_date first.
                        // This matches the preview renderer order so editor and preview are in sync.
                        if (a.is_current && !b.is_current) return -1;
                        if (!a.is_current && b.is_current) return 1;
                        const aDate = a.start_date ? new Date(a.start_date).getTime() : 0;
                        const bDate = b.start_date ? new Date(b.start_date).getTime() : 0;
                        return bDate - aDate;
                    }),
                    educations: (resume.educations || []).map((edu: any) => normalizeEducationFromApi(edu)),
                    skills: [...(resume.profile_skills || [])].sort((a: any, b: any) => {
                        const aCat = (a.resume_category || 'Skills').trim() || 'Skills';
                        const bCat = (b.resume_category || 'Skills').trim() || 'Skills';
                        const aCatIdx = dbSkillsCategoryOrder.indexOf(aCat);
                        const bCatIdx = dbSkillsCategoryOrder.indexOf(bCat);
                        const aEff = aCatIdx === -1 ? Infinity : aCatIdx;
                        const bEff = bCatIdx === -1 ? Infinity : bCatIdx;
                        if (aEff !== bEff) return aEff - bEff;
                        const catOrder = dbSkillOrderMap[aCat] || [];
                        const aSkillName = a.skill?.name || a.skill_name || a.name || '';
                        const bSkillName = b.skill?.name || b.skill_name || b.name || '';
                        const aSkill = catOrder.indexOf(aSkillName);
                        const bSkill = catOrder.indexOf(bSkillName);
                        const aVal = aSkill === -1 ? 999999 : aSkill;
                        const bVal = bSkill === -1 ? 999999 : bSkill;
                        return aVal - bVal;
                    }).map((s: any) => {
                        if (typeof s === 'string') {
                            return { name: s, category: 'Skills' };
                        }
                        return {
                            name: s.skill?.name || s.skill_name || s.name || '',
                            category: s.resume_category || 'Skills',
                            rating: s.proficiency || undefined,
                        };
                    }),
                    skills_category_order: dbSkillsCategoryOrder.length > 0 ? dbSkillsCategoryOrder : undefined,
                    projects: (resume.projects || []).map((proj: any) => ({
                        id: proj.id,
                        name: proj.title || '',
                        description: proj.description || '',
                        url: proj.project_url || '',
                        start_date: proj.start_date || '',
                        end_date: proj.end_date || '',
                    })),
                    certifications: (resume.certifications || []).map((cert: any) => ({
                        id: cert.id,
                        name: cert.name || '',
                        issuer: cert.issuer || '',
                        issue_date: cert.issue_date || '',
                        expiry_date: cert.expiry_date || '',
                        credential_id: cert.credential_id || '',
                        credential_url: cert.credential_url || '',
                        description: cert.description || '',
                    })),
                    publications: (resume.publications || []).map((pub: any) => ({
                        id: pub.id,
                        title: pub.title || '',
                        publisher: pub.publisher || pub.journal || '',
                        publication_date: pub.publication_date || pub.issue_date || '',
                        url: pub.url || '',
                        description: pub.description || pub.abstract || '',
                    })),
                };

                // Extract template ID safely from populated relation or direct property
                const resolvedTemplateId = resume.template?.id || (resume as any).template_id || 1;

                // Parse persisted section order from DB (JSON string → string[])
                const navSectionOrder = parseSectionOrderValue((location.state as any)?.sectionOrder);
                const dbSectionOrder = parseSectionOrderValue((r as any).section_order);
                const savedSectionOrder = (dbSectionOrder && dbSectionOrder.length > 0)
                    ? dbSectionOrder
                    : navSectionOrder;

                // Load resume into Redux
                // CRITICAL: Pass resumeOrigin so editor knows to use stored section order for ATS-optimized resumes
                dispatch(
                    loadResume({
                        resumeId,
                        templateId: resolvedTemplateId,
                        content: resumeContent,
                        fileName: resolvedResumeName,
                        font: r.font_name || undefined,
                        savedSectionOrder,
                        resumeOrigin: r.resume_origin || undefined,
                    })
                );

                if (
                    navSectionOrder &&
                    navSectionOrder.length > 0 &&
                    (!dbSectionOrder || dbSectionOrder.length === 0)
                ) {
                    dispatch(markDirty());
                }

                // Initialize edit history with loaded content
                pushState(resumeContent);
            } catch (error: any) {
                console.error('Failed to load resume:', error);
                if (error.response?.status === 403) {
                    showToast('Access denied. You do not have permission to view this resume.', 'error');
                    setTimeout(() => {
                        navigate('/resume-builder');
                    }, 100);
                    return;
                } else if (error.response?.status === 404) {
                    setLoadError('Resume not found.');
                } else {
                    setLoadError(error.response?.data?.message || 'Failed to load resume');
                }
            } finally {
                setIsLoading(false);
            }
        };

        loadResumeData();
    }, [id, dispatch, pushState, navigate, getToken, location.state, showToast]);

    /**
     * Fetch templates if not already loaded.
     */
    useEffect(() => {
        const loadTemplates = async () => {
            // Fetch templates if idle, failed, or if we have a templateId but no matching template
            const missingTemplate = templateId && templatesStatus === 'succeeded' && !templates.find(t => Number(t.id) === Number(templateId));

            if (templatesStatus === 'idle' || (templatesStatus === 'failed' && templates.length === 0) || missingTemplate) {
                const token = await getToken();
                if (token) {
                    dispatch(fetchResumeTemplates(token));
                }
            }
        };
        loadTemplates();
    }, [templatesStatus, templates.length, dispatch, getToken]);

    /**
     * Update template HTML when templateId or templates change.
     */
    useEffect(() => {
        console.log('ResumeEditor - Template update effect triggered:', {
            templateId,
            templatesLength: templates.length,
            templates: templates.map(t => ({ id: t.id, name: t.template_name })),
        });

        if (templateId !== null && templates.length > 0) {
            // Use loose equality or Number() to avoid type mismatch (string vs number)
            const template = templates.find((t) => Number(t.id) === Number(templateId));
            console.log('ResumeEditor - Template found:', {
                templateId,
                foundTemplate: !!template,
                templateName: template?.template_name,
                htmlLength: template?.html_code?.length,
            });

            if (template) {
                setTemplateHtml(template.html_code);
                dispatch(syncTemplateHtml(template.html_code));
                // Derive section order from the actual template HTML — this is the most accurate
                // source because it reflects only the sections this template actually supports.
                // Prevents extra sections (projects, certifications, etc.) from appearing in
                // templates that don't define those sections.
                const fromHtml = extractSectionOrderFromTemplate(template.html_code);
                if (fromHtml.length > 0) {
                    // Determine whether this is the initial section-order restore for this
                    // specific resume, or a user-initiated template switch.
                    //
                    // We key on resumeId (not a simple boolean) so that React StrictMode's
                    // double-invocation of effects is safe: StrictMode doubles BOTH the
                    // lastProcessedResumeIdRef reset effect (defined earlier) AND this template
                    // effect, so the reset always fires before this effect re-runs — making
                    // both StrictMode invocations correctly behave as "initial load". ✓
                    const isInitialLoad = lastProcessedResumeIdRef.current !== resumeId;
                    if (isInitialLoad) {
                        lastProcessedResumeIdRef.current = resumeId;
                        const savedOrder = sectionOrderRef.current;

                        // CRITICAL: For ATS-optimized resumes, ALWAYS use the stored section
                        // order without modification. The backend locked this order from the
                        // template at optimization time, and it must match the downloaded PDF.
                        if (resumeOrigin === 'ai_generated' && savedOrder.length > 0) {
                            // ATS-optimized: trust the stored order completely, skip reconciliation
                            const userAdded = savedOrder.filter((s) => !fromHtml.includes(s));
                            if (userAdded.length > 0) {
                                dispatch(setUserAddedSections(userAdded));
                            }
                        } else if (savedOrder.length > 0) {
                            // Sections in savedOrder that are also in the template (user's ordering)
                            const savedTemplateNative = savedOrder.filter((s) => fromHtml.includes(s));
                            // Template-native sections missing from savedOrder — lost by a
                            // previous bug (e.g. auto-save fired with incomplete order).
                            // Re-insert them at the end in template order so nothing is lost.
                            const missingFromSaved = fromHtml.filter((s) => !savedOrder.includes(s));
                            // Sections user explicitly added that aren't in the template.
                            const userAdded = savedOrder.filter((s) => !fromHtml.includes(s));

                            if (missingFromSaved.length > 0) {
                                // Bug recovery: rebuild full order and save to DB so the
                                // corruption is corrected on the next auto-save.
                                const mergedOrder = [
                                    ...savedTemplateNative,
                                    ...missingFromSaved,
                                    ...userAdded,
                                ];
                                dispatch(setSectionOrder(mergedOrder));
                            }
                            // Always restore userAddedSections so future template switches
                            // preserve them. setUserAddedSections does NOT mark dirty.
                            if (userAdded.length > 0) {
                                dispatch(setUserAddedSections(userAdded));
                            }
                        } else {
                            // Brand-new resume (no DB saved order) — derive from template HTML.
                            dispatch(setSectionOrder(fromHtml));
                        }
                    } else {
                        // User-initiated template switch — carry over ONLY sections the user
                        // explicitly added via "Add optional sections". Sections that were
                        // native to the PREVIOUS template are NOT carried over.
                        const userAdded = userAddedSectionsRef.current.filter((s) => !fromHtml.includes(s));
                        dispatch(setSectionOrder([...fromHtml, ...userAdded]));
                    }
                } else {
                    // Fallback: HTML parsing yielded no sections.
                    // Use canonical order only for a brand-new resume (no DB-saved order).
                    const isInitialLoad = lastProcessedResumeIdRef.current !== resumeId;
                    if (isInitialLoad) {
                        lastProcessedResumeIdRef.current = resumeId;
                        if (sectionOrderRef.current.length === 0) {
                            const canonical = TEMPLATE_TYPE_CANONICAL_ORDERS[template.template_type];
                            if (canonical && canonical.length > 0) {
                                dispatch(setSectionOrder(canonical));
                            }
                        }
                    }
                }
                console.log('ResumeEditor - Template HTML set successfully');
            } else {
                console.warn('ResumeEditor - Template not found for ID:', templateId);
            }
        } else {
            console.log('ResumeEditor - Skipping template update:', {
                hasTemplateId: templateId !== null,
                hasTemplates: templates.length > 0,
            });
        }
    // resumeId is intentionally included so this effect re-runs when the user navigates
    // to a different resume that uses the same template — preventing stale sectionOrder
    // from the previous resume bleeding into the new one.
    // resumeLoadedAt is included so the effect ALSO re-runs when the user navigates
    // back to the *same* resume (same resumeId/templateId already in Redux) — preventing
    // the empty-panel bug where loadResume resets sectionOrder=[] but the effect skips.
    }, [templateId, templates, resumeId, resumeLoadedAt, resumeOrigin]);

    /**
     * Handle undo action.
     */
    const handleUndo = useCallback(() => {
        if (!canUndo || !resumeId || !templateId) return;
        undo();
        // The useEffect below will handle applying the history content
    }, [undo, canUndo, resumeId, templateId]);

    /**
     * Handle redo action.
     */
    const handleRedo = useCallback(() => {
        if (!canRedo || !resumeId || !templateId) return;
        redo();
        // The useEffect below will handle applying the history content
    }, [redo, canRedo, resumeId, templateId]);

    /**
     * Apply history content to Redux when undo/redo changes it
     * Only runs when historyContent changes (from undo/redo), not on every content change
     */
    const prevHistoryContentRef = useRef(historyContent);
    useEffect(() => {
        // Only apply if historyContent actually changed (undo/redo was called)
        // and it's different from what we had before
        if (historyContent && resumeId && templateId) {
            const historyChanged = JSON.stringify(prevHistoryContentRef.current) !== JSON.stringify(historyContent);
            const contentDifferent = JSON.stringify(historyContent) !== JSON.stringify(content);

            if (historyChanged && contentDifferent) {
                console.log('[ResumeEditor] Applying undo/redo - restoring version from history');
                dispatch(restoreVersion({
                    resumeId,
                    templateId,
                    content: historyContent,
                    fileName: resumeFileName,
                }));
            }

            prevHistoryContentRef.current = historyContent;
        }
    }, [historyContent, resumeId, templateId, resumeFileName, dispatch, content]);

    /**
     * Handle refresh preview: save → fetch from DB → update previewContent.
     */
    const handleRefreshPreview = useCallback(async () => {
        if (!resumeId) return;
        try {
            dispatch(setPreviewLoading(true));

            // Save first — but don't let save failure block the refresh
            try {
                await triggerSave();
            } catch (saveErr) {
                console.warn('Save failed during refresh, continuing with fetch:', saveErr);
            }

            const token = await getToken();
            if (!token) {
                dispatch(setPreviewLoading(false));
                return;
            }
            const response = await resumeBuilderApi.fetchResume(resumeId, token);
            const resume = response.data.data;
            const user = (resume.user || {}) as any;
            const r = resume as any;
            const { categoryOrder: dbSkillsCategoryOrder, skillOrderMap: dbSkillOrderMap } = parseSkillsCategoryOrderFull((r as any).skills_category_order);
            const dbContent: ResumeContent = {
                personal_info: {
                    // Prefer resume-own columns; fall back to user profile only if resume column is empty
                    first_name: r.first_name || user.first_name || '',
                    last_name: r.last_name || user.last_name || '',
                    headline: resolveRoleHeadline(r.headline, user.current_position),
                    phone: withCountryCode(r.mobile_no || user.contact_number || ''),
                    email: r.email || user.email || '',
                    linkedin: r.linkedin_url || user.linkedin_url || '',
                    github: r.github_url || user.github_url || '',
                    website: r.website_url || user.website_url || '',
                    address: r.city || user.location || '',
                },
                summary: resume.about || '',
                experiences: (resume.experiences || []).map((exp: any) => ({
                    id: exp.id,
                    company: exp.company_name || '',
                    role: exp.job_role?.name || exp.role || '',
                    start_date: exp.start_date || '',
                    end_date: exp.end_date || '',
                    is_current: exp.is_current || false,
                    description: exp.description || '',
                })).sort((a: any, b: any) => {
                    if (a.is_current && !b.is_current) return -1;
                    if (!a.is_current && b.is_current) return 1;
                    const aDate = a.start_date ? new Date(a.start_date).getTime() : 0;
                    const bDate = b.start_date ? new Date(b.start_date).getTime() : 0;
                    return bDate - aDate;
                }),
                educations: (resume.educations || []).map((edu: any) => normalizeEducationFromApi(edu)),
                skills: [...(resume.profile_skills || [])].sort((a: any, b: any) => {
                    const aCat = (a.resume_category || 'Skills').trim() || 'Skills';
                    const bCat = (b.resume_category || 'Skills').trim() || 'Skills';
                    const aCatIdx = dbSkillsCategoryOrder.indexOf(aCat);
                    const bCatIdx = dbSkillsCategoryOrder.indexOf(bCat);
                    const aEff = aCatIdx === -1 ? Infinity : aCatIdx;
                    const bEff = bCatIdx === -1 ? Infinity : bCatIdx;
                    if (aEff !== bEff) return aEff - bEff;
                    const catOrder = dbSkillOrderMap[aCat] || [];
                    const aSkillName = a.skill?.name || a.skill_name || a.name || '';
                    const bSkillName = b.skill?.name || b.skill_name || b.name || '';
                    const aSkill = catOrder.indexOf(aSkillName);
                    const bSkill = catOrder.indexOf(bSkillName);
                    const aVal = aSkill === -1 ? 999999 : aSkill;
                    const bVal = bSkill === -1 ? 999999 : bSkill;
                    return aVal - bVal;
                }).map((s: any) => {
                    if (typeof s === 'string') {
                        return { name: s, category: 'Skills' };
                    }
                    return {
                        name: s.skill?.name || s.skill_name || s.name || '',
                        category: s.resume_category || 'Skills',
                        rating: s.proficiency || undefined,
                    };
                }),
                skills_category_order: dbSkillsCategoryOrder.length > 0 ? dbSkillsCategoryOrder : undefined,
                projects: (resume.projects || []).map((proj: any) => ({
                    id: proj.id,
                    name: proj.title || '',
                    description: proj.description || '',
                    url: proj.project_url || '',
                    start_date: proj.start_date || '',
                    end_date: proj.end_date || '',
                })),
                certifications: (resume.certifications || []).map((cert: any) => ({
                    id: cert.id,
                    name: cert.name || '',
                    issuer: cert.issuer || '',
                    issue_date: cert.issue_date || '',
                    expiry_date: cert.expiry_date || '',
                    credential_id: cert.credential_id || '',
                    credential_url: cert.credential_url || '',
                })),
                publications: (resume.publications || []).map((pub: any) => ({
                    id: pub.id,
                    title: pub.title || '',
                    publisher: pub.publisher || pub.journal || '',
                    publication_date: pub.publication_date || pub.issue_date || '',
                    url: pub.url || '',
                    description: pub.description || pub.abstract || '',
                })),
            };
            dispatch(setPreviewContent(dbContent));
        } catch (error) {
            console.error('Failed to refresh preview:', error);
            showToast('Failed to refresh preview. Please try again.', 'error');
        } finally {
            dispatch(setPreviewLoading(false));
        }
    }, [resumeId, dispatch, triggerSave, getToken, location.state, showToast]);

    /**
     * Handle back navigation.
     */
    const handleBack = () => {
        navigate('/resume-builder/templates');
    };

    const getFreshToken = useCallback(async (): Promise<string | null> => {
        try {
            const freshToken = await getToken({ skipCache: true } as any);
            if (freshToken) return freshToken;
        } catch {
            // Fall back to default token call.
        }
        return getToken();
    }, [getToken]);

    const handleSaveCompleted = async () => {
        if (!resumeId || isSavingCompletedManual) return;
        if (!ensureValidNameBeforePersist()) return;
        setIsSavingCompletedManual(true);
        dispatch(setPreviewLoading(true));
        try {
            await triggerSave();
            const token = await getFreshToken();
            if (!token) {
                throw new Error('Missing auth token');
            }
            await resumeBuilderApi.updateResumeStatus(resumeId, 'completed', token);
            showToast('Resume saved and marked as completed', 'success');
        } catch {
            showToast('Failed to save resume. Please try again.', 'error');
        } finally {
            dispatch(setPreviewLoading(false));
            setIsSavingCompletedManual(false);
        }
    };

    const downloadFile = (blob: Blob, filename: string) => {
        const fileUrl = window.URL.createObjectURL(blob);
        const anchor = document.createElement('a');
        anchor.href = fileUrl;
        anchor.download = filename;
        document.body.appendChild(anchor);
        anchor.click();
        anchor.remove();
        window.URL.revokeObjectURL(fileUrl);
    };

    const handleDownload = async (format: 'pdf' | 'docx') => {
        if (!resumeId || isPreparingDownload) return;
        if (format === 'docx') {
            showToast('Documents are coming soon, meanwhile download the PDF only', 'error');
            return;
        }
        if (!ensureValidNameBeforePersist()) return;
        if (isPreviewLoading || isSaveInProgress) {
            showToast('Please wait for save/preview update to finish, then download.', 'error');
            return;
        }

        setShowDownloadMenu(false);
        setIsPreparingDownload(format);
        try {
            await triggerSave();
            const token = await getFreshToken();
            if (!token) {
                throw new Error('Missing auth token');
            }

            const response = format === 'pdf'
                ? await resumeBuilderApi.downloadPDF(resumeId, token, selectedFont, sectionOrder, hiddenSections)
                : await resumeBuilderApi.downloadDOCX(resumeId, token, selectedFont, sectionOrder, hiddenSections);

            const fallbackBaseName = buildResumeDownloadBaseName(
                content,
                defaultNameContext.company || getPrimaryCompanyFromContent(content),
                resumeFileName,
                defaultNameContext.hasJobId,
            );
            const filename = getDownloadFilename(
                response.headers as Record<string, string | undefined>,
                fallbackBaseName,
                format
            );

            downloadFile(response.data as Blob, filename);

            await resumeBuilderApi.updateResumeStatus(resumeId, 'completed', token);
            showToast(`${format.toUpperCase()} downloaded successfully`, 'success');
        } catch (error: any) {
            // Check if it's a limit reached error (400 status)
            if (error?.response?.status === 400) {
                // Refetch usage stats and show upgrade modal
                await refetchUsage();
                setShowUpgradeModal(true);
            } else {
                showToast('Download failed. Please try again.', 'error');
            }
        } finally {
            setIsPreparingDownload(null);
        }
    };

    // Loading state
    if (isLoading) {
        return (
            <div className="flex h-screen items-center justify-center bg-gray-50">
                <div className="text-center">
                    <div className="mx-auto mb-4 h-12 w-12 animate-spin rounded-full border-4 border-gray-200 border-t-green-600" />
                    <p className="text-sm text-gray-500">Loading resume...</p>
                </div>
            </div>
        );
    }

    // Error state
    const canSaveNameInline = !validateName(resumeFileName || '');

    if (loadError) {
        return (
            <div className="flex h-screen items-center justify-center bg-gray-50">
                <div className="mx-auto max-w-sm rounded-xl bg-white p-8 text-center shadow-lg">
                    <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-red-100">
                        <svg className="h-6 w-6 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                        </svg>
                    </div>
                    <h2 className="mb-2 text-lg font-semibold text-gray-900">Error Loading Resume</h2>
                    <p className="mb-6 text-sm text-gray-500">{loadError}</p>
                    <button onClick={handleBack} className="rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-indigo-700">
                        Back to Templates
                    </button>
                </div>
            </div>
        );
    }

    return (
        <div className="resume-editor bg-white" style={{ height: '100dvh', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
            <DashboardNavbar />

            {/* Header Bar - Matching Cover Letter Editor */}
            <div style={{
                background: 'white',
                borderBottom: '1px solid #e5e7eb',
                padding: '12px 24px',
                position: 'relative',
                zIndex: 50,
                width: '100%',
            }}>
                <div style={{ maxWidth: '1920px', margin: '0 auto' }}>
                    {/* Top row: Back + Title + Finish Now */}
                    <div className="header-controls" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'nowrap', gap: '8px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0, flex: '1 1 auto' }}>
                            <button
                                onClick={handleBack}
                                style={{
                                    background: 'none',
                                    border: 'none',
                                    cursor: 'pointer',
                                    padding: '4px',
                                    color: '#6b7280',
                                    display: 'flex',
                                    alignItems: 'center',
                                    flexShrink: 0,
                                }}
                            >
                                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
                                </svg>
                            </button>
                            <div style={{ minWidth: 0, overflow: 'hidden' }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                    <input
                                        ref={nameInputRef}
                                        type="text"
                                        value={resumeFileName}
                                        onChange={(e) => {
                                            nameManuallyEditedRef.current = true;
                                            dispatch(setFileName(e.target.value));
                                            setNameValidationError(validateName(e.target.value));
                                        }}
                                        placeholder="resume_file_name"
                                        disabled={!isEditingName}
                                        style={{
                                            width: '220px',
                                            border: isEditingName ? '1px solid #10B981' : '1px solid #d1d5db',
                                            borderRadius: '6px',
                                            padding: '6px 10px',
                                            fontSize: '14px',
                                            fontWeight: 700,
                                            color: '#1f2937',
                                            background: isEditingName ? '#ffffff' : '#f9fafb',
                                            outline: 'none',
                                        }}
                                        onKeyDown={(e) => {
                                            if (e.key === 'Enter') {
                                                if (!canSaveNameInline) {
                                                    setNameValidationError(validateName(resumeFileName || ''));
                                                    return;
                                                }
                                                setIsEditingName(false);
                                                handleSaveCompleted();
                                            }
                                        }}
                                    />
                                    {!isEditingName ? (
                                        <button
                                            onClick={() => { setIsEditingName(true); setTimeout(() => nameInputRef.current?.focus(), 50); }}
                                            title="Edit name"
                                            style={{ background: 'none', border: 'none', cursor: 'pointer', padding: '4px', color: '#6b7280', display: 'flex' }}
                                        >
                                            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                                <path strokeLinecap="round" strokeLinejoin="round" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                                            </svg>
                                        </button>
                                    ) : canSaveNameInline ? (
                                        <button
                                            onClick={() => { setIsEditingName(false); handleSaveCompleted(); }}
                                            title="Save name"
                                            style={{ background: '#10B981', border: 'none', borderRadius: '6px', cursor: 'pointer', padding: '5px 10px', color: 'white', fontSize: '12px', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '4px' }}
                                        >
                                            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                                                <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                                            </svg>
                                            Save
                                        </button>
                                    ) : null}
                                </div>
                                <p style={{ fontSize: '12px', color: '#9ca3af', margin: 0, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                    File name for PDF/DOCX • {saveStatus || 'Ready'}
                                </p>
                                {nameValidationError && (
                                    <p style={{ fontSize: '12px', color: '#dc2626', margin: '4px 0 0 0' }}>
                                        {nameValidationError}
                                    </p>
                                )}
                            </div>
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexShrink: 0 }}>
                            {/* Completeness Indicator */}
                            <div style={{ marginRight: '10px' }}>
                                <CompletenessIndicator percentage={percentage} />
                            </div>

                            {/* Desktop buttons — hidden on mobile */}
                            <div className="desktop-header-buttons" style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                                {/* Save Button */}
                                <button
                                    onClick={handleSaveCompleted}
                                    disabled={saveStatus === 'Saving...' || isSavingCompletedManual}
                                    style={{
                                        background: 'white',
                                        border: '1px solid #e5e7eb',
                                        borderRadius: '6px',
                                        padding: '6px 16px',
                                        fontSize: '14px',
                                        fontWeight: 500,
                                        cursor: (saveStatus === 'Saving...' || isSavingCompletedManual) ? 'not-allowed' : 'pointer',
                                        color: (saveStatus === 'Saving...' || isSavingCompletedManual) ? '#9ca3af' : '#374151',
                                    }}
                                >
                                    {isSavingCompletedManual ? 'Saving...' : 'Save'}
                                </button>

                                {/* Save Version Button */}
                                <button
                                    onClick={() => setShowSaveVersionModal(true)}
                                    disabled={isActionBusy}
                                    title={busyReason || 'Save the current state as a version'}
                                    style={{
                                        background: 'white',
                                        border: '1px solid #e5e7eb',
                                        borderRadius: '6px',
                                        padding: '6px 16px',
                                        fontSize: '14px',
                                        fontWeight: 500,
                                        cursor: isActionBusy ? 'not-allowed' : 'pointer',
                                        color: isActionBusy ? '#9ca3af' : '#374151',
                                    }}
                                >
                                    Save Version
                                </button>

                                {/* Load Examples Button */}
                                <button
                                    onClick={() => setShowLoadExampleModal(true)}
                                    disabled={isActionBusy}
                                    title={busyReason || 'Load sample resume data'}
                                    style={{
                                        background: 'white',
                                        border: '1px solid #e5e7eb',
                                        borderRadius: '6px',
                                        padding: '6px 16px',
                                        fontSize: '14px',
                                        fontWeight: 500,
                                        cursor: isActionBusy ? 'not-allowed' : 'pointer',
                                        color: isActionBusy ? '#9ca3af' : '#374151',
                                    }}
                                >
                                    Load Examples
                                </button>

                                {/* History Button */}
                                <button
                                    onClick={() => setShowVersionHistoryPanel(true)}
                                    disabled={isActionBusy}
                                    title={busyReason || 'View and restore version history'}
                                    style={{
                                        background: 'white',
                                        border: '1px solid #e5e7eb',
                                        borderRadius: '6px',
                                        padding: '6px 16px',
                                        fontSize: '14px',
                                        fontWeight: 500,
                                        cursor: isActionBusy ? 'not-allowed' : 'pointer',
                                        color: isActionBusy ? '#9ca3af' : '#374151',
                                    }}
                                >
                                    History
                                </button>
                            </div>

                            {/* Mobile three-dots menu — visible only on small screens */}
                            <div className="mobile-menu-wrapper" ref={mobileMenuRef} style={{ position: 'relative', display: 'none' }}>
                                <button
                                    onClick={() => {
                                        if (!isActionBusy) {
                                            setShowMobileMenu(!showMobileMenu);
                                        }
                                    }}
                                    disabled={isActionBusy}
                                    title={busyReason || 'More actions'}
                                    style={{
                                        background: 'white',
                                        border: '1px solid #e5e7eb',
                                        borderRadius: '6px',
                                        padding: '8px',
                                        cursor: isActionBusy ? 'not-allowed' : 'pointer',
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        color: isActionBusy ? '#9ca3af' : '#374151',
                                    }}
                                >
                                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                        <path strokeLinecap="round" strokeLinejoin="round" d="M12 5v.01M12 12v.01M12 19v.01M12 6a1 1 0 110-2 1 1 0 010 2zm0 7a1 1 0 110-2 1 1 0 010 2zm0 7a1 1 0 110-2 1 1 0 010 2z" />
                                    </svg>
                                </button>
                                {showMobileMenu && (
                                    <div style={{
                                        position: 'absolute',
                                        top: '100%',
                                        right: 0,
                                        marginTop: '4px',
                                        background: 'white',
                                        border: '1px solid #e5e7eb',
                                        borderRadius: '8px',
                                        boxShadow: '0 4px 12px rgba(0,0,0,0.1)',
                                        zIndex: 100,
                                        minWidth: '180px',
                                        overflow: 'hidden',
                                    }}>
                                        {[
                                            {
                                                label: 'Save',
                                                action: handleSaveCompleted,
                                                disabled: saveStatus === 'Saving...' || isSavingCompletedManual,
                                            },
                                            {
                                                label: 'Save Version',
                                                action: () => setShowSaveVersionModal(true),
                                                disabled: isActionBusy,
                                            },
                                            {
                                                label: 'Load Examples',
                                                action: () => setShowLoadExampleModal(true),
                                                disabled: isActionBusy,
                                            },
                                            {
                                                label: 'History',
                                                action: () => setShowVersionHistoryPanel(true),
                                                disabled: isActionBusy,
                                            },
                                        ].map((item) => (
                                            <button
                                                key={item.label}
                                                onClick={() => {
                                                    if (item.disabled) return;
                                                    setShowMobileMenu(false);
                                                    item.action();
                                                }}
                                                disabled={item.disabled}
                                                title={item.disabled ? (busyReason || 'Please wait') : item.label}
                                                style={{
                                                    display: 'block',
                                                    width: '100%',
                                                    textAlign: 'left',
                                                    padding: '10px 16px',
                                                    background: 'none',
                                                    border: 'none',
                                                    borderBottom: '1px solid #f3f4f6',
                                                    fontSize: '14px',
                                                    color: item.disabled ? '#9ca3af' : '#374151',
                                                    cursor: item.disabled ? 'not-allowed' : 'pointer',
                                                }}
                                            >
                                                {item.label}
                                            </button>
                                        ))}
                                    </div>
                                )}
                            </div>

                            <div ref={downloadMenuRef} style={{ position: 'relative', flexShrink: 0 }}>
                                <button
                                    onClick={() => {
                                        if (!isDownloadActionBusy) {
                                            setShowDownloadMenu((prev) => !prev);
                                        }
                                    }}
                                    disabled={isDownloadActionBusy}
                                    title={busyReason || 'Download resume'}
                                    style={{
                                        background: isDownloadActionBusy ? '#6ee7b7' : '#10B981',
                                        color: 'white',
                                        border: 'none',
                                        borderRadius: '6px',
                                        padding: '6px 16px',
                                        fontSize: '14px',
                                        fontWeight: 500,
                                        cursor: isDownloadActionBusy ? 'not-allowed' : 'pointer',
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        gap: '6px',
                                        transition: 'background 0.15s',
                                        whiteSpace: 'nowrap',
                                        minWidth: '165px',
                                    }}
                                    onMouseEnter={(e) => {
                                        if (!isDownloadActionBusy) {
                                            (e.currentTarget as HTMLElement).style.background = '#059669';
                                        }
                                    }}
                                    onMouseLeave={(e) => {
                                        if (!isDownloadActionBusy) {
                                            (e.currentTarget as HTMLElement).style.background = '#10B981';
                                        }
                                    }}
                                >
                                    {isPreparingDownload ? `Downloading ${isPreparingDownload.toUpperCase()}...` : 'Download'}
                                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                        <path strokeLinecap="round" strokeLinejoin="round" d="M6 9l6 6 6-6" />
                                    </svg>
                                </button>

                                {showDownloadMenu && !isPreparingDownload && (
                                    <div
                                        style={{
                                            position: 'absolute',
                                            top: 'calc(100% + 8px)',
                                            right: 0,
                                            width: '280px',
                                            background: 'white',
                                            border: '1px solid #e5e7eb',
                                            borderRadius: '14px',
                                            boxShadow: '0 12px 32px rgba(0,0,0,0.12)',
                                            zIndex: 120,
                                            overflow: 'hidden',
                                            padding: '16px',
                                        }}
                                    >
                                        <p style={{ fontSize: '13px', fontWeight: 700, color: '#111827', margin: '0 0 8px 0' }}>File type</p>

                                        {/* PDF Option */}
                                        <button
                                            onClick={() => setSelectedDownloadFormat('pdf')}
                                            style={{
                                                width: '100%',
                                                display: 'flex',
                                                alignItems: 'center',
                                                gap: '12px',
                                                padding: '12px',
                                                border: selectedDownloadFormat === 'pdf' ? '2px solid #10B981' : '1px solid #e5e7eb',
                                                borderRadius: '10px',
                                                background: selectedDownloadFormat === 'pdf' ? '#f0fdf4' : 'white',
                                                cursor: 'pointer',
                                                marginBottom: '8px',
                                                textAlign: 'left',
                                            }}
                                        >
                                            <div style={{ width: '36px', height: '36px', background: '#fee2e2', borderRadius: '8px', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                                                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#ef4444" strokeWidth="1.5">
                                                    <path strokeLinecap="round" strokeLinejoin="round" d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
                                                </svg>
                                            </div>
                                            <div style={{ flex: 1 }}>
                                                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                                    <span style={{ fontSize: '13px', fontWeight: 700, color: '#111827' }}>PDF</span>
                                                    <span style={{ fontSize: '11px', fontWeight: 600, color: 'white', background: '#10B981', padding: '1px 7px', borderRadius: '20px' }}>Suggested</span>
                                                </div>
                                                <span style={{ fontSize: '11px', color: '#6b7280' }}>Best for job applications</span>
                                            </div>
                                            {selectedDownloadFormat === 'pdf' && (
                                                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#10B981" strokeWidth="2.5">
                                                    <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                                                </svg>
                                            )}
                                        </button>

                                        {/* DOCX Option — Coming Soon */}
                                        <button
                                            disabled
                                            style={{
                                                width: '100%',
                                                display: 'flex',
                                                alignItems: 'center',
                                                gap: '12px',
                                                padding: '12px',
                                                border: '1px solid #e5e7eb',
                                                borderRadius: '10px',
                                                background: '#f9fafb',
                                                cursor: 'not-allowed',
                                                marginBottom: '14px',
                                                textAlign: 'left',
                                                opacity: 0.7,
                                            }}
                                        >
                                            <div style={{ width: '36px', height: '36px', background: '#dbeafe', borderRadius: '8px', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                                                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#3b82f6" strokeWidth="1.5">
                                                    <path strokeLinecap="round" strokeLinejoin="round" d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
                                                </svg>
                                            </div>
                                            <div style={{ flex: 1 }}>
                                                <span style={{ fontSize: '13px', fontWeight: 700, color: '#9ca3af', display: 'block' }}>Coming Soon</span>
                                                <span style={{ fontSize: '11px', color: '#9ca3af' }}>Word document — available soon</span>
                                            </div>
                                            <span style={{ fontSize: '10px', fontWeight: 700, color: '#fff', background: '#f59e0b', padding: '2px 8px', borderRadius: '999px' }}>
                                                Soon
                                            </span>
                                        </button>

                                        {/* Download button — downloads selected format */}
                                        <button
                                            onClick={() => handleDownload(selectedDownloadFormat)}
                                            style={{
                                                width: '100%',
                                                padding: '12px',
                                                background: '#10B981',
                                                color: 'white',
                                                border: 'none',
                                                borderRadius: '10px',
                                                fontSize: '14px',
                                                fontWeight: 700,
                                                cursor: 'pointer',
                                            }}
                                        >
                                            Download {selectedDownloadFormat.toUpperCase()}
                                        </button>
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* Save Error Notification */}
            {saveError && !saveError.startsWith('Retrying') && (
                <div className="flex items-center justify-between bg-red-50 border-b border-red-200 px-6 py-3" role="alert">
                    <div className="flex items-center gap-3">
                        <svg className="h-5 w-5 text-red-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <circle cx="12" cy="12" r="10" />
                            <line x1="12" y1="8" x2="12" y2="12" />
                            <line x1="12" y1="16" x2="12.01" y2="16" />
                        </svg>
                        <span className="text-sm font-medium text-red-800">
                            Failed to save changes. Your data is preserved.
                        </span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <button
                            onClick={async () => {
                                dispatch(clearSaveError());
                                try {
                                    await triggerSave();
                                    showToast('Changes saved successfully', 'success');
                                } catch {
                                    showToast('Retry failed. Please try again.', 'error');
                                }
                            }}
                            className="rounded-md bg-red-500 px-3 py-1.5 text-xs font-medium text-white hover:bg-red-600"
                        >
                            Retry
                        </button>
                        <button
                            onClick={() => dispatch(clearSaveError())}
                            style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#ef4444', fontSize: '18px', lineHeight: 1, padding: '0 4px' }}
                            aria-label="Dismiss"
                        >
                            ×
                        </button>
                    </div>
                </div>
            )}

            {/* Editor Layout — Two Column (Matching Cover Letter Editor) */}
            <div style={{ width: '100%', flex: 1, minHeight: 0, overflow: 'hidden' }}>
                <div className="editor-layout" style={{
                    display: 'grid',
                    gridTemplateColumns: '1fr 1fr',
                    height: '100%',
                    overflow: 'hidden',
                }}>
                    {/* Left: Editor Panel */}
                    <div style={{ background: '#fff', height: '100%', overflow: 'auto', minWidth: 0 }}>
                        <EditorPanel />
                    </div>

                    {/* Right: Preview Panel */}
                    <div className="preview-panel-container" style={{
                        background: '#F3F1E4',
                        height: '100%',
                        overflow: 'hidden',
                        minWidth: 0,
                        position: 'relative',
                    }}>
                        {(() => {
                            console.log('ResumeEditor - Rendering PreviewPanel with:', {
                                hasTemplateHtml: !!templateHtml,
                                templateHtmlLength: templateHtml?.length,
                                templateHtmlPreview: templateHtml?.substring(0, 100),
                            });
                            return null;
                        })()}
                        <PreviewPanel
                            templateHtml={templateHtml}
                            canUndo={canUndo}
                            canRedo={canRedo}
                            onUndo={handleUndo}
                            onRedo={handleRedo}
                            onRefreshPreview={handleRefreshPreview}
                        />

                    </div>
                </div>
            </div>

            {/* Toast Notification */}
            {toast && (
                <SuccessToast
                    key={toast.id}
                    message={toast.message}
                    type={toast.type}
                    onClose={() => setToast(null)}
                />
            )}

            {/* Save Version Modal */}
            <SaveVersionModal
                isOpen={showSaveVersionModal}
                onClose={() => setShowSaveVersionModal(false)}
                resumeId={parseInt(id ?? '0', 10)}
                currentContent={content}
                templateId={templateId ?? 1}
                triggerSave={triggerSave}
                onSuccess={() => showToast('Version saved successfully', 'success')}
                onError={() => showToast('Failed to save version. Please try again.', 'error')}
                onRefreshPreview={handleRefreshPreview}
            />

            {/* Load Example Modal */}
            <LoadExampleModal
                isOpen={showLoadExampleModal}
                onClose={() => setShowLoadExampleModal(false)}
                resumeId={parseInt(id ?? '0', 10)}
                templateId={templateId ?? 1}
                triggerSave={triggerSave}
                onSuccess={() => showToast('Example loaded successfully', 'success')}
                onError={(warning) =>
                    showToast(
                        warning
                            ? 'Example loaded, but auto-save failed.'
                            : 'Failed to load example. Please try again.',
                        'error'
                    )
                }
            />

            {/* Version History Panel */}
            <VersionHistoryPanel
                isOpen={showVersionHistoryPanel}
                onClose={() => setShowVersionHistoryPanel(false)}
                resumeId={parseInt(id ?? '0', 10)}
                templateId={templateId ?? 1}
                triggerSave={triggerSave}
                onSuccess={() => showToast('Version restored successfully', 'success')}
                onError={() => showToast('Failed to restore version. Please try again.', 'error')}
                onRefreshPreview={handleRefreshPreview}
            />

            {/* Upgrade Modal */}
            {showUpgradeModal && (
                <UpgradeModal
                    isOpen={showUpgradeModal}
                    onClose={() => setShowUpgradeModal(false)}
                    usageStats={usageStats}
                />
            )}

            {/* Responsive Styles */}
            <style>
                {`
                    @media (max-width: 1024px) {
                        .resume-editor .editor-layout {
                            grid-template-columns: 1fr !important;
                        }
                        .resume-editor .preview-panel-container {
                            display: none;
                        }
                    }
                    @media (max-width: 768px) {
                        .resume-editor .header-controls {
                            flex-direction: column;
                            align-items: stretch !important;
                        }
                        .resume-editor .header-controls > div {
                            width: 100%;
                            justify-content: space-between;
                        }
                    }
                `}
            </style>
        </div>
    );
};

export default ResumeEditor;
