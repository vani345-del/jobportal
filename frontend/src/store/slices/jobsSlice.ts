import { createSlice, createAsyncThunk, type PayloadAction } from '@reduxjs/toolkit';
import axios from 'axios';
import filterDependencyManager from '../../services/filterDependencyManager';
import { loadState } from '../middleware/statePersistenceMiddleware';
import { masterDataCache } from '../../utils/masterDataCache';

// Keep raw DB rows (raw_jobs joined with company) as-is so UI maps exactly to DB columns
export type RawJob = any;

// Comprehensive filter interface with all 13 filter fields
export interface JobFilters {
    jobMode: string[];           // ['Remote', 'Hybrid', 'Full Time', 'Contract']
    locations: string[];         // ['New York, NY', 'San Francisco, CA']
    salaryMin: number | null;
    salaryMax: number | null;
    workAuth: string[];          // ['H1B', 'US Citizen', 'Green Card']
    skills: number[];            // Skill IDs from md.skills
    industries: number[];        // Industry IDs from md.industry
    companies: number[];         // Company IDs from api.companies
    jobRoles: number[];          // Role IDs from job_roles
    jobLevels: string[];         // ['Entry Level', 'Mid Level', 'Senior Level']
    experienceMin: number | null;
    experienceMax: number | null;
    companySizeMin: number | null;
    companySizeMax: number | null;
    postedWithinDays: number | null;  // 0, 1, 7, 14, 21, 30
    searchString: string;            // Free text search
    salaryCurrency: string;
    investmentStage: string[];
    remoteCulture: boolean;
    responsiveness: boolean;
}

export interface SortOptions {
    column: string;              // 'post_date', 'salary_max', 'experience_years', 'job_title'
    order: 'ASC' | 'DESC';
}

// Master data interfaces
export interface Skill {
    id: number;
    skill_name: string;
}

export interface Industry {
    id: number;
    industry_name: string;
}

export interface JobRole {
    id: number;
    role_name: string;
}

export interface CompanyMaster {
    id: number;
    company_name: string;
}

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
    sortOptions: SortOptions;
    pagination: {
        page: number;
        pageSize: number;
        total: number;
        totalPages: number;
    };
    // Master data for dropdowns
    skills: Skill[];
    industries: Industry[];
    companies: CompanyMaster[];
    jobRoles: JobRole[];
    skillsStatus: 'idle' | 'loading' | 'succeeded' | 'failed';
    industriesStatus: 'idle' | 'loading' | 'succeeded' | 'failed';
    companiesStatus: 'idle' | 'loading' | 'succeeded' | 'failed';
    jobRolesStatus: 'idle' | 'loading' | 'succeeded' | 'failed';
    // Filtered master data for hierarchical dependencies
    filteredJobRoles: JobRole[];
    filteredCompanies: CompanyMaster[];
    filteredJobRolesStatus: 'idle' | 'loading' | 'succeeded' | 'failed';
    filteredCompaniesStatus: 'idle' | 'loading' | 'succeeded' | 'failed';
    // Validation state
    validationErrors: ValidationError[];
}

// Load persisted state from sessionStorage
const persistedState = loadState();

const initialState: JobsState = {
    jobs: [],
    selectedJob: null,
    similarJobs: [],
    recommendedJobs: [],
    status: 'idle',
    selectedJobStatus: 'idle',
    similarJobsStatus: 'idle',
    error: null,
    filters: persistedState?.filters || {
        jobMode: [],
        locations: [],
        salaryMin: null,
        salaryMax: null,
        workAuth: [],
        skills: [],
        industries: [],
        companies: [],
        jobRoles: [],
        jobLevels: [],
        experienceMin: null,
        experienceMax: null,
        companySizeMin: null,
        companySizeMax: null,
        postedWithinDays: null,
        searchString: '',
        salaryCurrency: 'All currencies',
        investmentStage: [],
        remoteCulture: false,
        responsiveness: false
    },
    sortOptions: persistedState?.sortOptions || {
        column: 'post_date',
        order: 'DESC'
    },
    pagination: {
        page: persistedState?.pagination.page || 1,
        pageSize: persistedState?.pagination.pageSize || 20,
        total: 0,
        totalPages: 0
    },
    skills: [],
    industries: [],
    companies: [],
    jobRoles: [],
    skillsStatus: 'idle',
    industriesStatus: 'idle',
    companiesStatus: 'idle',
    jobRolesStatus: 'idle',
    filteredJobRoles: [],
    filteredCompanies: [],
    filteredJobRolesStatus: 'idle',
    filteredCompaniesStatus: 'idle',
    validationErrors: []
};

