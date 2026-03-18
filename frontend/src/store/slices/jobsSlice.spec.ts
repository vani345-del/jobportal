// Feature: uuid-public-ids-company-filters
// Property 6: Frontend passes publicId to API

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import * as fc from 'fast-check';
import { configureStore } from '@reduxjs/toolkit';
import axios from 'axios';
import jobsReducer, { fetchJobById, fetchJobsByCompany } from './jobsSlice';

vi.mock('axios');
const mockedAxios = vi.mocked(axios, true);

// UUID v4 regex
const UUID_V4_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function makeStore() {
    return configureStore({ reducer: { jobs: jobsReducer } });
}

// ── Property 6: Frontend passes publicId to API ───────────────────────────────
// Feature: uuid-public-ids-company-filters, Property 6: Frontend passes publicId to API
// Validates: Requirements 4.3, 4.4
describe('Property 6: Frontend passes publicId to API', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    it('fetchJobById dispatches GET request with exact publicId string (no parseInt)', async () => {
        await fc.assert(
            fc.asyncProperty(
                fc.uuid().filter(u => UUID_V4_REGEX.test(u)),
                async (publicId) => {
                    const store = makeStore();
                    const mockJob = { id: 1, publicId, job_title: 'Engineer' };
                    mockedAxios.get = vi.fn().mockResolvedValue({ data: { job: mockJob } });

                    await store.dispatch(fetchJobById(publicId) as any);

                    expect(mockedAxios.get).toHaveBeenCalledTimes(1);
                    const calledUrl: string = (mockedAxios.get as any).mock.calls[0][0];
                    // URL must contain the exact publicId string
                    expect(calledUrl).toContain(publicId);
                    // URL must NOT contain parseInt result (which would be NaN for UUID)
                    // The key check: the path segment is the UUID, not a number
                    const urlSegments = calledUrl.split('/');
                    const lastSegment = urlSegments[urlSegments.length - 1];
                    expect(lastSegment).toBe(publicId);
                },
            ),
            { numRuns: 50 },
        );
    });

    it('fetchJobById uses publicId as string path segment without numeric conversion', async () => {
        await fc.assert(
            fc.asyncProperty(
                fc.uuid().filter(u => UUID_V4_REGEX.test(u)),
                async (publicId) => {
                    const store = makeStore();
                    mockedAxios.get = vi.fn().mockResolvedValue({ data: { job: { id: 1, publicId } } });

                    await store.dispatch(fetchJobById(publicId) as any);

                    const calledUrl: string = (mockedAxios.get as any).mock.calls[0][0];
                    // The URL segment must be the UUID string, not NaN or a number
                    expect(calledUrl).not.toContain('NaN');
                    expect(calledUrl).not.toMatch(/\/\d+$/);
                    expect(calledUrl).toContain(publicId);
                },
            ),
            { numRuns: 50 },
        );
    });

    it('fetchJobById with arbitrary string publicId passes it through unchanged', async () => {
        await fc.assert(
            fc.asyncProperty(
                fc.string({ minLength: 1, maxLength: 50 }).filter(s => !s.includes('/')),
                async (publicId) => {
                    const store = makeStore();
                    mockedAxios.get = vi.fn().mockResolvedValue({ data: { job: { id: 1, publicId } } });

                    await store.dispatch(fetchJobById(publicId) as any);

                    const calledUrl: string = (mockedAxios.get as any).mock.calls[0][0];
                    expect(calledUrl).toContain(publicId);
                },
            ),
            { numRuns: 100 },
        );
    });
});
