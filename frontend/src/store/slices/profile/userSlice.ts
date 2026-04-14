import { createSlice, createAsyncThunk, type PayloadAction } from '@reduxjs/toolkit';
import axios from 'axios';
import type { User, UpdateProfileData } from '../../../types/user';
import { getApiUrl, API_ENDPOINTS } from '../../../config/api';

// State interface
interface UserState {
    profile: (User & {
        applicationStatus?: 'PENDING' | 'APPROVED' | 'REJECTED' | null;
        applicationProfileType?: 1 | 2 | 3 | null;
    }) | null;
    status: 'idle' | 'loading' | 'succeeded' | 'failed';
    updateStatus: 'idle' | 'loading' | 'succeeded' | 'failed';
    error: string | null;
}

const initialState: UserState = {
    profile: null,
    status: 'idle',
    updateStatus: 'idle',
    error: null,
};

// No normalization needed - backend returns snake_case which matches our types

// Async Thunks

// 1. Fetch User Profile
export const fetchUserProfile = createAsyncThunk(
    'user/fetchProfile',
    async ({ token }: { token: string }) => {
        try {
            const response = await axios.get(getApiUrl(API_ENDPOINTS.users.me), {
                headers: { Authorization: `Bearer ${token}` }
            });
            console.log('📥 [FRONTEND] fetchUserProfile - Received from API:', {
                id: response.data.id,
                email: response.data.email,
                first_name: response.data.first_name,
                last_name: response.data.last_name,
                current_position: response.data.current_position,
                current_company: response.data.current_company,
                location: response.data.location,
                website_url: response.data.website_url,
                currently_active_on: response.data.currently_active_on,
            });
            return response.data;
        } catch (error: any) {
            console.error('❌ [FRONTEND] fetchUserProfile - Error:', error);
            throw new Error(error.response?.data?.message || 'Failed to fetch profile');
        }
    }
);

// 2. Update User Profile
export const updateUserProfile = createAsyncThunk<User, { token: string; data: UpdateProfileData }>(
    'user/updateUserProfile',
    async ({ token, data }, { rejectWithValue }) => {
        try {
            // Data is already in snake_case format matching backend expectations
            const response = await axios.patch(getApiUrl(API_ENDPOINTS.users.me), data, {
                headers: { Authorization: `Bearer ${token}` }
            });
            return response.data;
        } catch (error: any) {
            return rejectWithValue(error.response?.data?.message || 'Failed to update profile');
        }
    }
);

const userSlice = createSlice({
    name: 'user',
    initialState,
    reducers: {
        clearUserError(state) {
            state.error = null;
        },
        resetUserState(state) {
            state.profile = null;
            state.status = 'idle';
            state.error = null;
        },
        setProfile(state, action: PayloadAction<Partial<User> & {
            id: number;
            applicationStatus?: 'PENDING' | 'APPROVED' | 'REJECTED' | null;
            applicationProfileType?: 1 | 2 | 3 | null;
        }>) {
            // Merge sync response data into profile so SP calls have a valid user id
            state.profile = {
                ...state.profile,
                ...action.payload,
            } as User & {
                applicationStatus?: 'PENDING' | 'APPROVED' | 'REJECTED' | null;
                applicationProfileType?: 1 | 2 | 3 | null;
            };
            state.status = 'succeeded';
        },
    },
    extraReducers: (builder) => {
        // Fetch User Profile
        builder.addCase(fetchUserProfile.pending, (state) => {
            state.status = 'loading';
            state.error = null;
        });
        builder.addCase(fetchUserProfile.fulfilled, (state, action: PayloadAction<User>) => {
            state.status = 'succeeded';
            state.profile = action.payload;
        });
        builder.addCase(fetchUserProfile.rejected, (state, action) => {
            state.status = 'failed';
            state.error = action.payload as string;
        });

        // Update User Profile — use updateStatus, never touch status so page doesn't re-render loading
        builder.addCase(updateUserProfile.pending, (state) => {
            state.updateStatus = 'loading';
        });
        builder.addCase(updateUserProfile.fulfilled, (state, action: PayloadAction<User>) => {
            state.updateStatus = 'succeeded';
            state.profile = action.payload;
        });
        builder.addCase(updateUserProfile.rejected, (state, action) => {
            state.updateStatus = 'failed';
            state.error = action.payload as string;
        });
    }
});

export const { clearUserError, resetUserState, setProfile } = userSlice.actions;
export default userSlice.reducer;
