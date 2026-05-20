import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import { extractSectionOrderFromTemplate } from '../../../pages/job-seeker/resume-builder/utils/templateParser';

// Types
export interface PersonalInfo {
    first_name: string;
    last_name: string;
    headline: string;
    phone: string;
    email: string;
    linkedin: string;
    github: string;
    website: string;
    address: string;
}

export interface Experience {
    id?: number;
    company: string;
    role: string;
    start_date: string;
    end_date: string;
    is_current: boolean;
    description: string;
}

export interface Education {
    id?: number;
    institution: string;
    degree: string;
    field_of_study: string;
    start_date: string;
    end_date: string;
    gpa?: string;
    location?: string;
    description: string;
}

export interface Project {
    id?: number;
    name: string;
    description: string;
    url: string;
    start_date: string;
    end_date: string;
}

export interface Certification {
    id?: number;
    name: string;
    issuer: string;
    issue_date: string;
    expiry_date: string;
    credential_id: string;
    credential_url: string;
    description?: string;
}

export interface StructuredSkill {
    name: string;
    category?: string;
    rating?: number; // 0-100
}

export interface Publication {
    id?: number;
    title: string;
    publisher: string;
    publication_date: string;
    url: string;
    description: string;
}


export interface ResumeContent {
    personal_info: PersonalInfo;
    summary: string;
    experiences: Experience[];
    educations: Education[];
    skills: StructuredSkill[];
    skills_category_order?: string[];
    projects: Project[];
    certifications: Certification[];
    publications: Publication[];
}

interface EditorState {
    resumeId: number | null;
    templateId: number | null;
    templateHtml: string | null;
    fileName: string;
    content: ResumeContent;
    previewContent: ResumeContent | null;
    isPreviewLoading: boolean;
    hiddenSections: string[];
    sectionOrder: string[];
    // Tracks sections the user explicitly added via the "Add optional sections" panel.
    // Distinct from sectionOrder which also contains template-native sections.
    // Only userAddedSections are carried over when the user switches templates.
    userAddedSections: string[];
    isSaving: boolean;
    lastSaved: number | null;
    hasUnsavedChanges: boolean;
    downloadBlocked: boolean;
    saveError: string | null;
    completenessPercent: number;
    selectedFont: string;
    // Incremented (via timestamp) on every loadResume call so the template
    // effect in ResumeEditor re-runs even when resumeId and templateId haven't
    // changed (e.g. navigating back to the same resume that's still in Redux).
    resumeLoadedAt: number | null;
    // Tracks the origin of the resume (e.g. 'ai_generated' for ATS-optimized resumes)
    // Used by the template effect to skip section order reconciliation for ATS resumes.
    resumeOrigin: string | null;
}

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

const initialState: EditorState = {
    resumeId: null,
    templateId: null,
    templateHtml: null,
    fileName: '',
    content: initialContent,
    previewContent: null,
    isPreviewLoading: false,
    hiddenSections: [],
    // Empty by default so the preview falls back to the template-derived order
    // as soon as templateHtml arrives. This prevents a brief window where the
    // renderer tries to inject all seven sections before the template is known.
    sectionOrder: [],
    userAddedSections: [],
    isSaving: false,
    lastSaved: null,
    hasUnsavedChanges: false,
    downloadBlocked: false,
    saveError: null,
    completenessPercent: 0,
    selectedFont: '',
    resumeLoadedAt: null,
    resumeOrigin: null,
};


