import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import { resumeBuilderApi, type ResumeTemplate } from '../../../pages/job-seeker/resume-builder/api/resumeBuilderApi';

interface TemplatesState {
    templates: ResumeTemplate[];
    selectedTemplateId: number | null;
    status: 'idle' | 'loading' | 'succeeded' | 'failed';
    error: string | null;
    lastFetched: number | null;
}

const initialState: TemplatesState = {
    templates: [],
    selectedTemplateId: null,
    status: 'idle',
    error: null,
    lastFetched: null,
};

const HIDDEN_RESUME_TEMPLATE_IDS = [166];

// Cache duration: disabled (always re-fetch to pick up template changes)
const CACHE_DURATION = 0;

export const fetchResumeTemplates = createAsyncThunk(
    'resumeTemplates/fetchTemplates',
    async (token: string | undefined, { rejectWithValue, getState }) => {
        try {
            const state = getState() as { resumeTemplates: TemplatesState };
            const now = Date.now();

            // Check if cache is still valid
            if (
                state.resumeTemplates.lastFetched &&
                now - state.resumeTemplates.lastFetched < CACHE_DURATION &&
                state.resumeTemplates.templates.length > 0
            ) {
                return state.resumeTemplates.templates;
            }

            const response = await resumeBuilderApi.fetchTemplates(token);
            return response.data.data.filter(
                (template) => !HIDDEN_RESUME_TEMPLATE_IDS.includes(Number(template.id))
            );
        } catch (error: any) {
            return rejectWithValue(
                error.response?.data?.message || 'Failed to fetch resume templates'
            );
        }
    }
);


const templatesSlice = createSlice({
    name: 'resumeTemplates',
    initialState,
    reducers: {
        setSelectedTemplate: (state, action) => {
            const templateId = Number(action.payload);
            if (HIDDEN_RESUME_TEMPLATE_IDS.includes(templateId)) {
                state.selectedTemplateId = null;
                return;
            }
            state.selectedTemplateId = action.payload;
        },
        clearTemplatesCache: (state) => {
            state.lastFetched = null;
        },
        resetTemplates: (state) => {
            state.selectedTemplateId = null;
        },
    },
    extraReducers: (builder) => {
        builder
            .addCase(fetchResumeTemplates.pending, (state) => {
                state.status = 'loading';
                state.error = null;
            })
            .addCase(fetchResumeTemplates.fulfilled, (state, action) => {
                state.status = 'succeeded';
                state.templates = action.payload.filter(
                    (template) => !HIDDEN_RESUME_TEMPLATE_IDS.includes(Number(template.id))
                );
                if (
                    state.selectedTemplateId !== null &&
                    HIDDEN_RESUME_TEMPLATE_IDS.includes(Number(state.selectedTemplateId))
                ) {
                    state.selectedTemplateId = null;
                }
                state.lastFetched = Date.now();
                state.error = null;
            })
            .addCase(fetchResumeTemplates.rejected, (state, action) => {
                state.status = 'failed';
                state.error = action.payload as string;
            });
    },
});

export const { setSelectedTemplate, clearTemplatesCache, resetTemplates } = templatesSlice.actions;

// Selectors
export const selectResumeTemplates = (state: { resumeTemplates: TemplatesState }) =>
    state.resumeTemplates.templates;
export const selectResumeTemplatesStatus = (state: { resumeTemplates: TemplatesState }) =>
    state.resumeTemplates.status;
export const selectResumeTemplatesError = (state: { resumeTemplates: TemplatesState }) =>
    state.resumeTemplates.error;
export const selectSelectedTemplateId = (state: { resumeTemplates: TemplatesState }) =>
    state.resumeTemplates.selectedTemplateId;
export const selectResumeTemplateById = (state: { resumeTemplates: TemplatesState }, id: number) =>
    state.resumeTemplates.templates.find((t) => t.id === id);

export default templatesSlice.reducer;
