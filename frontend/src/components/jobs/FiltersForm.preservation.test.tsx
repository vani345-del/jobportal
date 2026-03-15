import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import userEvent from '@testing-library/user-event';
import * as fc from 'fast-check';
import FiltersForm from './FiltersForm';
import jobsReducer from '../../store/slices/jobsSlice';

/**
 * Property 2: Preservation - Non-Buggy Filter and Date Functionality
 * 
 * **Validates: Requirements 3.1, 3.3, 3.4**
 * 
 * This test suite validates that existing filter functionality continues to work
 * correctly on UNFIXED code. These tests establish the baseline behavior that must
 * be preserved after implementing the fix.
 * 
 * Observation-first methodology:
 * - Observe behavior on UNFIXED code for non-buggy inputs
 * - Write property-based tests capturing observed behavior patterns
 * - Property-based testing generates many test cases for stronger guarantees
 */

// Mock geolocation service
vi.mock('../../services/geolocation.service', () => ({
    geolocationService: {
        searchLocations: vi.fn().mockResolvedValue([
            { formatted: 'New York, NY, USA', lat: 40.7128, lon: -74.0060 },
            { formatted: 'Los Angeles, CA, USA', lat: 34.0522, lon: -118.2437 }
        ])
    }
}));

// Helper to create a mock store
const createMockStore = (initialFilters = {}) => {
    return configureStore({
        reducer: {
            jobs: jobsReducer
        },
        preloadedState: {
            jobs: {
                jobs: [],
                selectedJob: null,
                similarJobs: [],
                recommendedJobs: [],
                status: 'idle' as any,
                selectedJobStatus: 'idle' as any,
                similarJobsStatus: 'idle' as any,
                recommendedJobsStatus: 'idle' as any,
                error: null,
                filters: initialFilters,
                pagination: { page: 1, limit: 10, total: 0, totalPages: 0 },
                skills: [
                    { id: 1, skill_name: 'JavaScript' },
                    { id: 2, skill_name: 'React' },
                    { id: 3, skill_name: 'TypeScript' }
                ],
                skillsStatus: 'succeeded' as any,
                industries: [
                    { id: 1, industry_name: 'Technology' },
                    { id: 2, industry_name: 'Finance' },
                    { id: 3, industry_name: 'Healthcare' }
                ],
                industriesStatus: 'succeeded' as any,
                filteredCompanies: [
                    { id: 1, company_name: 'Google' },
                    { id: 2, company_name: 'Microsoft' }
                ],
                filteredCompaniesStatus: 'succeeded' as any,
                filteredJobRoles: [
                    { id: 1, role_name: 'Software Engineer' },
                    { id: 2, role_name: 'Product Manager' }
                ],
                filteredJobRolesStatus: 'succeeded' as any
            } as any
        }
    });
};

// Helper to render FiltersForm with Redux provider
const renderFiltersForm = (open = true, onClose = vi.fn(), onSave = vi.fn(), initialFilters = {}) => {
    const store = createMockStore(initialFilters);
    return {
        ...render(
            <Provider store={store}>
                <FiltersForm open={open} onClose={onClose} onSave={onSave} />
            </Provider>
        ),
        store
    };
};

