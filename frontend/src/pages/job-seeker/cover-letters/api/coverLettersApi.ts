import axios from 'axios';

const rawApiUrl = import.meta.env.VITE_API_URL || 'http://localhost:3000';
const API_URL = rawApiUrl.endsWith('/api') ? rawApiUrl : `${rawApiUrl.replace(/\/$/, '')}/api`;

export interface GenerateCoverLetterDto {
    template_id: number;
    resume_id: number;
    job_title: string;
    company_name: string;
    job_description: string;
    job_id?: number;
}

export interface ExistingCoverLetterByJobResponse {
    exists: boolean;
    cover_letter: {
        id: number;
        title: string;
        company_name: string;
        status: string;
        updated_at: string;
    } | null;
}

export interface UpdateCoverLetterDto {
    generated_content: Record<string, string>;
}

export interface SwitchTemplateDto {
    template_id: number;
}

export interface DefaultCoverTemplateResponse {
    default_clt_id: number | null;
}

export interface CanCreateCoverLetterResponse {
    success: boolean;
    allowed: boolean;
    message: string;
    featureType?: 'resume' | 'cover_letter' | 'ats' | 'match' | 'apply';
    usageStats?: {
        resume: { used: number; limit: number };
        cover_letter: { used: number; limit: number };
        startDate: string;
    };
}

export const coverLettersApi = {
    // Templates
    fetchTemplates: async () => {
        return await axios.get(`${API_URL}/cover-letters/templates`);
    },

    fetchDefaultTemplate: async (token: string) => {
        return await axios.get<{ success: boolean; data: DefaultCoverTemplateResponse }>(
            `${API_URL}/cover-letters/templates/default`,
            {
                headers: { Authorization: `Bearer ${token}` },
            }
        );
    },

    setDefaultTemplate: async (templateId: number | null, token: string) => {
        return await axios.put<{ success: boolean; data: DefaultCoverTemplateResponse; message: string }>(
            `${API_URL}/cover-letters/templates/default`,
            templateId ? { template_id: templateId } : {},
            {
                headers: { Authorization: `Bearer ${token}` },
            }
        );
    },

    // Resumes
    fetchResumes: async () => {
        return await axios.get(`${API_URL}/cover-letters/resumes`);
    },

    uploadResume: async (file: File) => {
        const formData = new FormData();
        formData.append('file', file);
        return await axios.post(`${API_URL}/cover-letters/resumes/upload`, formData, {
            headers: {
                'Content-Type': 'multipart/form-data',
            },
        });
    },

    // Cover Letters
    canCreateCoverLetter: async (token: string) => {
        return await axios.get<CanCreateCoverLetterResponse>(
            `${API_URL}/cover-letters/can-create`,
            {
                headers: { Authorization: `Bearer ${token}` },
            }
        );
    },

    generateCoverLetter: async (dto: GenerateCoverLetterDto) => {
        return await axios.post(`${API_URL}/cover-letters/generate`, dto, {
            timeout: 35000, // 35-second timeout
        });
    },

    fetchUserCoverLetters: async () => {
        return await axios.get(`${API_URL}/cover-letters/user`);
    },

    fetchExistingByJob: async (jobId: number, token: string) => {
        return await axios.get<{ success: boolean; data: ExistingCoverLetterByJobResponse }>(
            `${API_URL}/cover-letters/existing/job/${jobId}`,
            {
                headers: { Authorization: `Bearer ${token}` },
            }
        );
    },

    fetchCoverLetterById: async (id: number) => {
        return await axios.get(`${API_URL}/cover-letters/${id}`);
    },

    updateCoverLetter: async (id: number, dto: UpdateCoverLetterDto) => {
        return await axios.put(`${API_URL}/cover-letters/${id}`, dto);
    },

    switchTemplate: async (id: number, dto: SwitchTemplateDto) => {
        return await axios.put(`${API_URL}/cover-letters/${id}/template`, dto);
    },

    deleteCoverLetter: async (id: number) => {
        return await axios.delete(`${API_URL}/cover-letters/${id}`);
    },

    // Downloads
    downloadPDF: async (id: number, token: string) => {
        return await axios.post(
            `${API_URL}/cover-letters/${id}/download/pdf`,
            {},
            {
                responseType: 'blob',
                headers: { Authorization: `Bearer ${token}` },
            }
        );
    },

    downloadDOCX: async (id: number, token: string) => {
        return await axios.post(
            `${API_URL}/cover-letters/${id}/download/docx`,
            {},
            {
                responseType: 'blob',
                headers: { Authorization: `Bearer ${token}` },
            }
        );
    },
};
