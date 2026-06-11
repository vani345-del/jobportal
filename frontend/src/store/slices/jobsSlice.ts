import { createSlice, createAsyncThunk, type PayloadAction } from '@reduxjs/toolkit';
import api from '../../config/axios';

// ── Types ─────────────────────────────────────────────────────────────────────

// Keep raw DB rows (raw_jobs joined with company) as-is so UI maps exactly to DB columns
export type RawJob = any;

export interface JobFilters {
    searchString?: string;
    jobMode?: string[];
    locations?: string[];
    salaryMin?: number;
    salaryMax?: number;
    salaryCurrency?: string;
    workAuth?: string[];
    skills?: number[];
    skillNames?: string[];
    industries?: number[];
    companies?: number[];
    jobRoles?: number[];
    jobRoleLabels?: string[];
    jobLevels?: string[];
    experienceMin?: number;
    experienceMax?: number;
    companySizeMin?: number;
    companySizeMax?: number;
    postedWithinDays?: number;
    postedWithinHours?: number;
    investmentStage?: string[];
    remoteCulture?: number;
    responsive?: number;
    sortColumn?: string;
    sortOrder?: string;
    classifications?: string[];
}

export interface SkillOption {
    id: number;
    skill_name: string;
}

export interface IndustryOption {
    id: number;
    industry_name: string;
}

export interface CompanyOption {
    id: number;
    company_name: string;
}

export interface JobRoleOption {
    id: number;
    role_name: string;
}

export type JobRole = JobRoleOption;
export type CompanyMaster = CompanyOption;
export type SortOptions = any;
export interface ValidationError {
    field: string;
    message: string;
}

interface JobsState {
    jobs: RawJob[];
    selectedJob: RawJob | null;
    similarJobs: RawJob[];
    recommendedJobs: RawJob[];
    status: 'idle' | 'loading' | 'succeeded' | 'failed';
    selectedJobStatus: 'idle' | 'loading' | 'succeeded' | 'failed';
    similarJobsStatus: 'idle' | 'loading' | 'succeeded' | 'failed';
    error: string | null;
    filters: JobFilters;
    pagination: {
        page: number;
        limit: number;
        total: number;
        totalPages: number;
    };
    // Master data for filters
    skills: SkillOption[];
    skillsStatus: 'idle' | 'loading' | 'succeeded' | 'failed';
    industries: IndustryOption[];
    industriesStatus: 'idle' | 'loading' | 'succeeded' | 'failed';
    filteredCompanies: CompanyOption[];
    filteredCompaniesStatus: 'idle' | 'loading' | 'succeeded' | 'failed';
    filteredJobRoles: JobRoleOption[];
    filteredJobRolesStatus: 'idle' | 'loading' | 'succeeded' | 'failed';
}

const initialState: JobsState = {
    jobs: [],
    selectedJob: null,
    similarJobs: [],
    recommendedJobs: [],
    status: 'idle',
    selectedJobStatus: 'idle',
    similarJobsStatus: 'idle',
    error: null,
    filters: {},
    pagination: {
        page: 1,
        limit: 20,
        total: 0,
        totalPages: 0,
    },
    skills: [],
    skillsStatus: 'idle',
    industries: [],
    industriesStatus: 'idle',
    filteredCompanies: [],
    filteredCompaniesStatus: 'idle',
    filteredJobRoles: [],
    filteredJobRolesStatus: 'idle',
};

// ── Async Thunks ──────────────────────────────────────────────────────────────

// Retry helper for transient errors (503, network failures, timeouts)
const isRetryableError = (error: any): boolean => {
    const status = error?.response?.status;
    if (status === 503 || status === 502 || status === 504) return true;
    if (error?.code === 'ECONNABORTED' || error?.message === 'Network Error') return true;
    return false;
};

const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

const MAX_RETRIES = 1;

/** Fetch recent jobs (no filters, sorted by post_date DESC) */
export const fetchRecentJobs = createAsyncThunk(
    'jobs/fetchRecent',
    async ({ limit = 20, offset = 0, token }: { limit?: number; offset?: number; token?: string | null }, { rejectWithValue }) => {
        const pageNo = Math.floor(offset / limit) + 1;
        const headers: Record<string, string> = {};
        if (token) headers.Authorization = `Bearer ${token}`;

        let lastError: any;
        for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
            try {
                if (attempt > 0) {
                    await delay(Math.min(1000 * Math.pow(2, attempt - 1), 4000));
                }
                const response = await api.get(`/jobs/search`, {
                    params: {
                        sortColumn: 'post_date',
                        sortOrder: 'DESC',
                        pageNo,
                        pageSize: limit,
                        _t: Date.now(),
                    },
                    headers,
                    timeout: 120000, // Increased to 120s because SP is very slow
                    skipErrorPage: true,
                } as any);
                return response.data;
            } catch (error: any) {
                lastError = error;
                if (!isRetryableError(error) || attempt === MAX_RETRIES) {
                    return rejectWithValue(error.response?.data?.message || 'Failed to fetch jobs');
                }
                console.warn(`[jobs] fetchRecentJobs attempt ${attempt + 1} failed (${error.response?.status || error.code}), retrying...`);
            }
        }
        return rejectWithValue(lastError?.response?.data?.message || 'Failed to fetch jobs');
    },
);

