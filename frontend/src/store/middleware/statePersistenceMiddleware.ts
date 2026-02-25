/**
 * State Persistence Middleware
 * 
 * Saves filter state, pagination, and sort options to sessionStorage
 * when they change. This allows state to persist across navigation
 * and browser refresh within the same session.
 */

import type { Middleware } from 'redux';
import type { JobFilters, SortOptions } from '../slices/jobsSlice';

// Storage key for persisted state
const STORAGE_KEY = 'jobFilterState';

// Interface for persisted state
interface PersistedState {
    filters: JobFilters;
    sortOptions: SortOptions;
    pagination: {
        page: number;
        pageSize: number;
    };
}

/**
 * Saves state to sessionStorage
 */
function saveState(state: PersistedState): void {
    try {
        const serialized = JSON.stringify(state);
        sessionStorage.setItem(STORAGE_KEY, serialized);
    } catch (error) {
        console.error('Failed to save state to sessionStorage:', error);
    }
}

/**
 * Loads state from sessionStorage
 */
export function loadState(): PersistedState | undefined {
    try {
        const serialized = sessionStorage.getItem(STORAGE_KEY);
        if (serialized === null) {
            return undefined;
        }
        return JSON.parse(serialized);
    } catch (error) {
        console.error('Failed to load state from sessionStorage:', error);
        return undefined;
    }
}

/**
 * Clears persisted state from sessionStorage
 */
export function clearPersistedState(): void {
    try {
        sessionStorage.removeItem(STORAGE_KEY);
    } catch (error) {
        console.error('Failed to clear persisted state:', error);
    }
}

/**
 * Redux middleware that persists filter state to sessionStorage
 */
export const statePersistenceMiddleware: Middleware = (store) => (next) => (action: any) => {
    const result = next(action);

    // Clear sessionStorage when clearing all filters
    if (action.type === 'jobs/clearAllFilters') {
        clearPersistedState();
        return result;
    }

    // Only persist on specific actions that modify filter state
    const persistActions = [
        'jobs/setFilters',
        'jobs/setSortOptions',
        'jobs/setPage',
        'jobs/clearFilterCategory'
    ];

    if (persistActions.includes(action.type)) {
        const state = store.getState();
        const jobsState = state.jobs;

        // Extract only the data we want to persist
        const stateToPersist: PersistedState = {
            filters: jobsState.filters,
            sortOptions: jobsState.sortOptions,
            pagination: {
                page: jobsState.pagination.page,
                pageSize: jobsState.pagination.pageSize
            }
        };

        saveState(stateToPersist);
    }

    return result;
};
