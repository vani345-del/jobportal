import { createSlice, createAsyncThunk, type PayloadAction } from '@reduxjs/toolkit';
import axios from 'axios';

const rawApiUrl = import.meta.env.VITE_API_URL || 'http://localhost:3000';
const API_URL = rawApiUrl.endsWith('/api') ? rawApiUrl : `${rawApiUrl.replace(/\/$/, '')}/api`;

// Types
export interface JobWithDetails {
    id: number;
    userId: number;
    saved: boolean;
    savedDate: string | null;
    applied: boolean;
    appliedDate: string | null;
    interviewed: boolean;
    offered: boolean;
    rejected: boolean;
    updatedOn: string;
    // Job details (directly on the entity)
    apiJobId: string | null;
    jobTitle: string;
    companyName: string;
    companyId: number;
    city: string;
    state: string;
    salaryMin: number;
    salaryMax: number;
    salaryCurrency: string;
    jobMode: string;
    companyLogoUrl: string | null;
    experienceYears: number;
    jobLink: string;
    easyApply: boolean;
    optimizedResumeId?: number | null;
    coverLetterId?: number | null;
}

export interface JobSummary {
    totalTracked: number;
    savedCount: number;
    applicationsSubmitted: number;
    interviewStage: number;
    offeredCount: number;
    hasResume: boolean;
    hasViewedJob: boolean;
    hasApplied: boolean;
    hasInterviewed: boolean;
}

export type TabType = 'all' | 'saved' | 'applied' | 'interviewed' | 'offered' | 'rejected';

interface MyJobsState {
    jobs: JobWithDetails[];
    summary: JobSummary;
    activeTab: TabType;
    status: 'idle' | 'loading' | 'succeeded' | 'failed';
    error: string | null;
    optimisticUpdates: Record<number, Partial<JobWithDetails>>;
}

const initialState: MyJobsState = {
    jobs: [],
    summary: {
        totalTracked: 0,
        savedCount: 0,
        applicationsSubmitted: 0,
        interviewStage: 0,
        offeredCount: 0,
        hasResume: false,
        hasViewedJob: false,
        hasApplied: false,
        hasInterviewed: false,
    },
    activeTab: 'all',
    status: 'idle',
    error: null,
    optimisticUpdates: {},
};

// Async Thunks
export const fetchMyJobs = createAsyncThunk(
    'myJobs/fetchJobs',
    async ({ tab, token }: { tab?: TabType; token: string }, { rejectWithValue }) => {
        try {
            const params = tab && tab !== 'all' ? { tab } : {};
            const response = await axios.get(`${API_URL}/my-jobs`, {
                params,
                headers: { Authorization: `Bearer ${token}` }
            });
            return response.data.data;
        } catch (error: any) {
            return rejectWithValue(error.response?.data?.message || 'Failed to fetch jobs');
        }
    }
);

