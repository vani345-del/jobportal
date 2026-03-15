import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import axios from 'axios';
import { transformJobs } from './useRecentJobs';

vi.mock('axios');
const mockedAxios = vi.mocked(axios, true);

vi.mock('../../../../config/api', () => ({
    getApiUrl: (path: string) => `http://localhost:3000${path.startsWith('/') ? path : `/${path}`}`,
}));

describe('transformJobs', () => {
    it('maps snake_case API fields to camelCase DashboardJob', () => {
        const apiResponse = {
            success: true,
            count: 1,
            jobs: [
                {
                    id: 42,
                    job_title: 'Frontend Developer',
                    company_name: 'Acme Corp',
                    company_logo_url: 'https://example.com/logo.png',
                    city: 'Richmond',
                    state: 'VIC',
                    job_mode: 'Full-Time',
                    work_mode: 'Remote',
                    experience_required: '3+ years',
                    salary_min: 80000,
                    salary_max: 120000,
                    applicant_count: 15,
                    rating: 4.5,
                },
            ],
        };

        const result = transformJobs(apiResponse);

        expect(result).toEqual([
            {
                id: 42,
                title: 'Frontend Developer',
                company: 'Acme Corp',
                companyLogo: 'https://example.com/logo.png',
                location: 'Richmond, VIC',
                employmentType: 'Full-Time',
                workMode: 'Remote',
                experienceRequired: '3+ years',
                salaryMin: 80000,
                salaryMax: 120000,
                applicantCount: 15,
                rating: 4.5,
            },
        ]);
    });

    it('builds location from city only when state is missing', () => {
        const result = transformJobs({
            success: true,
            count: 1,
            jobs: [{ id: 1, job_title: 'Dev', company_name: 'Co', city: 'Melbourne' }],
        });
        expect(result[0].location).toBe('Melbourne');
    });

    it('builds location from state only when city is missing', () => {
        const result = transformJobs({
            success: true,
            count: 1,
            jobs: [{ id: 1, job_title: 'Dev', company_name: 'Co', state: 'NSW' }],
        });
        expect(result[0].location).toBe('NSW');
    });

    it('returns undefined location when both city and state are missing', () => {
        const result = transformJobs({
            success: true,
            count: 1,
            jobs: [{ id: 1, job_title: 'Dev', company_name: 'Co' }],
        });
        expect(result[0].location).toBeUndefined();
    });

    it('handles empty jobs array', () => {
        const result = transformJobs({ success: true, count: 0, jobs: [] });
        expect(result).toEqual([]);
    });

    it('handles missing jobs property gracefully', () => {
        const result = transformJobs({ success: true, count: 0 } as any);
        expect(result).toEqual([]);
    });

    it('preserves optional fields as undefined when not present in API response', () => {
        const result = transformJobs({
            success: true,
            count: 1,
            jobs: [{ id: 1, job_title: 'Dev', company_name: 'Co' }],
        });
        expect(result[0].companyLogo).toBeUndefined();
        expect(result[0].employmentType).toBeUndefined();
        expect(result[0].workMode).toBeUndefined();
        expect(result[0].salaryMin).toBeUndefined();
        expect(result[0].salaryMax).toBeUndefined();
        expect(result[0].applicantCount).toBeUndefined();
        expect(result[0].rating).toBeUndefined();
    });
});

describe('useRecentJobs', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it('calls /api/jobs/recent with limit=6 and transforms response', async () => {
        mockedAxios.get.mockResolvedValueOnce({
            data: {
                success: true,
                count: 1,
                jobs: [
                    {
                        id: 1,
                        job_title: 'Engineer',
                        company_name: 'Tech Inc',
                        city: 'Sydney',
                        state: 'NSW',
                    },
                ],
            },
        });

        // Dynamic import to avoid hoisting issues with mocks
        const { useRecentJobs } = await import('./useRecentJobs');
        const { result } = renderHook(() => useRecentJobs());

        await waitFor(() => expect(result.current.loading).toBe(false));

        expect(mockedAxios.get).toHaveBeenCalledWith(
            'http://localhost:3000/api/jobs/recent',
            expect.objectContaining({ params: { limit: 6 } })
        );
        expect(result.current.data).toEqual([
            {
                id: 1,
                title: 'Engineer',
                company: 'Tech Inc',
                companyLogo: undefined,
                location: 'Sydney, NSW',
                employmentType: undefined,
                workMode: undefined,
                experienceRequired: undefined,
                salaryMin: undefined,
                salaryMax: undefined,
                applicantCount: undefined,
                rating: undefined,
            },
        ]);
        expect(result.current.error).toBeNull();
    });
});
