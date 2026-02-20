import { createSlice, createAsyncThunk, type PayloadAction } from '@reduxjs/toolkit';
import axios from 'axios';

// Define the Job Interface based on RawJob entity and frontend needs
export interface Job {
    id: number;
    role: string;
    company: string;
    logo: string;
    location: string;
    type: string;
    salary: string;
    experience: string;
    posted: string;
    tags: string[];
    featured: boolean;
    description?: string;
    requirements?: string;
    benefits?: string;
}

interface JobsState {
    jobs: Job[];
    selectedJob: Job | null;
    status: 'idle' | 'loading' | 'succeeded' | 'failed';
    error: string | null;
    filters: {
        search: string;
        location: string;
        type: string[];
        experience: string[];
    };
    pagination: {
        page: number;
        limit: number;
        total: number;
    }
}

const initialState: JobsState = {
    jobs: [],
    selectedJob: null,
    status: 'idle',
    error: null,
    filters: {
        search: '',
        location: '',
        type: [],
        experience: []
    },
    pagination: {
        page: 1,
        limit: 20,
        total: 0
    }
};

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000/api';

// Async Thunks
export const fetchRecentJobs = createAsyncThunk(
    'jobs/fetchRecent',
    async ({ limit = 20, offset = 0 }: { limit?: number; offset?: number }, { rejectWithValue }) => {
        try {
            // Use the endpoint we verified: /jobs/recent
            // Note: The controller returns { success: true, count: number, jobs: RawJob[] }
            // We need to transform RawJob[] to our Job interface if the backend doesn't do it perfectly
            // But based on our plan, we might need a specific endpoint or use existing and transform here.
            // Let's use the /jobs/recent endpoint which returns RawJobs with Company relation.

            // Wait, the controller code showed /jobs/recent returns RawJob[].
            // We can also use /companies/:id to get jobs, or we can use the apify service to get data.
            // Actually, the user wants "frontend data must be fetched only from the backend database".

            const response = await axios.get(`${API_URL}/jobs/recent`, {
                params: { limit, offset }
            });
            return response.data;
        } catch (error: any) {
            return rejectWithValue(error.response?.data?.message || 'Failed to fetch jobs');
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

const jobsSlice = createSlice({
    name: 'jobs',
    initialState,
    reducers: {
        setFilters: (state, action: PayloadAction<Partial<JobsState['filters']>>) => {
            state.filters = { ...state.filters, ...action.payload };
        },
        setPage: (state, action: PayloadAction<number>) => {
            state.pagination.page = action.payload;
        },
        resetJobsState: (state) => {
            state.status = 'idle';
            state.error = null;
        }
    },
    extraReducers: (builder) => {
        // Fetch Recent Jobs
        builder.addCase(fetchRecentJobs.pending, (state) => {
            state.status = 'loading';
        });
        builder.addCase(fetchRecentJobs.fulfilled, (state, action) => {
            state.status = 'succeeded';
            // Transform backend data to frontend model if necessary
            // The backend returns { success: true, count: number, jobs: RawJob[] }
            // We need to map RawJob to Job
            if (action.payload.jobs) {
                state.jobs = action.payload.jobs.map((job: any) => ({
                    id: job.id,
                    role: job.job_title || job.role,
                    company: job.company?.company_name || 'Unknown',
                    logo: job.company?.logo_url || '',
                    location: [job.city, job.state, job.country].filter(Boolean).join(', ') || 'Remote',
                    type: job.job_work_mode || 'Full Time',
                    salary: job.salary_min && job.salary_max
                        ? `$${job.salary_min.toLocaleString()} - $${job.salary_max.toLocaleString()}`
                        : 'Not Specified',
                    experience: job.experience_years ? `${job.experience_years} Yrs Exp` : 'Exp. N/A',
                    posted: new Date(job.created_on).toLocaleDateString(),
                    tags: job.skills || [],
                    featured: job.company?.featured || false,
                    description: job.job_description,
                    requirements: job.requirements,
                    benefits: job.job_benefits
                }));
                state.pagination.total = action.payload.count || state.jobs.length;
            }
        });
        builder.addCase(fetchRecentJobs.rejected, (state, action) => {
            state.status = 'failed';
            state.error = action.payload as string;
        });

        // Fetch Jobs By Company (Re-using similar logic if needed for specific company pages or filtering)
        builder.addCase(fetchJobsByCompany.fulfilled, (state, action) => {
            if (action.payload.jobs) {
                // We might want to append or replace depending on context. For now, replacing.
                state.jobs = action.payload.jobs; // This endpoint already returns mapped data!
            }
        });
    }
});

export const { setFilters, setPage, resetJobsState } = jobsSlice.actions;
export default jobsSlice.reducer;
