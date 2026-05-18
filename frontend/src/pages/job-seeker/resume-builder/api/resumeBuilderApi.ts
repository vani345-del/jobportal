import axios from 'axios';

const rawApiUrl = import.meta.env.VITE_API_URL || 'http://localhost:3000';
const API_URL = rawApiUrl.endsWith('/api') ? rawApiUrl : `${rawApiUrl.replace(/\/$/, '')}/api`;

export const RESUME_AUTH_EXPIRED_EVENT = 'resume-builder:auth-expired';

export const resumeApi = axios.create();
let recent401Timestamps: number[] = [];

resumeApi.interceptors.response.use(
    (response) => response,
    (error) => {
        if (axios.isAxiosError(error) && error.response?.status === 401) {
            const now = Date.now();
            recent401Timestamps = recent401Timestamps.filter((ts) => now - ts < 30000);
            recent401Timestamps.push(now);

            // Emit only after repeated 401s to avoid redirecting on one-off failures.
            if (recent401Timestamps.length >= 2 && typeof window !== 'undefined') {
                window.dispatchEvent(
                    new CustomEvent(RESUME_AUTH_EXPIRED_EVENT, {
                        detail: { count: recent401Timestamps.length },
                    })
                );
                recent401Timestamps = [];
            }
        }
        return Promise.reject(error);
    }
);

export interface CreateResumeDto {
    template_id: number;
    headline?: string;
}

export interface UpdateResumeDto {
    headline?: string;
    about?: string;
    file_name?: string;
    font_name?: string;
    personal_info?: {
        first_name?: string;
        last_name?: string;
        headline?: string;
        phone?: string;
        email?: string;
        linkedin?: string;
        github?: string;
        website?: string;
        address?: string;
    };
    experiences?: Array<{
        id?: number;
        company?: string;
        role?: string;
        start_date?: string;
        end_date?: string;
        is_current?: boolean;
        description?: string;
    }>;
    educations?: Array<{
        id?: number;
        institution?: string;
        degree?: string;
        field_of_study?: string;
        start_date?: string;
        end_date?: string;
        gpa?: string;
        location?: string;
        description?: string;
    }>;
    skills?: Array<{
        name: string;
        category?: string;
        rating?: number;
    }>;
    projects?: Array<{
        id?: number;

        name?: string;
        description?: string;
        url?: string;
        start_date?: string;
        end_date?: string;
    }>;
    certifications?: Array<{
        id?: number;
        name?: string;
        issuer?: string;
        issue_date?: string;
        expiry_date?: string;
        credential_id?: string;
        credential_url?: string;
        description?: string;
    }>;
    publications?: Array<{
        id?: number;
        title?: string;
        publisher?: string;
        publication_date?: string;
        url?: string;
        description?: string;
    }>;
    template_id?: number;
    section_order?: string[];
    skills_category_order?: Array<string | { cat: string; skills: string[] }>;
}


export interface SwitchTemplateDto {
    template_id: number;
}

export interface ResumeTemplate {
    id: number;

    html_code: string;
    template_name: string;
    description: string;
    template_type: string;
    template_job_level: string;
    custom_tag: string;
}

export interface Resume {
    id: number;
    user_id: number;
    template_id?: number;
    job_id?: number | null;
    headline: string;
    about: string;
    preview_text?: string;
    completeness_percent: number;
    is_default: boolean;
    is_manual: boolean;
    is_version?: boolean;
    version: number;
    pdf_path: string;
    file_name: string;
    parsed_text: string;
    status?: string;
    ats_score?: number | null;
    ats_report?: string | null;
    ats_last_scanned_on?: string | null;
    // Personal info columns stored directly on the resume
    first_name?: string | null;
    last_name?: string | null;
    mobile_no?: string | null;
    email?: string | null;
    linkedin_url?: string | null;
    github_url?: string | null;
    website_url?: string | null;
    city?: string | null;
    experiences: any[];
    educations: any[];
    projects: any[];
    certifications: any[];
    publications: any[];
    profile_skills: any[];
    created_at: string;
    updated_at: string;
        resume_origin?: 'system_placeholder' | 'user_builder' | 'user_upload' | 'ai_generated';
    section_order?: string | null;
        skills_category_order?: string | null;
    user?: {
        first_name?: string;
        last_name?: string;
        email?: string;
        phone?: string;
        linkedin?: string;
        github?: string;
        website?: string;
        address?: string;
    };
    template?: {
        id: number;
        html_code: string;
        template_name: string;
    };
}

export type ResumeStatus = 'draft' | 'downloaded' | 'completed';

export interface OptimizeResumeDto {
    resume_id: number;
    template_id: number;
    job_title: string;
    job_description: string;
    job_id?: number;
    job_match_result_id?: number;
}

export interface ExistingOptimizationResponse {
    exists: boolean;
    resume: {
        id: number;
        headline: string;
        status: string;
        updated_at: string;
    } | null;
}

export interface OptimizedResumeResponse extends Resume {
    reused_existing?: boolean;
    template_sections?: string[];
}

export interface DefaultResumeTemplateResponse {
    default_resume_template_id: number | null;
}

