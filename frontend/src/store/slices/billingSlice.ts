import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import axios from 'axios';
import { getApiUrl } from '../../config/api';

export const fetchCurrentPlan = createAsyncThunk('billing/fetchCurrentPlan', async (token: string, { rejectWithValue }) => {
    try {
        console.log('[fetchCurrentPlan] Fetching with token:', token ? 'present' : 'missing');
        const response = await axios.get(getApiUrl('/api/billing/current-plan'), {
            headers: { Authorization: `Bearer ${token}` }
        });
        if (response.data) {
            console.log('[fetchCurrentPlan] Fetched plan:', response.data.name || 'Unknown');
        }
        return response.data;
    } catch (error: any) {
        console.error('[fetchCurrentPlan] Error:', error.response?.status, error.response?.data);
        // Silently fail for 404 errors (backend not running)
        if (error.response?.status === 404) {
            return rejectWithValue(null);
        }
        return rejectWithValue(error.response?.data?.message || 'Failed to fetch current plan');
    }
});

export const fetchInvoices = createAsyncThunk('billing/fetchInvoices', async (token: string, { rejectWithValue }) => {
    try {
        const response = await axios.get(getApiUrl('/api/billing/invoices'), {
            headers: { Authorization: `Bearer ${token}` }
        });
        return response.data;
    } catch (error: any) {
        // Silently fail for 404 errors (backend not running)
        if (error.response?.status === 404) {
            return rejectWithValue(null);
        }
        return rejectWithValue(error.response?.data?.message || 'Failed to fetch invoices');
    }
});

export const fetchUsage = createAsyncThunk('billing/fetchUsage', async (token: string, { rejectWithValue }) => {
    try {
        const response = await axios.get(getApiUrl('/api/billing/usage'), {
            headers: { Authorization: `Bearer ${token}` }
        });
        return response.data;
    } catch (error: any) {
        // Silently fail for 404 errors (backend not running)
        if (error.response?.status === 404) {
            return rejectWithValue(null);
        }
        return rejectWithValue(error.response?.data?.message || 'Failed to fetch usage data');
    }
});

export interface BillingState {
    currentPlan: any | null;
    paymentMethod: any | null;
    invoices: any[];
    usage: any | null;
    loading: boolean;
}

const initialState: BillingState = {
    currentPlan: null,
    paymentMethod: null,
    invoices: [],
    usage: null,
    loading: false,
};
const billingSlice = createSlice({
    name: 'billing',
    initialState,
    reducers: {
        updatePaymentMethod(state, action) {
            state.paymentMethod = action.payload;
        },
        resetBilling(state) {
            state.currentPlan = null;
            state.invoices = [];
            state.usage = null;
            state.loading = false;
        },
    },
    extraReducers: (builder) => {
        builder
            .addCase(fetchCurrentPlan.pending, (state) => {
                console.log('[billingSlice] fetchCurrentPlan pending');
                state.loading = true;
            })
            .addCase(fetchCurrentPlan.fulfilled, (state, action) => {
                if (action.payload) {
                    console.log('[billingSlice] fetchCurrentPlan fulfilled:', action.payload.name || 'Unknown');
                }
                state.loading = false;
                state.currentPlan = action.payload;
            })
            .addCase(fetchCurrentPlan.rejected, (state, action) => {
                console.log('[billingSlice] fetchCurrentPlan rejected:', action.payload);
                state.loading = false;
            })
            .addCase(fetchInvoices.fulfilled, (state, action) => {
                console.log('[billingSlice] fetchInvoices fulfilled:', action.payload);
                state.invoices = action.payload;
            })
            .addCase(fetchUsage.fulfilled, (state, action) => {
                console.log('[billingSlice] fetchUsage fulfilled:', action.payload);
                state.usage = action.payload;
            });
    }
});

export const { updatePaymentMethod, resetBilling } = billingSlice.actions;
export default billingSlice.reducer;
