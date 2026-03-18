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
        console.log('[Referral] API response:', response.data);
        return response.data;
    } catch (error: any) {
        console.error('[Referral] API error:', error.response?.status, error.response?.data);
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
        referralLink: null as string | null,
        totalEarnings: 0,
        activeReferrals: 0,
        conversionRate: 0,
        recentReferrals: [] as any[],
        bonusTierProgress: 0,
        loading: false,
        linkLoading: false,
        linkError: null as string | null,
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
        builder.addCase(generateReferralLink.pending, (state) => {
            state.linkLoading = true;
            state.linkError = null;
        });
        builder.addCase(generateReferralLink.fulfilled, (state, action) => {
            state.linkLoading = false;
            const payload = action.payload?.data || action.payload || {};
            const code = payload.code || payload.referral_code || null;

            if (code) {
                state.referralLink = `${window.location.origin}/register?ref=${code}`;
                state.linkError = null;
            } else if (payload.link) {
                // Fallback: extract code from the link URL returned by backend
                try {
                    const url = new URL(payload.link);
                    const refParam = url.searchParams.get('ref');
                    if (refParam) {
                        state.referralLink = `${window.location.origin}/register?ref=${refParam}`;
                        state.linkError = null;
                    } else {
                        state.referralLink = null;
                        state.linkError = 'No referral code found. Please try again.';
                    }
                } catch {
                    state.referralLink = null;
                    state.linkError = 'No referral code found. Please try again.';
                }
            } else {
                state.referralLink = null;
                state.linkError = 'No referral code found. Please try again.';
            }
        });
        builder.addCase(generateReferralLink.rejected, (state, action) => {
            state.linkLoading = false;
            state.referralLink = null;
            state.linkError = action.payload as string || 'Failed to generate referral link';
        });
        builder.addCase(fetchReferralHistory.fulfilled, (state, action) => {
            const payload = action.payload?.data || action.payload || [];
            state.recentReferrals = Array.isArray(payload) ? payload : [];
            state.error = null;
        });
    }
});

export default referralSlice.reducer;
