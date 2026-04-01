import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import axios from 'axios';
import type { Education, EducationState } from '../../../types/education';
import { getApiUrl, API_ENDPOINTS } from '../../../config/api';

const API_URL = getApiUrl(API_ENDPOINTS.profile.educations);

type FetchEducationsArgs = string | { token: string; resumeId?: number | null };

const resolveFetchArgs = (args: FetchEducationsArgs): { token: string; resumeId?: number } => {
    if (typeof args === 'string') {
        return { token: args };
    }

    const token = args?.token || '';
    const resumeId = Number(args?.resumeId);
    if (Number.isFinite(resumeId) && resumeId > 0) {
        return { token, resumeId };
    }

    return { token };
};

// Helper function: camelCase to snake_case
const toSnakeCase = (obj: any) => {
    const snakeCaseObj: any = {};
    for (const key in obj) {
        const snakeKey = key.replace(/[A-Z]/g, letter => `_${letter.toLowerCase()}`);
        snakeCaseObj[snakeKey] = obj[key];
    }
    return snakeCaseObj;
};

// Helper function: snake_case to camelCase
const toCamelCase = (obj: any): Education => {
    const camelCaseObj: any = {};
    for (const key in obj) {
        if (key === 'field_of_study') {
            const value = obj[key];
            camelCaseObj.fieldOfStudy = typeof value === 'object' && value !== null ? value.name : value;
            continue;
        }

        const camelKey = key.replace(/_([a-z])/g, (_, letter) => letter.toUpperCase());
        camelCaseObj[camelKey] = obj[key];
    }
    return camelCaseObj as Education;
};

// Async thunks
export const fetchEducations = createAsyncThunk('education/fetchEducations', async (args: FetchEducationsArgs, { rejectWithValue }) => {
    const { token, resumeId } = resolveFetchArgs(args);
    const url = resumeId ? `${API_URL}?resume_id=${resumeId}` : API_URL;

    try {
        console.log('[EducationSlice][Debug] fetchEducations:start', {
            resumeId: resumeId ?? null,
            url,
        });

        const response = await axios.get(url, {
            headers: { Authorization: `Bearer ${token}` }
        });
        const mappedRows = response.data.map(toCamelCase);

        console.log('[EducationSlice][Debug] fetchEducations:success', {
            resumeId: resumeId ?? null,
            rawCount: Array.isArray(response.data) ? response.data.length : 0,
            mappedCount: mappedRows.length,
            firstRow: mappedRows[0]
                ? {
                    id: mappedRows[0].id,
                    schoolName: mappedRows[0].schoolName,
                    startDate: mappedRows[0].startDate,
                    fieldOfStudy: mappedRows[0].fieldOfStudy,
                }
                : null,
        });

        return mappedRows;
    } catch (error: any) {
        console.error('[EducationSlice][Debug] fetchEducations:error', {
            resumeId: resumeId ?? null,
            message: error.response?.data || error.message,
        });
        return rejectWithValue(error.response?.data || 'Failed to fetch educations');
    }
});

export const createEducation = createAsyncThunk('education/createEducation', async ({ token, data }: { token: string; data: Partial<Education> }, { rejectWithValue }) => {
    try {
        const snakeCaseData = toSnakeCase(data);
        const response = await axios.post(API_URL, snakeCaseData, {
            headers: { Authorization: `Bearer ${token}` }
        });
        return toCamelCase(response.data);
    } catch (error: any) {
        return rejectWithValue(error.response?.data || 'Failed to create education');
    }
});

export const updateEducation = createAsyncThunk('education/updateEducation', async ({ token, id, data }: { token: string; id: number; data: Partial<Education> }, { rejectWithValue }) => {
    try {
        const snakeCaseData = toSnakeCase(data);
        const response = await axios.patch(`${API_URL}/${id}`, snakeCaseData, {
            headers: { Authorization: `Bearer ${token}` }
        });
        return toCamelCase(response.data);
    } catch (error: any) {
        return rejectWithValue(error.response?.data || 'Failed to update education');
    }
});

export const deleteEducation = createAsyncThunk('education/deleteEducation', async ({ token, id }: { token: string; id: number }, { rejectWithValue }) => {
    try {
        await axios.delete(`${API_URL}/${id}`, {
            headers: { Authorization: `Bearer ${token}` }
        });
        return id;
    } catch (error: any) {
        return rejectWithValue(error.response?.data || 'Failed to delete education');
    }
});

// Initial state
const initialState: EducationState = {
    educations: [],
    loading: false,
    error: null,
};

// Slice
const educationSlice = createSlice({
    name: 'education',
    initialState,
    reducers: {},
    extraReducers: (builder) => {
        builder
            // Fetch educations
            .addCase(fetchEducations.pending, (state) => {
                state.loading = true;
                state.error = null;
            })
            .addCase(fetchEducations.fulfilled, (state, action) => {
                state.loading = false;
                state.educations = action.payload;
            })
            .addCase(fetchEducations.rejected, (state, action) => {
                state.loading = false;
                state.error = action.payload as string;
            })
            // Create education
            .addCase(createEducation.pending, (state) => {
                state.loading = true;
                state.error = null;
            })
            .addCase(createEducation.fulfilled, (state, action) => {
                state.loading = false;
                state.educations.push(action.payload);
            })
            .addCase(createEducation.rejected, (state, action) => {
                state.loading = false;
                state.error = action.payload as string;
            })
            // Update education
            .addCase(updateEducation.pending, (state) => {
                state.loading = true;
                state.error = null;
            })
            .addCase(updateEducation.fulfilled, (state, action) => {
                state.loading = false;
                const index = state.educations.findIndex(e => e.id === action.payload.id);
                if (index !== -1) {
                    state.educations[index] = action.payload;
                }
            })
            .addCase(updateEducation.rejected, (state, action) => {
                state.loading = false;
                state.error = action.payload as string;
            })
            // Delete education
            .addCase(deleteEducation.pending, (state) => {
                state.loading = true;
                state.error = null;
            })
            .addCase(deleteEducation.fulfilled, (state, action) => {
                state.loading = false;
                state.educations = state.educations.filter(e => e.id !== action.payload);
            })
            .addCase(deleteEducation.rejected, (state, action) => {
                state.loading = false;
                state.error = action.payload as string;
            });
    },
});

export default educationSlice.reducer;
