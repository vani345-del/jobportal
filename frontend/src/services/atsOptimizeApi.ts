import axios from 'axios';

const rawApiUrl = import.meta.env.VITE_API_URL || 'http://localhost:3000';
const API_URL = rawApiUrl.endsWith('/api')
    ? rawApiUrl
    : `${rawApiUrl.replace(/\/$/, '')}/api`;

export interface AtsOptimizeRequestDto {
    resume_id: number;
    template_id: number;
    ats_run_id?: number;
}

export interface AtsOptimizeResultData {
    optimized_resume_id: number;
    headline: string;
    template_sections: string[];
    before_score: number;
}

export interface AtsImprovement {
    section: string;
    type: 'grammar' | 'pronoun' | 'buzzword' | 'action_verb' | 'summary' | 'formatting' | 'structure';
    original: string;
    improved: string;
    reason: string;
}

export interface AtsOptimizeReviewData {
    optimized_resume_id: number;
    headline: string;
    improvements: AtsImprovement[];
    source_ats_run_id: number | null;
}

/**
 * API client for the ATS Resume Optimization workflow.
 * Completely separate from atsApi (scanning) and resumeBuilderApi (job optimizer).
 */
export const atsOptimizeApi = {
    /**
     * POST /api/ats/optimize
     * Triggers the AI optimization pipeline. Takes 30–90 seconds.
     */
    optimize: async (dto: AtsOptimizeRequestDto, token: string) => {
        return axios.post<{ success: boolean; data: AtsOptimizeResultData }>(
            `${API_URL}/ats/optimize`,
            dto,
            {
                headers: { Authorization: `Bearer ${token}` },
                timeout: 180_000, // 3 min — AI optimization with large resumes can be slow
            },
        );
    },

    /**
     * GET /api/ats/optimize/result/:optimizedResumeId
     * Fetches improvements list for the review page.
     */
    fetchResult: async (optimizedResumeId: number, token: string) => {
        return axios.get<{ success: boolean; data: AtsOptimizeReviewData }>(
            `${API_URL}/ats/optimize/result/${optimizedResumeId}`,
            {
                headers: { Authorization: `Bearer ${token}` },
                timeout: 15_000,
            },
        );
    },
};