const rawApiUrl = import.meta.env.VITE_API_URL || 'http://localhost:3000';
const API_URL = rawApiUrl.endsWith('/api') ? rawApiUrl : `${rawApiUrl.replace(/\/$/, '')}/api`;

// Cache for search results
interface CacheEntry {
    data: any;
    timestamp: number;
}

const searchCache = new Map<string, CacheEntry>();
const CACHE_TTL = 30000; // 30 seconds in milliseconds

// Generate cache key from filters, sort, and pagination
function generateCacheKey(filters: JobFilters, sortOptions: SortOptions, pagination: { page: number; pageSize: number }): string {
    const cacheObject = {
        filters,
        sort: sortOptions,
        page: pagination.page,
        pageSize: pagination.pageSize
    };
    return JSON.stringify(cacheObject);
}

// Check if cache entry is valid
function isCacheValid(entry: CacheEntry): boolean {
    return Date.now() - entry.timestamp < CACHE_TTL;
}

// Async Thunks
export const fetchRecentJobs = createAsyncThunk(
    'jobs/fetchRecent',
    async ({ limit = 20, offset = 0 }: { limit?: number; offset?: number }, { rejectWithValue }) => {
        try {
            const response = await axios.get(`${API_URL}/jobs/recent`, {
                params: { limit, offset }
            });
            return response.data;
        } catch (error: any) {
            return rejectWithValue(error.response?.data?.message || 'Failed to fetch jobs');
        }
    }
);

// Fetch jobs with filters, sort, and pagination
export const fetchJobs = createAsyncThunk(
    'jobs/fetchJobs',
    async (_, { getState, rejectWithValue }) => {
        try {
            const state = getState() as { jobs: JobsState };
            const { filters, sortOptions, pagination } = state.jobs;

            // Generate cache key
            const cacheKey = generateCacheKey(filters, sortOptions, pagination);

            // Check cache first
            const cachedEntry = searchCache.get(cacheKey);
            if (cachedEntry && isCacheValid(cachedEntry)) {
                return cachedEntry.data;
            }

            // Build query parameters
            const params: any = {
                pageNo: pagination.page,
                pageSize: pagination.pageSize,
                sortColumn: sortOptions.column,
                sortOrder: sortOptions.order,
                searchString: filters.searchString || '',
                investmentStage: (filters.investmentStage && filters.investmentStage.length > 0) ? filters.investmentStage : null,
                remoteCulture: filters.remoteCulture ? 1 : null,
                responsive: filters.responsiveness ? 1 : null
            };

            // Add filter parameters if they have values
            if (filters.jobMode.length > 0) params.jobMode = filters.jobMode.join(',');
            if (filters.locations.length > 0) params.locations = filters.locations.join(',');
            if (filters.salaryMin !== null) params.salaryMin = filters.salaryMin;
            if (filters.salaryMax !== null) params.salaryMax = filters.salaryMax;
            if (filters.workAuth.length > 0) params.workAuth = filters.workAuth.join(',');
            if (filters.skills.length > 0) params.skills = filters.skills.join(',');
            if (filters.industries.length > 0) params.industries = filters.industries.join(',');
            if (filters.companies.length > 0) params.companies = filters.companies.join(',');
            if (filters.jobRoles.length > 0) params.jobRoles = filters.jobRoles.join(',');
            if (filters.jobLevels.length > 0) params.jobLevels = filters.jobLevels.join(',');
            if (filters.experienceMin !== null) params.experienceMin = filters.experienceMin;
            if (filters.experienceMax !== null) params.experienceMax = filters.experienceMax;
            if (filters.companySizeMin !== null) params.companySizeMin = filters.companySizeMin;
            if (filters.companySizeMax !== null) params.companySizeMax = filters.companySizeMax;
            if (filters.postedWithinDays !== null) params.postedWithinDays = filters.postedWithinDays;

            const response = await axios.get(`${API_URL}/jobs/search`, { params });

            // Store in cache
            searchCache.set(cacheKey, {
                data: response.data,
                timestamp: Date.now()
            });

            return response.data;
        } catch (error: any) {
            return rejectWithValue(error.response?.data?.message || 'Failed to fetch jobs');
        }
    }
);

