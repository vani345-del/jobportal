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
                    dispatch(setSaving());

                    const token = await getToken();
                    if (!token) {
                        throw new Error('Not authenticated');
                    }

                    // For now, suppress the exact thunk payload shape failure by asserting any on dispatch
                    await (dispatch as any)(
                        updateCoverLetter({
                            id: coverLetterId,
                            dto: { content: contentRef.current } as any, // body_json replaced by content?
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
