import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, waitFor, act } from '@testing-library/react';
import axios from 'axios';
import { useDashboardApi } from './useDashboardApi';

vi.mock('axios');
const mockedAxios = vi.mocked(axios, true);

vi.mock('../../../../config/api', () => ({
    getApiUrl: (path: string) => `http://localhost:3000${path.startsWith('/') ? path : `/${path}`}`,
}));

describe('useDashboardApi', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    it('fetches data on mount and sets data state', async () => {
        mockedAxios.get.mockResolvedValueOnce({
            data: { success: true, jobs: [{ id: 1 }] },
        });

        const { result } = renderHook(() =>
            useDashboardApi({ url: '/api/jobs/recent' })
        );

        expect(result.current.loading).toBe(true);

        await waitFor(() => expect(result.current.loading).toBe(false));

        expect(result.current.data).toEqual({ success: true, jobs: [{ id: 1 }] });
        expect(result.current.error).toBeNull();
    });

    it('applies transform function to response data', async () => {
        mockedAxios.get.mockResolvedValueOnce({
            data: { success: true, jobs: [{ id: 1, job_title: 'Dev' }] },
        });

        const transform = (body: any) =>
            body.jobs.map((j: any) => ({ id: j.id, title: j.job_title }));

        const { result } = renderHook(() =>
            useDashboardApi({
                url: '/api/jobs/recent',
                transform,
            })
        );

        await waitFor(() => expect(result.current.loading).toBe(false));

        expect(result.current.data).toEqual([{ id: 1, title: 'Dev' }]);
    });

    it('sets error when success is false in response body', async () => {
        mockedAxios.get.mockResolvedValueOnce({
            data: { success: false, message: 'Something went wrong' },
        });

        const { result } = renderHook(() =>
            useDashboardApi({ url: '/api/jobs/recent' })
        );

        await waitFor(() => expect(result.current.loading).toBe(false));

        expect(result.current.error).toBe('Request failed. Please try again.');
        expect(result.current.data).toBeNull();
    });

    it('sets error on network failure', async () => {
        mockedAxios.get.mockRejectedValueOnce(new Error('Network Error'));

        const { result } = renderHook(() =>
            useDashboardApi({ url: '/api/jobs/recent' })
        );

        await waitFor(() => expect(result.current.loading).toBe(false));

        expect(result.current.error).toBe('Network Error');
        expect(result.current.data).toBeNull();
    });

    it('does not fetch when enabled is false', async () => {
        const { result } = renderHook(() =>
            useDashboardApi({ url: '/api/jobs/recent', enabled: false })
        );

        // Should not be loading and no call made
        expect(result.current.loading).toBe(false);
        expect(result.current.data).toBeNull();
        expect(mockedAxios.get).not.toHaveBeenCalled();
    });

    it('retry resets error and re-fetches', async () => {
        mockedAxios.get.mockRejectedValueOnce(new Error('Fail'));

        const { result } = renderHook(() =>
            useDashboardApi({ url: '/api/jobs/recent' })
        );

        await waitFor(() => expect(result.current.loading).toBe(false));
        expect(result.current.error).toBe('Fail');

        // Now mock a successful response for retry
        mockedAxios.get.mockResolvedValueOnce({
            data: { success: true, items: [] },
        });

        act(() => {
            result.current.retry();
        });

        await waitFor(() => expect(result.current.loading).toBe(false));

        expect(result.current.error).toBeNull();
        expect(result.current.data).toEqual({ success: true, items: [] });
        expect(mockedAxios.get).toHaveBeenCalledTimes(2);
    });

    it('passes params and headers to axios', async () => {
        mockedAxios.get.mockResolvedValueOnce({ data: { success: true } });

        renderHook(() =>
            useDashboardApi({
                url: '/api/jobs/recent',
                params: { limit: 6 },
                headers: { Authorization: 'Bearer token123' },
            })
        );

        await waitFor(() =>
            expect(mockedAxios.get).toHaveBeenCalledWith(
                'http://localhost:3000/api/jobs/recent',
                {
                    params: { limit: 6 },
                    headers: { Authorization: 'Bearer token123' },
                }
            )
        );
    });

    it('uses server error message from response data when available', async () => {
        mockedAxios.get.mockRejectedValueOnce({
            response: { data: { message: 'Server error detail' } },
        });

        const { result } = renderHook(() =>
            useDashboardApi({ url: '/api/jobs/recent' })
        );

        await waitFor(() => expect(result.current.loading).toBe(false));

        expect(result.current.error).toBe('Server error detail');
    });
});
