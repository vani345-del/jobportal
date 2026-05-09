import { createSlice, createAsyncThunk, type PayloadAction } from '@reduxjs/toolkit';
import { resumeBuilderApi, type OptimizeResumeDto, type ResumeListItem, type Resume } from '../../../pages/job-seeker/resume-builder/api/resumeBuilderApi';

// Types
export interface JobContext {
    jobTitle: string;
    jobDescription: string;
    source: 'manual' | 'job-listing';
    jobId?: number;
    /** Present when coming from the Job Match flow (jobMatchResultId in URL param) */
    jobMatchResultId?: number;
    /** True when coming from a job-card "Tailor Resume" button */
    isTailoredResumeFlow?: boolean;
}

/**
 * Stable error codes the backend can send in 4xx responses so the UI can
 * render category-specific call-to-action buttons without resorting to
 * fragile string matching on the human-readable message.
 */
export type JobOptimizerErrorCode = 'RESUME_TEXT_UNREADABLE';

export interface JobOptimizerState {
    jobContext: JobContext | null;
    selectedResumeId: number | null;
    selectedTemplateId: number | null;
    optimizationStatus: 'idle' | 'optimizing' | 'succeeded' | 'failed';
    optimizedResumeId: number | null;
    error: string | null;
    errorCode: JobOptimizerErrorCode | null;
    userResumes: ResumeListItem[];
    isLoadingResumes: boolean;
    resumesError: string | null;
    uploadStatus: 'idle' | 'uploading' | 'succeeded' | 'failed';
    uploadError: string | null;
    reusedExistingOptimization: boolean;
    sourceResumeSnapshot: Resume | null;
    templateSections: string[];
}

const initialState: JobOptimizerState = {
    jobContext: null,
    selectedResumeId: null,
    selectedTemplateId: null,
    optimizationStatus: 'idle',
    optimizedResumeId: null,
    error: null,
    errorCode: null,
    userResumes: [],
    isLoadingResumes: false,
    resumesError: null,
    uploadStatus: 'idle',
    uploadError: null,
    reusedExistingOptimization: false,
    sourceResumeSnapshot: null,
    templateSections: [],
};

// Async thunks
export const optimizeResume = createAsyncThunk<
    any,
    { dto: OptimizeResumeDto; token: string },
    { rejectValue: { message: string; code: JobOptimizerErrorCode | null } }
>(
    'jobOptimizer/optimizeResume',
    async ({ dto, token }, { rejectWithValue }) => {
        try {
            const response = await resumeBuilderApi.optimizeResume(dto, token);
            return response.data.data;
        } catch (error: any) {
            // Backend may return either a plain string `message` or a structured
            // object body of the form { code, message } (see RESUME_TEXT_UNREADABLE
            // in ai-optimizer.service.ts). Handle both shapes safely.
            const data = error.response?.data;
            const rawMsg = data?.message;
            const message = Array.isArray(rawMsg)
                ? rawMsg.join(', ')
                : (typeof rawMsg === 'string' && rawMsg) || 'Failed to optimize resume';
            const code: JobOptimizerErrorCode | null =
                typeof data?.code === 'string' ? (data.code as JobOptimizerErrorCode) : null;
            return rejectWithValue({ message, code });
        }
    }
);

export const fetchOptimizerResumes = createAsyncThunk(
    'jobOptimizer/fetchOptimizerResumes',
    async (token: string, { rejectWithValue }) => {
        try {
            const response = await resumeBuilderApi.fetchUserResumesForSelection(token);
            return response.data.data;
        } catch (error: any) {
            return rejectWithValue(
                error.response?.data?.message || 'Failed to fetch resumes'
            );
        }
    }
);

export const uploadOptimizerResume = createAsyncThunk(
    'jobOptimizer/uploadOptimizerResume',
    async ({ file, token }: { file: File; token: string }, { rejectWithValue }) => {
        try {
            const response = await resumeBuilderApi.uploadResumeForOptimizer(file, token);
            return response.data.data;
        } catch (error: any) {
            return rejectWithValue(
                error.response?.data?.message || 'Failed to upload resume'
            );
        }
    }
);

