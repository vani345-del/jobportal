import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '@clerk/clerk-react';
import axios from 'axios';
import { getApiUrl } from '../../../../config/api';
import type { DashboardCareerDoc } from '../types';

interface ResumeApiItem {
    id: number;
    headline?: string;
    file_name?: string;
    is_manual?: boolean;
    resume_origin?: string;
    status?: string;
    preview_text?: string;
    is_default: boolean;
    version: number;
    ats_score?: number;
    completeness_percent?: number;
    updated_on?: string;
    updated_at?: string;
    created_at?: string;
    pdf_path?: string; // Cloudinary URL for uploaded resumes
}

interface ResumesApiResponse {
    success: boolean;
    data: ResumeApiItem[];
}

interface CoverLetterApiItem {
    id: number;
    title?: string;
    job_title?: string;
    company_name?: string;
    preview_text?: string;
    is_default?: boolean;
    updated_on?: string;
    updated_at?: string;
    created_at?: string;
}

interface CoverLettersApiResponse {
    success: boolean;
    data: CoverLetterApiItem[];
}

interface TransformResumesOptions {
    includeDefaultResumes?: boolean;
}

export function transformResumes(
    resumes: ResumeApiItem[],
    options: TransformResumesOptions = {},
): DashboardCareerDoc[] {
    const includeDefaultResumes = options.includeDefaultResumes === true;

    return resumes
        .filter((r) => includeDefaultResumes || !r.is_default)
        .map((r) => ({
            id: r.id,
            name: r.file_name || r.headline || 'Untitled Resume',
            type: 'resume' as const,
            previewText: r.preview_text,
            updatedAt: r.updated_on || r.updated_at,
            isDefault: r.is_default,
            atsScore: r.ats_score ?? r.completeness_percent,
            isUploaded: Boolean(r.is_manual),
            resumeStatus: r.status,
            resumeOrigin: r.resume_origin,
            completenessPercent: r.completeness_percent,
            pdfPath: r.pdf_path, // Include Cloudinary URL
        }));
}

export function transformCoverLetters(letters: CoverLetterApiItem[]): DashboardCareerDoc[] {
    return letters
        .filter((cl) => !cl.is_default)
        .map((cl) => ({
            id: cl.id,
            name: cl.title || cl.job_title || 'Untitled Cover Letter',
            type: 'cover-letter' as const,
            previewText: cl.preview_text,
            updatedAt: cl.updated_on || cl.updated_at,
            isDefault: cl.is_default ?? false,
        }));
}

export interface UseCareerDocsResult {
    data: DashboardCareerDoc[] | null;
    loading: boolean;
    error: string | null;
    retry: () => void;
}

interface UseCareerDocsOptions {
    includeDefaultResumes?: boolean;
}

export function useCareerDocs(options: UseCareerDocsOptions = {}): UseCareerDocsResult {
    const { getToken } = useAuth();
    const includeDefaultResumes = options.includeDefaultResumes === true;

    const [data, setData] = useState<DashboardCareerDoc[] | null>(null);
    const [loading, setLoading] = useState<boolean>(false);
    const [error, setError] = useState<string | null>(null);
    const [retryCount, setRetryCount] = useState(0);

    const fetchDocs = useCallback(async () => {
        setLoading(true);
        setError(null);

        let token: string | null = null;
        try {
            token = await getToken();
        } catch {
            // Auth unavailable — show empty state
            setData([]);
            setLoading(false);
            return;
        }

        if (!token) {
            // No token — show empty state gracefully
            setData([]);
            setLoading(false);
            return;
        }

        const headers = { Authorization: `Bearer ${token}` };

        type Result<T> = { ok: true; value: T } | { ok: false };

        const resumesResult: Result<DashboardCareerDoc[]> = await axios
            .get<ResumesApiResponse>(getApiUrl('/api/resume-builder/resumes'), { headers })
            .then((res) => {
                const body = res.data;
                if (body && body.success === false) return { ok: true as const, value: [] };
                return {
                    ok: true as const,
                    value: transformResumes(body?.data ?? [], { includeDefaultResumes }),
                };
            })
            .catch(() => ({ ok: false as const }));

        const coverLettersResult: Result<DashboardCareerDoc[]> = await axios
            .get<CoverLettersApiResponse>(getApiUrl('/api/cover-letters/user'), { headers })
            .then((res) => {
                const body = res.data;
                if (body && body.success === false) return { ok: true as const, value: [] };
                return { ok: true as const, value: transformCoverLetters(body?.data ?? []) };
            })
            .catch(() => ({ ok: false as const }));

        if (!resumesResult.ok && !coverLettersResult.ok) {
            setError('Unable to load career documents. Please try again.');
            setData(null);
            setLoading(false);
            return;
        }

        const resumes = resumesResult.ok ? resumesResult.value : [];
        const coverLetters = coverLettersResult.ok ? coverLettersResult.value : [];

        setData([...resumes, ...coverLetters]);
        setLoading(false);
    }, [getToken, includeDefaultResumes]);

    useEffect(() => {
        fetchDocs();
    }, [fetchDocs, retryCount]);

    const retry = useCallback(() => {
        setError(null);
        setLoading(true);
        setRetryCount((c) => c + 1);
    }, []);

    return { data, loading, error, retry };
}
