import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import axios from 'axios';
import type { Education, EducationState } from '../../../types/education';
import { getApiUrl, API_ENDPOINTS } from '../../../config/api';

const API_URL = getApiUrl(API_ENDPOINTS.profile.educations);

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
        const camelKey = key.replace(/_([a-z])/g, (_, letter) => letter.toUpperCase());
        camelCaseObj[camelKey] = obj[key];
    }
    return camelCaseObj as Education;
};

// Async thunks
export const fetchEducations = createAsyncThunk('education/fetchEducations', async (token: string, { rejectWithValue }) => {
    try {
        const response = await axios.get(API_URL, {
            headers: { Authorization: `Bearer ${token}` }
        });
        return response.data.map(toCamelCase);
    } catch (error: any) {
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
