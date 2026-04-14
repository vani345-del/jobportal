import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import type { PayloadAction } from '@reduxjs/toolkit';
import { notificationApi } from '../../../services/notificationApi';
import type { AppNotification } from '../../../services/notificationApi';

interface NotificationState {
    notifications: AppNotification[];
    total: number;
    unreadCount: number;
    page: number;
    loading: boolean;
    loadingMore: boolean;
    error: string | null;
}

const initialState: NotificationState = {
    notifications: [],
    total: 0,
    unreadCount: 0,
    page: 1,
    loading: false,
    loadingMore: false,
    error: null,
};

// ─── Thunks ────────────────────────────────────────────────────────────────

export const fetchNotifications = createAsyncThunk(
    'notifications/fetch',
    async (
        { token, page = 1, limit = 20 }: { token: string; page?: number; limit?: number },
        { rejectWithValue },
    ) => {
        try {
            const res = await notificationApi.getNotifications(token, page, limit);
            return { ...res.data, page };
        } catch (err: any) {
            return rejectWithValue(err?.response?.data?.message ?? 'Failed to load notifications');
        }
    },
);

export const fetchUnreadCount = createAsyncThunk(
    'notifications/unreadCount',
    async (token: string, { rejectWithValue }) => {
        try {
            const res = await notificationApi.getUnreadCount(token);
            return res.data.count;
        } catch (err: any) {
            return rejectWithValue(err?.response?.data?.message ?? 'Failed to get unread count');
        }
    },
);

export const markNotificationRead = createAsyncThunk(
    'notifications/markRead',
    async ({ token, id }: { token: string; id: number }, { rejectWithValue }) => {
        try {
            await notificationApi.markAsRead(token, id);
            return id;
        } catch (err: any) {
            return rejectWithValue(err?.response?.data?.message ?? 'Failed to mark as read');
        }
    },
);

export const markAllNotificationsRead = createAsyncThunk(
    'notifications/markAllRead',
    async (token: string, { rejectWithValue }) => {
        try {
            await notificationApi.markAllAsRead(token);
            return true;
        } catch (err: any) {
            return rejectWithValue(err?.response?.data?.message ?? 'Failed to mark all as read');
        }
    },
);

// ─── Slice ─────────────────────────────────────────────────────────────────

const notificationSlice = createSlice({
    name: 'notifications',
    initialState,
    reducers: {
        resetNotifications(state) {
            state.notifications = [];
            state.total = 0;
            state.page = 1;
        },
        setUnreadCount(state, action: PayloadAction<number>) {
            state.unreadCount = action.payload;
        },
        /** Called by the SSE handler to prepend a newly arrived notification */
        addNotification(state, action: PayloadAction<AppNotification>) {
            // Avoid duplicates (e.g. if REST and SSE race)
            if (!state.notifications.find((n) => n.id === action.payload.id)) {
                state.notifications.unshift(action.payload);
                state.total += 1;
            }
            if (action.payload.status === 0) {
                state.unreadCount += 1;
            }
        },
    },
    extraReducers: (builder) => {
        // fetchNotifications
        builder
            .addCase(fetchNotifications.pending, (state, action) => {
                if (action.meta.arg.page === 1) {
                    state.loading = true;
                } else {
                    state.loadingMore = true;
                }
                state.error = null;
            })
            .addCase(fetchNotifications.fulfilled, (state, action) => {
                state.loading = false;
                state.loadingMore = false;
                const { data, total, unreadCount, page } = action.payload;
                if (page === 1) {
                    state.notifications = data;
                } else {
                    state.notifications = [...state.notifications, ...data];
                }
                state.total = total;
                state.unreadCount = unreadCount;
                state.page = page;
            })
            .addCase(fetchNotifications.rejected, (state, action) => {
                state.loading = false;
                state.loadingMore = false;
                state.error = action.payload as string;
            });

        // fetchUnreadCount
        builder
            .addCase(fetchUnreadCount.fulfilled, (state, action) => {
                state.unreadCount = action.payload;
            });

        // markNotificationRead
        builder
            .addCase(markNotificationRead.fulfilled, (state, action) => {
                const id = action.payload;
                const notif = state.notifications.find((n) => n.id === id);
                if (notif && notif.status === 0) {
                    notif.status = 1;
                    state.unreadCount = Math.max(0, state.unreadCount - 1);
                }
            });

        // markAllNotificationsRead
        builder
            .addCase(markAllNotificationsRead.fulfilled, (state) => {
                state.notifications.forEach((n) => {
                    n.status = 1;
                });
                state.unreadCount = 0;
            });
    },
});

export const { resetNotifications, setUnreadCount, addNotification } = notificationSlice.actions;
export default notificationSlice.reducer;
