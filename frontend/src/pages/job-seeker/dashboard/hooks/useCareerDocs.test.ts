import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor, act } from '@testing-library/react';
import axios from 'axios';
import { transformResumes, transformCoverLetters, useCareerDocs } from './useCareerDocs';

vi.mock('axios');
const mockedAxios = vi.mocked(axios, true);

vi.mock('../../../../config/api', () => ({
    getApiUrl: (path: string) => `http://localhost:3000${path.startsWith('/') ? path : `/${path}`}`,
}));

const mockGetToken = vi.fn();
vi.mock('@clerk/clerk-react', () => ({
    useAuth: () => ({ getToken: mockGetToken }),
}));

beforeEach(() => {
    vi.clearAllMocks();
});

describe('transformResumes', () => {
    it('maps snake_case resume fields to camelCase DashboardCareerDoc', () => {
        const result = transformResumes([
            {
                id: 1,
                headline: 'My Resume',
                file_name: 'resume.pdf',
                is_default: false,
                version: 1,
                ats_score: 85,
                updated_on: '2025-01-01',
                status: 'completed',
                resume_origin: 'user_builder',
                completeness_percent: 100,
            },
        ]);
        expect(result).toEqual([
            expect.objectContaining({
                id: 1,
                name: 'resume.pdf',
                type: 'resume',
                updatedAt: '2025-01-01',
                isDefault: false,
                atsScore: 85,
                isUploaded: false,
                resumeStatus: 'completed',
                resumeOrigin: 'user_builder',
                completenessPercent: 100,
            }),
        ]);
    });

    it('falls back to file_name when headline is missing', () => {
        const result = transformResumes([{ id: 2, is_default: false, version: 1, file_name: 'doc.pdf' }]);
        expect(result[0].name).toBe('doc.pdf');
    });

    it('falls back to "Untitled Resume" when both are missing', () => {
        const result = transformResumes([{ id: 3, is_default: false, version: 1 }]);
        expect(result[0].name).toBe('Untitled Resume');
    });

    it('includes default resumes when includeDefaultResumes is enabled', () => {
        const result = transformResumes(
            [{ id: 4, is_default: true, version: 1, headline: 'Default Resume' }],
            { includeDefaultResumes: true },
        );

        expect(result).toHaveLength(1);
        expect(result[0]).toEqual(expect.objectContaining({
            id: 4,
            isDefault: true,
            name: 'Default Resume',
        }));
    });
});

describe('transformCoverLetters', () => {
    it('maps snake_case cover letter fields to camelCase DashboardCareerDoc', () => {
        const result = transformCoverLetters([
            { id: 10, title: 'My CL', is_default: false, updated_on: '2025-02-01' },
        ]);
        expect(result).toEqual([
            { id: 10, name: 'My CL', type: 'cover-letter', updatedAt: '2025-02-01', isDefault: false },
        ]);
    });

    it('falls back to "Untitled Cover Letter" when title is missing', () => {
        const result = transformCoverLetters([{ id: 11 }]);
        expect(result[0].name).toBe('Untitled Cover Letter');
    });
});

describe('useCareerDocs', () => {
    it('fetches resumes and cover letters concurrently and merges them', async () => {
        mockGetToken.mockResolvedValue('token123');
        mockedAxios.get
            .mockResolvedValueOnce({ data: { success: true, data: [{ id: 1, headline: 'Resume', is_default: false, version: 1, ats_score: 90 }] } })
            .mockResolvedValueOnce({ data: { success: true, data: [{ id: 2, title: 'CL', is_default: false }] } });

        const { result } = renderHook(() => useCareerDocs());

        await waitFor(() => expect(result.current.loading).toBe(false));

        expect(result.current.data).toHaveLength(2);
        expect(result.current.data![0].type).toBe('resume');
        expect(result.current.data![1].type).toBe('cover-letter');
        expect(result.current.error).toBeNull();
    });

    it('shows empty state when token is unavailable', async () => {
        mockGetToken.mockResolvedValue(null);

        const { result } = renderHook(() => useCareerDocs());

        await waitFor(() => expect(result.current.loading).toBe(false));

        expect(result.current.data).toEqual([]);
        expect(result.current.error).toBeNull();
    });

    it('handles partial failure — shows available docs', async () => {
        mockGetToken.mockResolvedValue('token123');
        mockedAxios.get
            .mockResolvedValueOnce({ data: { success: true, data: [{ id: 1, headline: 'Resume', is_default: false, version: 1 }] } })
            .mockRejectedValueOnce(new Error('Network Error'));

        const { result } = renderHook(() => useCareerDocs());

        await waitFor(() => expect(result.current.loading).toBe(false));

        expect(result.current.data).toHaveLength(1);
        expect(result.current.error).toBeNull();
    });

    it('shows error when both calls fail', async () => {
        mockGetToken.mockResolvedValue('token123');
        mockedAxios.get
            .mockRejectedValueOnce(new Error('Fail 1'))
            .mockRejectedValueOnce(new Error('Fail 2'));

        const { result } = renderHook(() => useCareerDocs());

        await waitFor(() => expect(result.current.loading).toBe(false));

        expect(result.current.data).toBeNull();
        expect(result.current.error).toBe('Unable to load career documents. Please try again.');
    });

    it('retry re-fetches data', async () => {
        mockGetToken.mockResolvedValue('token123');
        mockedAxios.get
            .mockRejectedValueOnce(new Error('Fail'))
            .mockRejectedValueOnce(new Error('Fail'));

        const { result } = renderHook(() => useCareerDocs());

        await waitFor(() => expect(result.current.loading).toBe(false));
        expect(result.current.error).toBeTruthy();

        // Setup success for retry
        mockedAxios.get
            .mockResolvedValueOnce({ data: { success: true, data: [{ id: 1, headline: 'R', is_default: false, version: 1 }] } })
            .mockResolvedValueOnce({ data: { success: true, data: [] } });

        act(() => { result.current.retry(); });

        await waitFor(() => expect(result.current.loading).toBe(false));

        expect(result.current.error).toBeNull();
        expect(result.current.data).toHaveLength(1);
    });
});