export const fetchSummary = createAsyncThunk(
    'myJobs/fetchSummary',
    async (token: string, { rejectWithValue }) => {
        try {
            const response = await axios.get(`${API_URL}/my-jobs/summary`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            return response.data.data;
        } catch (error: any) {
            return rejectWithValue(error.response?.data?.message || 'Failed to fetch summary');
        }
    }
);

export const fetchMyJobById = createAsyncThunk(
    'myJobs/fetchJobById',
    async ({ jobId, token }: { jobId: number; token: string }, { rejectWithValue }) => {
        try {
            const response = await axios.get(`${API_URL}/my-jobs/${jobId}`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            return response.data.data;
        } catch (error: any) {
            return rejectWithValue(error.response?.data?.message || 'Failed to fetch tracked job');
        }
    }
);

export const updateJobStatus = createAsyncThunk(
    'myJobs/updateStatus',
    async (
        { jobId, status, token }: { jobId: number; status: string; token: string },
        { rejectWithValue }
    ) => {
        try {
            const response = await axios.patch(`${API_URL}/my-jobs/${jobId}/status`, {
                status,
            }, {
                headers: { Authorization: `Bearer ${token}` }
            });
            return response.data.data;
        } catch (error: any) {
            return rejectWithValue(
                error.response?.data || { message: 'Failed to update job status' }
            );
        }
    }
);

export const createJobTracking = createAsyncThunk(
    'myJobs/createTracking',
    async ({ jobId, token }: { jobId: number; token: string }, { rejectWithValue }) => {
        try {
            const response = await axios.post(`${API_URL}/my-jobs`, { jobId }, {
                headers: { Authorization: `Bearer ${token}` }
            });
            return response.data.data;
        } catch (error: any) {
            return rejectWithValue({
                statusCode: error.response?.status,
                message: error.response?.data?.message || 'Failed to save job',
            });
        }
    }
);

export const ensureJobTracking = createAsyncThunk(
    'myJobs/ensureTracking',
    async ({ jobId, token }: { jobId: number; token: string }, { rejectWithValue }) => {
        try {
            const response = await axios.post(`${API_URL}/my-jobs/ensure`, { jobId }, {
                headers: { Authorization: `Bearer ${token}` }
            });
            return response.data.data;
        } catch (error: any) {
            return rejectWithValue({
                statusCode: error.response?.status,
                message: error.response?.data?.message || 'Failed to ensure job tracking',
            });
        }
    }
);

export const deleteJobTracking = createAsyncThunk(
    'myJobs/deleteTracking',
    async ({ jobId, token }: { jobId: number; token: string }, { rejectWithValue }) => {
        try {
            await axios.delete(`${API_URL}/my-jobs/${jobId}`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            return jobId;
        } catch (error: any) {
            return rejectWithValue(
                error.response?.data?.message || 'Failed to remove job'
            );
        }
    }
);

export const markJobViewed = createAsyncThunk(
    'myJobs/markViewed',
    async ({ jobId, token }: { jobId: number; token: string }, { rejectWithValue }) => {
        try {
            await axios.patch(`${API_URL}/my-jobs/${jobId}/viewed`, {}, {
                headers: { Authorization: `Bearer ${token}` }
            });
            return jobId;
        } catch (error: any) {
            return rejectWithValue(error.response?.data?.message || 'Failed to mark job as viewed');
        }
    }
);

// Helper functions
function applyStatusChange(job: JobWithDetails, status: string): Partial<JobWithDetails> {
    const now = new Date().toISOString();
    const updates: Partial<JobWithDetails> = { updatedOn: now };

    switch (status) {
        case 'saved':
            updates.saved = true;
            updates.savedDate = now;
            break;
        case 'applied':
            updates.applied = true;
            updates.appliedDate = now;
            break;
        case 'interviewed':
            updates.interviewed = true;
            updates.applied = true;
            if (!job.appliedDate) updates.appliedDate = now;
            break;
        case 'offered':
            updates.offered = true;
            updates.interviewed = true;
            updates.applied = true;
            if (!job.appliedDate) updates.appliedDate = now;
            break;
        case 'rejected':
            updates.rejected = true;
            updates.interviewed = true;
            updates.applied = true;
            if (!job.appliedDate) updates.appliedDate = now;
            break;
    }

    return updates;
}

function updateSummaryCounts(
    state: MyJobsState,
    newStatus: string,
    previousStatus: Partial<JobWithDetails>
): void {
    // Decrement old counts
    if (previousStatus.applied) state.summary.applicationsSubmitted--;
    if (previousStatus.interviewed && !previousStatus.offered && !previousStatus.rejected) {
        state.summary.interviewStage--;
    }

    // Increment new counts
    if (newStatus === 'applied' || newStatus === 'interviewed' || newStatus === 'offered' || newStatus === 'rejected') {
        state.summary.applicationsSubmitted++;
    }
    if (newStatus === 'interviewed') {
        state.summary.interviewStage++;
    }
}

function recalculateSummary(state: MyJobsState): void {
    state.summary.totalTracked = state.jobs.length;
    state.summary.savedCount = state.jobs.filter((j) => j.saved).length;
    state.summary.applicationsSubmitted = state.jobs.filter((j) => j.applied).length;
    state.summary.interviewStage = state.jobs.filter((j) => j.interviewed && !j.offered && !j.rejected).length;
    state.summary.offeredCount = state.jobs.filter((j) => j.offered).length;
}

const myJobsSlice = createSlice({
    name: 'myJobs',
    initialState,
    reducers: {
        setActiveTab: (state, action: PayloadAction<TabType>) => {
            state.activeTab = action.payload;
        },
        updateJobStatusOptimistic: (
            state,
            action: PayloadAction<{
                jobId: number;
                status: string;
                previousStatus: Partial<JobWithDetails>;
            }>
        ) => {
            const { jobId, status, previousStatus } = action.payload;

            // Store previous state for rollback
            state.optimisticUpdates[jobId] = previousStatus;

            // Find and update job
            const job = state.jobs.find((j) => j.id === jobId);
            if (job) {
                const updates = applyStatusChange(job, status);
                Object.assign(job, updates);

                // Update summary counts optimistically
                updateSummaryCounts(state, status, previousStatus);
            }
        },
        updateJobStatusRollback: (state, action: PayloadAction<{ jobId: number }>) => {
            const { jobId } = action.payload;
            const previousStatus = state.optimisticUpdates[jobId];

            if (previousStatus) {
                const job = state.jobs.find((j) => j.id === jobId);
                if (job) {
                    // Restore previous state
                    Object.assign(job, previousStatus);

                    // Recalculate summary from actual data
                    recalculateSummary(state);
                }
                delete state.optimisticUpdates[jobId];
            }
        },
    },
    extraReducers: (builder) => {
        builder
            // fetchMyJobs
            .addCase(fetchMyJobs.pending, (state) => {
                state.status = 'loading';
            })
            .addCase(fetchMyJobs.fulfilled, (state, action) => {
                state.status = 'succeeded';
                state.jobs = action.payload;
            })
            .addCase(fetchMyJobs.rejected, (state, action) => {
                state.status = 'failed';
                state.error = action.payload as string;
            })
            // fetchSummary
            .addCase(fetchSummary.fulfilled, (state, action) => {
                state.summary = action.payload;
            })
            // updateJobStatus
            .addCase(updateJobStatus.fulfilled, (state, action) => {
                const job = state.jobs.find((j) => j.id === action.payload.id);
                if (job) {
                    Object.assign(job, action.payload);
                }
                delete state.optimisticUpdates[action.payload.id];
            })
            .addCase(updateJobStatus.rejected, (state, action) => {
                state.error = (action.payload as any)?.message || 'Update failed';
            })
            // createJobTracking
            .addCase(createJobTracking.fulfilled, (state, action) => {
                state.jobs.push(action.payload);
                state.summary.totalTracked++;
            })
            // ensureJobTracking
            .addCase(ensureJobTracking.fulfilled, (state, action) => {
                const existingIndex = state.jobs.findIndex((j) => j.id === action.payload.id);
                if (existingIndex >= 0) {
                    state.jobs[existingIndex] = action.payload;
                } else {
                    state.jobs.push(action.payload);
                    state.summary.totalTracked++;
                }
            })
            // deleteJobTracking
            .addCase(deleteJobTracking.fulfilled, (state, action) => {
                state.jobs = state.jobs.filter((j) => j.id !== action.payload);
                state.summary.totalTracked--;
            });
    },
});

export const { setActiveTab, updateJobStatusOptimistic, updateJobStatusRollback } =
    myJobsSlice.actions;

// Selectors
export const selectMyJobs = (state: { myJobs: MyJobsState }) => state.myJobs.jobs;
export const selectSummary = (state: { myJobs: MyJobsState }) => state.myJobs.summary;
export const selectActiveTab = (state: { myJobs: MyJobsState }) => state.myJobs.activeTab;
export const selectMyJobsStatus = (state: { myJobs: MyJobsState }) => state.myJobs.status;
export const selectMyJobsError = (state: { myJobs: MyJobsState }) => state.myJobs.error;

export default myJobsSlice.reducer;
