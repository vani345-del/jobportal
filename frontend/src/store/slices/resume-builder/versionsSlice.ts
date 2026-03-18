import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import { resumeBuilderApi, type VersionListItem, type CreateVersionApiDto, type UpdateVersionApiDto } from '../../../pages/job-seeker/resume-builder/api/resumeBuilderApi';

// ─── State ────────────────────────────────────────────────────────────────────

interface VersionsState {
    versions: VersionListItem[];
    status: 'idle' | 'loading' | 'succeeded' | 'failed';
    error: string | null;
}

const initialState: VersionsState = {
    versions: [],
    status: 'idle',
    error: null,
};

// ─── Thunks ───────────────────────────────────────────────────────────────────

export const fetchVersions = createAsyncThunk(
    'resumeVersions/fetchVersions',
    async ({ resumeId, token }: { resumeId: number; token: string }) => {
        const res = await resumeBuilderApi.fetchVersions(resumeId, token);
        return res.data.data;
    }
);

export const createVersion = createAsyncThunk(
    'resumeVersions/createVersion',
    async ({ resumeId, dto, token }: { resumeId: number; dto: CreateVersionApiDto; token: string }) => {
        const res = await resumeBuilderApi.createVersion(resumeId, dto, token);
        return res.data.data;
    }
);

export const fetchVersionContent = createAsyncThunk(
    'resumeVersions/fetchVersionContent',
    async ({ resumeId, versionId, token }: { resumeId: number; versionId: number; token: string }) => {
        const res = await resumeBuilderApi.fetchVersionById(resumeId, versionId, token);
        return res.data.data;
    }
);

export const updateVersion = createAsyncThunk(
    'resumeVersions/updateVersion',
    async ({ resumeId, versionId, dto, token }: { resumeId: number; versionId: number; dto: UpdateVersionApiDto; token: string }) => {
        const res = await resumeBuilderApi.updateVersion(resumeId, versionId, dto, token);
        return res.data.data;
    }
);

export const deleteVersion = createAsyncThunk(
    'resumeVersions/deleteVersion',
    async ({ resumeId, versionId, token }: { resumeId: number; versionId: number; token: string }) => {
        await resumeBuilderApi.deleteVersion(resumeId, versionId, token);
        return versionId;
    }
);

// ─── Slice ────────────────────────────────────────────────────────────────────

const versionsSlice = createSlice({
    name: 'resumeVersions',
    initialState,
    reducers: {
        resetVersions: (state) => {
            state.versions = [];
            state.status = 'idle';
            state.error = null;
        },
    },
    extraReducers: (builder) => {
        // fetchVersions
        builder
            .addCase(fetchVersions.pending, (state) => {
                state.status = 'loading';
                state.error = null;
            })
            .addCase(fetchVersions.fulfilled, (state, action) => {
                state.status = 'succeeded';
                state.versions = action.payload;
            })
            .addCase(fetchVersions.rejected, (state, action) => {
                state.status = 'failed';
                state.error = action.error.message || 'Failed to fetch versions';
            });

        // createVersion — no state update needed (panel re-fetches on open)
        builder
            .addCase(createVersion.pending, (state) => { state.error = null; })
            .addCase(createVersion.rejected, (state, action) => {
                state.error = action.error.message || 'Failed to create version';
            });

        // updateVersion — update matching entry in versions array
        builder
            .addCase(updateVersion.fulfilled, (state, action) => {
                const updated = action.payload;
                const idx = state.versions.findIndex(v => v.id === updated.id);
                if (idx !== -1) {
                    state.versions[idx].version_name = updated.version_name;
                    state.versions[idx].version_description = updated.version_description;
                }
            });

        // deleteVersion — remove from versions array
        builder
            .addCase(deleteVersion.fulfilled, (state, action) => {
                state.versions = state.versions.filter(v => v.id !== action.payload);
            });
    },
});

export const { resetVersions } = versionsSlice.actions;
export const resumeVersionsReducer = versionsSlice.reducer;
export default versionsSlice.reducer;
