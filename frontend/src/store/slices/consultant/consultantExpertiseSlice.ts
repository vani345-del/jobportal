import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import axios from 'axios';
import { API_ENDPOINTS, getApiUrl } from '../../../config/api';

export type ConsultantServiceStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

export interface ConsultantService {
    id: number;
    consultant_id: number;
    category_id: number;
    service_id: number;
    title: string;
    description: string;
    pricing: number;
    currency: string;
    duration_min: number;
    buffer_min: number;
    commision_percentage: number;
    is_active: boolean;
    status: ConsultantServiceStatus;
    is_popular: boolean;
    created_on: string;
    updated_on: string;
    service?: {
        id: number;
        service: string;
        description?: string | null;
        default_price?: number;
        default_duration_minutes?: number;
        default_buffer_time?: number;
        default_commision_percentage?: number;
    };
    category?: {
        id: number;
        category: string;
    };
}

export interface MasterService {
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
    icon?: string | null;
    image?: string | null;
    created_on?: string;
    category?: {
        id: number;
        category: string;
        category_type?: string | null;
    };
}

export interface CreateConsultantServiceRequestPayload {
    category_id: number;
    service_id: number;
    title: string;
    description: string;
    pricing: number;
    currency: string;
    duration_min: number;
    buffer_min: number;
    commision_percentage: number;
}

type AsyncStatus = 'idle' | 'loading' | 'succeeded' | 'failed';

interface ConsultantExpertiseState {
    consultantServices: ConsultantService[];
    consultantServicesStatus: AsyncStatus;
    consultantServicesError: string | null;

    enrollmentLibrary: MasterService[];
    enrollmentLibraryStatus: AsyncStatus;
    enrollmentLibraryError: string | null;

    selectedMasterService: MasterService | null;
    selectedMasterServiceStatus: AsyncStatus;
    selectedMasterServiceError: string | null;

    requestStatus: AsyncStatus;
    requestError: string | null;
}

const initialState: ConsultantExpertiseState = {
    consultantServices: [],
    consultantServicesStatus: 'idle',
    consultantServicesError: null,

    enrollmentLibrary: [],
    enrollmentLibraryStatus: 'idle',
    enrollmentLibraryError: null,

    selectedMasterService: null,
    selectedMasterServiceStatus: 'idle',
    selectedMasterServiceError: null,

    requestStatus: 'idle',
    requestError: null,
};

const normalizeError = (error: any, fallback: string) => {
    const message = error?.response?.data?.message;
    return Array.isArray(message) ? message.join(', ') : message || fallback;
};

const normalizeServiceStatus = (status: any, isActive: any): ConsultantServiceStatus => {
    const normalized = typeof status === 'string' ? status.trim().toUpperCase() : '';
    if (normalized === 'PENDING' || normalized === 'APPROVED' || normalized === 'REJECTED') {
        return normalized;
    }

    return Boolean(isActive) ? 'APPROVED' : 'PENDING';
};

export const fetchConsultantServices = createAsyncThunk<
    ConsultantService[],
    { token: string },
    { rejectValue: string }
>('consultantExpertise/fetchConsultantServices', async ({ token }, { rejectWithValue }) => {
    try {
        const response = await axios.get<ConsultantService[]>(
            getApiUrl(API_ENDPOINTS.consultations.consultantServices),
            {
                headers: { Authorization: `Bearer ${token}` },
            },
        );

        const payload = response.data || [];
        return payload.map((row) => ({
            constStatus: normalizeServiceStatus((row as any).status, row.is_active),
            ...row,
        })).map((row: any) => ({
            ...row,
            id: Number(row.id),
            consultant_id: Number(row.consultant_id),
            category_id: Number(row.category_id),
            service_id: Number(row.service_id),
            pricing: Number(row.pricing || 0),
            duration_min: Number(row.duration_min || 0),
            buffer_min: Number(row.buffer_min || 0),
            commision_percentage: Number(row.commision_percentage || 0),
            status: row.constStatus,
            is_active: row.constStatus === 'APPROVED',
            is_popular: Boolean(row.is_popular),
        }));
    } catch (error: any) {
        return rejectWithValue(normalizeError(error, 'Failed to load consultant services.'));
    }
});

export const fetchEnrollmentLibrary = createAsyncThunk<
    MasterService[],
    { token: string },
    { rejectValue: string }
>('consultantExpertise/fetchEnrollmentLibrary', async ({ token }, { rejectWithValue }) => {
    try {
        const response = await axios.get<any[]>(
            getApiUrl(API_ENDPOINTS.consultations.categories),
            {
                headers: { Authorization: `Bearer ${token}` },
            },
        );

        const categories = response.data || [];
        const flattened: MasterService[] = [];

        categories.forEach((categoryRow: any) => {
            const services = Array.isArray(categoryRow.services) ? categoryRow.services : [];
            services.forEach((serviceRow: any) => {
                flattened.push({
                    id: Number(serviceRow.id),
                    category_id: Number(serviceRow.category_id),
                    service: serviceRow.service,
                    description: serviceRow.description || null,
                    default_price: Number(serviceRow.default_price || 0),
                    default_duration_minutes: Number(serviceRow.default_duration_minutes || 0),
                    default_buffer_time: Number(serviceRow.default_buffer_time || 0),
                    default_commision_percentage: Number(serviceRow.default_commision_percentage || 0),
                    is_popular: Boolean(serviceRow.is_popular),
                    status: Boolean(serviceRow.status),
                    icon: serviceRow.icon || null,
                    image: serviceRow.image || null,
                    created_on: serviceRow.created_on,
                    category: {
                        id: Number(categoryRow.id),
                        category: categoryRow.category,
                        category_type: categoryRow.category_type || null,
                    },
                });
            });
        });

        return flattened;
    } catch (error: any) {
        return rejectWithValue(normalizeError(error, 'Failed to load service enrollment library.'));
    }
});

