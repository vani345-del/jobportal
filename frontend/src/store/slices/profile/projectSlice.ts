import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import axios from 'axios';
import type { Project, ProjectState } from '../../../types/project';
import { getApiUrl, API_ENDPOINTS } from '../../../config/api';

const API_URL = getApiUrl(API_ENDPOINTS.profile.projects);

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
const toCamelCase = (obj: any): Project => {
    const camelCaseObj: any = {};
    for (const key in obj) {
        const camelKey = key.replace(/_([a-z])/g, (_, letter) => letter.toUpperCase());
        camelCaseObj[camelKey] = obj[key];
    }
    return camelCaseObj as Project;
};

// Async thunks
export const fetchProjects = createAsyncThunk('project/fetchProjects', async (token: string, { rejectWithValue }) => {
    try {
        const response = await axios.get(API_URL, {
            headers: { Authorization: `Bearer ${token}` }
        });
        return response.data.map(toCamelCase);
    } catch (error: any) {
        return rejectWithValue(error.response?.data || 'Failed to fetch projects');
    }
});

export const createProject = createAsyncThunk('project/createProject', async ({ token, data }: { token: string; data: Partial<Project> }, { rejectWithValue }) => {
    try {
        const snakeCaseData = toSnakeCase(data);
        const response = await axios.post(API_URL, snakeCaseData, {
            headers: { Authorization: `Bearer ${token}` }
        });
        return toCamelCase(response.data);
    } catch (error: any) {
        return rejectWithValue(error.response?.data || 'Failed to create project');
    }
});

export const updateProject = createAsyncThunk('project/updateProject', async ({ token, id, data }: { token: string; id: number; data: Partial<Project> }, { rejectWithValue }) => {
    try {
        const snakeCaseData = toSnakeCase(data);
        const response = await axios.patch(`${API_URL}/${id}`, snakeCaseData, {
            headers: { Authorization: `Bearer ${token}` }
        });
        return toCamelCase(response.data);
    } catch (error: any) {
        return rejectWithValue(error.response?.data || 'Failed to update project');
    }
});

export const deleteProject = createAsyncThunk('project/deleteProject', async ({ token, id }: { token: string; id: number }, { rejectWithValue }) => {
    try {
        await axios.delete(`${API_URL}/${id}`, {
            headers: { Authorization: `Bearer ${token}` }
        });
        return id;
    } catch (error: any) {
        return rejectWithValue(error.response?.data || 'Failed to delete project');
    }
});

export const uploadProjectPDF = createAsyncThunk('project/uploadProjectPDF', async ({ token, id, file }: { token: string; id: number; file: File }, { rejectWithValue }) => {
    try {
        const formData = new FormData();
        formData.append('file', file);

        const response = await axios.post(`${API_URL}/${id}/upload-pdf`, formData, {
            headers: {
                Authorization: `Bearer ${token}`,
                'Content-Type': 'multipart/form-data'
            }
        });
        return { id, pdfUrl: response.data.pdfUrl };
    } catch (error: any) {
        return rejectWithValue(error.response?.data || 'Failed to upload project PDF');
    }
});

export const deleteProjectPDF = createAsyncThunk('project/deleteProjectPDF', async ({ token, id }: { token: string; id: number }, { rejectWithValue }) => {
    try {
        const response = await axios.delete(`${API_URL}/${id}/pdf`, {
            headers: { Authorization: `Bearer ${token}` }
        });
        return { id, message: response.data.message };
    } catch (error: any) {
        return rejectWithValue(error.response?.data || 'Failed to delete project PDF');
    }
});

// Initial state
const initialState: ProjectState = {
    projects: [],
    loading: false,
    error: null,
};

// Slice
const projectSlice = createSlice({
    name: 'project',
    initialState,
    reducers: {},
    extraReducers: (builder) => {
        builder
            // Fetch projects
            .addCase(fetchProjects.pending, (state) => {
                state.loading = true;
                state.error = null;
            })
            .addCase(fetchProjects.fulfilled, (state, action) => {
                state.loading = false;
                state.projects = action.payload;
            })
            .addCase(fetchProjects.rejected, (state, action) => {
                state.loading = false;
                state.error = action.payload as string;
            })
            // Create project
            .addCase(createProject.pending, (state) => {
                state.loading = true;
                state.error = null;
            })
            .addCase(createProject.fulfilled, (state, action) => {
                state.loading = false;
                state.projects.push(action.payload);
            })
            .addCase(createProject.rejected, (state, action) => {
                state.loading = false;
                state.error = action.payload as string;
            })
            // Update project
            .addCase(updateProject.pending, (state) => {
                state.loading = true;
                state.error = null;
            })
            .addCase(updateProject.fulfilled, (state, action) => {
                state.loading = false;
                const index = state.projects.findIndex(p => p.id === action.payload.id);
                if (index !== -1) {
                    state.projects[index] = action.payload;
                }
            })
            .addCase(updateProject.rejected, (state, action) => {
                state.loading = false;
                state.error = action.payload as string;
            })
            // Delete project
            .addCase(deleteProject.pending, (state) => {
                state.loading = true;
                state.error = null;
            })
            .addCase(deleteProject.fulfilled, (state, action) => {
                state.loading = false;
                state.projects = state.projects.filter(p => p.id !== action.payload);
            })
            .addCase(deleteProject.rejected, (state, action) => {
                state.loading = false;
                state.error = action.payload as string;
            })
            // Upload project PDF
            .addCase(uploadProjectPDF.pending, (state) => {
                state.loading = true;
                state.error = null;
            })
            .addCase(uploadProjectPDF.fulfilled, (state, action) => {
                state.loading = false;
                const index = state.projects.findIndex(p => p.id === action.payload.id);
                if (index !== -1) {
                    state.projects[index].pdfUrl = action.payload.pdfUrl;
                }
            })
            .addCase(uploadProjectPDF.rejected, (state, action) => {
                state.loading = false;
                state.error = action.payload as string;
            })
            // Delete project PDF
            .addCase(deleteProjectPDF.pending, (state) => {
                state.loading = true;
                state.error = null;
            })
            .addCase(deleteProjectPDF.fulfilled, (state, action) => {
                state.loading = false;
                const index = state.projects.findIndex(p => p.id === action.payload.id);
                if (index !== -1) {
                    state.projects[index].pdfUrl = undefined;
                }
            })
            .addCase(deleteProjectPDF.rejected, (state, action) => {
                state.loading = false;
                state.error = action.payload as string;
            });
    },
});

export default projectSlice.reducer;
