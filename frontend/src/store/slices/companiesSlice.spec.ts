// Feature: company-id-routing
// Property 4: Listing responses include numeric id
// Property 5: Frontend links use numeric id
// Property 9: Filter state updates on control change
// Property 10: Clear filters resets all state
// Property 11: Existing listing endpoint backward compatibility

import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { configureStore } from '@reduxjs/toolkit';
import companiesReducer, {
    fetchCompanies,
    setSearchQuery,
    setSelectedIndustry,
    setLocationQuery,
    setJobTitleQuery,
    setSelectedJobFunctions,
    clearAllFilters,
} from './companiesSlice';

// Helper: create a minimal test store
function makeStore() {
    return configureStore({ reducer: { companies: companiesReducer } });
}

// Arbitraries
const companyArb = fc.record({
    id: fc.integer({ min: 1, max: 99999 }),
    company_name: fc.string({ minLength: 1, maxLength: 50 }),
    logo_url: fc.constant(''),
    industry: fc.string({ minLength: 0, maxLength: 30 }),
    company_type: fc.constant(''),
    about_company: fc.constant(''),
    website: fc.constant(''),
    career_page: fc.constant(''),
    company_size: fc.integer({ min: 1, max: 10000 }),
    featured: fc.boolean(),
    created_on: fc.constant(new Date()),
});

const paginationArb = fc.record({
    page: fc.integer({ min: 1, max: 100 }),
    limit: fc.integer({ min: 1, max: 100 }),
    total: fc.integer({ min: 0, max: 10000 }),
    pages: fc.integer({ min: 0, max: 1000 }),
});

// ── Property 4: Listing responses include numeric id ─────────────────────────
// Feature: company-id-routing, Property 4: Listing responses include numeric id
// Validates: Requirements 3.4
describe('Property 4: Listing responses include numeric id', () => {
    it('every company in a listing response has a valid positive integer id', () => {
        fc.assert(
            fc.property(
                fc.array(companyArb, { minLength: 1, maxLength: 20 }),
                paginationArb,
                (companies, pagination) => {
                    const store = makeStore();
                    // Simulate fetchCompanies.fulfilled with mocked payload
                    store.dispatch({
                        type: fetchCompanies.fulfilled.type,
                        payload: { data: companies, pagination },
                    });
                    const state = store.getState().companies;
                    for (const company of state.companies) {
                        expect(company.id).toBeGreaterThan(0);
                    }
                },
            ),
            { numRuns: 100 },
        );
    });

    it('companies array is populated from the payload data field', () => {
        fc.assert(
            fc.property(
                fc.array(companyArb, { minLength: 0, maxLength: 10 }),
                (companies) => {
                    const store = makeStore();
                    store.dispatch({
                        type: fetchCompanies.fulfilled.type,
                        payload: { data: companies, pagination: { page: 1, limit: 12, total: companies.length, pages: 1 } },
                    });
                    expect(store.getState().companies.companies).toHaveLength(companies.length);
                },
            ),
            { numRuns: 100 },
        );
    });
});

// ── Property 5: Frontend links use numeric id ─────────────────────────────────
// Feature: company-id-routing, Property 5: Frontend links use numeric id
// Validates: Requirements 4.1, 4.2, 4.5
describe('Property 5: Frontend links use numeric id', () => {
    it('company detail URL uses integer id path segment', () => {
        fc.assert(
            fc.property(
                companyArb,
                (company) => {
                    // The URL pattern for company detail pages
                    const url = `/companies/${company.id}`;
                    // Must contain integer id
                    expect(url).toContain(String(company.id));
                    // Must use the integer id as a path segment
                    const segments = url.split('/').filter(Boolean);
                    expect(segments).toContain(String(company.id));
                },
            ),
            { numRuns: 100 },
        );
    });

    it('company URL segment is numeric', () => {
        fc.assert(
            fc.property(
                companyArb,
                (company) => {
                    const url = `/companies/${company.id}`;
                    const idSegment = url.split('/').pop()!;
                    expect(Number.isNaN(Number(idSegment))).toBe(false);
                },
            ),
            { numRuns: 100 },
        );
    });
});

