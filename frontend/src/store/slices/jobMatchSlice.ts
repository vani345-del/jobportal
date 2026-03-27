import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import type { PayloadAction } from '@reduxjs/toolkit';
import {
    jobMatchApi,
    type CreateJobMatchDto,
    type UpdateJobMatchStatusDto,
    type JobMatchResult,
    type SavedJob,
    type ResumeItem,
} from '../../services/jobMatchApi';

// ─── State ───────────────────────────────────────────────────────────────────

interface JobMatchState {
    // Analyzer form state
    selectedJob: SavedJob | null;
    selectedResumeId: number | null;
    jobDescriptionText: string;
    jobTitle: string;
    jobDescriptionSource: 'manual' | 'saved_job';

    // Lists for selection
    savedJobs: SavedJob[];
    resumes: ResumeItem[];
    savedJobsLoading: boolean;
    resumesLoading: boolean;

    // Analysis
    analysisLoading: boolean;
    analysisError: string | null;
    currentResult: JobMatchResult | null;

    // History
    history: JobMatchResult[];
    historyTotal: number;
    historyLoading: boolean;
    historyError: string | null;

    // Selected history item for detail panel
    selectedHistoryId: number | null;
    selectedHistoryResult: JobMatchResult | null;
    selectedHistoryLoading: boolean;
}

const initialState: JobMatchState = {
    selectedJob: null,
    selectedResumeId: null,
    jobDescriptionText: '',
    jobTitle: '',
    jobDescriptionSource: 'manual',

    savedJobs: [],
    resumes: [],
    savedJobsLoading: false,
    resumesLoading: false,

    analysisLoading: false,
    analysisError: null,
    currentResult: null,

    history: [],
    historyTotal: 0,
    historyLoading: false,
    historyError: null,

    selectedHistoryId: null,
    selectedHistoryResult: null,
    selectedHistoryLoading: false,
};

// ─── Async Thunks ─────────────────────────────────────────────────────────────

export const startJobMatchAnalysis = createAsyncThunk(
    'jobMatch/analyze',
    async ({ dto, token }: { dto: CreateJobMatchDto; token: string }, { rejectWithValue }) => {
        try {
            const res = await jobMatchApi.analyze(dto, token);
            return res.data.data;
        } catch (err: any) {
            return rejectWithValue(err.response?.data?.message || err.message || 'Analysis failed');
        }
    },
);

export const fetchJobMatchHistory = createAsyncThunk(
    'jobMatch/fetchHistory',
    async ({ token, limit, offset }: { token: string; limit?: number; offset?: number }, { rejectWithValue }) => {
        try {
            const res = await jobMatchApi.getHistory(token, limit, offset);
            return { data: res.data.data, total: res.data.total };
        } catch (err: any) {
            return rejectWithValue(err.response?.data?.message || err.message || 'Failed to load history');
        }
    },
);

export const fetchJobMatchResult = createAsyncThunk(
    'jobMatch/fetchResult',
    async ({ id, token }: { id: number; token: string }, { rejectWithValue }) => {
        try {
            const res = await jobMatchApi.getResult(id, token);
            return res.data.data;
        } catch (err: any) {
            return rejectWithValue(err.response?.data?.message || err.message || 'Failed to load result');
        }
    },
);

export const fetchHistoryDetail = createAsyncThunk(
    'jobMatch/fetchHistoryDetail',
    async ({ id, token }: { id: number; token: string }, { rejectWithValue }) => {
        try {
            const res = await jobMatchApi.getResult(id, token);
            return res.data.data;
        } catch (err: any) {
            return rejectWithValue(err.response?.data?.message || err.message || 'Failed to load detail');
        }
    },
);

export const updateJobMatchStatus = createAsyncThunk(
    'jobMatch/updateStatus',
    async (
        { id, dto, token }: { id: number; dto: UpdateJobMatchStatusDto; token: string },
        { rejectWithValue },
    ) => {
        try {
            const res = await jobMatchApi.updateStatus(id, dto, token);
            return res.data.data;
        } catch (err: any) {
            return rejectWithValue(err.response?.data?.message || err.message || 'Update failed');
        }
    },
);

export const fetchSavedJobsForMatch = createAsyncThunk(
    'jobMatch/fetchSavedJobs',
    async (token: string, { rejectWithValue }) => {
        try {
            const res = await jobMatchApi.getSavedJobs(token);
            return res.data.data;
        } catch (err: any) {
            return rejectWithValue(err.response?.data?.message || err.message || 'Failed to load saved jobs');
        }
    },
);

export const applyFromMatch = createAsyncThunk(
    'jobMatch/applyFromMatch',
    async ({ id, token }: { id: number; token: string }, { rejectWithValue }) => {
        try {
            const res = await jobMatchApi.applyFromMatch(id, token);
            return { result: res.data.data, jobLink: res.data.jobLink };
        } catch (err: any) {
            return rejectWithValue(err.response?.data?.message || err.message || 'Failed to apply');
        }
    },
);

export const fetchResumesForMatch = createAsyncThunk(
    'jobMatch/fetchResumes',
    async (token: string, { rejectWithValue }) => {
        try {
            const res = await jobMatchApi.getResumes(token);
            return res.data.data;
        } catch (err: any) {
            return rejectWithValue(err.response?.data?.message || err.message || 'Failed to load resumes');
        }
    },
);

// ─── Slice ────────────────────────────────────────────────────────────────────