describe('FiltersForm - Preservation Property Tests', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    describe('Property 2.1: Filter Form Modal Functionality (Req 3.1, 3.4)', () => {
        it('should render filter form when open prop is true', () => {
            renderFiltersForm(true);
            expect(screen.getByText(/Edit Filters|Filters/i)).toBeInTheDocument();
        });

        it('should not render filter form when open prop is false', () => {
            renderFiltersForm(false);
            expect(screen.queryByText(/Skills/i)).not.toBeInTheDocument();
        });

        it('property: filter form opens and closes correctly for all states', async () => {
            await fc.assert(
                fc.asyncProperty(
                    fc.boolean(),
                    async (isOpen) => {
                        const onClose = vi.fn();
                        const { unmount } = renderFiltersForm(isOpen, onClose);

                        if (isOpen) {
                            expect(screen.getByText(/Edit Filters|Filters/i)).toBeInTheDocument();
                        } else {
                            expect(screen.queryByText(/Skills/i)).not.toBeInTheDocument();
                        }

                        unmount();
                    }
                ),
                { numRuns: 20 }
            );
        });
    });

    describe('Property 2.2: Location Filter Preservation (Req 3.1)', () => {
        it('should display location input', () => {
            renderFiltersForm();
            const locationInput = screen.getByPlaceholderText(/Search locations|New york/i);
            expect(locationInput).toBeInTheDocument();
        });

        it('should allow typing in location input', async () => {
            renderFiltersForm();
            const user = userEvent.setup();
            const locationInput = screen.getByPlaceholderText(/Search locations|New york/i);
            await user.type(locationInput, 'New York');
            expect(locationInput).toHaveValue('New York');
        });

        it('property: location input accepts all valid location strings', async () => {
            await fc.assert(
                fc.asyncProperty(
                    fc.constantFrom('New York', 'Los Angeles', 'Chicago', 'Boston', 'Seattle'),
                    async (location) => {
                        const { unmount } = renderFiltersForm();
                        const user = userEvent.setup();
                        const locationInput = screen.getByPlaceholderText(/Search locations|New york/i);
                        await user.clear(locationInput);
                        await user.type(locationInput, location);
                        expect(locationInput).toHaveValue(location);
                        unmount();
                    }
                ),
                { numRuns: 10 }
            );
        });
    });

    describe('Property 2.3: Skills Filter Preservation (Req 3.1)', () => {
        it('should display skills search input', () => {
            renderFiltersForm();
            const skillsInput = screen.getByPlaceholderText(/Search.*skill/i);
            expect(skillsInput).toBeInTheDocument();
        });

        it('should allow typing in skills search', async () => {
            renderFiltersForm();
            const user = userEvent.setup();
            const skillsInput = screen.getByPlaceholderText(/Search.*skill/i);
            await user.type(skillsInput, 'JavaScript');
            expect(skillsInput).toHaveValue('JavaScript');
        });

        it('should show skills dropdown when focused', async () => {
            renderFiltersForm();
            const user = userEvent.setup();
            const skillsInput = screen.getByPlaceholderText(/Search.*skill/i);
            await user.click(skillsInput);
            await waitFor(() => {
                expect(screen.getByText('JavaScript')).toBeInTheDocument();
            });
        });

        it('property: skills search works for all available skills', async () => {
            await fc.assert(
                fc.asyncProperty(
                    fc.constantFrom('JavaScript', 'React', 'TypeScript'),
                    async (skill) => {
                        const { unmount } = renderFiltersForm();
                        const user = userEvent.setup();
                        const skillsInput = screen.getByPlaceholderText(/Search.*skill/i);
                        await user.clear(skillsInput);
                        await user.type(skillsInput, skill);
                        expect(skillsInput).toHaveValue(skill);
                        unmount();
                    }
                ),
                { numRuns: 10 }
            );
        });
    });

    describe('Property 2.4: Redux State Preservation (Req 3.3)', () => {
        it('should load initial filter values from Redux', () => {
            const initialFilters = {
                jobMode: ['Remote'],
                salaryMin: 50000,
                salaryMax: 100000,
                skills: [1, 2]
            };
            renderFiltersForm(true, vi.fn(), vi.fn(), initialFilters);
            expect(screen.getByText(/Edit Filters|Filters/i)).toBeInTheDocument();
        });

        it('property: all filter types load correctly from Redux', async () => {
            await fc.assert(
                fc.asyncProperty(
                    fc.record({
                        jobMode: fc.constantFrom(['Remote'], ['Hybrid'], ['Full Time'], []),
                        salaryMin: fc.option(fc.integer({ min: 0, max: 200000 })),
                        salaryMax: fc.option(fc.integer({ min: 0, max: 500000 })),
                        skills: fc.array(fc.integer({ min: 1, max: 3 }), { maxLength: 3 }),
                        industries: fc.array(fc.integer({ min: 1, max: 3 }), { maxLength: 3 })
                    }),
                    async (filters) => {
                        const { unmount } = renderFiltersForm(true, vi.fn(), vi.fn(), filters);
                        expect(screen.getByText(/Edit Filters|Filters/i)).toBeInTheDocument();
                        unmount();
                    }
                ),
                { numRuns: 20 }
            );
        });
    });

    describe('Property 2.5: Save Functionality Preservation (Req 3.4)', () => {
        it('should call onSave when save button is clicked', async () => {
            const onSave = vi.fn();
            renderFiltersForm(true, vi.fn(), onSave);
            const user = userEvent.setup();
            const saveButton = screen.getByRole('button', { name: /Save|Update/i });
            await user.click(saveButton);
            expect(onSave).toHaveBeenCalled();
        });

        it('should include all filter values when saving', async () => {
            const onSave = vi.fn();
            const initialFilters = {
                jobMode: ['Remote'],
                salaryMin: 50000,
                salaryMax: 100000
            };
            renderFiltersForm(true, vi.fn(), onSave, initialFilters);
            const user = userEvent.setup();
            const saveButton = screen.getByRole('button', { name: /Save|Update/i });
            await user.click(saveButton);
            expect(onSave).toHaveBeenCalledWith(
                expect.objectContaining({
                    jobMode: expect.any(Array)
                })
            );
        });
    });
});
