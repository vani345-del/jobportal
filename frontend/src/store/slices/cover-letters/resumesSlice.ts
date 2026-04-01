import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import axios from 'axios';

const rawApiUrl = import.meta.env.VITE_API_URL || 'http://localhost:3000';
const API_URL = rawApiUrl.endsWith('/api') ? rawApiUrl : `${rawApiUrl.replace(/\/$/, '')}/api`;

// Types
export interface Resume {
    id: number;
    user_id: number;
    headline: string;
    is_manual: boolean;
    is_default?: boolean;
    resume_origin?: 'system_placeholder' | 'user_builder' | 'user_upload' | 'ai_generated';
    template_id: number | null;
    status: 'draft' | 'saved' | 'completed' | string;
    file_name: string | null;
    parsing_failed: boolean;
    parsed_text: string | null;
    created_on: string;
}

interface ResumesState {
    resumes: Resume[];
    status: 'idle' | 'loading' | 'succeeded' | 'failed';
    error: string | null;
    uploadStatus: 'idle' | 'uploading' | 'succeeded' | 'failed';
    uploadError: string | null;
}

const initialState: ResumesState = {
    resumes: [],
    status: 'idle',
    error: null,
    uploadStatus: 'idle',
    uploadError: null,
};

// Async Thunks
export const fetchResumes = createAsyncThunk(
    'resumes/fetchResumes',
    async (token: string, { rejectWithValue }) => {
        try {
            const response = await axios.get(`${API_URL}/cover-letters/resumes`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            const resumes: Resume[] = response.data.data || [];
            return resumes;
        } catch (error: any) {
            return rejectWithValue(
                error.response?.data?.message || 'Failed to fetch resumes'
            );
        }
    }
);

export const uploadResume = createAsyncThunk(
    'resumes/uploadResume',
    async ({ file, token }: { file: File; token: string }, { rejectWithValue }) => {
        try {
            const formData = new FormData();
            formData.append('file', file);

            const response = await axios.post(
                `${API_URL}/cover-letters/resumes/upload`,
                formData,
                {
                    headers: {
                        Authorization: `Bearer ${token}`,
                        'Content-Type': 'multipart/form-data',
                    },
                }
            );

            return response.data.data;
        } catch (error: any) {
            return rejectWithValue(
                error.response?.data?.message || 'Failed to upload resume'
            );
        }
    }
);

export const deleteResume = createAsyncThunk(
    'resumes/deleteResume',
    async ({ resumeId, token }: { resumeId: number; token: string }, { rejectWithValue }) => {
        try {
            await axios.delete(`${API_URL}/cover-letters/resumes/${resumeId}`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            return resumeId;
        } catch (error: any) {
            return rejectWithValue(
                error.response?.data?.message || 'Failed to delete resume'
            );
        }
    }
);

const resumesSlice = createSlice({
    name: 'resumes',
    initialState,
    reducers: {
        clearUploadError: (state) => {
            state.uploadError = null;
            state.uploadStatus = 'idle';
        },
    },
    extraReducers: (builder) => {
        builder
            // fetchResumes
            .addCase(fetchResumes.pending, (state) => {
                state.status = 'loading';
                state.error = null;
            })
            .addCase(fetchResumes.fulfilled, (state, action) => {
                state.status = 'succeeded';
                state.resumes = action.payload;
                state.error = null;
            })
            .addCase(fetchResumes.rejected, (state, action) => {
                state.status = 'failed';
                state.error = action.payload as string;
            })
            // uploadResume
            .addCase(uploadResume.pending, (state) => {
                state.uploadStatus = 'uploading';
                state.uploadError = null;
            })
            .addCase(uploadResume.fulfilled, (state, action) => {
                state.uploadStatus = 'succeeded';
                state.resumes.unshift(action.payload); // Add to beginning
                state.uploadError = null;
            })
            .addCase(uploadResume.rejected, (state, action) => {
                state.uploadStatus = 'failed';
                state.uploadError = action.payload as string;
            })
            // deleteResume
            .addCase(deleteResume.fulfilled, (state, action) => {
                state.resumes = state.resumes.filter(r => r.id !== action.payload);
            });
    },
});

export const { clearUploadError } = resumesSlice.actions;

// Selectors
export const selectResumes = (state: { coverLetterResumes: ResumesState }) => state.coverLetterResumes.resumes;
export const selectResumesStatus = (state: { coverLetterResumes: ResumesState }) => state.coverLetterResumes.status;
export const selectResumesError = (state: { coverLetterResumes: ResumesState }) => state.coverLetterResumes.error;
export const selectUploadStatus = (state: { coverLetterResumes: ResumesState }) => state.coverLetterResumes.uploadStatus;
export const selectUploadError = (state: { coverLetterResumes: ResumesState }) => state.coverLetterResumes.uploadError;
export const selectResumeById = (state: { coverLetterResumes: ResumesState }, id: number) =>
    state.coverLetterResumes.resumes.find((r) => r.id === id);

export default resumesSlice.reducer;