/** Search jobs with full filter support via SP */
export const searchJobsWithFilters = createAsyncThunk(
    'jobs/searchWithFilters',
    async (
        { filters, page = 1, pageSize = 20, token }: { filters: JobFilters; page?: number; pageSize?: number; token?: string | null },
        { rejectWithValue },
    ) => {
        const params: Record<string, any> = {
            pageNo: page,
            pageSize,
        };
        if (filters.searchString) params.searchString = filters.searchString;
        if (filters.sortColumn) params.sortColumn = filters.sortColumn;
        if (filters.sortOrder) params.sortOrder = filters.sortOrder;
        if (filters.jobMode?.length) params.jobMode = filters.jobMode.join(',');
        if (filters.locations?.length) params.locations = filters.locations.join('|');
        if (filters.salaryMin !== undefined) params.salaryMin = filters.salaryMin;
        if (filters.salaryMax !== undefined) params.salaryMax = filters.salaryMax;
        if (filters.workAuth?.length) params.workAuth = filters.workAuth.join(',');
        // Send skill NAMES (not IDs) — SP p_skills expects text[]
        if (filters.skillNames?.length) params.skills = filters.skillNames.join('|');
        else if (filters.skills?.length) params.skills = filters.skills.join('|');
        if (filters.industries?.length) params.industries = filters.industries.join(',');
        if (filters.companies?.length) params.companies = filters.companies.join(',');
        if (filters.jobRoles?.length) params.jobRoles = filters.jobRoles.join(',');
        if (filters.jobLevels?.length) params.jobLevels = filters.jobLevels.join(',');
        if (filters.experienceMin !== undefined) params.experienceMin = filters.experienceMin;
        if (filters.experienceMax !== undefined) params.experienceMax = filters.experienceMax;
        if (filters.companySizeMin !== undefined) params.companySizeMin = filters.companySizeMin;
        if (filters.companySizeMax !== undefined) params.companySizeMax = filters.companySizeMax;
        if (filters.postedWithinDays !== undefined) {
            console.log('[DEBUG] Sending postedWithinDays to API:', filters.postedWithinDays);
            params.postedWithinDays = filters.postedWithinDays;
        }
        if (filters.postedWithinHours !== undefined) {
            console.log('[DEBUG] Sending p_hours to API:', filters.postedWithinHours);
            params.p_hours = filters.postedWithinHours;
        }
        if (filters.investmentStage?.length) params.investmentStage = filters.investmentStage.join(',');
        if (filters.remoteCulture !== undefined) params.remoteCulture = filters.remoteCulture;
        if (filters.responsive !== undefined) params.responsive = filters.responsive;
        if (filters.classifications?.length) params.classifications = filters.classifications.join(',');

        params._t = Date.now(); // Cache buster to prevent stale empty data

        const headers: Record<string, string> = {};
        if (token) headers.Authorization = `Bearer ${token}`;

        let lastError: any;
        for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
            try {
                if (attempt > 0) {
                    await delay(Math.min(1000 * Math.pow(2, attempt - 1), 4000));
                }
                const response = await api.get(`/jobs/search`, { params, headers, timeout: 120000, skipErrorPage: true } as any);
                return response.data;
            } catch (error: any) {
                lastError = error;
                if (!isRetryableError(error) || attempt === MAX_RETRIES) {
                    return rejectWithValue(error.response?.data?.message || 'Failed to search jobs');
                }
                console.warn(`[jobs] searchJobsWithFilters attempt ${attempt + 1} failed (${error.response?.status || error.code}), retrying...`);
            }
        }
        return rejectWithValue(lastError?.response?.data?.message || 'Failed to search jobs');
    },
);

export const fetchJobs = searchJobsWithFilters;