const jobOptimizerSlice = createSlice({
    name: 'jobOptimizer',
    initialState,
    reducers: {
        setJobContext: (state, action: PayloadAction<JobContext>) => {
            state.jobContext = action.payload;
        },
        setSelectedResumeId: (state, action: PayloadAction<number>) => {
            state.selectedResumeId = action.payload;
        },
        setSelectedTemplateId: (state, action: PayloadAction<number>) => {
            state.selectedTemplateId = action.payload;
        },
        setOptimizationStatus: (
            state,
            action: PayloadAction<'idle' | 'optimizing' | 'succeeded' | 'failed'>
        ) => {
            state.optimizationStatus = action.payload;
        },
        setOptimizedResumeId: (state, action: PayloadAction<number>) => {
            state.optimizedResumeId = action.payload;
        },
        setError: (state, action: PayloadAction<string | null>) => {
            state.error = action.payload;
            // Plain string errors don't carry a structured code; clear any prior code.
            state.errorCode = null;
        },
        startOptimization: (state) => {
            state.optimizationStatus = 'optimizing';
            state.error = null;
            state.errorCode = null;
            state.reusedExistingOptimization = false;
        },
        optimizationSucceeded: (state, action: PayloadAction<number>) => {
            state.optimizationStatus = 'succeeded';
            state.optimizedResumeId = action.payload;
            state.error = null;
            state.errorCode = null;
        },
        optimizationFailed: (state, action: PayloadAction<string>) => {
            state.optimizationStatus = 'failed';
            state.error = action.payload;
            state.errorCode = null;
        },
        clearUploadError: (state) => {
            state.uploadError = null;
            state.uploadStatus = 'idle';
        },
        setSourceResumeSnapshot: (state, action: PayloadAction<Resume | null>) => {
            state.sourceResumeSnapshot = action.payload;
        },
        setTemplateSections: (state, action: PayloadAction<string[]>) => {
            state.templateSections = action.payload;
        },
        resetOptimizationRunState: (state) => {
            state.selectedTemplateId = null;
            state.optimizationStatus = 'idle';
            state.optimizedResumeId = null;
            state.error = null;
            state.reusedExistingOptimization = false;
            state.sourceResumeSnapshot = null;
            state.templateSections = [];
        },
        resetJobOptimizer: () => initialState,
    },
    extraReducers: (builder) => {
        // optimizeResume thunk
        builder
            .addCase(optimizeResume.pending, (state) => {
                state.optimizationStatus = 'optimizing';
                state.error = null;
                state.errorCode = null;
                state.reusedExistingOptimization = false;
            })
            .addCase(optimizeResume.fulfilled, (state, action) => {
                state.optimizationStatus = 'succeeded';
                state.optimizedResumeId = action.payload.id;
                state.error = null;
                state.errorCode = null;
                state.reusedExistingOptimization = Boolean(action.payload.reused_existing);
                state.templateSections = action.payload.template_sections || [];
            })
            .addCase(optimizeResume.rejected, (state, action) => {
                state.optimizationStatus = 'failed';
                // action.payload is { message, code } when produced by rejectWithValue;
                // it can be undefined if the thunk threw before reaching the catch.
                const payload = action.payload as { message: string; code: JobOptimizerErrorCode | null } | undefined;
                state.error = payload?.message || (action.error?.message || 'Failed to optimize resume');
                state.errorCode = payload?.code ?? null;
                state.reusedExistingOptimization = false;
            });

        // fetchOptimizerResumes thunk
        builder
            .addCase(fetchOptimizerResumes.pending, (state) => {
                state.isLoadingResumes = true;
                state.resumesError = null;
            })
            .addCase(fetchOptimizerResumes.fulfilled, (state, action) => {
                state.isLoadingResumes = false;
                state.userResumes = action.payload;
                state.resumesError = null;
            })
            .addCase(fetchOptimizerResumes.rejected, (state, action) => {
                state.isLoadingResumes = false;
                state.resumesError = action.payload as string;
            });

        // uploadOptimizerResume thunk
        builder
            .addCase(uploadOptimizerResume.pending, (state) => {
                state.uploadStatus = 'uploading';
                state.uploadError = null;
            })
            .addCase(uploadOptimizerResume.fulfilled, (state, action) => {
                state.uploadStatus = 'succeeded';
                state.uploadError = null;
                // Prepend the uploaded resume to the list
                const uploaded = action.payload;
                state.userResumes.unshift({
                    id: uploaded.id,
                    headline: uploaded.headline || uploaded.file_name || 'Uploaded Resume',
                    created_on: uploaded.created_on,
                    updated_on: uploaded.created_on,
                    completeness_percent: 100,
                    template_name: '',
                    file_name: uploaded.file_name,
                    is_manual: true,
                });
                // Auto-select the uploaded resume
                state.selectedResumeId = uploaded.id;
            })
            .addCase(uploadOptimizerResume.rejected, (state, action) => {
                state.uploadStatus = 'failed';
                state.uploadError = action.payload as string;
            });
    },
});