const editorSlice = createSlice({
    name: 'resumeEditor',
    initialState,
    reducers: {
        loadResume: (
            state,
            action: PayloadAction<{
                resumeId: number;
                templateId: number;
                content: ResumeContent;
                fileName?: string;
                templateHtml?: string;
                font?: string;
                savedSectionOrder?: string[];
                resumeOrigin?: string;
            }>
        ) => {
            state.resumeId = action.payload.resumeId;
            state.templateId = action.payload.templateId;
            state.fileName = action.payload.fileName || '';
            state.content = action.payload.content;
            state.previewContent = action.payload.content;

            // Restore the saved font (fall back to 'Roboto' if none stored yet)
            state.selectedFont = action.payload.font || '';

            // Parse template HTML to set section order if provided
            if (action.payload.templateHtml) {
                state.templateHtml = action.payload.templateHtml;
            }
            // Always reset sectionOrder and userAddedSections on each resume load to prevent
            // stale state from a previous resume bleeding in. The template effect in ResumeEditor
            // re-runs (resumeId dep) and restores the correct order + repopulates userAddedSections
            // from the DB-saved order if needed.
            state.sectionOrder = [];
            state.userAddedSections = [];
            
            // CRITICAL FIX: For ATS-optimized resumes (ai_generated), ALWAYS use the stored
            // section order to ensure editor matches the downloaded PDF. Do NOT fall back
            // to template extraction which can produce a different order.
            const isAtsOptimized = action.payload.resumeOrigin === 'ai_generated';
            
            if (action.payload.savedSectionOrder && action.payload.savedSectionOrder.length > 0) {
                // Use DB-saved order (preserves template-locked order for ATS resumes)
                state.sectionOrder = action.payload.savedSectionOrder;
            } else if (!isAtsOptimized && action.payload.templateHtml) {
                // Only fall back to template extraction for user-created resumes
                state.sectionOrder = extractSectionOrderFromTemplate(action.payload.templateHtml);
            }

            // Data-driven recovery: if the resume has actual data in a section that is
            // missing from sectionOrder (e.g. due to a previous DB corruption bug), add
            // that section so the user can see their data immediately.
            // Sets hasUnsavedChanges so the auto-save fires and persists the fixed
            // section_order to DB, permanently correcting the corruption.
            const c = action.payload.content;
            const missingDataSections: string[] = [];
            const hasSavedSectionOrder = Boolean(
                action.payload.savedSectionOrder && action.payload.savedSectionOrder.length > 0
            );
            const templateSections = action.payload.templateHtml
                ? extractSectionOrderFromTemplate(action.payload.templateHtml)
                : null;
            const templateSupportsSummary = templateSections ? templateSections.includes('summary') : null;
            const shouldRecoverSummary =
                !hasSavedSectionOrder &&
                (templateSupportsSummary === null || templateSupportsSummary);

            if (shouldRecoverSummary && c.summary && c.summary.trim() && !state.sectionOrder.includes('summary')) {
                missingDataSections.push('summary');
            }
            if (c.projects && c.projects.length > 0 && !state.sectionOrder.includes('projects')) {
                missingDataSections.push('projects');
            }
            if (c.certifications && c.certifications.length > 0 && !state.sectionOrder.includes('certifications')) {
                missingDataSections.push('certifications');
            }
            if (c.publications && c.publications.length > 0 && !state.sectionOrder.includes('publications')) {
                missingDataSections.push('publications');
            }
            if (missingDataSections.length > 0) {
                state.sectionOrder = [...state.sectionOrder, ...missingDataSections];
            }

            state.hasUnsavedChanges = missingDataSections.length > 0;
            state.downloadBlocked = false;
            state.lastSaved = Date.now();
            state.saveError = null;
            // Reset hidden sections so a previous resume's choices don't bleed into
            // the newly loaded resume (hiddenSections is not persisted to the DB).
            state.hiddenSections = [];
            // Store resume origin so the template effect can skip section order
            // reconciliation for ATS-optimized resumes.
            state.resumeOrigin = action.payload.resumeOrigin || null;
            // Bump timestamp so the template effect in ResumeEditor always re-runs
            // after a loadResume dispatch — even when resumeId and templateId are
            // unchanged (e.g. user navigated away and back to the same resume).
            state.resumeLoadedAt = Date.now();
        },
        restoreVersion: (
            state,
            action: PayloadAction<{ resumeId: number; templateId: number; content: ResumeContent; fileName?: string }>
        ) => {
            state.resumeId = action.payload.resumeId;
            state.templateId = action.payload.templateId;
            state.fileName = action.payload.fileName ?? state.fileName;
            state.content = action.payload.content;
            state.previewContent = action.payload.content;
            state.hasUnsavedChanges = true;
            state.downloadBlocked = true;
            state.saveError = null;
        },
        updatePersonalInfo: (state, action: PayloadAction<Partial<PersonalInfo>>) => {
            console.log('[Redux] updatePersonalInfo - BEFORE:', JSON.stringify(state.content.personal_info));
            console.log('[Redux] updatePersonalInfo - payload:', JSON.stringify(action.payload));
            state.content.personal_info = { ...state.content.personal_info, ...action.payload };
            console.log('[Redux] updatePersonalInfo - AFTER:', JSON.stringify(state.content.personal_info));
            // Don't update previewContent here - it should be updated separately when needed
            state.hasUnsavedChanges = true;
            state.downloadBlocked = true;
        },
        updateSummary: (state, action: PayloadAction<string>) => {
            state.content.summary = action.payload;
            // Don't update previewContent here - it should be updated separately when needed
            state.hasUnsavedChanges = true;
            state.downloadBlocked = true;
        },
        setExperiences: (state, action: PayloadAction<Experience[]>) => {
            state.content.experiences = action.payload;
            state.previewContent = state.content;
            state.hasUnsavedChanges = true;
            state.downloadBlocked = true;
        },
        addExperience: (state, action: PayloadAction<Experience>) => {
            state.content.experiences.push(action.payload);
            state.previewContent = state.content;
            state.hasUnsavedChanges = true;
            state.downloadBlocked = true;
        },
        updateExperience: (state, action: PayloadAction<{ index: number; data: Partial<Experience> }>) => {
            const { index, data } = action.payload;
            if (state.content.experiences[index]) {
                state.content.experiences[index] = { ...state.content.experiences[index], ...data };
                state.previewContent = state.content;
                state.hasUnsavedChanges = true;
                state.downloadBlocked = true;
            }
        },
        removeExperience: (state, action: PayloadAction<number>) => {
            state.content.experiences.splice(action.payload, 1);
            state.previewContent = state.content;
            state.hasUnsavedChanges = true;
            state.downloadBlocked = true;
        },
        setEducations: (state, action: PayloadAction<Education[]>) => {
            state.content.educations = action.payload;
            state.previewContent = state.content;
            state.hasUnsavedChanges = true;
            state.downloadBlocked = true;
        },
        addEducation: (state, action: PayloadAction<Education>) => {
            state.content.educations.push(action.payload);
            state.previewContent = state.content;
            state.hasUnsavedChanges = true;
            state.downloadBlocked = true;
        },
        updateEducation: (state, action: PayloadAction<{ index: number; data: Partial<Education> }>) => {
            const { index, data } = action.payload;
            if (state.content.educations[index]) {
                state.content.educations[index] = { ...state.content.educations[index], ...data };
                state.previewContent = state.content;
                state.hasUnsavedChanges = true;
                state.downloadBlocked = true;
            }
        },
        removeEducation: (state, action: PayloadAction<number>) => {
            state.content.educations.splice(action.payload, 1);
            state.previewContent = state.content;
            state.hasUnsavedChanges = true;
            state.downloadBlocked = true;
        },
        setSkills: (state, action: PayloadAction<StructuredSkill[] | string[]>) => {
            // Handle backwards compatibility for string[] payloads
            const payload = action.payload;
            if (payload.length > 0 && typeof payload[0] === 'string') {
                state.content.skills = (payload as string[]).map(skill => ({ name: skill }));
            } else {
                state.content.skills = payload as StructuredSkill[];
            }
            state.previewContent = state.content;
            state.hasUnsavedChanges = true;
            state.downloadBlocked = true;
        },
        setSkillsCategoryOrder: (state, action: PayloadAction<string[]>) => {
            state.content.skills_category_order = action.payload;
            state.previewContent = state.content;
            state.hasUnsavedChanges = true;
            state.downloadBlocked = true;
        },
        addSkill: (state, action: PayloadAction<StructuredSkill | string>) => {
            const newSkill: StructuredSkill = typeof action.payload === 'string'
                ? { name: action.payload }
                : action.payload;

            if (!state.content.skills.some(s => s.name === newSkill.name && s.category === newSkill.category)) {
                state.content.skills.push(newSkill);
                state.previewContent = state.content;
                state.hasUnsavedChanges = true;
                state.downloadBlocked = true;
            }
        },
        updateSkill: (state, action: PayloadAction<{ index: number; data: Partial<StructuredSkill> }>) => {
            const { index, data } = action.payload;
            if (state.content.skills[index]) {
                state.content.skills[index] = { ...state.content.skills[index], ...data };
                state.previewContent = state.content;
                state.hasUnsavedChanges = true;
                state.downloadBlocked = true;
            }
        },
        removeSkill: (state, action: PayloadAction<number>) => {
            state.content.skills.splice(action.payload, 1);
            state.previewContent = state.content;
            state.hasUnsavedChanges = true;
            state.downloadBlocked = true;
        },
        setProjects: (state, action: PayloadAction<Project[]>) => {
            state.content.projects = action.payload;
            state.previewContent = state.content;
            state.hasUnsavedChanges = true;
            state.downloadBlocked = true;
        },
        addProject: (state, action: PayloadAction<Project>) => {
            state.content.projects.push(action.payload);
            state.previewContent = state.content;
            state.hasUnsavedChanges = true;
            state.downloadBlocked = true;
        },
        updateProject: (state, action: PayloadAction<{ index: number; data: Partial<Project> }>) => {
            const { index, data } = action.payload;
            if (state.content.projects[index]) {
                state.content.projects[index] = { ...state.content.projects[index], ...data };
                state.previewContent = state.content;
                state.hasUnsavedChanges = true;
                state.downloadBlocked = true;
            }
        },
        removeProject: (state, action: PayloadAction<number>) => {
            state.content.projects.splice(action.payload, 1);
            state.previewContent = state.content;
            state.hasUnsavedChanges = true;
            state.downloadBlocked = true;
        },
        setCertifications: (state, action: PayloadAction<Certification[]>) => {
            state.content.certifications = action.payload;
            state.previewContent = state.content;
            state.hasUnsavedChanges = true;
            state.downloadBlocked = true;
        },
        addCertification: (state, action: PayloadAction<Certification>) => {
            state.content.certifications.push(action.payload);
            state.previewContent = state.content;
            state.hasUnsavedChanges = true;
            state.downloadBlocked = true;
        },
        updateCertification: (state, action: PayloadAction<{ index: number; data: Partial<Certification> }>) => {
            const { index, data } = action.payload;
            if (state.content.certifications[index]) {
                state.content.certifications[index] = { ...state.content.certifications[index], ...data };
                state.previewContent = state.content;
                state.hasUnsavedChanges = true;
                state.downloadBlocked = true;
            }
        },
        removeCertification: (state, action: PayloadAction<number>) => {
            state.content.certifications.splice(action.payload, 1);
            state.previewContent = state.content;
            state.hasUnsavedChanges = true;
            state.downloadBlocked = true;
        },
        setPublications: (state, action: PayloadAction<Publication[]>) => {
            state.content.publications = action.payload;
            state.previewContent = state.content;
            state.hasUnsavedChanges = true;
            state.downloadBlocked = true;
        },
        addPublication: (state, action: PayloadAction<Publication>) => {
            state.content.publications.push(action.payload);
            state.previewContent = state.content;
            state.hasUnsavedChanges = true;
            state.downloadBlocked = true;
        },
        updatePublication: (state, action: PayloadAction<{ index: number; data: Partial<Publication> }>) => {
            const { index, data } = action.payload;
            if (state.content.publications[index]) {
                state.content.publications[index] = { ...state.content.publications[index], ...data };
                state.previewContent = state.content;
                state.hasUnsavedChanges = true;
                state.downloadBlocked = true;
            }
        },
        removePublication: (state, action: PayloadAction<number>) => {
            state.content.publications.splice(action.payload, 1);
            state.previewContent = state.content;
            state.hasUnsavedChanges = true;
            state.downloadBlocked = true;
        },
        hideSection: (state, action: PayloadAction<string>) => {
            if (!state.hiddenSections.includes(action.payload)) {
                state.hiddenSections.push(action.payload);
                state.hasUnsavedChanges = true;
                state.downloadBlocked = true;
            }
        },
        showSection: (state, action: PayloadAction<string>) => {
            state.hiddenSections = state.hiddenSections.filter(s => s !== action.payload);
            state.hasUnsavedChanges = true;
            state.downloadBlocked = true;
        },
        setSectionOrder: (state, action: PayloadAction<string[]>) => {
            state.sectionOrder = action.payload;
            state.hasUnsavedChanges = true;
            state.downloadBlocked = true;
        },
        // Records a section explicitly added by the user via the "Add optional sections" panel.
        // Unlike setSectionOrder (used for drag-reorder), this also registers the section in
        // userAddedSections so it survives template switches.
        addUserSection: (state, action: PayloadAction<string>) => {
            if (!state.sectionOrder.includes(action.payload)) {
                state.sectionOrder.push(action.payload);
            }
            if (!state.userAddedSections.includes(action.payload)) {
                state.userAddedSections.push(action.payload);
            }
            state.hasUnsavedChanges = true;
            state.downloadBlocked = true;
        },
        // Sets the full userAddedSections list — used by ResumeEditor on initial load
        // to restore DB-saved user additions (sections beyond the template's native set).
        setUserAddedSections: (state, action: PayloadAction<string[]>) => {
            state.userAddedSections = action.payload;
        },
        setTemplateId: (state, action: PayloadAction<{ templateId: number; templateHtml?: string }>) => {
            state.templateId = action.payload.templateId;

            // Parse template HTML to update section order if provided.
            // Also clamp hiddenSections to the new template's section set so that
            // keys hidden under a previous template (but not present in this one)
            // don't stay in state as ghosts. Data in content.* is never touched here,
            // so switching templates never loses user data.
            if (action.payload.templateHtml) {
                state.templateHtml = action.payload.templateHtml;
                const newSections = extractSectionOrderFromTemplate(action.payload.templateHtml);
                // Carry over only sections the user explicitly added via "Add optional sections".
                // Do NOT carry over sections that arrived via a previous template switch.
                const userAdded = state.userAddedSections.filter((s) => !newSections.includes(s));
                const mergedOrder = [...newSections, ...userAdded];
                state.sectionOrder = mergedOrder;
                state.hiddenSections = state.hiddenSections.filter((k) => mergedOrder.includes(k));
                // Mark dirty so auto-save fires and persists the new section order to DB.
                // Without this, a page reload after template switch would restore the OLD
                // section order from DB (savedSectionOrder takes precedence in loadResume).
                state.hasUnsavedChanges = true;
            }

            // Template ID is already saved to DB via the switchTemplate API call
            // before this action is dispatched.
        },
        setTemplateHtml: (state, action: PayloadAction<string>) => {
            state.templateHtml = action.payload;
            state.sectionOrder = extractSectionOrderFromTemplate(action.payload);
            state.hasUnsavedChanges = true;
            state.downloadBlocked = true;
        },
        // Syncs templateHtml to Redux for EditorPanel access without any side effects.
        // Unlike setTemplateHtml, does NOT overwrite sectionOrder and does NOT mark dirty.
        // Use this from the template effect during initial load / navigation.
        syncTemplateHtml: (state, action: PayloadAction<string>) => {
            state.templateHtml = action.payload;
        },
        setFileName: (state, action: PayloadAction<string>) => {
            state.fileName = action.payload;
            state.hasUnsavedChanges = true;
            state.downloadBlocked = true;
        },
        setSelectedFont: (state, action: PayloadAction<string>) => {
            state.selectedFont = action.payload;
            state.hasUnsavedChanges = true;
        },
        setCompleteness: (state, action: PayloadAction<number>) => {
            state.completenessPercent = action.payload;
        },
        setSaving: (state) => {
            state.isSaving = true;
            state.saveError = null;
        },
        setSaved: (state) => {
            state.isSaving = false;
            state.lastSaved = Date.now();
            state.hasUnsavedChanges = false;
            state.downloadBlocked = false;
            state.saveError = null;
        },
        setSaveError: (state, action: PayloadAction<string>) => {
            state.isSaving = false;
            state.saveError = action.payload;
        },
        clearSaveError: (state) => {
            state.isSaving = false;
            state.saveError = null;
        },
        resetEditor: () => initialState,
        setPreviewContent: (state, action: PayloadAction<ResumeContent | null>) => {
            state.previewContent = action.payload;
        },
        setPreviewLoading: (state, action: PayloadAction<boolean>) => {
            state.isPreviewLoading = action.payload;
        },
        markDirty: (state) => {
            state.hasUnsavedChanges = true;
            state.downloadBlocked = true;
        },
    },
});


