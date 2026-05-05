import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import axios from 'axios';
import type { Certification, CertificationState } from '../../../types/certification';
import { getApiUrl, API_ENDPOINTS } from '../../../config/api';

const API_URL = getApiUrl(API_ENDPOINTS.profile.certifications);

export const fetchCertifications = createAsyncThunk('certification/fetchCertifications', async (token: string, { rejectWithValue }) => {
    try {
        const response = await axios.get(API_URL, {
            headers: { Authorization: `Bearer ${token}` }
        });
        return response.data as Certification[];
    } catch (error: any) {
        return rejectWithValue(error.response?.data || 'Failed to fetch certifications');
    }
});

export const createCertification = createAsyncThunk('certification/createCertification', async ({ token, data }: { token: string; data: Partial<Certification> }, { rejectWithValue }) => {
    try {
        console.log('=== REDUX SLICE DEBUG ===');
        console.log('Data received in slice:', data);
        console.log('About to POST to:', API_URL);
        console.log('========================');

        const response = await axios.post(API_URL, data, {
            headers: { Authorization: `Bearer ${token}` }
        });
        return response.data as Certification;
    } catch (error: any) {
        console.error('=== REDUX SLICE ERROR ===');
        console.error('Error response:', error.response?.data);
        console.error('========================');
        return rejectWithValue(error.response?.data || 'Failed to create certification');
    }
});

export const updateCertification = createAsyncThunk('certification/updateCertification', async ({ token, id, data }: { token: string; id: number; data: Partial<Certification> }, { rejectWithValue }) => {
    try {
        const response = await axios.patch(`${API_URL}/${id}`, data, {
            headers: { Authorization: `Bearer ${token}` }
        });
        return response.data as Certification;
    } catch (error: any) {
        return rejectWithValue(error.response?.data || 'Failed to update certification');
    }
});

export const deleteCertification = createAsyncThunk('certification/deleteCertification', async ({ token, id }: { token: string; id: number }, { rejectWithValue }) => {
    try {
        await axios.delete(`${API_URL}/${id}`, {
            headers: { Authorization: `Bearer ${token}` }
        });
        return id;
    } catch (error: any) {
        return rejectWithValue(error.response?.data || 'Failed to delete certification');
    }
});

export const uploadCertificationPDF = createAsyncThunk('certification/uploadCertificationPDF', async ({ token, id, file }: { token: string; id: number; file: File }, { rejectWithValue }) => {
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
        return rejectWithValue(error.response?.data || 'Failed to upload certification PDF');
    }
});

export const deleteCertificationPDF = createAsyncThunk('certification/deleteCertificationPDF', async ({ token, id }: { token: string; id: number }, { rejectWithValue }) => {
    try {
        const response = await axios.delete(`${API_URL}/${id}/pdf`, {
            headers: { Authorization: `Bearer ${token}` }
        });
        return { id, message: response.data.message };
    } catch (error: any) {
        return rejectWithValue(error.response?.data || 'Failed to delete certification PDF');
    }
});

const initialState: CertificationState = {
    certifications: [],
    loading: false,
    error: null,
};

const certificationSlice = createSlice({
    name: 'certification',
    initialState,
    reducers: {},
    extraReducers: (builder) => {
        builder
            .addCase(fetchCertifications.pending, (state) => {
                state.loading = true;
                state.error = null;
            })
            .addCase(fetchCertifications.fulfilled, (state, action) => {
                state.loading = false;
                state.certifications = action.payload;
            })
            .addCase(fetchCertifications.rejected, (state, action) => {
                state.loading = false;
                state.error = action.payload as string;
            })
            .addCase(createCertification.pending, (state) => {
                state.loading = true;
                state.error = null;
            })
            .addCase(createCertification.fulfilled, (state, action) => {
                state.loading = false;
                state.certifications.push(action.payload);
            })
            .addCase(createCertification.rejected, (state, action) => {
                state.loading = false;
                state.error = action.payload as string;
            })
            .addCase(updateCertification.pending, (state) => {
                state.loading = true;
                state.error = null;
            })
            .addCase(updateCertification.fulfilled, (state, action) => {
                state.loading = false;
                const index = state.certifications.findIndex(c => c.id === action.payload.id);
                if (index !== -1) {
                    state.certifications[index] = action.payload;
                }
            })
            .addCase(updateCertification.rejected, (state, action) => {
                state.loading = false;
                state.error = action.payload as string;
            })
            .addCase(deleteCertification.pending, (state) => {
                state.loading = true;
                state.error = null;
            })
            .addCase(deleteCertification.fulfilled, (state, action) => {
                state.loading = false;
                state.certifications = state.certifications.filter(c => c.id !== action.payload);
            })
            .addCase(deleteCertification.rejected, (state, action) => {
                state.loading = false;
                state.error = action.payload as string;
            })
            // Upload certification PDF
            .addCase(uploadCertificationPDF.pending, (state) => {
                state.loading = true;
                state.error = null;
            })
            .addCase(uploadCertificationPDF.fulfilled, (state, action) => {
                state.loading = false;
                const index = state.certifications.findIndex(c => c.id === action.payload.id);
                if (index !== -1) {
                    state.certifications[index].pdfUrl = action.payload.pdfUrl;
                }
            })
            .addCase(uploadCertificationPDF.rejected, (state, action) => {
                state.loading = false;
                state.error = action.payload as string;
            })
            // Delete certification PDF
            .addCase(deleteCertificationPDF.pending, (state) => {
                state.loading = true;
                state.error = null;
            })
            .addCase(deleteCertificationPDF.fulfilled, (state, action) => {
                state.loading = false;
                const index = state.certifications.findIndex(c => c.id === action.payload.id);
                if (index !== -1) {
                    state.certifications[index].pdfUrl = undefined;
                }
            })
            .addCase(deleteCertificationPDF.rejected, (state, action) => {
                state.loading = false;
                state.error = action.payload as string;
            });
    },
});

export default certificationSlice.reducer;