// Fetch skills master data
export const fetchSkills = createAsyncThunk(
    'jobs/fetchSkills',
    async (_, { rejectWithValue }) => {
        try {
            const response = await axios.get(`${API_URL}/jobs/skills`);
            // Backend returns { success, data, status }
            return response.data.data || response.data.skills || response.data;
        } catch (error: any) {
            return rejectWithValue(error.response?.data?.message || 'Failed to fetch skills');
        }
    }
);

// Fetch industries master data
export const fetchIndustries = createAsyncThunk(
    'jobs/fetchIndustries',
    async (_, { rejectWithValue }) => {
        try {
            const response = await axios.get(`${API_URL}/jobs/industries`);
            // Backend returns { success, data, status }
            return response.data.data || response.data.industries || response.data;
        } catch (error: any) {
            return rejectWithValue(error.response?.data?.message || 'Failed to fetch industries');
        }
    }
);

// Fetch job roles master data (Restricted by industry if provided)
export const fetchJobRoles = createAsyncThunk(
    'jobs/fetchJobRoles',
    async (industryId: number | undefined, { rejectWithValue }) => {
        try {
            const response = await axios.get(`${API_URL}/jobs/job-roles`, {
                params: { industryId }
            });
            return response.data.jobRoles || response.data;
        } catch (error: any) {
            return rejectWithValue(error.response?.data?.message || 'Failed to fetch job roles');
        }
    }
);

// Fetch companies master data (Restricted by industry if provided)
export const fetchCompaniesMaster = createAsyncThunk(
    'jobs/fetchCompaniesMaster',
    async (industryId: number | undefined, { rejectWithValue }) => {
        try {
            const response = await axios.get(`${API_URL}/jobs/companies`, {
                params: { industryId }
            });
            return response.data.companies || response.data;
        } catch (error: any) {
            return rejectWithValue(error.response?.data?.message || 'Failed to fetch companies');
        }
    }
);

// Fetch filtered job roles by industry IDs and/or company IDs (for hierarchical dependency)
export const fetchFilteredJobRoles = createAsyncThunk(
    'jobs/fetchFilteredJobRoles',
    async (params: { industryIds?: number[]; companyIds?: number[] }, { rejectWithValue }) => {
        try {
            const { industryIds = [], companyIds = [] } = params;

            console.log('📡 fetchFilteredJobRoles called with:', { industryIds, companyIds });

            // Generate cache key based on both industry and company IDs
            const cacheKey = `jobRoles:industries:${masterDataCache.generateKey(industryIds)}:companies:${masterDataCache.generateKey(companyIds)}`;

            // Check cache first
            const cachedData = masterDataCache.get<JobRole[]>(cacheKey);
            if (cachedData) {
                console.log('✅ Using cached job roles:', cachedData);
                return cachedData;
            }

            // Build query params
            const queryParams: string[] = [];
            if (industryIds.length > 0) {
                queryParams.push(`industryId=${industryIds.join(',')}`);
            }
            if (companyIds.length > 0) {
                queryParams.push(`companyId=${companyIds.join(',')}`);
            }
            const queryString = queryParams.length > 0 ? `?${queryParams.join('&')}` : '';

            console.log('📡 Fetching job roles from API:', `${API_URL}/jobs/job-roles${queryString}`);

            // Fetch from API
            const response = await axios.get(`${API_URL}/jobs/job-roles${queryString}`);
            // Backend returns { success, data, status }
            const data = response.data.data || response.data.jobRoles || response.data;

            console.log('✅ Received job roles from API:', data);

            // Store in cache
            masterDataCache.set(cacheKey, data);

            return data;
        } catch (error: any) {
            console.error('❌ Error fetching job roles:', error);
            return rejectWithValue(error.response?.data?.message || 'Failed to fetch filtered job roles');
        }
    }
);

