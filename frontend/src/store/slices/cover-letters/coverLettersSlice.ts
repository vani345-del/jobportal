import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import axios from 'axios';


const rawApiUrl = import.meta.env.VITE_API_URL || 'http://localhost:3000';
const API_URL = rawApiUrl.endsWith('/api') ? rawApiUrl : `${rawApiUrl.replace(/\/$/, '')}/api`;

// Types
export interface CoverLetter {
    id: number;
    user_id: number;
    template_id: number;
    template_name?: string;
    resume_id: number;
    job_title: string;
    company_name: string;
    job_description?: string;
    generated_content: Record<string, string>;
    status?: 'draft' | 'saved' | 'completed' | 'downloaded' | string;
    created_at: string;
    updated_at: string;
}

export interface CoverLetterDetail extends CoverLetter {
    template: {
        id: number;
        name: string;
        html_code: string;
        placeholders: Array<{ name: string; label: string; type: string }>;
    } | null;
}

export interface GenerateCoverLetterDto {
    template_id: number;
    resume_id: number;
    job_title: string;
    company_name: string;
    job_description: string;
    job_id?: number;
}

export interface UpdateCoverLetterDto {
    generated_content?: Record<string, string>;
    body_json?: Record<string, string>;
    title?: string;
    status?: 'draft' | 'saved' | 'completed' | 'downloaded';
}

interface CoverLettersState {
    coverLetters: CoverLetter[];
    currentCoverLetter: CoverLetterDetail | null;
    status: 'idle' | 'loading' | 'succeeded' | 'failed';
    error: string | null;
    generateStatus: 'idle' | 'generating' | 'succeeded' | 'failed';
    generateError: string | null;
}

const initialState: CoverLettersState = {
    coverLetters: [],
    currentCoverLetter: null,
    status: 'idle',
    error: null,
    generateStatus: 'idle',
    generateError: null,
};

// Async Thunks
export const generateCoverLetter = createAsyncThunk(
    'coverLetters/generate',
    async (
        { dto, token }: { dto: GenerateCoverLetterDto; token: string },
        { rejectWithValue }
    ) => {
        try {
            const response = await axios.post(
                `${API_URL}/cover-letters/generate`,
                dto,
                {
                    headers: { Authorization: `Bearer ${token}` },
                    timeout: 120000, // 120-second timeout (backend retries with backoff)
                }
            );
            return response.data.data;
        } catch (error: any) {
            if (error.code === 'ECONNABORTED') {
                return rejectWithValue('Generation is taking longer than expected. Please try again.');
            }
            return rejectWithValue(
                error.response?.data?.message || 'Failed to generate cover letter'
            );
        }
    }
);