export const fetchMasterServiceDetails = createAsyncThunk<
    MasterService,
    { token: string; id: string | number },
    { rejectValue: string }
>('consultantExpertise/fetchMasterServiceDetails', async ({ token, id }, { rejectWithValue }) => {
    try {
        const endpoint = API_ENDPOINTS.consultations.masterServiceDetails.replace(':id', String(id));
        const response = await axios.get<MasterService>(
            getApiUrl(endpoint),
            {
                headers: { Authorization: `Bearer ${token}` },
            },
        );

        const payload = (response.data as any)?.data || response.data;
        return {
            ...payload,
            id: Number(payload.id),
            category_id: Number(payload.category_id),
            default_price: Number(payload.default_price || 0),
            default_duration_minutes: Number(payload.default_duration_minutes || 0),
            default_buffer_time: Number(payload.default_buffer_time || 0),
            default_commision_percentage: Number(payload.default_commision_percentage || 0),
            is_popular: Boolean(payload.is_popular),
            status: Boolean(payload.status),
        };
    } catch (error: any) {
        return rejectWithValue(normalizeError(error, 'Failed to load service details.'));
    }
});

export const createConsultantServiceRequest = createAsyncThunk<
    ConsultantService,
    { token: string; payload: CreateConsultantServiceRequestPayload },
    { rejectValue: string }
>('consultantExpertise/createConsultantServiceRequest', async ({ token, payload }, { rejectWithValue }) => {
    try {
        const response = await axios.post<ConsultantService>(
            getApiUrl(API_ENDPOINTS.consultations.consultantServices),
            payload,
            {
                headers: { Authorization: `Bearer ${token}` },
            },
        );

        const row: any = (response.data as any)?.data || response.data;
        const status = normalizeServiceStatus(row.status, row.is_active);
        return {
            ...row,
            id: Number(row.id),
            consultant_id: Number(row.consultant_id),
            category_id: Number(row.category_id),
            service_id: Number(row.service_id),
            pricing: Number(row.pricing || 0),
            duration_min: Number(row.duration_min || 0),
            buffer_min: Number(row.buffer_min || 0),
            commision_percentage: Number(row.commision_percentage || 0),
            status,
            is_active: status === 'APPROVED',
            is_popular: Boolean(row.is_popular),
        };
    } catch (error: any) {
        return rejectWithValue(normalizeError(error, 'Failed to submit service request.'));
    }
});

const consultantExpertiseSlice = createSlice({
    name: 'consultantExpertise',
    initialState,
    reducers: {
        clearConsultantRequestState(state) {
            state.requestStatus = 'idle';
            state.requestError = null;
        },
        clearMasterServiceDetails(state) {
            state.selectedMasterService = null;
            state.selectedMasterServiceStatus = 'idle';
            state.selectedMasterServiceError = null;
        },
    },
    extraReducers: (builder) => {
        builder
            .addCase(fetchConsultantServices.pending, (state) => {
                state.consultantServicesStatus = 'loading';
                state.consultantServicesError = null;
            })
            .addCase(fetchConsultantServices.fulfilled, (state, action) => {
                state.consultantServicesStatus = 'succeeded';
                state.consultantServices = action.payload;
            })
            .addCase(fetchConsultantServices.rejected, (state, action) => {
                state.consultantServicesStatus = 'failed';
                state.consultantServicesError = action.payload || 'Failed to load consultant services.';
            })
            .addCase(fetchEnrollmentLibrary.pending, (state) => {
                state.enrollmentLibraryStatus = 'loading';
                state.enrollmentLibraryError = null;
            })
            .addCase(fetchEnrollmentLibrary.fulfilled, (state, action) => {
                state.enrollmentLibraryStatus = 'succeeded';
                state.enrollmentLibrary = action.payload;
            })
            .addCase(fetchEnrollmentLibrary.rejected, (state, action) => {
                state.enrollmentLibraryStatus = 'failed';
                state.enrollmentLibraryError = action.payload || 'Failed to load enrollment library.';
            })
            .addCase(fetchMasterServiceDetails.pending, (state) => {
                state.selectedMasterServiceStatus = 'loading';
                state.selectedMasterServiceError = null;
            })
            .addCase(fetchMasterServiceDetails.fulfilled, (state, action) => {
                state.selectedMasterServiceStatus = 'succeeded';
                state.selectedMasterService = action.payload;
            })
            .addCase(fetchMasterServiceDetails.rejected, (state, action) => {
                state.selectedMasterServiceStatus = 'failed';
                state.selectedMasterServiceError = action.payload || 'Failed to load service details.';
            })
            .addCase(createConsultantServiceRequest.pending, (state) => {
                state.requestStatus = 'loading';
                state.requestError = null;
            })
            .addCase(createConsultantServiceRequest.fulfilled, (state, action) => {
                state.requestStatus = 'succeeded';
                state.requestError = null;

                const existingIndex = state.consultantServices.findIndex(
                    (row) => row.id === action.payload.id,
                );

                if (existingIndex >= 0) {
                    state.consultantServices[existingIndex] = action.payload;
                } else {
                    state.consultantServices.unshift(action.payload);
                }
            })
            .addCase(createConsultantServiceRequest.rejected, (state, action) => {
                state.requestStatus = 'failed';
                state.requestError = action.payload || 'Failed to submit service request.';
            });
    },
});

export const { clearConsultantRequestState, clearMasterServiceDetails } = consultantExpertiseSlice.actions;

export default consultantExpertiseSlice.reducer;
