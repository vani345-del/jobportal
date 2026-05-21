import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import axios from 'axios';
import { API_ENDPOINTS, getApiUrl } from '../../../config/api';

export interface ConsultantServiceTag {
    category: string | null;
    service: string | null;
}

export interface ConsultantDataRow {
    id: number;
    first_name: string | null;
    last_name: string | null;
    email: string;
    avatar: string | null;
    current_position: string | null;
    rating: number;
    services: ConsultantServiceTag[];
    applicationStatus: 'PENDING' | 'APPROVED' | 'REJECTED' | null;
    created_at: string;
    is_top_consultant?: boolean;
}

export interface ConsultationService {
    id: number;
    category_id: number;
    service: string;
    description: string | null;
    default_price: number;
    default_duration_minutes: number;
    default_buffer_time: number;
    default_commision_percentage: number;
    is_popular: boolean;
    status: boolean;
    icon: string | null;
    image: string | null;
    created_on: string;
    category: {
        id: number;
        category: string | null;
        category_type: string | null;
    };
}

export interface ServiceCategory {
    id: number;
    category: string;
    description: string | null;
    category_type: string | null;
    icon: string | null;
    image: string | null;
    created_on: string;
}

interface ConsultantMeta {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
}

interface ConsultantDataResponse {
    data: ConsultantDataRow[];
    meta: ConsultantMeta;
}

type AsyncStatus = 'idle' | 'loading' | 'succeeded' | 'failed';

interface AdminConsultationState {
    consultants: ConsultantDataRow[];
    consultantsMeta: ConsultantMeta;
    consultantsStatus: AsyncStatus;
    consultantsError: string | null;

    services: ConsultationService[];
    servicesStatus: AsyncStatus;
    servicesError: string | null;

    categories: ServiceCategory[];
    categoriesStatus: AsyncStatus;
    categoriesError: string | null;
}

const initialState: AdminConsultationState = {
    consultants: [],
    consultantsMeta: {
        total: 0,
        page: 1,
        limit: 6,
        totalPages: 1,
    },
    consultantsStatus: 'idle',
    consultantsError: null,

    services: [],
    servicesStatus: 'idle',
    servicesError: null,

    categories: [],
    categoriesStatus: 'idle',
    categoriesError: null,
};

const normalizeError = (error: any, fallback: string) => {
    const message = error?.response?.data?.message;
    return Array.isArray(message) ? message.join(', ') : message || fallback;
};

export const fetchAdminConsultants = createAsyncThunk<
    { data: ConsultantDataRow[]; meta: ConsultantMeta },
    { token: string; page: number; limit: number; search?: string },
    { rejectValue: string }
>('adminConsultation/fetchConsultants', async ({ token, page, limit, search = '' }, { rejectWithValue }) => {
    try {
        const response = await axios.get<ConsultantDataResponse>(
            getApiUrl(API_ENDPOINTS.admin.consultantData),
            {
                headers: { Authorization: `Bearer ${token}` },
                params: {
                    page,
                    limit,
                    search: search.trim(),
                },
            },
        );

        const payload = (response.data as any)?.data
            ? (response.data as ConsultantDataResponse)
            : {
                data: [],
                meta: { total: 0, page, limit, totalPages: 1 },
            };

        return {
            data: payload.data || [],
            meta: payload.meta || { total: 0, page, limit, totalPages: 1 },
        };
    } catch (error: any) {
        return rejectWithValue(normalizeError(error, 'Failed to load consultants.'));
    }
});

export const fetchAdminServices = createAsyncThunk<
    ConsultationService[],
    { token: string },
    { rejectValue: string }
>('adminConsultation/fetchServices', async ({ token }, { rejectWithValue }) => {
    try {
        const response = await axios.get<ConsultationService[]>(
            getApiUrl(API_ENDPOINTS.admin.consultationServices),
            {
                headers: { Authorization: `Bearer ${token}` },
            },
        );

        return response.data || [];
    } catch (error: any) {
        return rejectWithValue(normalizeError(error, 'Failed to load services.'));
    }
});

export const fetchAdminCategories = createAsyncThunk<
    ServiceCategory[],
    { token: string; categoryType?: string },
    { rejectValue: string }
>('adminConsultation/fetchCategories', async ({ token, categoryType = 'consultation' }, { rejectWithValue }) => {
    try {
        const response = await axios.get<ServiceCategory[]>(
            getApiUrl(API_ENDPOINTS.admin.serviceCategories),
            {
                headers: { Authorization: `Bearer ${token}` },
                params: { categoryType },
            },
        );

        return response.data || [];
    } catch (error: any) {
        return rejectWithValue(normalizeError(error, 'Failed to load categories.'));
    }
});

const adminConsultationSlice = createSlice({
    name: 'adminConsultation',
    initialState,
    reducers: {
        clearAdminConsultationErrors(state) {
            state.consultantsError = null;
            state.servicesError = null;
            state.categoriesError = null;
        },
    },
    extraReducers: (builder) => {
        builder
            .addCase(fetchAdminConsultants.pending, (state) => {
                state.consultantsStatus = 'loading';
                state.consultantsError = null;
            })
            .addCase(fetchAdminConsultants.fulfilled, (state, action) => {
                state.consultantsStatus = 'succeeded';
                state.consultants = action.payload.data;
                state.consultantsMeta = action.payload.meta;
            })
            .addCase(fetchAdminConsultants.rejected, (state, action) => {
                state.consultantsStatus = 'failed';
                state.consultantsError = action.payload || 'Failed to load consultants.';
            })
            .addCase(fetchAdminServices.pending, (state) => {
                state.servicesStatus = 'loading';
                state.servicesError = null;
            })
            .addCase(fetchAdminServices.fulfilled, (state, action) => {
                state.servicesStatus = 'succeeded';
                state.services = action.payload;
            })
            .addCase(fetchAdminServices.rejected, (state, action) => {
                state.servicesStatus = 'failed';
                state.servicesError = action.payload || 'Failed to load services.';
            })
            .addCase(fetchAdminCategories.pending, (state) => {
                state.categoriesStatus = 'loading';
                state.categoriesError = null;
            })
            .addCase(fetchAdminCategories.fulfilled, (state, action) => {
                state.categoriesStatus = 'succeeded';
                state.categories = action.payload;
            })
            .addCase(fetchAdminCategories.rejected, (state, action) => {
                state.categoriesStatus = 'failed';
                state.categoriesError = action.payload || 'Failed to load categories.';
            });
    },
});

export const { clearAdminConsultationErrors } = adminConsultationSlice.actions;
export default adminConsultationSlice.reducer;
