import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import axios from 'axios';
import { getApiUrl } from '../../config/api';

export const fetchPlans = createAsyncThunk('subscription/fetchPlans', async () => {
    const response = await axios.get(getApiUrl('/subscriptions/plans')).catch(() => ({ data: [] }));
    return response.data;
});

export const createSubscriptionOrder = createAsyncThunk('subscription/createOrder', async (planId: number) => {
    const response = await axios.post(getApiUrl('/subscriptions/create-order'), { planId });
    return response.data;
});

export const verifyPayment = createAsyncThunk('subscription/verifyPayment', async (data: { planId: number, paymentDetails: any }) => {
    const response = await axios.post(getApiUrl('/subscriptions/verify-payment'), data);
    return response.data;
});

const subscriptionSlice = createSlice({
    name: 'subscription',
    initialState: {
        plans: [],
        selectedPlan: null,
        subscriptionStatus: 'idle'
    },
    reducers: {
        setSelectedPlan(state, action) {
            state.selectedPlan = action.payload;
        }
    },
    extraReducers: (builder) => {
        builder.addCase(fetchPlans.fulfilled, (state, action) => {
            state.plans = action.payload;
        });
    }
});

export const { setSelectedPlan } = subscriptionSlice.actions;
export default subscriptionSlice.reducer;
