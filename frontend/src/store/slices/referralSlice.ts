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
        recentReferrals: [] as any[],
        bonusTierProgress: 0,
        loading: false,
        error: null as string | null
    },
    reducers: {},
    extraReducers: (builder) => {
        builder.addCase(fetchReferralAnalytics.fulfilled, (state, action) => {
            const payload = action.payload?.data || action.payload || {};
            state.totalEarnings = payload.totalEarnings || 0;
            state.activeReferrals = payload.activeReferrals || 0;
            state.conversionRate = payload.conversionRate || 0;
            state.bonusTierProgress = payload.bonusTierProgress || 0;
            state.error = null;
        });
        builder.addCase(generateReferralLink.fulfilled, (state, action) => {
            console.log('generateReferralLink fulfilled payload:', action.payload);
            const payload = action.payload?.data || action.payload || {};
            let link = payload.link || payload.referralLink || payload.url || null;

            // Dynamically rewrite the link to match the current running domain (localhost vs production)
            if (link) {
                try {
                    const parsedUrl = new URL(link);
                    // Always use /register route and preserve the query string
                    link = `${window.location.origin}/register${parsedUrl.search}`;
                } catch (e) {
                    if (payload.code) {
                        link = `${window.location.origin}/register?ref=${payload.code}`;
                    }
                }
            } else if (payload.code) {
                link = `${window.location.origin}/register?ref=${payload.code}`;
            }

            state.referralLink = link;
            state.error = null;
        });
        builder.addCase(generateReferralLink.rejected, (state, action) => {
            state.error = action.payload as string || 'Failed to generate referral link';
        });
        builder.addCase(fetchReferralHistory.fulfilled, (state, action) => {
            const payload = action.payload?.data || action.payload || [];
            state.recentReferrals = Array.isArray(payload) ? payload : [];
            state.error = null;
        });
    }
});

export default referralSlice.reducer;
