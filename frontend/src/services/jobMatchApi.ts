import axios from 'axios';

const rawApiUrl = import.meta.env.VITE_API_URL || 'http://localhost:3000';
const API_URL = rawApiUrl.endsWith('/api') ? rawApiUrl : `${rawApiUrl.replace(/\/$/, '')}/api`;

export interface CreateJobMatchDto {
    resumeId?: number;
    jobId?: number;
    jobTitle: string;
    jobDescription: string;
    jobDescriptionSource?: 'manual' | 'saved_job';
    companyName?: string;
}

export interface UpdateJobMatchStatusDto {
    isApplied?: boolean;
    isSaved?: boolean;
    isViewed?: boolean;
    isShared?: boolean;
}

export interface JobMatchAnalysis {
    overallMatchScore: number;
    skillMatchScore: number;
    experienceMatchScore: number;
    keywordMatchScore: number;
    matchQualityLabel: string;
    matchedSkills: string[];
    missingSkills: string[];
    optimizationAdvice: string[];
    skillInventoryAnalysis: {
        matched: string[];
        missing: string[];
        wellCovered: boolean;
    };
}

export interface JobMatchResult {
    id: number;
    userId: number;
    resumeId: number | null;
    jobId: number | null;
    jobTitle: string | null;
    companyName: string | null;
    jobDescription: string | null;
    jobDescriptionSource: 'manual' | 'saved_job';
    matchScore: number | null;
    skillMatchScore: number | null;
    experienceMatchScore: number | null;
    keywordMatchScore: number | null;
    aiAnalysis: JobMatchAnalysis | null;
    status: 'pending' | 'processing' | 'complete' | 'failed';
    isViewed: boolean;
    isSaved: boolean;
    isApplied: boolean;
    isShared: boolean;
    createdOn: string;
    updatedOn: string | null;
}

export interface SavedJob {
    id: number;
    jobTitle: string;
    companyName: string;
    city: string | null;
    state: string | null;
    workMode: string | null;
    jobMode: string | null;
    jobDescription: string | null;
    jobLink: string | null;
    savedDate: string | null;
    companyLogoUrl: string | null;
}

export interface ResumeItem {
    id: number;
    headline: string | null;
    file_name: string | null;
    is_default: boolean;
    version: number;
    createdOn?: string;
    created_on?: string;
}

const authHeader = (token: string) => ({ Authorization: `Bearer ${token}` });

export const jobMatchApi = {
    canCreateJobMatch: async (token: string) =>
        axios.get<{ 
            success: boolean; 
            allowed: boolean;
            message?: string;
            featureType?: string;
            usageStats?: any;
        }>(
            `${API_URL}/job-match/can-create`,
            { headers: authHeader(token) },
        ),

    analyze: async (dto: CreateJobMatchDto, token: string) =>
        axios.post<{ success: boolean; data: JobMatchResult }>(
            `${API_URL}/job-match/analyze`,
            dto,
            {
                headers: authHeader(token),
                timeout: 120000, // 2 minutes — AI analysis can take up to 90s
            },
        ),

    getHistory: async (token: string, limit = 20, offset = 0) =>
        axios.get<{ success: boolean; data: JobMatchResult[]; total: number }>(
            `${API_URL}/job-match/history?limit=${limit}&offset=${offset}`,
            { headers: authHeader(token) },
        ),

    getResult: async (id: number, token: string) =>
        axios.get<{ success: boolean; data: JobMatchResult }>(
            `${API_URL}/job-match/result/${id}`,
            { headers: authHeader(token) },
        ),

    updateStatus: async (id: number, dto: UpdateJobMatchStatusDto, token: string) =>
        axios.patch<{ success: boolean; data: JobMatchResult }>(
            `${API_URL}/job-match/result/${id}/status`,
            dto,
            { headers: authHeader(token) },
        ),

    getSavedJobs: async (token: string) =>
        axios.get<{ success: boolean; data: SavedJob[] }>(
            `${API_URL}/job-match/saved-jobs`,
            { headers: authHeader(token) },
        ),

    applyFromMatch: async (id: number, token: string) =>
        axios.post<{ success: boolean; data: JobMatchResult; jobLink: string | null }>(
            `${API_URL}/job-match/result/${id}/apply`,
            {},
            { headers: authHeader(token) },
        ),

    getResumes: async (token: string) =>
        axios.get<{ success: boolean; data: ResumeItem[] }>(
            `${API_URL}/job-match/resumes`,
            { headers: authHeader(token) },
        ),
};