export const fetchJobsByCompany = createAsyncThunk(
    'jobs/fetchByCompany',
    async (
        { companyId, limit = 10, offset = 0 }: { companyId: string; limit?: number; offset?: number },
        { rejectWithValue },
    ) => {
        try {
            const response = await api.get(`/jobs/company/${companyId}`, {
                params: { limit, offset },
            });
            return response.data;
        } catch (error: any) {
            return rejectWithValue(error.response?.data?.message || 'Failed to fetch company jobs');
        }
    },
);

export const fetchJobById = createAsyncThunk('jobs/fetchById', async ({ id, token }: { id: string; token?: string | null }, { rejectWithValue }) => {
    try {
        const headers: Record<string, string> = {};
        if (token) headers.Authorization = `Bearer ${token}`;
        const response = await api.get(`/jobs/${id}`, { headers });
        return response.data;
    } catch (error: any) {
        return rejectWithValue(error.response?.data?.message || 'Failed to fetch job');
    }
});

export const fetchSimilarJobs = createAsyncThunk(
    'jobs/fetchSimilar',
    async ({ jobId, limit = 5 }: { jobId: number; limit?: number }, { rejectWithValue }) => {
        try {
            const response = await api.get(`/jobs/${jobId}/similar`, {
                params: { limit },
            });
            return response.data;
        } catch (error: any) {
            return rejectWithValue(error.response?.data?.message || 'Failed to fetch similar jobs');
        }
    },
);

export const fetchRecommendedJobs = createAsyncThunk(
    'jobs/fetchRecommended',
    async (limit: number = 5, { rejectWithValue }) => {
        try {
            const response = await api.get(`/jobs/recommended`, {
                params: { limit },
            });
            return response.data;
        } catch (error: any) {
            return rejectWithValue(error.response?.data?.message || 'Failed to fetch recommended jobs');
        }
    },
);

// ── Filter master data thunks ─────────────────────────────────────────────────

/** Fetch all skills for the skill filter dropdown */
export const fetchSkills = createAsyncThunk('jobs/fetchSkills', async (_, { rejectWithValue }) => {
    try {
        const response = await api.get(`/jobs/skills`);
        // Backend returns { success, count, skills }
        return response.data.skills || response.data.data || [];
    } catch (error: any) {
        return rejectWithValue(error.response?.data?.message || 'Failed to fetch skills');
    }
});

/** Fetch all industries */
export const fetchIndustries = createAsyncThunk('jobs/fetchIndustries', async (_, { rejectWithValue }) => {
    try {
        const response = await api.get(`/jobs/industries`);
        // Backend returns { success, data: [...] }
        return response.data.data || [];
    } catch (error: any) {
        return rejectWithValue(error.response?.data?.message || 'Failed to fetch industries');
    }
});

/** Fetch companies filtered by selected industry IDs */
export const fetchFilteredCompanies = createAsyncThunk(
    'jobs/fetchFilteredCompanies',
    async (industryIds: number[] | undefined, { rejectWithValue }) => {
        try {
            const params: Record<string, string> = {};
            if (industryIds?.length) {
                params.industryId = industryIds.join(',');
            }
            const response = await api.get(`/jobs/companies`, { params });
            return response.data.data || [];
        } catch (error: any) {
            return rejectWithValue(error.response?.data?.message || 'Failed to fetch companies');
        }
    },
);

/** Fetch job roles filtered by industry IDs and/or company IDs */
export const fetchFilteredJobRoles = createAsyncThunk(
    'jobs/fetchFilteredJobRoles',
    async (
        { industryIds, companyIds }: { industryIds?: number[]; companyIds?: number[] },
        { rejectWithValue },
    ) => {
        try {
            const params: Record<string, string> = {};
            if (industryIds?.length) params.industryId = industryIds.join(',');
            if (companyIds?.length) params.companyId = companyIds.join(',');
            const response = await api.get(`/jobs/job-roles`, { params });
            return response.data.data || [];
        } catch (error: any) {
            return rejectWithValue(error.response?.data?.message || 'Failed to fetch job roles');
        }
    },
);

/** Save / bookmark a job */
export const saveJob = createAsyncThunk(
    'jobs/saveJob',
    async ({ jobId, token }: { jobId: number; token: string }, { rejectWithValue }) => {
        try {
            const response = await api.post(
                `/my-jobs`,
                { jobId },
                { headers: { Authorization: `Bearer ${token}` } },
            );
            return { jobId, data: response.data };
        } catch (error: any) {
            return rejectWithValue(error.response?.data?.message || 'Failed to save job');
        }
    },
);

