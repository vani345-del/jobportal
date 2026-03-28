import type { JobWithDetails } from '../store/slices/myJobsSlice';

/**
 * Parameters representing the job card fields used for matching.
 */
export interface JobCardFields {
    jobApiId: string;
    jobLink: string;
    jobTitle: string;
    rawCompanyName: string;
}

/** Normalize a string for comparison: lowercase, trim, collapse whitespace */
export function normalizeStr(s: string): string {
    return s.toLowerCase().trim().replace(/\s+/g, ' ');
}

/** Normalize a URL for comparison: trim and strip trailing slashes */
export function normalizeUrl(url: string): string {
    return url.trim().replace(/\/+$/, '');
}

/**
 * Matching logic to find a tracked job entry from the Redux myJobs list.
 *
 * Matching priority:
 * 1. apiJobId match (when both sides are non-empty)
 * 2. jobLink match using normalized URL comparison
 * 3. jobTitle + companyName match using normalized string comparison
 */
export function getTrackedJob(
    fields: JobCardFields,
    jobsList: JobWithDetails[],
): JobWithDetails | undefined {
    const { jobApiId, jobLink, jobTitle, rawCompanyName } = fields;

    return jobsList.find((j) => {
        // 1. apiJobId match (when both sides are non-empty)
        if (jobApiId && j.apiJobId && j.apiJobId === jobApiId) return true;
        // 2. jobLink match using normalized URL comparison
        if (jobLink && j.jobLink && normalizeUrl(j.jobLink) === normalizeUrl(jobLink)) return true;
        // 3. jobTitle + companyName match using normalized string comparison
        const nTitle = normalizeStr(j.jobTitle);
        const nCardTitle = normalizeStr(jobTitle);
        const nCompany = normalizeStr(j.companyName);
        const nCardCompany = normalizeStr(rawCompanyName);
        if (nTitle === nCardTitle && (nCompany === nCardCompany || nCompany.startsWith(nCardCompany) || nCardCompany.startsWith(nCompany))) return true;
        return false;
    });
}
