import { useDashboardApi } from './useDashboardApi';
import type { UseDashboardApiResult } from './useDashboardApi';
import type { DashboardJob } from '../types';

// The /api/jobs/recent endpoint returns raw DB entities with company as an object
interface CompanyObj {
    id?: number;
    company_name?: string;
    logo_url?: string;
}

interface JobApiItem {
    id: number;
    public_id?: string;
    publicId?: string;
    job_title?: string;
    role?: string;
    company?: string | CompanyObj;
    company_name?: string;
    company_logo_url?: string;
    logo?: string;
    city?: string;
    state?: string;
    country?: string;
    location?: string;
    job_mode?: string;
    job_work_mode?: string;
    work_mode?: string;
    type?: string;
    experience_years?: number;
    experience?: string;
    experience_required?: string;
    salary_min?: number;
    salary_max?: number;
    salary?: string;
    applicant_count?: number;
    rating?: number;
    tags?: string[];
    skills?: string[];
}

interface JobsApiResponse {
    success: boolean;
    count: number;
    jobs: JobApiItem[];
}

function extractCompanyName(job: JobApiItem): string {
    if (job.company_name) return job.company_name;
    if (!job.company) return 'Unknown Company';
    if (typeof job.company === 'string') return job.company;
    return job.company.company_name || 'Unknown Company';
}

function extractCompanyLogo(job: JobApiItem): string | undefined {
    if (job.company_logo_url) return job.company_logo_url;
    if (job.logo) return job.logo;
    if (job.company && typeof job.company === 'object') return job.company.logo_url || undefined;
    return undefined;
}

function buildLocation(job: JobApiItem): string | undefined {
    if (job.location && typeof job.location === 'string') return job.location;
    const parts = [job.city, job.state, job.country].filter(Boolean);
    return parts.length > 0 ? parts.join(', ') : undefined;
}

export function transformJobs(response: JobsApiResponse): DashboardJob[] {
    const jobs = response?.jobs ?? [];
    return jobs.map((job) => ({
        id: job.id,
        publicId: job.publicId || job.public_id,
        title: job.role || job.job_title || 'Untitled',
        company: extractCompanyName(job),
        companyLogo: extractCompanyLogo(job),
        location: buildLocation(job),
        employmentType: job.job_mode || job.type || job.job_work_mode,
        workMode: job.work_mode,
        experienceRequired: job.experience_required || job.experience || (job.experience_years ? `${job.experience_years} Yrs Exp` : undefined),
        salaryMin: job.salary_min,
        salaryMax: job.salary_max,
        applicantCount: job.applicant_count,
        rating: job.rating,
    }));
}

export function useRecentJobs(): UseDashboardApiResult<DashboardJob[]> {
    return useDashboardApi<DashboardJob[]>({
        url: '/api/jobs/recent',
        params: { limit: 6 },
        transform: transformJobs,
    });
}