/** Unsave / unbookmark a job */
export const unsaveJob = createAsyncThunk(
    'jobs/unsaveJob',
    async ({ jobId, token }: { jobId: number; token: string }, { rejectWithValue }) => {
        try {
            await api.delete(`/my-jobs/${jobId}`, {
                headers: { Authorization: `Bearer ${token}` },
            });
            return { jobId };
        } catch (error: any) {
            return rejectWithValue(error.response?.data?.message || 'Failed to unsave job');
        }
    },
);


// ── Slice ─────────────────────────────────────────────────────────────────────

const jobsSlice = createSlice({
    name: 'jobs',
    initialState,
    reducers: {
        setFilters: (state, action: PayloadAction<Partial<JobFilters>>) => {
            state.filters = { ...action.payload };
        },
        clearFilters: (state) => {
            state.filters = {};
            state.jobs = []; // Clear jobs so the loading skeleton appears
        },
        setPage: (state, action: PayloadAction<number>) => {
            state.pagination.page = action.payload;
        },
        resetJobsState: (state) => {
            state.status = 'idle';
            state.error = null;
        },
        setSelectedJob: (state, action: PayloadAction<any>) => {
            state.selectedJob = action.payload;
            state.selectedJobStatus = 'succeeded';
        },
    },
    extraReducers: (builder) => {
        // fetchRecentJobs
        builder.addCase(fetchRecentJobs.pending, (state) => {
            state.error = null;
            // Only show loading skeleton when we have no jobs to display
            // This prevents the jarring flash when refetching with cached data
            if (state.jobs.length === 0) {
                state.status = 'loading';
            }
        });
        builder.addCase(fetchRecentJobs.fulfilled, (state, action) => {
            state.status = 'succeeded';
            state.error = null;
            if (action.payload.jobs) {
                state.jobs = action.payload.jobs;
                state.pagination.total =
                    action.payload.pagination?.total ?? action.payload.count ?? state.jobs.length;
                state.pagination.totalPages =
                    action.payload.pagination?.totalPages ?? Math.ceil(state.pagination.total / state.pagination.limit);
            }
        });
        builder.addCase(fetchRecentJobs.rejected, (state, action) => {
            state.status = 'failed';
            state.error = action.payload as string;
        });

        // searchJobsWithFilters — always show loading since user explicitly changed filters
        builder.addCase(searchJobsWithFilters.pending, (state) => {
            state.error = null;
            state.status = 'loading';
        });
        builder.addCase(searchJobsWithFilters.fulfilled, (state, action) => {
            state.status = 'succeeded';
            state.error = null;
            if (action.payload.jobs) {
                state.jobs = action.payload.jobs;
                state.pagination.total =
                    action.payload.pagination?.total ?? action.payload.count ?? state.jobs.length;
                state.pagination.totalPages =
                    action.payload.pagination?.totalPages ?? Math.ceil(state.pagination.total / state.pagination.limit);
                state.pagination.page = action.payload.pagination?.page ?? state.pagination.page;
            }
        });
        builder.addCase(searchJobsWithFilters.rejected, (state, action) => {
            state.status = 'failed';
            state.error = action.payload as string;
        });

        // fetchJobsByCompany
        builder.addCase(fetchJobsByCompany.fulfilled, (state, action) => {
            if (action.payload.jobs) {
                state.jobs = action.payload.jobs;
            }
        });

        // fetchJobById
        builder.addCase(fetchJobById.pending, (state) => {
            state.selectedJobStatus = 'loading';
        });
        builder.addCase(fetchJobById.fulfilled, (state, action) => {
            state.selectedJobStatus = 'succeeded';
            const job = action.payload.job || action.payload;
            // Attach artifact IDs from the enriched response
            if (action.payload.optimizedResumeId !== undefined) {
                job.optimizedResumeId = action.payload.optimizedResumeId;
            }
            if (action.payload.coverLetterId !== undefined) {
                job.coverLetterId = action.payload.coverLetterId;
            }
            state.selectedJob = job;
        });
        builder.addCase(fetchJobById.rejected, (state, action) => {
            state.selectedJobStatus = 'failed';
            state.error = action.payload as string;
        });

        // fetchSimilarJobs
        builder.addCase(fetchSimilarJobs.pending, (state) => {
            state.similarJobsStatus = 'loading';
        });
        builder.addCase(fetchSimilarJobs.fulfilled, (state, action) => {
            state.similarJobsStatus = 'succeeded';
            state.similarJobs = action.payload.jobs || action.payload;
        });
        builder.addCase(fetchSimilarJobs.rejected, (state) => {
            state.similarJobsStatus = 'failed';
        });

        // fetchRecommendedJobs
        builder.addCase(fetchRecommendedJobs.fulfilled, (state, action) => {
            state.recommendedJobs = action.payload.jobs || action.payload;
        });

        // ── Filter master data ────────────────────────────────────────────────

        // Skills
        builder.addCase(fetchSkills.pending, (state) => {
            state.skillsStatus = 'loading';
        });
        builder.addCase(fetchSkills.fulfilled, (state, action) => {
            state.skillsStatus = 'succeeded';
            state.skills = action.payload;
        });
        builder.addCase(fetchSkills.rejected, (state) => {
            state.skillsStatus = 'failed';
        });

        // Industries
        builder.addCase(fetchIndustries.pending, (state) => {
            state.industriesStatus = 'loading';
        });
        builder.addCase(fetchIndustries.fulfilled, (state, action) => {
            state.industriesStatus = 'succeeded';
            state.industries = action.payload;
        });
        builder.addCase(fetchIndustries.rejected, (state) => {
            state.industriesStatus = 'failed';
        });

        // Filtered companies
        builder.addCase(fetchFilteredCompanies.pending, (state) => {
            state.filteredCompaniesStatus = 'loading';
        });
        builder.addCase(fetchFilteredCompanies.fulfilled, (state, action) => {
            state.filteredCompaniesStatus = 'succeeded';
            state.filteredCompanies = action.payload;
        });
        builder.addCase(fetchFilteredCompanies.rejected, (state) => {
            state.filteredCompaniesStatus = 'failed';
        });

        // Filtered job roles
        builder.addCase(fetchFilteredJobRoles.pending, (state) => {
            state.filteredJobRolesStatus = 'loading';
        });
        builder.addCase(fetchFilteredJobRoles.fulfilled, (state, action) => {
            state.filteredJobRolesStatus = 'succeeded';
            state.filteredJobRoles = action.payload;
        });
        builder.addCase(fetchFilteredJobRoles.rejected, (state) => {
            state.filteredJobRolesStatus = 'failed';
        });

        // Save / unsave
        builder.addCase(saveJob.fulfilled, (state, action) => {
            // Mark the job as saved in state
            const job = state.jobs.find((j: any) => j.id === action.payload.jobId);
            if (job) {
                job.saved = true;
            }
        });
        builder.addCase(unsaveJob.fulfilled, (state, action) => {
            const job = state.jobs.find((j: any) => j.id === action.payload.jobId);
            if (job) {
                job.saved = false;
            }
        });
    },
});