export const {
    loadResume,
    restoreVersion,
    updatePersonalInfo,
    updateSummary,
    setExperiences,
    addExperience,
    updateExperience,
    removeExperience,
    setEducations,
    addEducation,
    updateEducation,
    removeEducation,
    setSkills,
    setSkillsCategoryOrder,
    addSkill,
    updateSkill,
    removeSkill,
    setProjects,
    addProject,
    updateProject,
    removeProject,
    setCertifications,
    addCertification,
    updateCertification,
    removeCertification,
    setPublications,
    addPublication,
    updatePublication,
    removePublication,
    hideSection,
    showSection,
    setSectionOrder,
    addUserSection,
    setUserAddedSections,
    setTemplateId,
    setTemplateHtml,
    syncTemplateHtml,
    setFileName,
    setSelectedFont,
    setCompleteness,
    setSaving,
    setSaved,
    setSaveError,
    clearSaveError,
    resetEditor,
    setPreviewContent,
    setPreviewLoading,
    markDirty,
} = editorSlice.actions;

// Selectors
export const selectResumeId = (state: { resumeEditor: EditorState }) => state.resumeEditor.resumeId;
export const selectTemplateId = (state: { resumeEditor: EditorState }) => state.resumeEditor.templateId;
export const selectTemplateHtml = (state: { resumeEditor: EditorState }) => state.resumeEditor.templateHtml;
export const selectResumeFileName = (state: { resumeEditor: EditorState }) => state.resumeEditor.fileName;
export const selectResumeContent = (state: { resumeEditor: EditorState }) => state.resumeEditor.content;
export const selectPersonalInfo = (state: { resumeEditor: EditorState }) => state.resumeEditor.content.personal_info;
export const selectSummary = (state: { resumeEditor: EditorState }) => state.resumeEditor.content.summary;
export const selectExperiences = (state: { resumeEditor: EditorState }) => state.resumeEditor.content.experiences;
export const selectEducations = (state: { resumeEditor: EditorState }) => state.resumeEditor.content.educations;
export const selectSkills = (state: { resumeEditor: EditorState }) => state.resumeEditor.content.skills;
// Reuse a single empty array instance to avoid returning a new reference on each call
const EMPTY_SKILLS_CATEGORY_ORDER: string[] = [];
export const selectSkillsCategoryOrder = (state: { resumeEditor: EditorState }) => state.resumeEditor.content.skills_category_order ?? EMPTY_SKILLS_CATEGORY_ORDER;
export const selectProjects = (state: { resumeEditor: EditorState }) => state.resumeEditor.content.projects;
export const selectCertifications = (state: { resumeEditor: EditorState }) => state.resumeEditor.content.certifications;
export const selectPublications = (state: { resumeEditor: EditorState }) => state.resumeEditor.content.publications;
export const selectHiddenSections = (state: { resumeEditor: EditorState }) => state.resumeEditor.hiddenSections;
export const selectSectionOrder = (state: { resumeEditor: EditorState }) => state.resumeEditor.sectionOrder;
export const selectUserAddedSections = (state: { resumeEditor: EditorState }) => state.resumeEditor.userAddedSections;
export const selectResumeLoadedAt = (state: { resumeEditor: EditorState }) => state.resumeEditor.resumeLoadedAt;
export const selectIsSaving = (state: { resumeEditor: EditorState }) => state.resumeEditor.isSaving;
export const selectLastSaved = (state: { resumeEditor: EditorState }) => state.resumeEditor.lastSaved;
export const selectHasUnsavedChanges = (state: { resumeEditor: EditorState }) => state.resumeEditor.hasUnsavedChanges;
export const selectDownloadBlocked = (state: { resumeEditor: EditorState }) => state.resumeEditor.downloadBlocked;
export const selectSaveError = (state: { resumeEditor: EditorState }) => state.resumeEditor.saveError;
export const selectCompleteness = (state: { resumeEditor: EditorState }) => state.resumeEditor.completenessPercent;
export const selectSelectedFont = (state: { resumeEditor: EditorState }) => state.resumeEditor.selectedFont;
export const selectPreviewContent = (state: { resumeEditor: EditorState }) => state.resumeEditor.previewContent;
export const selectIsPreviewLoading = (state: { resumeEditor: EditorState }) => state.resumeEditor.isPreviewLoading;
export const selectResumeOrigin = (state: { resumeEditor: EditorState }) => state.resumeEditor.resumeOrigin;

export default editorSlice.reducer;
