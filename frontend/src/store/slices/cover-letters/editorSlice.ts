import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

// Types
interface EditorState {
    coverLetterId: number | null;
    content: Record<string, string>;
    isSaving: boolean;
    lastSaved: number | null;
    hasUnsavedChanges: boolean;
    saveError: string | null;
}

const initialState: EditorState = {
    coverLetterId: null,
    content: {},
    isSaving: false,
    lastSaved: null,
    hasUnsavedChanges: false,
    saveError: null,
};

const editorSlice = createSlice({
    name: 'editor',
    initialState,
    reducers: {
        loadContent: (
            state,
            action: PayloadAction<{ coverLetterId: number; content: Record<string, string> }>
        ) => {
            state.coverLetterId = action.payload.coverLetterId;
            state.content = action.payload.content;
            state.hasUnsavedChanges = false;
            state.lastSaved = Date.now();
            state.saveError = null;
        },
        updateContent: (state, action: PayloadAction<{ field: string; value: string }>) => {
            state.content[action.payload.field] = action.payload.value;
            state.hasUnsavedChanges = true;
        },
        setSaving: (state) => {
            state.isSaving = true;
            state.saveError = null;
        },
        setSaved: (state) => {
            state.isSaving = false;
            state.lastSaved = Date.now();
            state.hasUnsavedChanges = false;
            state.saveError = null;
        },
        setSaveError: (state, action: PayloadAction<string>) => {
            state.isSaving = false;
            state.saveError = action.payload;
        },
        resetEditor: (state) => {
            state.coverLetterId = null;
            state.content = {};
            state.isSaving = false;
            state.lastSaved = null;
            state.hasUnsavedChanges = false;
            state.saveError = null;
        },
    },
});

export const { loadContent, updateContent, setSaving, setSaved, setSaveError, resetEditor } =
    editorSlice.actions;

// Selectors
export const selectEditorCoverLetterId = (state: { coverLetterEditor: EditorState }) =>
    state.coverLetterEditor.coverLetterId;
export const selectEditorContent = (state: { coverLetterEditor: EditorState }) => state.coverLetterEditor.content;
export const selectIsSaving = (state: { coverLetterEditor: EditorState }) => state.coverLetterEditor.isSaving;
export const selectLastSaved = (state: { coverLetterEditor: EditorState }) => state.coverLetterEditor.lastSaved;
export const selectHasUnsavedChanges = (state: { coverLetterEditor: EditorState }) =>
    state.coverLetterEditor.hasUnsavedChanges;
export const selectSaveError = (state: { coverLetterEditor: EditorState }) => state.coverLetterEditor.saveError;

export default editorSlice.reducer;
