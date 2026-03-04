import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import axios from 'axios';

const rawApiUrl = import.meta.env.VITE_API_URL || 'http://localhost:3000';
const API_URL = rawApiUrl.endsWith('/api') ? rawApiUrl : `${rawApiUrl.replace(/\/$/, '')}/api`;

// Types
export interface TemplatePlaceholder {
    name: string;
    label: string;
    type: 'text' | 'textarea';
}

export interface CoverLetterTemplate {
    id: number;
    name: string;
    description: string;
    preview_image_url: string | null;
    placeholders: TemplatePlaceholder[];
    template_type: string;
    custom_tag: string;
    html_code: string;
}

interface TemplatesState {
    templates: CoverLetterTemplate[];
    status: 'idle' | 'loading' | 'succeeded' | 'failed';
    error: string | null;
    lastFetched: number | null;
}

const initialState: TemplatesState = {
    templates: [],
    status: 'idle',
    error: null,
    lastFetched: null,
};

// Cache duration: 1 hour
const CACHE_DURATION = 60 * 60 * 1000;

// Async Thunks
export const fetchTemplates = createAsyncThunk(
    'templates/fetchTemplates',
    async (token: string, { rejectWithValue, getState }) => {
        try {
            const state = getState() as { coverLetterTemplates: TemplatesState };
            const now = Date.now();

            // Check if cache is still valid
            if (
                state.coverLetterTemplates.lastFetched &&
                now - state.coverLetterTemplates.lastFetched < CACHE_DURATION &&
                state.coverLetterTemplates.templates.length > 0
            ) {
                return state.coverLetterTemplates.templates;
            }

            const response = await axios.get(`${API_URL}/cover-letters/templates`, {
                headers: { Authorization: `Bearer ${token}` }
            });

            return response.data.data;
        } catch (error: any) {
            return rejectWithValue(
                error.response?.data?.message || 'Failed to fetch templates'
            );
        }
    }
);

const templatesSlice = createSlice({
    name: 'templates',
    initialState,
    reducers: {
        clearTemplatesCache: (state) => {
            state.lastFetched = null;
        },
    },
    extraReducers: (builder) => {
        builder
            .addCase(fetchTemplates.pending, (state) => {
                state.status = 'loading';
                state.error = null;
            })
            .addCase(fetchTemplates.fulfilled, (state, action) => {
                state.status = 'succeeded';
                state.templates = action.payload;
                state.lastFetched = Date.now();
                state.error = null;
            })
            .addCase(fetchTemplates.rejected, (state, action) => {
                state.status = 'failed';
                state.error = action.payload as string;
            });
    },
});

export const { clearTemplatesCache } = templatesSlice.actions;

// Selectors
export const selectTemplates = (state: { coverLetterTemplates: TemplatesState }) => state.coverLetterTemplates.templates;
export const selectTemplatesStatus = (state: { coverLetterTemplates: TemplatesState }) => state.coverLetterTemplates.status;
export const selectTemplatesError = (state: { coverLetterTemplates: TemplatesState }) => state.coverLetterTemplates.error;
export const selectTemplateById = (state: { coverLetterTemplates: TemplatesState }, id: number) =>
    state.coverLetterTemplates.templates.find((t) => t.id === id);

export default templatesSlice.reducer;
