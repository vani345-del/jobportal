import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import { resumeBuilderApi, type Resume, type CreateResumeDto, type UpdateResumeDto } from '../../../pages/job-seeker/resume-builder/api/resumeBuilderApi';

interface ResumesState {
    resumes: Resume[];
    currentResume: Resume | null;
    status: 'idle' | 'loading' | 'succeeded' | 'failed';
    error: string | null;
}

const initialState: ResumesState = {
    resumes: [],
    currentResume: null,
    status: 'idle',
    error: null,
};

export const fetchUserResumes = createAsyncThunk(
    'resumes/fetchUserResumes',
    async (token: string, { rejectWithValue }) => {
        try {
            const response = await resumeBuilderApi.fetchUserResumes(token);
            return response.data.data;
        } catch (error: any) {
            return rejectWithValue(error.response?.data?.message || 'Failed to fetch resumes');
        }
    }
);

export const fetchResumeById = createAsyncThunk(
    'resumes/fetchResumeById',
    async ({ id, token }: { id: number; token: string }, { rejectWithValue }) => {
        try {
            const response = await resumeBuilderApi.fetchResume(id, token);
            return response.data.data;
        } catch (error: any) {
            return rejectWithValue(error.response?.data?.message || 'Failed to fetch resume');
        }
    }
);

export const createResume = createAsyncThunk(
    'resumes/createResume',
    async ({ dto, token }: { dto: CreateResumeDto; token: string }, { rejectWithValue }) => {
        try {
            const response = await resumeBuilderApi.createResume(dto, token);
            return response.data.data;
        } catch (error: any) {
            return rejectWithValue(error.response?.data?.message || 'Failed to create resume');
        }
    }
);


export const updateResume = createAsyncThunk(
    'resumes/updateResume',
    async ({ id, dto, token }: { id: number; dto: UpdateResumeDto; token: string }, { rejectWithValue }) => {
        try {
            const response = await resumeBuilderApi.updateResume(id, dto, token);
            return response.data.data;
        } catch (error: any) {
            return rejectWithValue(error.response?.data?.message || 'Failed to update resume');
        }
    }
);

export const deleteResume = createAsyncThunk(
    'resumes/deleteResume',
    async ({ id, token }: { id: number; token: string }, { rejectWithValue }) => {
        try {
            await resumeBuilderApi.deleteResume(id, token);
            return id;
        } catch (error: any) {
            return rejectWithValue(error.response?.data?.message || 'Failed to delete resume');
        }
    }
);

export const finishResume = createAsyncThunk(
    'resumes/finishResume',
    async ({ id, token }: { id: number; token: string }, { rejectWithValue }) => {
        try {
            const response = await resumeBuilderApi.finishResume(id, token);
            return response.data.data;
        } catch (error: any) {
            return rejectWithValue(error.response?.data?.message || 'Failed to finish resume');
        }
    }
);

const resumesSlice = createSlice({
    name: 'resumes',
    initialState,
    reducers: {
        clearCurrentResume: (state) => {
            state.currentResume = null;
        },
        clearError: (state) => {
            state.error = null;
        },
    },
    extraReducers: (builder) => {
        builder
            // Fetch user resumes
            .addCase(fetchUserResumes.pending, (state) => {
                state.status = 'loading';
                state.error = null;
            })
            .addCase(fetchUserResumes.fulfilled, (state, action) => {
                state.status = 'succeeded';
                state.resumes = action.payload;
            })
            .addCase(fetchUserResumes.rejected, (state, action) => {
                state.status = 'failed';
                state.error = action.payload as string;
            })
            // Fetch resume by ID
            .addCase(fetchResumeById.pending, (state) => {
                state.status = 'loading';
                state.error = null;
            })
            .addCase(fetchResumeById.fulfilled, (state, action) => {
                state.status = 'succeeded';
                state.currentResume = action.payload;
            })
            .addCase(fetchResumeById.rejected, (state, action) => {
                state.status = 'failed';
                state.error = action.payload as string;
            })
            // Create resume
            .addCase(createResume.pending, (state) => {
                state.status = 'loading';
                state.error = null;
            })
            .addCase(createResume.fulfilled, (state, action) => {
                state.status = 'succeeded';
                state.currentResume = action.payload;
                const exists = state.resumes.some(r => r.id === action.payload.id);
                if (!exists) {
                    state.resumes.unshift(action.payload);
                }
            })
            .addCase(createResume.rejected, (state, action) => {
                state.status = 'failed';
                state.error = action.payload as string;
            })
            // Update resume
            .addCase(updateResume.pending, (state) => {
                state.error = null;
            })
            .addCase(updateResume.fulfilled, (state, action) => {
                state.currentResume = action.payload;
                const index = state.resumes.findIndex((r) => r.id === action.payload.id);
                if (index !== -1) {
                    state.resumes[index] = action.payload;
                }
            })
            .addCase(updateResume.rejected, (state, action) => {
                state.error = action.payload as string;
            })
            // Delete resume
            .addCase(deleteResume.fulfilled, (state, action) => {
                state.resumes = state.resumes.filter((r) => r.id !== action.payload);
                if (state.currentResume?.id === action.payload) {
                    state.currentResume = null;
                }
            })
            // Finish resume
            .addCase(finishResume.fulfilled, (state, action) => {
                state.currentResume = action.payload;
                const index = state.resumes.findIndex((r) => r.id === action.payload.id);
                if (index !== -1) {
                    state.resumes[index] = action.payload;
                }
            });
    },
});

export const { clearCurrentResume, clearError } = resumesSlice.actions;

// Selectors (defensive: guard against slice not yet mounted or HMR state mismatch)
export const selectResumes = (state: { resumes?: ResumesState }) => state.resumes?.resumes ?? [];
export const selectCurrentResume = (state: { resumes?: ResumesState }) => state.resumes?.currentResume ?? null;
export const selectResumesStatus = (state: { resumes?: ResumesState }) => state.resumes?.status ?? 'idle';
export const selectResumesError = (state: { resumes?: ResumesState }) => state.resumes?.error ?? null;

export default resumesSlice.reducer;
