import { useSelector, useDispatch } from 'react-redux';
import {
    selectEditorContent,
    selectIsSaving,
    selectLastSaved,
    selectHasUnsavedChanges,
    updateContent,
} from '../../../../store/slices/cover-letters/editorSlice';

export const useEditorState = () => {
    const dispatch = useDispatch();

    const content = useSelector(selectEditorContent);
    const isSaving = useSelector(selectIsSaving);
    const lastSaved = useSelector(selectLastSaved);
    const hasUnsavedChanges = useSelector(selectHasUnsavedChanges);

    const updateField = (field: string, value: string) => {
        dispatch(updateContent({ field, value }));
    };

    const getSaveStatus = (): string => {
        if (isSaving) {
            return 'Saving...';
        }
        if (hasUnsavedChanges) {
            return 'Unsaved changes';
        }
        if (lastSaved) {
            const now = Date.now();
            const diff = now - lastSaved;
            const seconds = Math.floor(diff / 1000);
            const minutes = Math.floor(seconds / 60);

            if (seconds < 60) {
                return 'Saved just now';
            } else if (minutes < 60) {
                return `Saved ${minutes} minute${minutes > 1 ? 's' : ''} ago`;
            } else {
                const hours = Math.floor(minutes / 60);
                return `Saved ${hours} hour${hours > 1 ? 's' : ''} ago`;
            }
        }
        return '';
    };

    return {
        content,
        updateField,
        isSaving,
        saveStatus: getSaveStatus(),
        hasUnsavedChanges,
    };
};
