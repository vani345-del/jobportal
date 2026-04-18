import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

interface DelegationState {
  userId: number | null;
  userName: string | null;
  userAvatar: string | null;
  scopes: string[];
  assignmentId: number | null;
}

const initialState: DelegationState = {
  userId: null,
  userName: null,
  userAvatar: null,
  scopes: [],
  assignmentId: null,
};

const delegationSlice = createSlice({
  name: 'delegation',
  initialState,
  reducers: {
    setDelegation(state, action: PayloadAction<Omit<DelegationState, never>>) {
      state.userId = action.payload.userId;
      state.userName = action.payload.userName;
      state.userAvatar = action.payload.userAvatar;
      state.scopes = action.payload.scopes;
      state.assignmentId = action.payload.assignmentId;
    },
    clearDelegation(state) {
      state.userId = null;
      state.userName = null;
      state.userAvatar = null;
      state.scopes = [];
      state.assignmentId = null;
    },
  },
});

export const { setDelegation, clearDelegation } = delegationSlice.actions;
export default delegationSlice.reducer;
