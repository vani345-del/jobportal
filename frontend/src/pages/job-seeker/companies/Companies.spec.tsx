// Feature: uuid-public-ids-company-filters
// Unit test: CompanyFilters component renders all required controls and "Clear Filters" resets state
// Validates: Requirements 5.1, 5.11

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { MemoryRouter } from 'react-router-dom';
import companiesReducer, { clearAllFilters } from '../../../store/slices/companiesSlice';
import jobsReducer from '../../../store/slices/jobsSlice';

// Mock axios to prevent real HTTP calls
vi.mock('axios', () => ({
    default: {
        get: vi.fn().mockResolvedValue({ data: { data: [] } }),
        post: vi.fn().mockResolvedValue({ data: {} }),
    },
}));

// Mock framer-motion to avoid animation issues in tests
vi.mock('framer-motion', () => ({
    motion: {
        div: ({ children, ...props }: any) => <div {...props}>{children}</div>,
        aside: ({ children, ...props }: any) => <aside {...props}>{children}</aside>,
        main: ({ children, ...props }: any) => <main {...props}>{children}</main>,
    },
    AnimatePresence: ({ children }: any) => children,
}));

// Mock DashboardNavbar
vi.mock('../../../components/layout/DashboardNavbar', () => ({
    default: () => <nav data-testid="dashboard-navbar" />,
}));

// Mock EntityCard
vi.mock('../../../components/job-seeker/common/EntityCard', () => ({
    default: ({ data }: any) => <div data-testid="entity-card">{data?.company_name}</div>,
}));

function makeStore(preloadedState?: any) {
    return configureStore({
        reducer: {
            companies: companiesReducer,
            jobs: jobsReducer,
            user: (state = { profile: { id: 1 } }) => state,
        },
        preloadedState,
    });
}

// Lazy import Companies to avoid module-level issues
async function renderCompanies(store: ReturnType<typeof makeStore>) {
    const { default: Companies } = await import('./Companies');
    return render(
        <Provider store={store}>
            <MemoryRouter>
                <Companies />
            </MemoryRouter>
        </Provider>,
    );
}

describe('CompanyFilters - renders all required controls', () => {
    it('renders Company Name input', async () => {
        const store = makeStore();
        await renderCompanies(store);
        expect(screen.getByPlaceholderText('Search company name')).toBeTruthy();
    });

    it('renders Location input', async () => {
        const store = makeStore();
        await renderCompanies(store);
        expect(screen.getByPlaceholderText('Select Location')).toBeTruthy();
    });

    it('renders Job Title input', async () => {
        const store = makeStore();
        await renderCompanies(store);
        expect(screen.getByPlaceholderText('Enter job title')).toBeTruthy();
    });

    it('renders Industry dropdown', async () => {
        const store = makeStore();
        await renderCompanies(store);
        // The industry select should be present
        const selects = document.querySelectorAll('select');
        expect(selects.length).toBeGreaterThan(0);
    });

    it('renders Clear Filters button', async () => {
        const store = makeStore();
        await renderCompanies(store);
        expect(screen.getByText('Clear Filters')).toBeTruthy();
    });

    it('renders Filters heading', async () => {
        const store = makeStore();
        await renderCompanies(store);
        expect(screen.getByText('Filters')).toBeTruthy();
    });
});

describe('CompanyFilters - Clear Filters resets state', () => {
    it('clicking Clear Filters dispatches clearAllFilters and resets Redux state', async () => {
        const store = makeStore({
            companies: {
                ...companiesReducer(undefined, { type: '@@INIT' }),
                searchQuery: 'Acme',
                locationQuery: 'New York',
                jobTitleQuery: 'Engineer',
                selectedIndustry: 'Technology',
                selectedJobFunctions: ['Engineering'],
            },
        });

        await renderCompanies(store);

        const clearBtn = screen.getByText('Clear Filters');
        fireEvent.click(clearBtn);

        await waitFor(() => {
            const state = store.getState().companies;
            expect(state.searchQuery).toBe('');
            expect(state.locationQuery).toBe('');
            expect(state.jobTitleQuery).toBe('');
            expect(state.selectedIndustry).toBeNull();
            expect(state.selectedJobFunctions).toEqual([]);
        });
    });

    it('clearAllFilters action resets all filter fields to defaults', () => {
        const store = makeStore();
        store.dispatch({ type: 'companies/setSearchQuery', payload: 'test' });
        store.dispatch({ type: 'companies/setLocationQuery', payload: 'NYC' });
        store.dispatch({ type: 'companies/setJobTitleQuery', payload: 'Dev' });
        store.dispatch({ type: 'companies/setSelectedIndustry', payload: 'Tech' });
        store.dispatch({ type: 'companies/setSelectedJobFunctions', payload: ['Engineering'] });

        store.dispatch(clearAllFilters());

        const state = store.getState().companies;
        expect(state.searchQuery).toBe('');
        expect(state.locationQuery).toBe('');
        expect(state.jobTitleQuery).toBe('');
        expect(state.selectedIndustry).toBeNull();
        expect(state.selectedJobFunctions).toEqual([]);
    });
});
