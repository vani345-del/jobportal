import axios from 'axios';

const rawApiUrl = import.meta.env.VITE_API_URL || 'http://localhost:3000';
const API_URL = rawApiUrl.endsWith('/api') ? rawApiUrl : `${rawApiUrl.replace(/\/$/, '')}/api`;

export interface AtsAnalyzeDto {
    resume_id: number;
}

export interface AtsHistoryItem {
    run_id: number;
    resume_id: number | null;
    score: number;
    issues_count: number;
    analyzed_on: string;
    snapshot_version?: number | null;
}

export interface AtsSummaryItem {
    resume_id: number;
    resume_name: string;
    score: number;
    analyzed_on: string;
    file_name?: string;
}

export interface AtsIssue {
    label: string;
    explanation: string;
    suggestion: string;
    severity: 'low' | 'medium' | 'high';
}

export interface AtsReport {
    overall_score: number;
    issues_count: number;
    summary: string;
    category_scores: {
        resume_structure: number;
        formatting_compatibility: number;
        content_quality: number;
        grammar_spelling: number;
        work_experience: number;
        achievements_metrics: number;
        skills_section: number;
        readability: number;
        action_verbs: number;
        buzzwords: number;
    };
    must_have_sections: {
        contact_details: boolean;
        professional_summary: boolean;
        education: boolean;
        skills: boolean;
        work_experience: boolean;
    };
    grammar_readability: {
        spelling_issues: AtsIssue[];
        grammar_issues: AtsIssue[];
        passive_voice: AtsIssue[];
        bullet_point_issues: AtsIssue[];
        readability_issues: AtsIssue[];
    };
    recruiter_check: {
        phone_present: boolean;
        email_present: boolean;
        linkedin_present: boolean;
        address_present: boolean;
        headline_present: boolean;
        notes: string[];
    };
    important_content: {
        headline_feedback: string;
        summary_feedback: string;
        experience_feedback: string;
    };
    buzzwords: {
        detected: string[];
        explanation: string;
    };
    personal_pronouns: {
        detected: string[];
        explanation: string;
    };
    best_practices: {
        experience_order_ok: boolean;
        keyword_balance: string;
        ats_readability: string;
    };
}

export const atsApi = {
    analyze: async (dto: AtsAnalyzeDto, token: string) => {
        return await axios.post<{
            success: boolean;
            data: {
                resume_id: number;
                run_id: number;
                resume_name: string;
                score: number;
                issues_count: number;
                analyzed_on: string;
                report: AtsReport;
            };
        }>(
            `${API_URL}/ats/analyze`,
            dto,
            {
                headers: { Authorization: `Bearer ${token}` },
                timeout: 120000, // 2 minutes — AI analysis can take up to 90s
            },
        );
    },

    fetchSummaries: async (token: string) => {
        return await axios.get<{ success: boolean; data: AtsSummaryItem[] }>(
            `${API_URL}/ats/reports`,
            {
                headers: { Authorization: `Bearer ${token}` },
                timeout: 45000, // 45 seconds — simple DB read but server may have cold-start latency
            },
        );
    },

    fetchReport: async (resumeId: number, token: string) => {
        return await axios.get<{
            success: boolean;
            data: {
                resume_id: number;
                run_id?: number;
                resume_name: string;
                score: number;
                issues_count: number;
                analyzed_on: string;
                report: AtsReport;
            };
        }>(
            `${API_URL}/ats/reports/${resumeId}`,
            {
                headers: { Authorization: `Bearer ${token}` },
                timeout: 45000, // 45 seconds
            },
        );
    },

    fetchReportRun: async (resumeId: number, runId: number, token: string) => {
        return await axios.get<{
            success: boolean;
            data: {
                resume_id: number;
                run_id: number;
                resume_name: string;
                score: number;
                issues_count: number;
                analyzed_on: string;
                report: AtsReport;
            };
        }>(
            `${API_URL}/ats/reports/${resumeId}/run/${runId}`,
            {
                headers: { Authorization: `Bearer ${token}` },
                timeout: 45000,
            },
        );
    },

    fetchHistory: async (resumeId: number, token: string) => {
        return await axios.get<{ success: boolean; data: AtsHistoryItem[] }>(
            `${API_URL}/ats/reports/${resumeId}/history`,
            {
                headers: { Authorization: `Bearer ${token}` },
                timeout: 45000,
            },
        );
    },
};
