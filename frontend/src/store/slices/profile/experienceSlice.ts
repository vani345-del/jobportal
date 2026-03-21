import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import axios from 'axios';
import type { Experience, ExperienceState } from '../../../types/experience';
import { getApiUrl, API_ENDPOINTS } from '../../../config/api';

const API_URL = getApiUrl(API_ENDPOINTS.profile.experiences);

// Async thunks
export const fetchExperiences = createAsyncThunk(
    'experiences/fetchAll',
    async (token: string) => {
        const response = await axios.get(API_URL, {
            headers: { Authorization: `Bearer ${token}` }
        });
        return response.data;
    }
);

export const createExperience = createAsyncThunk(
    'experiences/create',
    async ({ token, data }: { token: string; data: Partial<Experience> }) => {
        // Map camelCase to snake_case for backend
        const payload = {
            job_role_id: (data as any).job_role_id,
            title: data.title,
            company_name: data.companyName || (data as any).company_name,
            location: data.location,
            start_date: data.startDate || (data as any).start_date,
            end_date: data.endDate || (data as any).end_date,
            is_current: data.isCurrent !== undefined ? data.isCurrent : (data as any).is_current,
            description: data.description,
            skill_ids: data.skill_ids,
        };

        const response = await axios.post(API_URL, payload, {
            headers: { Authorization: `Bearer ${token}` }
        });
        return response.data;
    }
);

export const updateExperience = createAsyncThunk(
    'experiences/update',
    async ({ token, id, data }: { token: string; id: number; data: Partial<Experience> }) => {
        // Map camelCase to snake_case for backend
        const payload = {
            job_role_id: (data as any).job_role_id,
            title: data.title,
            company_name: data.companyName || (data as any).company_name,
            location: data.location,
            start_date: data.startDate || (data as any).start_date,
            end_date: data.endDate || (data as any).end_date,
            is_current: data.isCurrent !== undefined ? data.isCurrent : (data as any).is_current,
            description: data.description,
            skill_ids: data.skill_ids,
        };

        const response = await axios.patch(`${API_URL}/${id}`, payload, {
            headers: { Authorization: `Bearer ${token}` }
        });
        return response.data;
    }
);

export const deleteExperience = createAsyncThunk(
    'experiences/delete',
    async ({ token, id }: { token: string; id: number }) => {
        await axios.delete(`${API_URL}/${id}`, {
            headers: { Authorization: `Bearer ${token}` }
        });
        return id;
    }
);

const initialState: ExperienceState = {
    experiences: [],
    loading: false,
    error: null,
};

const experienceSlice = createSlice({
    name: 'experiences',
    initialState,
    reducers: {},
    extraReducers: (builder) => {
        builder
            // Fetch
            .addCase(fetchExperiences.pending, (state) => {
                state.loading = true;
                state.error = null;
            })
            .addCase(fetchExperiences.fulfilled, (state, action) => {
                state.loading = false;
                // Map snake_case to camelCase
                state.experiences = action.payload.map((exp: any) => ({
                    id: exp.id,
                    title: exp.title,
                    job_role_id: exp.job_role_id,
                    job_role: exp.job_role, // Include the job_role relation
                    companyName: exp.company_name,
                    location: exp.location,
                    startDate: exp.start_date,
                    endDate: exp.end_date,
                    isCurrent: exp.is_current,
                    description: exp.description,
                    skills: exp.skills,
                    createdOn: exp.created_on,
                    updatedOn: exp.updated_on,
                }));
            })
            .addCase(fetchExperiences.rejected, (state, action) => {
                state.loading = false;
                state.error = action.error.message || 'Failed to fetch experiences';
            })
            // Create
            .addCase(createExperience.fulfilled, (state, action) => {
                const exp = action.payload;
                state.experiences.push({
                    id: exp.id,
                    title: exp.title,
                    job_role_id: exp.job_role_id,
                    job_role: exp.job_role, // Include the job_role relation
                    companyName: exp.company_name,
                    location: exp.location,
                    startDate: exp.start_date,
                    endDate: exp.end_date,
                    isCurrent: exp.is_current,
                    description: exp.description,
                    skills: exp.skills,
                    createdOn: exp.created_on,
                    updatedOn: exp.updated_on,
                });
            })
            // Update
            .addCase(updateExperience.fulfilled, (state, action) => {
                const exp = action.payload;
                const index = state.experiences.findIndex((e) => e.id === exp.id);
                if (index !== -1) {
                    state.experiences[index] = {
                        id: exp.id,
                        title: exp.title,
                        job_role_id: exp.job_role_id,
                        job_role: exp.job_role, // Include the job_role relation
                        companyName: exp.company_name,
                        location: exp.location,
                        startDate: exp.start_date,
                        endDate: exp.end_date,
                        isCurrent: exp.is_current,
                        description: exp.description,
                        skills: exp.skills,
                        createdOn: exp.created_on,
                        updatedOn: exp.updated_on,
                    };
                }
            })
            // Delete
            .addCase(deleteExperience.fulfilled, (state, action) => {
                state.experiences = state.experiences.filter((exp) => exp.id !== action.payload);
            });
    },
});

export default experienceSlice.reducer;