// Fetch filtered companies by industry IDs (for hierarchical dependency)
export const fetchFilteredCompanies = createAsyncThunk(
    'jobs/fetchFilteredCompanies',
    async (industryIds: number[], { rejectWithValue }) => {
        try {
            // Generate cache key
            const cacheKey = `companies:${masterDataCache.generateKey(industryIds)}`;

            // Check cache first
            const cachedData = masterDataCache.get<CompanyMaster[]>(cacheKey);
            if (cachedData) {
                return cachedData;
            }

            // Fetch from API
            const params = industryIds.length > 0
                ? `?industryId=${industryIds.join(',')}`
                : '';
            const response = await axios.get(`${API_URL}/jobs/companies${params}`);
            // Backend returns { success, data, status }
            const data = response.data.data || response.data.companies || response.data;

            // Store in cache
            masterDataCache.set(cacheKey, data);

            return data;
        } catch (error: any) {
            return rejectWithValue(error.response?.data?.message || 'Failed to fetch filtered companies');
        }
    }
);

export const fetchJobsByCompany = createAsyncThunk(
    'jobs/fetchByCompany',
    async ({ companyId, limit = 10, offset = 0 }: { companyId: string; limit?: number; offset?: number }, { rejectWithValue }) => {
        try {
            const response = await axios.get(`${API_URL}/jobs/company/${companyId}`, {
                params: { limit, offset }
            });
            return response.data;
        } catch (error: any) {
            return rejectWithValue(error.response?.data?.message || 'Failed to fetch company jobs');
        }
    }
);

// Fetch job by ID
export const fetchJobById = createAsyncThunk(
    'jobs/fetchById',
    async (jobId: number, { rejectWithValue }) => {
        try {
            const response = await axios.get(`${API_URL}/jobs/${jobId}`);
            return response.data.job;
        } catch (error: any) {
            if (error.response?.status === 404) {
                return rejectWithValue('Job not found');
            }
            return rejectWithValue(
                error.response?.data?.message || 'Failed to fetch job details'
            );
        }
    }
);

// Fetch similar jobs
export const fetchSimilarJobs = createAsyncThunk(
    'jobs/fetchSimilar',
    async ({ jobId, limit = 6 }: { jobId: number; limit?: number }, { rejectWithValue }) => {
        try {
            const response = await axios.get(`${API_URL}/jobs/${jobId}/similar`, {
                params: { limit }
            });
            return response.data.jobs;
        } catch (error: any) {
            return rejectWithValue(
                error.response?.data?.message || 'Failed to fetch similar jobs'
            );
        }
    }
);

// Fetch recommended jobs
export const fetchRecommendedJobs = createAsyncThunk(
    'jobs/fetchRecommended',
    async (limit: number = 5, { rejectWithValue }) => {
        try {
            const response = await axios.get(`${API_URL}/jobs/recommended`, {
                params: { limit }
            });
            return response.data.jobs;
        } catch (error: any) {
            return rejectWithValue(
                error.response?.data?.message || 'Failed to fetch recommended jobs'
            );
        }
    }
);

