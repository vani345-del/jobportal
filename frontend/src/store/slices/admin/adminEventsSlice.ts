import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import type {
  AdminEvent,
  AdminEventCategory,
  AdminEventsMeta,
  CreateOrUpdateEventPayload,
  UpsertEventCategoryPayload,
} from '../../../types/event';
import {
  createAdminEvent,
  createEventCategory,
  deleteAdminEvent,
  fetchAdminEventById,
  fetchAdminEvents,
  fetchEventCategories,
  updateAdminEvent,
  updateEventCategory,
} from '../../../pages/admin/events/services/eventService';

type AsyncStatus = 'idle' | 'loading' | 'succeeded' | 'failed';

interface AdminEventsState {
  events: AdminEvent[];
  eventsMeta: AdminEventsMeta;
  eventsStatus: AsyncStatus;
  eventsError: string | null;

  selectedEvent: AdminEvent | null;
  selectedEventStatus: AsyncStatus;
  selectedEventError: string | null;

  categories: AdminEventCategory[];
  categoriesStatus: AsyncStatus;
  categoriesError: string | null;

  mutationStatus: AsyncStatus;
  mutationError: string | null;
}

const initialState: AdminEventsState = {
  events: [],
  eventsMeta: {
    total: 0,
    page: 1,
    limit: 10,
    totalPages: 1,
  },
  eventsStatus: 'idle',
  eventsError: null,

  selectedEvent: null,
  selectedEventStatus: 'idle',
  selectedEventError: null,

  categories: [],
  categoriesStatus: 'idle',
  categoriesError: null,

  mutationStatus: 'idle',
  mutationError: null,
};

const normalizeError = (error: any, fallback: string) => {
  const message = error?.response?.data?.message;
  return Array.isArray(message) ? message.join(', ') : message || fallback;
};

export const fetchAdminEventsList = createAsyncThunk<
  { data: AdminEvent[]; meta: AdminEventsMeta },
  {
    token: string;
    page: number;
    limit: number;
    search?: string;
    status?: 'draft' | 'published';
  },
  { rejectValue: string }
>(
  'adminEvents/fetchList',
  async ({ token, page, limit, search = '', status }, { rejectWithValue }) => {
    try {
      const response = await fetchAdminEvents(token, {
        page,
        limit,
        search: search.trim(),
        status,
      });

      return {
        data: response.data || [],
        meta:
          response.meta ||
          {
            total: 0,
            page,
            limit,
            totalPages: 1,
          },
      };
    } catch (error: any) {
      return rejectWithValue(normalizeError(error, 'Failed to load events.'));
    }
  },
);

export const fetchAdminEventDetail = createAsyncThunk<
  AdminEvent,
  { token: string; id: number },
  { rejectValue: string }
>('adminEvents/fetchDetail', async ({ token, id }, { rejectWithValue }) => {
  try {
    return await fetchAdminEventById(token, id);
  } catch (error: any) {
    return rejectWithValue(normalizeError(error, 'Failed to load event details.'));
  }
});

export const createAdminEventThunk = createAsyncThunk<
  AdminEvent,
  { token: string; payload: CreateOrUpdateEventPayload },
  { rejectValue: string }
>('adminEvents/create', async ({ token, payload }, { rejectWithValue }) => {
  try {
    return await createAdminEvent(token, payload);
  } catch (error: any) {
    return rejectWithValue(normalizeError(error, 'Failed to create event.'));
  }
});

export const updateAdminEventThunk = createAsyncThunk<
  AdminEvent,
  { token: string; id: number; payload: Partial<CreateOrUpdateEventPayload> },
  { rejectValue: string }
>('adminEvents/update', async ({ token, id, payload }, { rejectWithValue }) => {
  try {
    return await updateAdminEvent(token, id, payload);
  } catch (error: any) {
    return rejectWithValue(normalizeError(error, 'Failed to update event.'));
  }
});

export const deleteAdminEventThunk = createAsyncThunk<
  { success: boolean; id: number },
  { token: string; id: number },
  { rejectValue: string }
>('adminEvents/delete', async ({ token, id }, { rejectWithValue }) => {
  try {
    return await deleteAdminEvent(token, id);
  } catch (error: any) {
    return rejectWithValue(normalizeError(error, 'Failed to delete event.'));
  }
});

export const fetchEventCategoriesThunk = createAsyncThunk<
  AdminEventCategory[],
  { token: string; search?: string },
  { rejectValue: string }
>('adminEvents/fetchCategories', async ({ token, search = '' }, { rejectWithValue }) => {
  try {
    return await fetchEventCategories(token, search);
  } catch (error: any) {
    return rejectWithValue(normalizeError(error, 'Failed to load categories.'));
  }
});

export const createEventCategoryThunk = createAsyncThunk<
  AdminEventCategory,
  { token: string; payload: UpsertEventCategoryPayload },
  { rejectValue: string }
>('adminEvents/createCategory', async ({ token, payload }, { rejectWithValue }) => {
  try {
    return await createEventCategory(token, payload);
  } catch (error: any) {
    return rejectWithValue(normalizeError(error, 'Failed to create category.'));
  }
});

export const updateEventCategoryThunk = createAsyncThunk<
  AdminEventCategory,
  { token: string; id: number; payload: Partial<UpsertEventCategoryPayload> },
  { rejectValue: string }
