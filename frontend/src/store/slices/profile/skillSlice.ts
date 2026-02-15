import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import axios from 'axios';
import type { Skill, ProfileSkill } from '../../../types/skill';
import { getApiUrl, API_ENDPOINTS } from '../../../config/api';

const API_URL = getApiUrl(API_ENDPOINTS.profile.skills);
const LIST_URL = getApiUrl(API_ENDPOINTS.profile.skillsList);

// Async thunks
export const fetchSkillsList = createAsyncThunk(
    'skills/fetchList',
    async () => {
        // This is a public or authenticated endpoint for metadata. 
        // Assuming it doesn't strictly need auth token if public, but better to send if we have it?
        // The endpoint GET /profile/skills/list in controller doesn't use @Req() user except for logging maybe?
        // Actually ProfileController uses @UseGuards(ClerkAuthGuard). So we need token.
        // But for metadata it's often public.
        // I'll require token for consistency as it is in ProfileController.
        // Wait, fetchSkillsList usually happens on mount.
        // I'll accept token.
        return []; // Placeholder if no token? 
        // Logic: passed from component.
    }
);

export const fetchAllSkills = createAsyncThunk( // Renamed to avoid confusion
    'skills/fetchAllMetadata',
    async (token: string) => {
        const response = await axios.get(LIST_URL, {
            headers: { Authorization: `Bearer ${token}` }
        });
        return response.data;
    }
)

export const fetchUserSkills = createAsyncThunk(
    'skills/fetchUserSkills',
    async (token: string) => {
        const response = await axios.get(API_URL, {
            headers: { Authorization: `Bearer ${token}` }
        });
        return response.data;
    }
);

export const addSkill = createAsyncThunk(
    'skills/add',
    async ({ token, data }: { token: string; data: { skillId: number; proficiency?: string; yearsExperience?: number; lastUsedYear?: number } }) => {
        // Map camelCase to backend expected DTO (which is camelCase in my DTO? let's check backend DTO)
        // Backend DTO: skillId, proficiency, yearsExperience, lastUsedYear (all camelCase)
        // So no mapping needed if data is camelCase.

        const response = await axios.post(API_URL, data, {
            headers: { Authorization: `Bearer ${token}` }
        });
        return response.data;
    }
);

export const removeSkill = createAsyncThunk(
    'skills/remove',
    async ({ token, id }: { token: string; id: number }) => {
        await axios.delete(`${API_URL}/${id}`, {
            headers: { Authorization: `Bearer ${token}` }
        });
        return id;
    }
);

interface SkillState {
    availableSkills: Skill[];
    userSkills: ProfileSkill[];
    loading: boolean;
    error: string | null;
}

const initialState: SkillState = {
    availableSkills: [],
    userSkills: [],
    loading: false,
    error: null,
};

const skillSlice = createSlice({
    name: 'skills',
    initialState,
    reducers: {},
    extraReducers: (builder) => {
        builder
            // Fetch All Skills
            .addCase(fetchAllSkills.pending, () => {
                // state.loading = true; // Don't block UI for metadata
            })
            .addCase(fetchAllSkills.fulfilled, (state, action) => {
                state.availableSkills = action.payload;
            })
            // Fetch User Skills
            .addCase(fetchUserSkills.pending, (state) => {
                state.loading = true;
            })
            .addCase(fetchUserSkills.fulfilled, (state, action) => {
                state.loading = false;
                // Map backend response if needed?
                // Backend returns ProfileSkill entities.
                // Entities have snake_case columns in DB but TypeORM returns object properties matching Entity class properties?
                // Entity: proficiency, years_experience, last_used_year.
                // So I need to map snake to camel.
                state.userSkills = action.payload.map((s: any) => ({
                    id: s.id,
                    skillId: s.skill_id,
                    skill: s.skill,
                    proficiency: s.proficiency,
                    yearsExperience: s.years_experience,
                    lastUsedYear: s.last_used_year,
                }));
            })
            // Add Skill
            .addCase(addSkill.fulfilled, (state, action) => {
                const s = action.payload;
                // Check if it exists and update, or push.
                const index = state.userSkills.findIndex(item => item.id === s.id);
                const mapped = {
                    id: s.id,
                    skillId: s.skill_id,
                    skill: s.skill,
                    proficiency: s.proficiency,
                    yearsExperience: s.years_experience,
                    lastUsedYear: s.last_used_year,
                };
                if (index !== -1) {
                    state.userSkills[index] = mapped;
                } else {
                    state.userSkills.push(mapped);
                }
            })
            // Remove Skill
            .addCase(removeSkill.fulfilled, (state, action) => {
                state.userSkills = state.userSkills.filter((s) => s.id !== action.payload);
            });
    },
});

export default skillSlice.reducer;
