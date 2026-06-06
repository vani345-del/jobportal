import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import api from '../../config/axios';

interface AgentManagedState {
    isManagedByAgent: boolean;
    agentId: number | null;
    agentName: string | null;
    loading: boolean;
    error: string | null;
}

const initialState: AgentManagedState = {
    isManagedByAgent: false,
    agentId: null,
    agentName: null,
    loading: false,
    error: null,
};

export const fetchAgentManagedStatus = createAsyncThunk(
    'agentManaged/fetchStatus',
    async (_, { rejectWithValue }) => {
        try {
            const response = await api.get('/self-marketing/my-delegation-status');
            return response.data;
        } catch (error: any) {
            return rejectWithValue(
                error.response?.data?.message || 'Failed to fetch agent managed status'
            );
        }
    }
);

const agentManagedSlice = createSlice({
    name: 'agentManaged',
    initialState,
    reducers: {
        setAgentManagedStatus(state, action) {
            state.isManagedByAgent = action.payload.isManagedByAgent;
            state.agentId = action.payload.agentId;
            state.agentName = action.payload.agentName;
        },
        clearAgentManagedStatus(state) {
            state.isManagedByAgent = false;
            state.agentId = null;
            state.agentName = null;
        }
    },
    extraReducers: (builder) => {
        builder
            .addCase(fetchAgentManagedStatus.pending, (state) => {
                state.loading = true;
                state.error = null;
            })
            .addCase(fetchAgentManagedStatus.fulfilled, (state, action) => {
                state.loading = false;
                const payload = action.payload?.data || action.payload;
                console.log('[agentManagedSlice] Fulfilled with payload:', payload);
                state.isManagedByAgent = payload?.isManagedByAgent === true;
                state.agentId = payload?.agentId ?? null;
                state.agentName = payload?.agentName ?? null;
            })
            .addCase(fetchAgentManagedStatus.rejected, (state, action) => {
                state.loading = false;
                state.error = action.payload as string;
            });
    },
});

export const { setAgentManagedStatus, clearAgentManagedStatus } = agentManagedSlice.actions;

export default agentManagedSlice.reducer;
