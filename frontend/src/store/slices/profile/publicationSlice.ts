import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import axios from 'axios';
import type { Publication, PublicationState } from '../../../types/publication';
import { getApiUrl, API_ENDPOINTS } from '../../../config/api';

const API_URL = getApiUrl(API_ENDPOINTS.profile.publications);

export const fetchPublications = createAsyncThunk('publication/fetchPublications', async (token: string, { rejectWithValue }) => {
    try {
        const response = await axios.get(API_URL, {
            headers: { Authorization: `Bearer ${token}` }
        });
        return response.data as Publication[];
    } catch (error: any) {
        return rejectWithValue(error.response?.data || 'Failed to fetch publications');
    }
});

export const createPublication = createAsyncThunk('publication/createPublication', async ({ token, data }: { token: string; data: Partial<Publication> }, { rejectWithValue }) => {
    try {
        const payload = {
            type: data.type,
            title: data.title,
            authors: data.authors,
            journal: data.journal,
            volume: data.volume,
            issue: data.issue,
            issue_date: (data as any).issue_date || (data as any).issueDate,
            url: data.url,
            abstract: data.abstract,
        };
        
        // Remove any undefined or empty string values from payload
        const cleanPayload = Object.fromEntries(
            Object.entries(payload).filter(([_, v]) => v !== undefined && v !== '')
        );
        
        console.log('Publication creation payload:', cleanPayload);
        
        const response = await axios.post(API_URL, cleanPayload, {
            headers: { Authorization: `Bearer ${token}` }
        });
        return response.data as Publication;
    } catch (error: any) {
        console.error('Publication creation error:', error.response?.data);
        return rejectWithValue(error.response?.data || 'Failed to create publication');
    }
});

export const updatePublication = createAsyncThunk('publication/updatePublication', async ({ token, id, data }: { token: string; id: number; data: Partial<Publication> }, { rejectWithValue }) => {
    try {
        const payload = {
            type: data.type,
            title: data.title,
            authors: data.authors,
            journal: data.journal,
            volume: data.volume,
            issue: data.issue,
            issue_date: (data as any).issue_date || (data as any).issueDate,
            url: data.url,
            abstract: data.abstract,
        };
        
        // Remove any undefined or empty string values from payload
        const cleanPayload = Object.fromEntries(
            Object.entries(payload).filter(([_, v]) => v !== undefined && v !== '')
        );
        
        console.log('Publication update payload:', cleanPayload);
        
        const response = await axios.patch(`${API_URL}/${id}`, cleanPayload, {
            headers: { Authorization: `Bearer ${token}` }
        });
        return response.data as Publication;
    } catch (error: any) {
        console.error('Publication update error:', error.response?.data);
        return rejectWithValue(error.response?.data || 'Failed to update publication');
    }
});

export const deletePublication = createAsyncThunk('publication/deletePublication', async ({ token, id }: { token: string; id: number }, { rejectWithValue }) => {
    try {
        await axios.delete(`${API_URL}/${id}`, {
            headers: { Authorization: `Bearer ${token}` }
        });
        return id;
    } catch (error: any) {
        return rejectWithValue(error.response?.data || 'Failed to delete publication');
    }
});

const initialState: PublicationState = {
    publications: [],
    loading: false,
    error: null,
};

const publicationSlice = createSlice({
    name: 'publication',
    initialState,
    reducers: {},
    extraReducers: (builder) => {
        builder
            .addCase(fetchPublications.pending, (state) => {
                state.loading = true;
                state.error = null;
            })
            .addCase(fetchPublications.fulfilled, (state, action) => {
                state.loading = false;
                state.publications = action.payload;
            })
            .addCase(fetchPublications.rejected, (state, action) => {
                state.loading = false;
                state.error = action.payload as string;
            })
            .addCase(createPublication.pending, (state) => {
                state.loading = true;
                state.error = null;
            })
            .addCase(createPublication.fulfilled, (state, action) => {
                state.loading = false;
                state.publications.push(action.payload);
            })
            .addCase(createPublication.rejected, (state, action) => {
                state.loading = false;
                state.error = action.payload as string;
            })
            .addCase(updatePublication.pending, (state) => {
                state.loading = true;
                state.error = null;
            })
            .addCase(updatePublication.fulfilled, (state, action) => {
                state.loading = false;
                const index = state.publications.findIndex(p => p.id === action.payload.id);
                if (index !== -1) {
                    state.publications[index] = action.payload;
                }
            })
            .addCase(updatePublication.rejected, (state, action) => {
                state.loading = false;
                state.error = action.payload as string;
            })
            .addCase(deletePublication.pending, (state) => {
                state.loading = true;
                state.error = null;
            })
            .addCase(deletePublication.fulfilled, (state, action) => {
                state.loading = false;
                state.publications = state.publications.filter(p => p.id !== action.payload);
            })
            .addCase(deletePublication.rejected, (state, action) => {
                state.loading = false;
                state.error = action.payload as string;
            });
    },
});

export default publicationSlice.reducer;
