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
    isSaving: boolean;
    lastSaved: number | null;
    hasUnsavedChanges: boolean;
    downloadBlocked: boolean;
    saveError: string | null;
    completenessPercent: number;
    selectedFont: string;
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
    sectionOrder: ['summary', 'skills', 'experiences', 'educations', 'projects', 'certifications', 'publications'],
    isSaving: false,
    lastSaved: null,
    hasUnsavedChanges: false,
    downloadBlocked: false,
    saveError: null,
    completenessPercent: 0,
    selectedFont: 'Roboto',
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
            }>
        ) => {
            state.resumeId = action.payload.resumeId;
            state.templateId = action.payload.templateId;
            state.fileName = action.payload.fileName || '';
            state.content = action.payload.content;
            state.previewContent = action.payload.content;

            // Restore the saved font (fall back to 'Roboto' if none stored yet)
            state.selectedFont = action.payload.font || 'Roboto';

            // Parse template HTML to set section order if provided
            if (action.payload.templateHtml) {
                state.templateHtml = action.payload.templateHtml;
                state.sectionOrder = extractSectionOrderFromTemplate(action.payload.templateHtml);
            }

            state.hasUnsavedChanges = false;
            state.downloadBlocked = false;
            state.lastSaved = Date.now();
            state.saveError = null;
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
        setTemplateId: (state, action: PayloadAction<{ templateId: number; templateHtml?: string }>) => {
            state.templateId = action.payload.templateId;

            // Parse template HTML to update section order if provided
            if (action.payload.templateHtml) {
                state.templateHtml = action.payload.templateHtml;
                state.sectionOrder = extractSectionOrderFromTemplate(action.payload.templateHtml);
            }

            // Template ID is already saved to DB via the switchTemplate API call
            // before this action is dispatched. Don't mark as unsaved to avoid
            // a spurious auto-save + "Saving..." indicator.
        },
        setTemplateHtml: (state, action: PayloadAction<string>) => {
            state.templateHtml = action.payload;
            state.sectionOrder = extractSectionOrderFromTemplate(action.payload);
            state.hasUnsavedChanges = true;
            state.downloadBlocked = true;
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
    setTemplateId,
    setTemplateHtml,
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
export const selectProjects = (state: { resumeEditor: EditorState }) => state.resumeEditor.content.projects;
export const selectCertifications = (state: { resumeEditor: EditorState }) => state.resumeEditor.content.certifications;
export const selectPublications = (state: { resumeEditor: EditorState }) => state.resumeEditor.content.publications;
export const selectHiddenSections = (state: { resumeEditor: EditorState }) => state.resumeEditor.hiddenSections;
export const selectSectionOrder = (state: { resumeEditor: EditorState }) => state.resumeEditor.sectionOrder;
export const selectIsSaving = (state: { resumeEditor: EditorState }) => state.resumeEditor.isSaving;
export const selectLastSaved = (state: { resumeEditor: EditorState }) => state.resumeEditor.lastSaved;
export const selectHasUnsavedChanges = (state: { resumeEditor: EditorState }) => state.resumeEditor.hasUnsavedChanges;
export const selectDownloadBlocked = (state: { resumeEditor: EditorState }) => state.resumeEditor.downloadBlocked;
export const selectSaveError = (state: { resumeEditor: EditorState }) => state.resumeEditor.saveError;
export const selectCompleteness = (state: { resumeEditor: EditorState }) => state.resumeEditor.completenessPercent;
export const selectSelectedFont = (state: { resumeEditor: EditorState }) => state.resumeEditor.selectedFont;
export const selectPreviewContent = (state: { resumeEditor: EditorState }) => state.resumeEditor.previewContent;
export const selectIsPreviewLoading = (state: { resumeEditor: EditorState }) => state.resumeEditor.isPreviewLoading;

export default editorSlice.reducer;
