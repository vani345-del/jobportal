import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

// Types
interface EditorState {
    coverLetterId: number | null;
    content: Record<string, string>;
    previewContent: Record<string, string> | null;
    isPreviewLoading: boolean;
    isSaving: boolean;
    lastSaved: number | null;
    hasUnsavedChanges: boolean;
    saveError: string | null;
}

const initialState: EditorState = {
    coverLetterId: null,
    content: {},
    previewContent: null,
    isPreviewLoading: false,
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
            state.previewContent = action.payload.content; // Also initialize preview
            state.hasUnsavedChanges = false;
            state.lastSaved = Date.now();
            state.saveError = null;
        },
        updateContent: (state, action: PayloadAction<{ field: string; value: string }>) => {
            state.content[action.payload.field] = action.payload.value;
            if (state.previewContent) {
                state.previewContent[action.payload.field] = action.payload.value;
            } else {
                state.previewContent = { ...state.content };
            }
            state.hasUnsavedChanges = true;
        },
        setPreviewContent: (state, action: PayloadAction<Record<string, string>>) => {
            state.previewContent = action.payload;
        },
        setPreviewLoading: (state, action: PayloadAction<boolean>) => {
            state.isPreviewLoading = action.payload;
        },
        setSaving: (state) => {
            state.isSaving = true;
            state.isPreviewLoading = true;
            state.saveError = null;
        },
        setSaved: (state) => {
            state.isSaving = false;
            state.isPreviewLoading = false;
            state.previewContent = state.content;
            state.lastSaved = Date.now();
            state.hasUnsavedChanges = false;
            state.saveError = null;
        },
        setSaveError: (state, action: PayloadAction<string>) => {
            state.isSaving = false;
            state.saveError = action.payload;
        },
        markDirty: (state) => {
            state.hasUnsavedChanges = true;
        },
        resetEditor: (state) => {
            state.coverLetterId = null;
            state.content = {};
            state.previewContent = null;
            state.isPreviewLoading = false;
            state.isSaving = false;
            state.lastSaved = null;
            state.hasUnsavedChanges = false;
            state.saveError = null;
        },
    },
});

export const { loadContent, updateContent, setPreviewContent, setPreviewLoading, setSaving, setSaved, setSaveError, markDirty, resetEditor } =
    editorSlice.actions;

// Selectors
export const selectEditorCoverLetterId = (state: { coverLetterEditor: EditorState }) =>
    state.coverLetterEditor.coverLetterId;
export const selectEditorContent = (state: { coverLetterEditor: EditorState }) => state.coverLetterEditor.content;
export const selectPreviewContent = (state: { coverLetterEditor: EditorState }) => state.coverLetterEditor.previewContent;
export const selectIsPreviewLoading = (state: { coverLetterEditor: EditorState }) => state.coverLetterEditor.isPreviewLoading;
export const selectIsSaving = (state: { coverLetterEditor: EditorState }) => state.coverLetterEditor.isSaving;
export const selectLastSaved = (state: { coverLetterEditor: EditorState }) => state.coverLetterEditor.lastSaved;
export const selectHasUnsavedChanges = (state: { coverLetterEditor: EditorState }) =>
    state.coverLetterEditor.hasUnsavedChanges;
export const selectSaveError = (state: { coverLetterEditor: EditorState }) => state.coverLetterEditor.saveError;

export default editorSlice.reducer;