export const fetchUserCoverLetters = createAsyncThunk(
    'coverLetters/fetchUserCoverLetters',
    async (token: string, { rejectWithValue }) => {
        try {
            const response = await axios.get(`${API_URL}/cover-letters/user`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            return response.data.data;
        } catch (error: any) {
            return rejectWithValue(
                error.response?.data?.message || 'Failed to fetch cover letters'
            );
        }
    }
);

export const fetchCoverLetterById = createAsyncThunk(
    'coverLetters/fetchById',
    async ({ id, token }: { id: number; token: string }, { rejectWithValue }) => {
        try {
            const response = await axios.get(`${API_URL}/cover-letters/${id}`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            return response.data.data;
        } catch (error: any) {
            return rejectWithValue(
                error.response?.data?.message || 'Failed to fetch cover letter'
            );
        }
    }
);

export const updateCoverLetter = createAsyncThunk(
    'coverLetters/update',
    async (
        { id, dto, token }: { id: number; dto: UpdateCoverLetterDto; token: string },
        { rejectWithValue }
    ) => {
        try {
            const response = await axios.put(
                `${API_URL}/cover-letters/${id}`,
                dto,
                {
                    headers: { Authorization: `Bearer ${token}` }
                }
            );
            return response.data.data;
        } catch (error: any) {
            return rejectWithValue(
                error.response?.data?.message || 'Failed to update cover letter'
            );
        }
    }
);

export const aiRegenerateCoverLetter = createAsyncThunk(
    'coverLetters/aiRegenerate',
    async (
        { id, token }: { id: number; token: string },
        { rejectWithValue }
    ) => {
        try {
            const response = await axios.post(
                `${API_URL}/cover-letters/${id}/ai-regenerate`,
                {},
                {
                    headers: { Authorization: `Bearer ${token}` },
                    timeout: 120000,
                }
            );
            return response.data.data;
        } catch (error: any) {
            return rejectWithValue(
                error.response?.data?.message || 'Failed to regenerate cover letter'
            );
        }
    }
);

export const switchTemplate = createAsyncThunk(
    'coverLetters/switchTemplate',
    async (
        { id, templateId, token }: { id: number; templateId: number; token: string },
        { rejectWithValue }
    ) => {
        try {
            console.log('🔌 API Call: PUT /cover-letters/' + id + '/template with templateId:', templateId);
            const response = await axios.put(
                `${API_URL}/cover-letters/${id}/template`,
                { template_id: templateId },
                {
                    headers: { Authorization: `Bearer ${token}` }
                }
            );
            console.log('📥 API Response:', {
                responseTemplateId: response.data.data.template_id,
                responseTemplateName: response.data.data.template?.name,
                requestedTemplateId: templateId
            });
            return response.data.data;
        } catch (error: any) {
            return rejectWithValue(
                error.response?.data?.message || 'Failed to switch template'
            );
        }
    }
);

export const deleteCoverLetter = createAsyncThunk(
    'coverLetters/delete',
    async ({ id, token }: { id: number; token: string }, { rejectWithValue }) => {
        try {
            await axios.delete(`${API_URL}/cover-letters/${id}`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            return id;
        } catch (error: any) {
            return rejectWithValue(
                error.response?.data?.message || 'Failed to delete cover letter'
            );
        }
    }
);

const coverLettersSlice = createSlice({
    name: 'coverLetters',
    initialState,
    reducers: {
        clearGenerateError: (state) => {
            state.generateError = null;
            state.generateStatus = 'idle';
        },
        clearCurrentCoverLetter: (state) => {
            state.currentCoverLetter = null;
        },
    },
    extraReducers: (builder) => {
        builder
            // generateCoverLetter
            .addCase(generateCoverLetter.pending, (state) => {
                state.generateStatus = 'generating';
                state.generateError = null;
            })
            .addCase(generateCoverLetter.fulfilled, (state, action) => {
                state.generateStatus = 'succeeded';
                state.generateError = null;
                // Add to list if not already there
                const exists = state.coverLetters.find((cl) => cl.id === action.payload.id);
                if (!exists) {
                    state.coverLetters.unshift(action.payload);
                }
            })
            .addCase(generateCoverLetter.rejected, (state, action) => {
                state.generateStatus = 'failed';
                state.generateError = action.payload as string;
            })
            // fetchUserCoverLetters
            .addCase(fetchUserCoverLetters.pending, (state) => {
                state.status = 'loading';
                state.error = null;
            })
            .addCase(fetchUserCoverLetters.fulfilled, (state, action) => {
                state.status = 'succeeded';
                state.coverLetters = action.payload;
                state.error = null;
            })
            .addCase(fetchUserCoverLetters.rejected, (state, action) => {
                state.status = 'failed';
                state.error = action.payload as string;
            })
            // fetchCoverLetterById
            .addCase(fetchCoverLetterById.pending, (state) => {
                state.status = 'loading';
                state.error = null;
            })
            .addCase(fetchCoverLetterById.fulfilled, (state, action) => {
                state.status = 'succeeded';
                state.currentCoverLetter = action.payload;
                state.error = null;
            })
            .addCase(fetchCoverLetterById.rejected, (state, action) => {
                state.status = 'failed';
                state.error = action.payload as string;
            })
            // updateCoverLetter
            .addCase(updateCoverLetter.fulfilled, (state, action) => {
                if (state.currentCoverLetter && String(state.currentCoverLetter.id) === String(action.payload.id)) {
                    if (action.payload.title) {
                        state.currentCoverLetter.job_title = action.payload.title;
                    }
                    if (action.payload.status) {
                        state.currentCoverLetter.status = action.payload.status;
                    }
                    state.currentCoverLetter.generated_content = action.payload.generated_content;
                    state.currentCoverLetter.updated_at = action.payload.updated_at;
                }
                // Update in list
                const index = state.coverLetters.findIndex((cl) => String(cl.id) === String(action.payload.id));
                if (index !== -1) {
                    if (action.payload.title) {
                        state.coverLetters[index].job_title = action.payload.title;
                    }
                    if (action.payload.status) {
                        state.coverLetters[index].status = action.payload.status;
                    }
                    state.coverLetters[index].updated_at = action.payload.updated_at;
                }
            })
            .addCase(aiRegenerateCoverLetter.fulfilled, (state, action) => {
                if (state.currentCoverLetter && String(state.currentCoverLetter.id) === String(action.payload.id)) {
                    state.currentCoverLetter.generated_content = action.payload.generated_content;
                    state.currentCoverLetter.updated_at = action.payload.updated_at;
                    if (action.payload.status) {
                        state.currentCoverLetter.status = action.payload.status;
                    }
                    if (action.payload.title) {
                        state.currentCoverLetter.job_title = action.payload.title;
                    }
                }
            })
            // switchTemplate
            .addCase(switchTemplate.fulfilled, (state, action) => {
                console.log('🔄 switchTemplate reducer - updating state:', {
                    payloadTemplateId: action.payload.template_id,
                    payloadTemplateName: action.payload.template?.name,
                    currentCoverLetterId: state.currentCoverLetter?.id,
                    payloadId: action.payload.id
                });
                if (state.currentCoverLetter && String(state.currentCoverLetter.id) === String(action.payload.id)) {
                    state.currentCoverLetter.template_id = action.payload.template_id;
                    state.currentCoverLetter.template = action.payload.template;
                    state.currentCoverLetter.updated_at = action.payload.updated_at;
                    console.log('✅ State updated successfully:', {
                        newTemplateId: state.currentCoverLetter.template_id,
                        newTemplateName: state.currentCoverLetter.template?.name
                    });
                }
                // Update in list
                const index = state.coverLetters.findIndex((cl) => String(cl.id) === String(action.payload.id));
                if (index !== -1) {
                    state.coverLetters[index].template_id = action.payload.template_id;
                    state.coverLetters[index].template_name = action.payload.template?.name;
                    state.coverLetters[index].updated_at = action.payload.updated_at;
                }
            })
            // deleteCoverLetter
            .addCase(deleteCoverLetter.fulfilled, (state, action) => {
                state.coverLetters = state.coverLetters.filter((cl) => String(cl.id) !== String(action.payload));
                if (state.currentCoverLetter && String(state.currentCoverLetter.id) === String(action.payload)) {
                    state.currentCoverLetter = null;
                }
            });
    },
});

export const { clearGenerateError, clearCurrentCoverLetter } = coverLettersSlice.actions;

// Selectors
export const selectCoverLetters = (state: { coverLetters: CoverLettersState }) =>
    state.coverLetters.coverLetters;
export const selectCurrentCoverLetter = (state: { coverLetters: CoverLettersState }) =>
    state.coverLetters.currentCoverLetter;
export const selectCoverLettersStatus = (state: { coverLetters: CoverLettersState }) =>
    state.coverLetters.status;
export const selectCoverLettersError = (state: { coverLetters: CoverLettersState }) =>
    state.coverLetters.error;
export const selectGenerateStatus = (state: { coverLetters: CoverLettersState }) =>
    state.coverLetters.generateStatus;
export const selectGenerateError = (state: { coverLetters: CoverLettersState }) =>
    state.coverLetters.generateError;

export default coverLettersSlice.reducer;
