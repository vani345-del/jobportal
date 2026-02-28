import { useEffect, useRef } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { useAuth } from '@clerk/clerk-react';
import {
    selectEditorCoverLetterId,
    selectEditorContent,
    selectHasUnsavedChanges,
    setSaving,
    setSaved,
    setSaveError,
} from '../../../../store/slices/cover-letters/editorSlice';
import { updateCoverLetter } from '../../../../store/slices/cover-letters/coverLettersSlice';

export const useAutoSave = () => {
    const dispatch = useDispatch();
    const { getToken } = useAuth();

    const coverLetterId = useSelector(selectEditorCoverLetterId);
    const content = useSelector(selectEditorContent);
    const hasUnsavedChanges = useSelector(selectHasUnsavedChanges);

    const saveTimeoutRef = useRef<NodeJS.Timeout | null>(null);
    const contentRef = useRef(content);

    // Update content ref when content changes
    useEffect(() => {
        contentRef.current = content;
    }, [content]);

    useEffect(() => {
        // Clear existing timeout
        if (saveTimeoutRef.current) {
            clearTimeout(saveTimeoutRef.current);
        }

        // Only auto-save if there are unsaved changes
        if (hasUnsavedChanges && coverLetterId) {
            // Debounce save by 2 seconds
            saveTimeoutRef.current = setTimeout(async () => {
                try {
                    dispatch(setSaving());

                    const token = await getToken();
                    if (!token) {
                        throw new Error('Not authenticated');
                    }

                    await dispatch(
                        updateCoverLetter({
                            id: coverLetterId,
                            dto: { body_json: contentRef.current },
                            token,
                        })
                    ).unwrap();

                    dispatch(setSaved());
                } catch (error: any) {
                    dispatch(setSaveError(error.message || 'Failed to save changes'));
                }
            }, 2000);
        }

        // Cleanup timeout on unmount
        return () => {
            if (saveTimeoutRef.current) {
                clearTimeout(saveTimeoutRef.current);
            }
        };
    }, [hasUnsavedChanges, coverLetterId, dispatch, getToken]);
};