export const {
    setJobContext,
    setSelectedResumeId,
    setSelectedTemplateId,
    setOptimizationStatus,
    setOptimizedResumeId,
    setError,
    startOptimization,
    optimizationSucceeded,
    optimizationFailed,
    clearUploadError,
    setSourceResumeSnapshot,
    setTemplateSections,
    resetOptimizationRunState,
    resetJobOptimizer,
} = jobOptimizerSlice.actions;

// Selectors
export const selectJobContext = (state: { jobOptimizer: JobOptimizerState }) =>
    state.jobOptimizer.jobContext;
export const selectSelectedResumeId = (state: { jobOptimizer: JobOptimizerState }) =>
    state.jobOptimizer.selectedResumeId;
export const selectJobOptimizerTemplateId = (state: { jobOptimizer: JobOptimizerState }) =>
    state.jobOptimizer.selectedTemplateId;
export const selectOptimizationStatus = (state: { jobOptimizer: JobOptimizerState }) =>
    state.jobOptimizer.optimizationStatus;
export const selectOptimizedResumeId = (state: { jobOptimizer: JobOptimizerState }) =>
    state.jobOptimizer.optimizedResumeId;
export const selectJobOptimizerError = (state: { jobOptimizer: JobOptimizerState }) =>
    state.jobOptimizer.error;
export const selectJobOptimizerErrorCode = (state: { jobOptimizer: JobOptimizerState }) =>
    state.jobOptimizer.errorCode;
export const selectUserResumes = (state: { jobOptimizer: JobOptimizerState }) =>
    state.jobOptimizer.userResumes;
export const selectIsLoadingResumes = (state: { jobOptimizer: JobOptimizerState }) =>
    state.jobOptimizer.isLoadingResumes;
export const selectOptimizerResumesError = (state: { jobOptimizer: JobOptimizerState }) =>
    state.jobOptimizer.resumesError;
export const selectUploadStatus = (state: { jobOptimizer: JobOptimizerState }) =>
    state.jobOptimizer.uploadStatus;
export const selectUploadError = (state: { jobOptimizer: JobOptimizerState }) =>
    state.jobOptimizer.uploadError;
export const selectReusedExistingOptimization = (state: { jobOptimizer: JobOptimizerState }) =>
    state.jobOptimizer.reusedExistingOptimization;
export const selectSourceResumeSnapshot = (state: { jobOptimizer: JobOptimizerState }) =>
    state.jobOptimizer.sourceResumeSnapshot;
export const selectTemplateSections = (state: { jobOptimizer: JobOptimizerState }) =>
    state.jobOptimizer.templateSections;

export default jobOptimizerSlice.reducer;