>('adminEvents/updateCategory', async ({ token, id, payload }, { rejectWithValue }) => {
  try {
    return await updateEventCategory(token, id, payload);
  } catch (error: any) {
    return rejectWithValue(normalizeError(error, 'Failed to update category.'));
  }
});

const adminEventsSlice = createSlice({
  name: 'adminEvents',
  initialState,
  reducers: {
    clearAdminEventsErrors(state) {
      state.eventsError = null;
      state.selectedEventError = null;
      state.categoriesError = null;
      state.mutationError = null;
    },
    clearSelectedAdminEvent(state) {
      state.selectedEvent = null;
      state.selectedEventStatus = 'idle';
      state.selectedEventError = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchAdminEventsList.pending, (state) => {
        state.eventsStatus = 'loading';
        state.eventsError = null;
      })
      .addCase(fetchAdminEventsList.fulfilled, (state, action) => {
        state.eventsStatus = 'succeeded';
        state.events = action.payload.data;
        state.eventsMeta = action.payload.meta;
      })
      .addCase(fetchAdminEventsList.rejected, (state, action) => {
        state.eventsStatus = 'failed';
        state.eventsError = action.payload || 'Failed to load events.';
      })
      .addCase(fetchAdminEventDetail.pending, (state) => {
        state.selectedEventStatus = 'loading';
        state.selectedEventError = null;
      })
      .addCase(fetchAdminEventDetail.fulfilled, (state, action) => {
        state.selectedEventStatus = 'succeeded';
        state.selectedEvent = action.payload;
      })
      .addCase(fetchAdminEventDetail.rejected, (state, action) => {
        state.selectedEventStatus = 'failed';
        state.selectedEventError = action.payload || 'Failed to load event details.';
      })
      .addCase(fetchEventCategoriesThunk.pending, (state) => {
        state.categoriesStatus = 'loading';
        state.categoriesError = null;
      })
      .addCase(fetchEventCategoriesThunk.fulfilled, (state, action) => {
        state.categoriesStatus = 'succeeded';
        state.categories = action.payload;
      })
      .addCase(fetchEventCategoriesThunk.rejected, (state, action) => {
        state.categoriesStatus = 'failed';
        state.categoriesError = action.payload || 'Failed to load categories.';
      })
      .addCase(createAdminEventThunk.pending, (state) => {
        state.mutationStatus = 'loading';
        state.mutationError = null;
      })
      .addCase(createAdminEventThunk.fulfilled, (state, action) => {
        state.mutationStatus = 'succeeded';
        state.mutationError = null;
        state.events = [action.payload, ...state.events];
      })
      .addCase(createAdminEventThunk.rejected, (state, action) => {
        state.mutationStatus = 'failed';
        state.mutationError = action.payload || 'Failed to create event.';
      })
      .addCase(updateAdminEventThunk.pending, (state) => {
        state.mutationStatus = 'loading';
        state.mutationError = null;
      })
      .addCase(updateAdminEventThunk.fulfilled, (state, action) => {
        state.mutationStatus = 'succeeded';
        state.mutationError = null;
        state.events = state.events.map((event) =>
          event.id === action.payload.id ? action.payload : event,
        );
        state.selectedEvent = action.payload;
      })
      .addCase(updateAdminEventThunk.rejected, (state, action) => {
        state.mutationStatus = 'failed';
        state.mutationError = action.payload || 'Failed to update event.';
      })
      .addCase(deleteAdminEventThunk.pending, (state) => {
        state.mutationStatus = 'loading';
        state.mutationError = null;
      })
      .addCase(deleteAdminEventThunk.fulfilled, (state, action) => {
        state.mutationStatus = 'succeeded';
        state.mutationError = null;
        state.events = state.events.filter((event) => event.id !== action.payload.id);
      })
      .addCase(deleteAdminEventThunk.rejected, (state, action) => {
        state.mutationStatus = 'failed';
        state.mutationError = action.payload || 'Failed to delete event.';
      })
      .addCase(createEventCategoryThunk.pending, (state) => {
        state.mutationStatus = 'loading';
        state.mutationError = null;
      })
      .addCase(createEventCategoryThunk.fulfilled, (state, action) => {
        state.mutationStatus = 'succeeded';
        state.mutationError = null;
        state.categories = [action.payload, ...state.categories];
      })
      .addCase(createEventCategoryThunk.rejected, (state, action) => {
        state.mutationStatus = 'failed';
        state.mutationError = action.payload || 'Failed to create category.';
      })
      .addCase(updateEventCategoryThunk.pending, (state) => {
        state.mutationStatus = 'loading';
        state.mutationError = null;
      })
      .addCase(updateEventCategoryThunk.fulfilled, (state, action) => {
        state.mutationStatus = 'succeeded';
        state.mutationError = null;
        state.categories = state.categories.map((category) =>
          category.id === action.payload.id ? action.payload : category,
        );
      })
      .addCase(updateEventCategoryThunk.rejected, (state, action) => {
        state.mutationStatus = 'failed';
        state.mutationError = action.payload || 'Failed to update category.';
      });
  },
});

export const { clearAdminEventsErrors, clearSelectedAdminEvent } = adminEventsSlice.actions;
export default adminEventsSlice.reducer;
