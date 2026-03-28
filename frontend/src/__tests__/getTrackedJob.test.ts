import { describe, it, expect } from 'vitest';
import { getTrackedJob, type JobCardFields } from '../utils/getTrackedJob';
import type { JobWithDetails } from '../store/slices/myJobsSlice';

/**
 * Bug Condition Exploration Tests
 *
 * These tests demonstrate that the current (unfixed) getTrackedJob logic
 * fails to match tracked jobs under realistic conditions.
 *
 * Each test asserts that getTrackedJob SHOULD return the tracked job entry
 * (expected correct behavior). On unfixed code, these tests FAIL — proving
 * the bug exists.
 *
 * Validates: Requirements 1.1, 1.2, 1.4, 1.5
 */

/** Helper to create a minimal JobWithDetails with required fields. */
function makeTrackedJob(overrides: Partial<JobWithDetails>): JobWithDetails {
    return {
        id: 1,
        userId: 100,
        saved: true,
        savedDate: '2024-01-01T00:00:00Z',
        applied: false,
        appliedDate: null,
        interviewed: false,
        offered: false,
        rejected: false,
        updatedOn: '2024-01-01T00:00:00Z',
        apiJobId: null,
        jobTitle: 'Software Engineer',
        companyName: 'Acme Corp',
        companyId: 10,
        city: 'San Francisco',
        state: 'CA',
        salaryMin: 100000,
        salaryMax: 150000,
        salaryCurrency: 'USD',
        jobMode: 'Remote',
        companyLogoUrl: null,
        experienceYears: 3,
        jobLink: '',
        easyApply: false,
        optimizedResumeId: 229,
        coverLetterId: 42,
        ...overrides,
    };
}

describe('Bug Condition Exploration: getTrackedJob', () => {
    /**
     * Case A: Job card has no apiJobId (empty string, as JobPage never maps it through),
     * but tracked job has apiJobId: "abc123". The tracked job also has matching jobTitle
     * and companyName but with different casing.
     *
     * Expected: getTrackedJob returns the tracked job (correct behavior).
     * Actual on unfixed code: returns undefined (bug — apiJobId strategy fails because
     * jobApiId is '', and title+company fallback fails due to case mismatch).
     */
    it('Case A: returns tracked job when apiJobId is missing on card but present on tracked job, with case-different title/company', () => {
        const trackedJob = makeTrackedJob({
            apiJobId: 'abc123',
            jobTitle: 'software engineer',
            companyName: 'acme corp',
            optimizedResumeId: 229,
            coverLetterId: 42,
        });

        const fields: JobCardFields = {
            jobApiId: '',           // JobPage never maps apiJobId through
            jobLink: '',
            jobTitle: 'Software Engineer',
            rawCompanyName: 'Acme Corp',
        };

        const result = getTrackedJob(fields, [trackedJob]);

        // This SHOULD find the tracked job. On unfixed code, it returns undefined.
        expect(result).toBeDefined();
        expect(result?.optimizedResumeId).toBe(229);
        expect(result?.coverLetterId).toBe(42);
    });

    /**
     * Case B: Job card has jobLink "https://example.com/job/123" but tracked job has
     * jobLink "https://example.com/job/123/" (trailing slash). No other fields match.
     *
     * Expected: getTrackedJob returns the tracked job (correct behavior).
     * Actual on unfixed code: returns undefined (bug — strict equality on jobLink fails).
     */
    it('Case B: returns tracked job when jobLink differs by trailing slash', () => {
        const trackedJob = makeTrackedJob({
            apiJobId: null,
            jobTitle: 'Data Scientist',
            companyName: 'DataCo',
            jobLink: 'https://example.com/job/123/',
            optimizedResumeId: 330,
            coverLetterId: 55,
        });

        const fields: JobCardFields = {
            jobApiId: '',
            jobLink: 'https://example.com/job/123',   // no trailing slash
            jobTitle: 'Backend Developer',              // different title — no fallback match
            rawCompanyName: 'OtherCompany',             // different company — no fallback match
        };

        const result = getTrackedJob(fields, [trackedJob]);

        // This SHOULD find the tracked job. On unfixed code, it returns undefined.
        expect(result).toBeDefined();
        expect(result?.optimizedResumeId).toBe(330);
        expect(result?.coverLetterId).toBe(55);
    });

    /**
     * Case C: Job card has companyName "Google LLC" but tracked job has companyName "Google".
     * Same jobTitle. No apiJobId or jobLink match.
     *
     * Expected: getTrackedJob returns the tracked job (correct behavior).
     * Actual on unfixed code: returns undefined (bug — strict equality on companyName fails).
     */
    it('Case C: returns tracked job when companyName differs in suffix (Google LLC vs Google)', () => {
        const trackedJob = makeTrackedJob({
            apiJobId: null,
            jobTitle: 'Frontend Engineer',
            companyName: 'Google',
            jobLink: '',
            optimizedResumeId: 410,
            coverLetterId: 78,
        });

        const fields: JobCardFields = {
            jobApiId: '',
            jobLink: '',
            jobTitle: 'Frontend Engineer',       // same title
            rawCompanyName: 'Google LLC',         // different suffix
        };

        const result = getTrackedJob(fields, [trackedJob]);

        // This SHOULD find the tracked job. On unfixed code, it returns undefined.
        expect(result).toBeDefined();
        expect(result?.optimizedResumeId).toBe(410);
        expect(result?.coverLetterId).toBe(78);
    });
});