const jobsSlice = createSlice({
    name: 'jobs',
    initialState,
    reducers: {
        setFilters: (state, action: PayloadAction<Partial<JobFilters>>) => {
            const newFilters = action.payload;

            // Check if industries filter is changing
            const industriesChanged =
                newFilters.industries !== undefined &&
                JSON.stringify(newFilters.industries) !== JSON.stringify(state.filters.industries);

            if (industriesChanged) {
                // Mark filtered master data as needing refresh
                state.filteredJobRolesStatus = 'idle';
                state.filteredCompaniesStatus = 'idle';

                // Apply cascading resets using FilterDependencyManager
                const updatedFilters = filterDependencyManager.handleIndustryChange(
                    newFilters.industries!,
                    { ...state.filters, ...newFilters },
                    state.filteredJobRoles,
                    state.filteredCompanies
                );

                state.filters = updatedFilters;
            } else {
                // No industry change, just merge filters normally
                state.filters = { ...state.filters, ...newFilters };
            }

            // Invalidate cache when filters change
            searchCache.clear();
        },
        setSortOptions: (state, action: PayloadAction<SortOptions>) => {
            state.sortOptions = action.payload;
            // Reset to page 1 when sort options change
            state.pagination.page = 1;
            // Invalidate cache
            searchCache.clear();
        },
        setPage: (state, action: PayloadAction<number>) => {
            state.pagination.page = action.payload;
        },
        resetJobsState: (state) => {
            state.status = 'idle';
            state.error = null;
        },
        clearSelectedJob: (state) => {
            state.selectedJob = null;
            state.selectedJobStatus = 'idle';
        },
        clearSimilarJobs: (state) => {
            state.similarJobs = [];
            state.similarJobsStatus = 'idle';
        },
        clearAllFilters: (state) => {
            // Reset all filters to initial state
            state.filters = initialState.filters;

            // Reset pagination to page 1
            state.pagination.page = 1;

            // Reset sort options to default
            state.sortOptions = initialState.sortOptions;

            // Invalidate cache
            searchCache.clear();

            // Clear validation errors
            state.validationErrors = [];
        },
        clearFilterCategory: (state, action: PayloadAction<keyof JobFilters>) => {
            const category = action.payload;

            // Reset the specified category to initial state
            (state.filters as any)[category] = (initialState.filters as any)[category];

            // If clearing industries, trigger cascading resets
            if (category === 'industries') {
                state.filters.jobRoles = [];
                state.filters.companies = [];
                state.filteredJobRolesStatus = 'idle';
                state.filteredCompaniesStatus = 'idle';
            }

            // Invalidate cache
            searchCache.clear();
        }
    },
    extraReducers: (builder) => {
        builder.addCase(fetchRecentJobs.pending, (state) => {
            state.status = 'loading';
        });
        builder.addCase(fetchRecentJobs.fulfilled, (state, action) => {
            state.status = 'succeeded';
            if (action.payload.jobs) {
                state.jobs = action.payload.jobs;
                state.pagination.total = action.payload.count || state.jobs.length;
            }
        });
        builder.addCase(fetchRecentJobs.rejected, (state, action) => {
            state.status = 'failed';
            state.error = action.payload as string;
        });

        // fetchJobs cases
        builder.addCase(fetchJobs.pending, (state) => {
            state.status = 'loading';
            state.error = null;
        });
        builder.addCase(fetchJobs.fulfilled, (state, action) => {
            state.status = 'succeeded';
            if (action.payload.jobs) {
                state.jobs = action.payload.jobs;
                if (action.payload.pagination) {
                    state.pagination.total = action.payload.pagination.total;
                    state.pagination.totalPages = action.payload.pagination.totalPages;
                    state.pagination.page = action.payload.pagination.page;
                    state.pagination.pageSize = action.payload.pagination.pageSize;
                }
            }
        });
        builder.addCase(fetchJobs.rejected, (state, action) => {
            state.status = 'failed';
            state.error = action.payload as string;
        });

        // fetchSkills cases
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

        // fetchIndustries cases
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

        // fetchJobRoles cases
        builder.addCase(fetchJobRoles.pending, (state) => {
            state.jobRolesStatus = 'loading';
        });
        builder.addCase(fetchJobRoles.fulfilled, (state, action) => {
            state.jobRolesStatus = 'succeeded';
            state.jobRoles = action.payload;
        });
        builder.addCase(fetchJobRoles.rejected, (state) => {
            state.jobRolesStatus = 'failed';
        });

        // fetchCompaniesMaster cases
        builder.addCase(fetchCompaniesMaster.pending, (state) => {
            state.companiesStatus = 'loading';
        });
        builder.addCase(fetchCompaniesMaster.fulfilled, (state, action) => {
            state.companiesStatus = 'succeeded';
            state.companies = action.payload;
        });
        builder.addCase(fetchCompaniesMaster.rejected, (state) => {
            state.companiesStatus = 'failed';
        });

        builder.addCase(fetchJobsByCompany.fulfilled, (state, action) => {
            if (action.payload.jobs) {
                state.jobs = action.payload.jobs;
            }
        });

        // fetchJobById cases
        builder.addCase(fetchJobById.pending, (state) => {
            state.selectedJobStatus = 'loading';
            state.error = null;
        });
        builder.addCase(fetchJobById.fulfilled, (state, action) => {
            state.selectedJobStatus = 'succeeded';
            state.selectedJob = action.payload;
        });
        builder.addCase(fetchJobById.rejected, (state, action) => {
            state.selectedJobStatus = 'failed';
            state.error = action.payload as string;
            state.selectedJob = null;
        });

        // fetchSimilarJobs cases
        builder.addCase(fetchSimilarJobs.pending, (state) => {
            state.similarJobsStatus = 'loading';
        });
        builder.addCase(fetchSimilarJobs.fulfilled, (state, action) => {
            state.similarJobsStatus = 'succeeded';
            state.similarJobs = action.payload;
        });
        builder.addCase(fetchSimilarJobs.rejected, (state) => {
            state.similarJobsStatus = 'failed';
            state.similarJobs = [];
        });

        // fetchRecommendedJobs cases
        builder.addCase(fetchRecommendedJobs.fulfilled, (state, action) => {
            state.recommendedJobs = action.payload;
        });

        // fetchFilteredJobRoles cases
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

        // fetchFilteredCompanies cases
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
    }
});

