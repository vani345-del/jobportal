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
    markDirty,
} from '../../../../store/slices/cover-letters/editorSlice';
import { updateCoverLetter } from '../../../../store/slices/cover-letters/coverLettersSlice';

export const useAutoSave = () => {
    const dispatch = useDispatch();
    const { getToken } = useAuth();

    const coverLetterId = useSelector(selectEditorCoverLetterId);
    const content = useSelector(selectEditorContent);
    const hasUnsavedChanges = useSelector(selectHasUnsavedChanges);

    const saveTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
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
                    // Snapshot the exact content being sent
                    const capturedContent = contentRef.current;
                    dispatch(setSaving());

                    const token = await getToken();
                    if (!token) {
                        throw new Error('Not authenticated');
                    }

                    // For now, suppress the exact thunk payload shape failure by asserting any on dispatch
                    await (dispatch as any)(
                        updateCoverLetter({
                            id: coverLetterId,
                            dto: { generated_content: capturedContent } as any,
                            token,
                        })
                    ).unwrap();

                    // Detect if the user made new changes while the API call was in-flight.
                    const hasNewChanges = contentRef.current !== capturedContent;

                    dispatch(setSaved());

                    // If new changes occurred during the save, we must manually trigger hasUnsavedChanges again
                    // so the debounce picks it up.
                    if (hasNewChanges) {
                        dispatch(markDirty());
                    }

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