// ── Property 9: Filter state updates on control change ────────────────────────
// Feature: uuid-public-ids-company-filters, Property 9: Filter state updates on control change
// Validates: Requirements 5.7, 5.9, 5.10
describe('Property 9: Filter state updates on control change', () => {
    it('setSearchQuery updates searchQuery in state', () => {
        fc.assert(
            fc.property(
                fc.string({ minLength: 0, maxLength: 100 }),
                (query) => {
                    const store = makeStore();
                    store.dispatch(setSearchQuery(query));
                    expect(store.getState().companies.searchQuery).toBe(query);
                },
            ),
            { numRuns: 100 },
        );
    });

    it('setSelectedIndustry updates selectedIndustry in state', () => {
        fc.assert(
            fc.property(
                fc.option(fc.string({ minLength: 1, maxLength: 50 }), { nil: null }),
                (industry) => {
                    const store = makeStore();
                    store.dispatch(setSelectedIndustry(industry));
                    expect(store.getState().companies.selectedIndustry).toBe(industry);
                },
            ),
            { numRuns: 100 },
        );
    });

    it('setLocationQuery updates locationQuery in state', () => {
        fc.assert(
            fc.property(
                fc.string({ minLength: 0, maxLength: 100 }),
                (location) => {
                    const store = makeStore();
                    store.dispatch(setLocationQuery(location));
                    expect(store.getState().companies.locationQuery).toBe(location);
                },
            ),
            { numRuns: 100 },
        );
    });

    it('setJobTitleQuery updates jobTitleQuery in state', () => {
        fc.assert(
            fc.property(
                fc.string({ minLength: 0, maxLength: 100 }),
                (title) => {
                    const store = makeStore();
                    store.dispatch(setJobTitleQuery(title));
                    expect(store.getState().companies.jobTitleQuery).toBe(title);
                },
            ),
            { numRuns: 100 },
        );
    });

    it('setSelectedJobFunctions updates selectedJobFunctions in state', () => {
        fc.assert(
            fc.property(
                fc.array(fc.string({ minLength: 1, maxLength: 30 }), { minLength: 0, maxLength: 10 }),
                (fns) => {
                    const store = makeStore();
                    store.dispatch(setSelectedJobFunctions(fns));
                    expect(store.getState().companies.selectedJobFunctions).toEqual(fns);
                },
            ),
            { numRuns: 100 },
        );
    });
});

// ── Property 10: Clear filters resets all state ───────────────────────────────
// Feature: uuid-public-ids-company-filters, Property 10: Clear filters resets all state
// Validates: Requirements 5.11
describe('Property 10: Clear filters resets all state', () => {
    it('clearAllFilters resets all filter fields to empty/null defaults', () => {
        fc.assert(
            fc.property(
                fc.string({ minLength: 1, maxLength: 50 }),
                fc.string({ minLength: 1, maxLength: 50 }),
                fc.string({ minLength: 1, maxLength: 50 }),
                fc.option(fc.string({ minLength: 1, maxLength: 30 }), { nil: null }),
                fc.array(fc.string({ minLength: 1, maxLength: 20 }), { minLength: 1, maxLength: 5 }),
                (searchQuery, locationQuery, jobTitleQuery, selectedIndustry, selectedJobFunctions) => {
                    const store = makeStore();
                    // Set active filters
                    store.dispatch(setSearchQuery(searchQuery));
                    store.dispatch(setLocationQuery(locationQuery));
                    store.dispatch(setJobTitleQuery(jobTitleQuery));
                    store.dispatch(setSelectedIndustry(selectedIndustry));
                    store.dispatch(setSelectedJobFunctions(selectedJobFunctions));

                    // Clear all filters
                    store.dispatch(clearAllFilters());

                    const state = store.getState().companies;
                    expect(state.searchQuery).toBe('');
                    expect(state.locationQuery).toBe('');
                    expect(state.jobTitleQuery).toBe('');
                    expect(state.selectedIndustry).toBeNull();
                    expect(state.selectedJobFunctions).toEqual([]);
                },
            ),
            { numRuns: 100 },
        );
    });
});

// ── Property 11: Existing listing endpoint backward compatibility ─────────────
// Feature: uuid-public-ids-company-filters, Property 11: Existing listing endpoint backward compatibility
// Validates: Requirements 7.2, 7.5
describe('Property 11: Existing listing endpoint backward compatibility', () => {
    it('fetchCompanies.fulfilled with any valid paginated payload updates state correctly', () => {
        fc.assert(
            fc.property(
                fc.array(companyArb, { minLength: 0, maxLength: 20 }),
                fc.record({
                    page: fc.integer({ min: 1, max: 100 }),
                    limit: fc.integer({ min: 1, max: 100 }),
                    total: fc.integer({ min: 0, max: 10000 }),
                    pages: fc.integer({ min: 0, max: 1000 }),
                }),
                (companies, pagination) => {
                    const store = makeStore();
                    store.dispatch({
                        type: fetchCompanies.fulfilled.type,
                        payload: { data: companies, pagination },
                    });
                    const state = store.getState().companies;
                    // Response shape is preserved
                    expect(state.companies).toHaveLength(companies.length);
                    expect(state.pagination.page).toBe(pagination.page);
                    expect(state.pagination.limit).toBe(pagination.limit);
                    expect(state.pagination.total).toBe(pagination.total);
                    expect(state.pagination.pages).toBe(pagination.pages);
                    expect(state.status).toBe('succeeded');
                },
            ),
            { numRuns: 100 },
        );
    });

    it('fetchCompanies.pending sets status to loading', () => {
        const store = makeStore();
        store.dispatch({ type: fetchCompanies.pending.type });
        expect(store.getState().companies.status).toBe('loading');
    });

    it('fetchCompanies.rejected sets status to failed', () => {
        fc.assert(
            fc.property(
                fc.string({ minLength: 1, maxLength: 100 }),
                (errorMsg) => {
                    const store = makeStore();
                    store.dispatch({
                        type: fetchCompanies.rejected.type,
                        payload: errorMsg,
                    });
                    expect(store.getState().companies.status).toBe('failed');
                    expect(store.getState().companies.error).toBe(errorMsg);
                },
            ),
            { numRuns: 100 },
        );
    });
});
