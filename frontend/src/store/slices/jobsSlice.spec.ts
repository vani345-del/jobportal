// Feature: job-id-routing
// Property 6: Frontend passes numeric id to API

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import * as fc from 'fast-check';
import { configureStore } from '@reduxjs/toolkit';
import axios from 'axios';
import jobsReducer, { fetchJobById } from './jobsSlice';

vi.mock('axios');
const mockedAxios = vi.mocked(axios, true);

function makeStore() {
    return configureStore({ reducer: { jobs: jobsReducer } });
}

// ── Property 6: Frontend passes numeric id to API ─────────────────────────────
// Feature: job-id-routing, Property 6: Frontend passes numeric id to API
// Validates: Requirements 4.3, 4.4
describe('Property 6: Frontend passes numeric id to API', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    it('fetchJobById dispatches GET request with exact id string path segment', async () => {
        await fc.assert(
            fc.asyncProperty(
                fc.integer({ min: 1, max: 999999 }).map(String),
                async (id) => {
                    const store = makeStore();
                    const mockJob = { id: Number(id), job_title: 'Engineer' };
                    mockedAxios.get = vi.fn().mockResolvedValue({ data: { job: mockJob } });

                    await store.dispatch(fetchJobById({ id }) as any);

                    expect(mockedAxios.get).toHaveBeenCalledTimes(1);
                    const calledUrl: string = (mockedAxios.get as any).mock.calls[0][0];
                    expect(calledUrl).toContain(id);
                    const urlSegments = calledUrl.split('/');
                    const lastSegment = urlSegments[urlSegments.length - 1];
                    expect(lastSegment).toBe(id);
                },
            ),
            { numRuns: 50 },
        );
    });

    it('fetchJobById uses id as string path segment', async () => {
        await fc.assert(
            fc.asyncProperty(
                fc.integer({ min: 1, max: 999999 }).map(String),
                async (id) => {
                    const store = makeStore();
                    mockedAxios.get = vi.fn().mockResolvedValue({ data: { job: { id: Number(id) } } });

                    await store.dispatch(fetchJobById({ id }) as any);

                    const calledUrl: string = (mockedAxios.get as any).mock.calls[0][0];
                    expect(calledUrl).not.toContain('NaN');
                    expect(calledUrl).toContain(id);
                },
            ),
            { numRuns: 50 },
        );
    });

    it('fetchJobById with arbitrary numeric string id passes it through unchanged', async () => {
        await fc.assert(
            fc.asyncProperty(
                fc.integer({ min: 1, max: 999999 }).map(String),
                async (id) => {
                    const store = makeStore();
                    mockedAxios.get = vi.fn().mockResolvedValue({ data: { job: { id: Number(id) } } });

                    await store.dispatch(fetchJobById({ id }) as any);

                    const calledUrl: string = (mockedAxios.get as any).mock.calls[0][0];
                    expect(calledUrl).toContain(id);
                },
            ),
            { numRuns: 100 },
        );
    });
});
