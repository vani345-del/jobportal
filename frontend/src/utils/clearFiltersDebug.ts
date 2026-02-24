/**
 * Debug utility to clear persisted filter state
 * 
 * Use this in browser console if you're seeing unexpected filter behavior:
 * 
 * 1. Open browser DevTools (F12)
 * 2. Go to Console tab
 * 3. Type: sessionStorage.removeItem('jobFilterState')
 * 4. Refresh the page
 * 
 * Or use this function:
 */

export function clearPersistedFilters() {
    sessionStorage.removeItem('jobFilterState');
    console.log('✅ Persisted filters cleared! Refresh the page to see all jobs.');
}

export function viewPersistedFilters() {
    const stored = sessionStorage.getItem('jobFilterState');
    if (stored) {
        const parsed = JSON.parse(stored);
        console.log('📋 Current persisted filters:', parsed);
        return parsed;
    } else {
        console.log('ℹ️ No persisted filters found');
        return null;
    }
}

// Make functions available in browser console
if (typeof window !== 'undefined') {
    (window as any).clearPersistedFilters = clearPersistedFilters;
    (window as any).viewPersistedFilters = viewPersistedFilters;
}