/**
 * Preservation Tests
 *
 * These tests verify baseline behaviors that MUST be preserved after the fix.
 * All tests should PASS on the unfixed code, confirming the behavior we need to keep.
 *
 * Validates: Requirements 3.1, 3.2, 3.3, 3.4, 3.5
 */
describe('Preservation: Untracked Jobs and Exact Matches', () => {
    /**
     * When a job card has fields that don't match ANY tracked job in the list,
     * getTrackedJob returns undefined. This is correct — untracked jobs should
     * show "Tailor Resume" / "Cover Letter".
     */
    it('returns undefined for an untracked job (no matching entry in jobs list)', () => {
        const trackedJob = makeTrackedJob({
            apiJobId: 'xyz789',
            jobTitle: 'Backend Developer',
            companyName: 'SomeCorp',
            jobLink: 'https://example.com/job/999',
            optimizedResumeId: 100,
            coverLetterId: 50,
        });

        const fields: JobCardFields = {
            jobApiId: 'completely-different-id',
            jobLink: 'https://other-site.com/job/111',
            jobTitle: 'Product Manager',
            rawCompanyName: 'DifferentCompany',
        };

        const result = getTrackedJob(fields, [trackedJob]);
        expect(result).toBeUndefined();
    });

    /**
     * When a tracked job exists with exact matching jobTitle and companyName but has
     * optimizedResumeId: null and coverLetterId: null, getTrackedJob returns the
     * tracked entry (match succeeds), but the button text should still be
     * "Tailor Resume" / "Cover Letter" because the IDs are null.
     */
    it('returns tracked entry with null artifacts (button text remains "Tailor Resume" / "Cover Letter")', () => {
        const trackedJob = makeTrackedJob({
            apiJobId: null,
            jobTitle: 'Software Engineer',
            companyName: 'Acme Corp',
            jobLink: '',
            optimizedResumeId: null,
            coverLetterId: null,
        });

        const fields: JobCardFields = {
            jobApiId: '',
            jobLink: '',
            jobTitle: 'Software Engineer',
            rawCompanyName: 'Acme Corp',
        };

        const result = getTrackedJob(fields, [trackedJob]);

        // Match succeeds on exact jobTitle + companyName
        expect(result).toBeDefined();
        // But artifacts are null — button text should be "Tailor Resume" / "Cover Letter"
        expect(result?.optimizedResumeId).toBeNull();
        expect(result?.coverLetterId).toBeNull();
    });

    /**
     * When jobLink matches exactly between the card and tracked job,
     * getTrackedJob returns the correct tracked entry.
     */
    it('returns tracked entry when jobLink matches exactly', () => {
        const trackedJob = makeTrackedJob({
            apiJobId: null,
            jobTitle: 'Data Analyst',
            companyName: 'DataCo',
            jobLink: 'https://jobs.example.com/posting/42',
            optimizedResumeId: 200,
            coverLetterId: 60,
        });

        const fields: JobCardFields = {
            jobApiId: '',
            jobLink: 'https://jobs.example.com/posting/42',
            jobTitle: 'Completely Different Title',
            rawCompanyName: 'Completely Different Company',
        };

        const result = getTrackedJob(fields, [trackedJob]);

        expect(result).toBeDefined();
        expect(result?.id).toBe(trackedJob.id);
        expect(result?.optimizedResumeId).toBe(200);
        expect(result?.coverLetterId).toBe(60);
    });

    /**
     * When both the card and tracked job have the same non-empty apiJobId,
     * getTrackedJob returns the correct tracked entry.
     */
    it('returns tracked entry when apiJobId matches exactly', () => {
        const trackedJob = makeTrackedJob({
            apiJobId: 'job-api-12345',
            jobTitle: 'DevOps Engineer',
            companyName: 'CloudCo',
            jobLink: 'https://cloudco.com/jobs/devops',
            optimizedResumeId: 300,
            coverLetterId: 80,
        });

        const fields: JobCardFields = {
            jobApiId: 'job-api-12345',
            jobLink: 'https://different-link.com',
            jobTitle: 'Different Title',
            rawCompanyName: 'Different Company',
        };

        const result = getTrackedJob(fields, [trackedJob]);

        expect(result).toBeDefined();
        expect(result?.id).toBe(trackedJob.id);
        expect(result?.optimizedResumeId).toBe(300);
        expect(result?.coverLetterId).toBe(80);
    });

    /**
     * When jobTitle and companyName match exactly (same case, same string),
     * getTrackedJob returns the correct tracked entry.
     */
    it('returns tracked entry when jobTitle + companyName match exactly', () => {
        const trackedJob = makeTrackedJob({
            apiJobId: null,
            jobTitle: 'Frontend Engineer',
            companyName: 'WebCo Inc',
            jobLink: '',
            optimizedResumeId: 410,
            coverLetterId: 78,
        });

        const fields: JobCardFields = {
            jobApiId: '',
            jobLink: '',
            jobTitle: 'Frontend Engineer',
            rawCompanyName: 'WebCo Inc',
        };

        const result = getTrackedJob(fields, [trackedJob]);

        expect(result).toBeDefined();
        expect(result?.id).toBe(trackedJob.id);
        expect(result?.optimizedResumeId).toBe(410);
        expect(result?.coverLetterId).toBe(78);
    });

    /**
     * When the jobs list is empty, getTrackedJob returns undefined.
     */
    it('returns undefined when jobs list is empty', () => {
        const fields: JobCardFields = {
            jobApiId: 'some-id',
            jobLink: 'https://example.com/job/1',
            jobTitle: 'Any Title',
            rawCompanyName: 'Any Company',
        };

        const result = getTrackedJob(fields, []);
        expect(result).toBeUndefined();
    });
});