const jobMatchSlice = createSlice({
    name: 'jobMatch',
    initialState,
    reducers: {
        setJobDescriptionText(state, action: PayloadAction<string>) {
            state.jobDescriptionText = action.payload;
        },
        setJobTitle(state, action: PayloadAction<string>) {
            state.jobTitle = action.payload;
        },
        setJobDescriptionSource(state, action: PayloadAction<'manual' | 'saved_job'>) {
            state.jobDescriptionSource = action.payload;
        },
        selectSavedJob(state, action: PayloadAction<SavedJob>) {
            state.selectedJob = action.payload;
            state.jobTitle = action.payload.jobTitle;
            state.jobDescriptionText = action.payload.jobDescription || '';
            state.jobDescriptionSource = 'saved_job';
        },
        clearSavedJobSelection(state) {
            state.selectedJob = null;
            state.jobDescriptionSource = 'manual';
        },
        setSelectedResumeId(state, action: PayloadAction<number | null>) {
            state.selectedResumeId = action.payload;
        },
        clearAnalysis(state) {
            state.currentResult = null;
            state.analysisError = null;
            state.analysisLoading = false;
        },
        resetAnalyzerForm(state) {
            state.selectedJob = null;
            state.selectedResumeId = null;
            state.jobDescriptionText = '';
            state.jobTitle = '';
            state.jobDescriptionSource = 'manual';
            state.currentResult = null;
            state.analysisError = null;
        },
        setSelectedHistoryId(state, action: PayloadAction<number | null>) {
            state.selectedHistoryId = action.payload;
            if (action.payload === null) {
                state.selectedHistoryResult = null;
            }
        },
    },
    extraReducers: builder => {
        // Analyze
        builder
            .addCase(startJobMatchAnalysis.pending, state => {
                state.analysisLoading = true;
                state.analysisError = null;
                state.currentResult = null;
            })
            .addCase(startJobMatchAnalysis.fulfilled, (state, action) => {
                state.analysisLoading = false;
                state.currentResult = action.payload;
            })
            .addCase(startJobMatchAnalysis.rejected, (state, action) => {
                state.analysisLoading = false;
                state.analysisError = action.payload as string;
            });

        // History
        builder
            .addCase(fetchJobMatchHistory.pending, state => {
                state.historyLoading = true;
                state.historyError = null;
            })
            .addCase(fetchJobMatchHistory.fulfilled, (state, action) => {
                state.historyLoading = false;
                state.history = action.payload.data;
                state.historyTotal = action.payload.total;
            })
            .addCase(fetchJobMatchHistory.rejected, (state, action) => {
                state.historyLoading = false;
                state.historyError = action.payload as string;
            });

        // Fetch single result (for results page)
        builder
            .addCase(fetchJobMatchResult.fulfilled, (state, action) => {
                state.currentResult = action.payload;
            });

        // Fetch history detail (for side panel)
        builder
            .addCase(fetchHistoryDetail.pending, state => {
                state.selectedHistoryLoading = true;
            })
            .addCase(fetchHistoryDetail.fulfilled, (state, action) => {
                state.selectedHistoryLoading = false;
                state.selectedHistoryResult = action.payload;
            })
            .addCase(fetchHistoryDetail.rejected, state => {
                state.selectedHistoryLoading = false;
            });

        // Apply from match
        builder.addCase(applyFromMatch.fulfilled, (state, action) => {
            const updated = action.payload.result;
            if (state.currentResult?.id === updated.id) state.currentResult = updated;
            const idx = state.history.findIndex(h => h.id === updated.id);
            if (idx !== -1) state.history[idx] = updated;
        });

        // Update status
        builder.addCase(updateJobMatchStatus.fulfilled, (state, action) => {
            const updated = action.payload;
            const idx = state.history.findIndex(h => h.id === updated.id);
            if (idx !== -1) state.history[idx] = updated;
            if (state.currentResult?.id === updated.id) state.currentResult = updated;
            if (state.selectedHistoryResult?.id === updated.id) state.selectedHistoryResult = updated;
        });

        // Saved jobs
        builder
            .addCase(fetchSavedJobsForMatch.pending, state => { state.savedJobsLoading = true; })
            .addCase(fetchSavedJobsForMatch.fulfilled, (state, action) => {
                state.savedJobsLoading = false;
                // Deduplicate by id in case the API returns duplicates
                const seen = new Set<number>();
                state.savedJobs = (action.payload as typeof state.savedJobs).filter(j => {
                    if (seen.has(j.id)) return false;
                    seen.add(j.id);
                    return true;
                });
            })
            .addCase(fetchSavedJobsForMatch.rejected, state => { state.savedJobsLoading = false; });

        // Resumes
        builder
            .addCase(fetchResumesForMatch.pending, state => { state.resumesLoading = true; })
            .addCase(fetchResumesForMatch.fulfilled, (state, action) => {
                state.resumesLoading = false;
                state.resumes = action.payload;
                // Auto-select default resume
                const defaultResume = action.payload.find(r => r.is_default);
                if (defaultResume && !state.selectedResumeId) {
                    state.selectedResumeId = defaultResume.id;
                }
            })
            .addCase(fetchResumesForMatch.rejected, state => { state.resumesLoading = false; });
    },
});

export const {
    setJobDescriptionText,
    setJobTitle,
    setJobDescriptionSource,
    selectSavedJob,
    clearSavedJobSelection,
    setSelectedResumeId,
    clearAnalysis,
    resetAnalyzerForm,
    setSelectedHistoryId,
} = jobMatchSlice.actions;

export default jobMatchSlice.reducer;