export const { setFilters, setSortOptions, setPage, resetJobsState, clearSelectedJob, clearSimilarJobs, clearAllFilters, clearFilterCategory } = jobsSlice.actions;

// Selectors
export const selectSelectedJob = (state: { jobs: JobsState }) => state.jobs.selectedJob;
export const selectSimilarJobs = (state: { jobs: JobsState }) => state.jobs.similarJobs;
export const selectRecommendedJobs = (state: { jobs: JobsState }) => state.jobs.recommendedJobs;
export const selectJobDetailsLoading = (state: { jobs: JobsState }) => state.jobs.selectedJobStatus === 'loading';
export const selectSimilarJobsLoading = (state: { jobs: JobsState }) => state.jobs.similarJobsStatus === 'loading';
export const selectJobs = (state: { jobs: JobsState }) => state.jobs.jobs;
export const selectFilters = (state: { jobs: JobsState }) => state.jobs.filters;
export const selectSortOptions = (state: { jobs: JobsState }) => state.jobs.sortOptions;
export const selectPagination = (state: { jobs: JobsState }) => state.jobs.pagination;
export const selectJobsStatus = (state: { jobs: JobsState }) => state.jobs.status;
export const selectJobsError = (state: { jobs: JobsState }) => state.jobs.error;
export const selectSkills = (state: { jobs: JobsState }) => state.jobs.skills;
export const selectIndustries = (state: { jobs: JobsState }) => state.jobs.industries;
export const selectCompaniesMaster = (state: { jobs: JobsState }) => state.jobs.companies;
export const selectJobRoles = (state: { jobs: JobsState }) => state.jobs.jobRoles;
export const selectCompaniesStatus = (state: { jobs: JobsState }) => state.jobs.companiesStatus;
export const selectFilteredJobRoles = (state: { jobs: JobsState }) => state.jobs.filteredJobRoles;
export const selectFilteredCompanies = (state: { jobs: JobsState }) => state.jobs.filteredCompanies;
export const selectFilteredJobRolesStatus = (state: { jobs: JobsState }) => state.jobs.filteredJobRolesStatus;
export const selectFilteredCompaniesStatus = (state: { jobs: JobsState }) => state.jobs.filteredCompaniesStatus;
export const selectValidationErrors = (state: { jobs: JobsState }) => state.jobs.validationErrors;

export default jobsSlice.reducer;