export interface ResumeListItem {
    id: number;
    headline: string;
    created_on: string;
    updated_on: string;
    completeness_percent: number;
    template_name: string;
    file_name?: string;
    is_default?: boolean;
    is_manual?: boolean;
    resume_origin?: 'system_placeholder' | 'user_builder' | 'user_upload' | 'ai_generated';
    file_size?: number;
}

// Version control types
export interface CreateVersionApiDto {
    version_name: string;
    version_description?: string;
}

export interface UpdateVersionApiDto {
    version_name: string;
    version_description?: string;
}

export interface VersionListItem {
    id: number;
    version_name: string;
    version_description: string | null;
    created_on: string;
    parent_resume_headline: string;
}

export const resumeBuilderApi = {
    // Templates
    fetchTemplates: async (token?: string) => {
        const headers: Record<string, string> = {};
        if (token) {
            headers.Authorization = `Bearer ${token}`;
        }
        return await resumeApi.get<{ success: boolean; data: ResumeTemplate[] }>(
            `${API_URL}/resume-builder/templates`,
            token ? { headers } : {}
        );
    },

    fetchTemplateById: async (id: number, token: string) => {
        return await resumeApi.get<{ success: boolean; data: ResumeTemplate }>(
            `${API_URL}/resume-builder/templates/${id}`,
            {
                headers: { Authorization: `Bearer ${token}` }
            }
        );
    },

    fetchDefaultTemplate: async (token: string) => {
        return await resumeApi.get<{ success: boolean; data: DefaultResumeTemplateResponse }>(
            `${API_URL}/resume-builder/templates/default`,
            {
                headers: { Authorization: `Bearer ${token}` },
            }
        );
    },

    setDefaultTemplate: async (templateId: number | null, token: string) => {
        return await resumeApi.put<{ success: boolean; data: DefaultResumeTemplateResponse; message: string }>(
            `${API_URL}/resume-builder/templates/default`,
            templateId ? { template_id: templateId } : {},
            {
                headers: { Authorization: `Bearer ${token}` },
            }
        );
    },

    // Resumes CRUD
    createResume: async (dto: CreateResumeDto, token: string) => {
        return await resumeApi.post<{ success: boolean; data: Resume; message: string }>(
            `${API_URL}/resume-builder/resumes`,
            dto,
            {
                headers: { Authorization: `Bearer ${token}` }
            }
        );
    },

    fetchUserResumes: async (token: string) => {
        return await resumeApi.get<{ success: boolean; data: Resume[] }>(
            `${API_URL}/resume-builder/resumes`,
            {
                headers: { Authorization: `Bearer ${token}` }
            }
        );
    },

    fetchResume: async (id: number, token: string) => {
        return await resumeApi.get<{ success: boolean; data: Resume }>(
            `${API_URL}/resume-builder/resumes/${id}`,
            {
                headers: { Authorization: `Bearer ${token}` }
            }
        );
    },

    updateResume: async (id: number, dto: UpdateResumeDto, token: string) => {
        return await resumeApi.put<{ success: boolean; data: Resume; message: string }>(
            `${API_URL}/resume-builder/resumes/${id}`,
            dto,
            {
                headers: { Authorization: `Bearer ${token}` }
            }
        );
    },

    updateResumeStatus: async (id: number, status: ResumeStatus, token: string) => {
        return await resumeApi.put<{ success: boolean; data: { id: number; status: ResumeStatus }; message: string }>(
            `${API_URL}/resume-builder/resumes/${id}/status`,
            { status },
            {
                headers: { Authorization: `Bearer ${token}` },
            }
        );
    },

    deleteResume: async (id: number, token: string) => {
        return await resumeApi.delete<{ success: boolean; message: string }>(
            `${API_URL}/resume-builder/resumes/${id}`,
            {
                headers: { Authorization: `Bearer ${token}` }
            }
        );
    },

    setDefaultResume: async (id: number, token: string) => {
        return await resumeApi.put<{ success: boolean; data: any; message: string }>(
            `${API_URL}/resume-builder/resumes/${id}/set-default`,
            {},
            {
                headers: { Authorization: `Bearer ${token}` }
            }
        );
    },

    // Template switching
    switchTemplate: async (id: number, dto: SwitchTemplateDto, token: string) => {
        return await resumeApi.put<{ success: boolean; data: Resume; message: string }>(
            `${API_URL}/resume-builder/resumes/${id}/template`,
            dto,
            {
                headers: { Authorization: `Bearer ${token}` }
            }
        );
    },

    // Finish and download
    finishResume: async (id: number, token: string) => {
        return await resumeApi.post<{ success: boolean; data: Resume; message: string }>(
            `${API_URL}/resume-builder/resumes/${id}/finish`,
            {},
            {
                headers: { Authorization: `Bearer ${token}` }
            }
        );
    },

    downloadPDF: async (id: number, token: string, font?: string, sectionOrder?: string[], hiddenSections?: string[]) => {
        return await resumeApi.post(
            `${API_URL}/resume-builder/resumes/${id}/download/pdf`,
            { font, sectionOrder, hiddenSections },
            {
                responseType: 'blob',
                headers: { Authorization: `Bearer ${token}` },
            }
        );
    },

    downloadManualFile: async (id: number, token: string) => {
        return await resumeApi.get(
            `${API_URL}/resume-builder/resumes/${id}/download/file`,
            {
                responseType: 'blob',
                headers: { Authorization: `Bearer ${token}` },
            }
        );
    },

    downloadDOCX: async (id: number, token: string, font?: string, sectionOrder?: string[], hiddenSections?: string[]) => {
        return await resumeApi.post(
            `${API_URL}/resume-builder/resumes/${id}/download/docx`,
            { font, sectionOrder, hiddenSections },
            {
                responseType: 'blob',
                headers: { Authorization: `Bearer ${token}` },
            }
        );
    },

    // Job Optimizer endpoints
    optimizeResume: async (dto: OptimizeResumeDto, token: string) => {
        return await resumeApi.post<{ success: boolean; data: OptimizedResumeResponse; message: string }>(
            `${API_URL}/resume-builder/optimize`,
            dto,
            {
                headers: { Authorization: `Bearer ${token}` },
                timeout: 180000, // 3 minutes — AI resume optimization can take up to 90s + retries
            }
        );
    },

    fetchExistingOptimizationByJob: async (jobId: number, token: string) => {
        return await resumeApi.get<{ success: boolean; data: ExistingOptimizationResponse }>(
            `${API_URL}/resume-builder/optimize/existing/${jobId}`,
            {
                headers: { Authorization: `Bearer ${token}` },
            }
        );
    },

    fetchUserResumesForSelection: async (token: string) => {
        return await resumeApi.get<{ success: boolean; data: ResumeListItem[] }>(
            `${API_URL}/resume-builder/resumes/list`,
            {
                headers: { Authorization: `Bearer ${token}` }
            }
        );
    },

    /**
     * Upload a resume file for the job optimizer flow.
     * Reuses the cover-letters upload endpoint which parses PDF/DOCX
     * and creates a Resume record with parsed_text.
     */
    uploadResumeForOptimizer: async (file: File, token: string) => {
        const formData = new FormData();
        formData.append('file', file);
        return await resumeApi.post<{ success: boolean; data: any; message: string }>(
            `${API_URL}/cover-letters/resumes/upload`,
            formData,
            {
                headers: {
                    Authorization: `Bearer ${token}`,
                },
            }
        );
    },

    // Version control
    createVersion: async (resumeId: number, dto: CreateVersionApiDto, token: string) => {
        return await resumeApi.post<{ success: boolean; data: { id: number; version_name: string; created_on: string } }>(
            `${API_URL}/resume-builder/resumes/${resumeId}/versions`,
            dto,
            { headers: { Authorization: `Bearer ${token}` } }
        );
    },

    fetchVersions: async (resumeId: number, token: string) => {
        return await resumeApi.get<{ success: boolean; data: VersionListItem[] }>(
            `${API_URL}/resume-builder/resumes/${resumeId}/versions`,
            { headers: { Authorization: `Bearer ${token}` } }
        );
    },

    fetchVersionById: async (resumeId: number, versionId: number, token: string) => {
        return await resumeApi.get<{ success: boolean; data: any }>(
            `${API_URL}/resume-builder/resumes/${resumeId}/versions/${versionId}`,
            { headers: { Authorization: `Bearer ${token}` } }
        );
    },

    updateVersion: async (resumeId: number, versionId: number, dto: UpdateVersionApiDto, token: string) => {
        return await resumeApi.put<{ success: boolean; data: { id: number; version_name: string; version_description: string | null } }>(
            `${API_URL}/resume-builder/resumes/${resumeId}/versions/${versionId}`,
            dto,
            { headers: { Authorization: `Bearer ${token}` } }
        );
    },

    deleteVersion: async (resumeId: number, versionId: number, token: string) => {
        return await resumeApi.delete<{ success: boolean; message: string }>(
            `${API_URL}/resume-builder/resumes/${resumeId}/versions/${versionId}`,
            { headers: { Authorization: `Bearer ${token}` } }
        );
    },

    // Subscription check
    canCreateResume: async (token: string) => {
        return await resumeApi.get<{ 
            success: boolean;
            allowed: boolean;
            message: string;
            featureType?: 'resume' | 'cover_letter' | 'ats' | 'match' | 'apply';
            usageStats?: {
                resumes: { current: number; max: number };
                coverLetters: { current: number; max: number };
                atsRuns: { current: number; max: number };
                jobMatches: { current: number; max: number };
                jobApplies: { current: number; max: number };
                planName: string;
                planDurationDays: number;
                startDate: string;
                endDate: string;
            };
            // Legacy format for backward compatibility
            data?: {
                canCreate: boolean;
                message: string | null;
                usage: {
                    current: number;
                    max: number;
                    planName: string;
                    planDurationDays: number;
                    endDate: string;
                } | null;
            }
        }>(
            `${API_URL}/resume-builder/can-create-resume`,
            { headers: { Authorization: `Bearer ${token}` } }
        );
    },
};
