import { useCallback, useState } from 'react';
import type { ResumeContent } from '../types';

interface EditHistoryState {
    history: ResumeContent[];
    currentIndex: number;
}

const MAX_HISTORY_SIZE = 50;

/**
 * Hook for undo/redo state management.
 * Tracks content changes and allows navigation through edit history.
 */
export const useEditHistory = (initialContent: ResumeContent) => {
    const [state, setState] = useState<EditHistoryState>({
        history: [initialContent],
        currentIndex: 0,
    });

    const canUndo = state.currentIndex > 0;
    const canRedo = state.currentIndex < state.history.length - 1;

    const pushState = useCallback((newContent: ResumeContent) => {
        setState((prev) => {
            // Remove any future states if we're not at the end
            const newHistory = prev.history.slice(0, prev.currentIndex + 1);
            newHistory.push(newContent);

            // Limit history size
            if (newHistory.length > MAX_HISTORY_SIZE) {
                newHistory.shift();
                return {
                    history: newHistory,
                    currentIndex: newHistory.length - 1,
                };
            }

            return {
                history: newHistory,
                currentIndex: newHistory.length - 1,
            };
        });
    }, []);

    const undo = useCallback(() => {
        setState((prev) => {
            if (prev.currentIndex > 0) {
                return {
                    ...prev,
                    currentIndex: prev.currentIndex - 1,
                };
            }
            return prev;
        });
    }, []);

    const redo = useCallback(() => {
        setState((prev) => {
            if (prev.currentIndex < prev.history.length - 1) {
                return {
                    ...prev,
                    currentIndex: prev.currentIndex + 1,
                };
            }
            return prev;
        });
    }, []);

    const currentContent = state.history[state.currentIndex];

    return {
        currentContent,
        canUndo,
        canRedo,
        pushState,
        undo,
        redo,
    };
};
