import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import axios from 'axios';
import { getApiUrl } from '../../config/api';

export const fetchReferralAnalytics = createAsyncThunk('referrals/fetchAnalytics', async (token: string, { rejectWithValue }) => {
    try {
        const response = await axios.get(getApiUrl('/api/referrals/analytics'), {
            headers: { Authorization: `Bearer ${token}` }
        });
        return response.data;
    } catch (error: any) {
        return rejectWithValue(error.response?.data?.message || 'Failed to fetch analytics');
    }
});

export const generateReferralLink = createAsyncThunk('referrals/generateLink', async (token: string, { rejectWithValue }) => {
    try {
        const response = await axios.get(getApiUrl('/api/referrals/link'), {
            headers: { Authorization: `Bearer ${token}` }
        });
        return response.data;
    } catch (error: any) {
        return rejectWithValue(error.response?.data?.message || 'Failed to generate link');
    }
});

export const fetchReferralHistory = createAsyncThunk('referrals/fetchHistory', async (token: string, { rejectWithValue }) => {
    try {
        const response = await axios.get(getApiUrl('/api/referrals/history'), {
            headers: { Authorization: `Bearer ${token}` }
        });
        return response.data;
    } catch (error: any) {
        return rejectWithValue(error.response?.data?.message || 'Failed to fetch history');
    }
});

const referralSlice = createSlice({
    name: 'referrals',
    initialState: {
        referralLink: null,
        totalEarnings: 0,
        activeReferrals: 0,
        conversionRate: 0,
        recentReferrals: [],
        bonusTierProgress: 0,
        loading: false,
        error: null as string | null
    },
    reducers: {},
    extraReducers: (builder) => {
        builder.addCase(fetchReferralAnalytics.fulfilled, (state, action) => {
            const payload = action.payload || {};
            state.totalEarnings = payload.totalEarnings || 0;
            state.activeReferrals = payload.activeReferrals || 0;
            state.conversionRate = payload.conversionRate || 0;
            state.bonusTierProgress = payload.bonusTierProgress || 0;
            state.error = null;
        });
        builder.addCase(generateReferralLink.fulfilled, (state, action) => {
            state.referralLink = action.payload?.link || null;
            state.error = null;
        });
        builder.addCase(generateReferralLink.rejected, (state, action) => {
            state.error = action.payload as string || 'Failed to generate referral link';
        });
        builder.addCase(fetchReferralHistory.fulfilled, (state, action) => {
            state.recentReferrals = action.payload || [];
            state.error = null;
        });
    }
});

export default referralSlice.reducer;