export const { setFilters, clearFilters, setPage, resetJobsState, setSelectedJob } = jobsSlice.actions;
export const clearAllFilters = clearFilters;
export default jobsSlice.reducer;

// ── Selectors ─────────────────────────────────────────────────────────────────

export const selectJobs = (state: { jobs: JobsState }) => state.jobs.jobs;
export const selectSelectedJob = (state: { jobs: JobsState }) => state.jobs.selectedJob;
export const selectSimilarJobs = (state: { jobs: JobsState }) => state.jobs.similarJobs;
export const selectRecommendedJobs = (state: { jobs: JobsState }) => state.jobs.recommendedJobs;
export const selectJobDetailsLoading = (state: { jobs: JobsState }) => state.jobs.selectedJobStatus === 'loading';
export const selectSimilarJobsLoading = (state: { jobs: JobsState }) => state.jobs.similarJobsStatus === 'loading';
export const selectJobsStatus = (state: { jobs: JobsState }) => state.jobs.status;
export const selectJobsError = (state: { jobs: JobsState }) => state.jobs.error;
export const selectJobsPagination = (state: { jobs: JobsState }) => state.jobs.pagination;

// Filter data selectors
export const selectFilters = (state: { jobs: JobsState }) => state.jobs.filters;
export const selectSkills = (state: { jobs: JobsState }) => state.jobs.skills;
export const selectSkillsStatus = (state: { jobs: JobsState }) => state.jobs.skillsStatus;
export const selectIndustries = (state: { jobs: JobsState }) => state.jobs.industries;
export const selectIndustriesStatus = (state: { jobs: JobsState }) => state.jobs.industriesStatus;
export const selectFilteredCompanies = (state: { jobs: JobsState }) => state.jobs.filteredCompanies;
export const selectFilteredCompaniesStatus = (state: { jobs: JobsState }) => state.jobs.filteredCompaniesStatus;
export const selectFilteredJobRoles = (state: { jobs: JobsState }) => state.jobs.filteredJobRoles;
export const selectFilteredJobRolesStatus = (state: { jobs: JobsState }) => state.jobs.filteredJobRolesStatus;
