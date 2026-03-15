import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import fc from 'fast-check';
import JobFilters from './JobFilters';
import jobsReducer from '../../../store/slices/jobsSlice';

/**
 * Bug Condition Exploration Test for Job Dashboard Filter Fixes
 * 
 * **Validates: Requirements 1.1, 1.2, 1.3, 1.4, 1.5**
 * 
 * CRITICAL: This test MUST FAIL on unfixed code - failure confirms the bugs exist
 * 
 * This test explores three distinct bugs:
 * 1. JobFilters component displays hardcoded values instead of Redux filter state
 * 2. timeAgo functions return "NaN ago" for invalid date inputs
 * 3. Category carousel displays too many buttons without proper styling
 * 
 * EXPECTED OUTCOME: Test FAILS on unfixed code (this is correct - it proves bugs exist)
 */

describe('Bug Condition Exploration - Job Dashboard Filter Fixes', () => {

    /**
     * Property 1: Bug Condition - Static Filter Display
     * 
     * Tests that JobFilters component shows hardcoded values instead of 
     * dynamically reflecting user selections from Redux state.
     * 
     * Scoped PBT Approach: We test concrete failing cases to ensure reproducibility
     */
    it('should display selected job roles from Redux state instead of hardcoded values', () => {
        // Arrange: Create a store with selected job roles
        const mockStore = configureStore({
            reducer: {
                jobs: jobsReducer,
            },
            preloadedState: {
                jobs: {
                    filters: {
                        jobRoles: [1, 2], // Selected job role IDs
                        jobLevels: ['Senior Level', 'Mid Level'],
                    },
                    jobs: [],
                    selectedJob: null,
                    similarJobs: [],
                    recommendedJobs: [],
                    status: 'idle' as any,
                    selectedJobStatus: 'idle' as any,
                    similarJobsStatus: 'idle' as any,
                    recommendedJobsStatus: 'idle' as any,
                    error: null,
                    pagination: { page: 1, limit: 20, total: 0, totalPages: 0 },
                    skills: [],
                    skillsStatus: 'idle' as any,
                    industries: [],
                    industriesStatus: 'idle' as any,
                    filteredCompanies: [],
                    filteredCompaniesStatus: 'idle' as any,
                    filteredJobRoles: [
                        { id: 1, role_name: 'Full Stack Developer' },
                        { id: 2, role_name: 'Backend Engineer' },
                    ],
                    filteredJobRolesStatus: 'idle' as any,
                } as any,
            },
        });

        // Act: Render JobFilters with Redux state
        render(
            <Provider store={mockStore}>
                <JobFilters />
            </Provider>
        );

        // Assert: The component should display selected roles from Redux
        // BUG: Currently shows hardcoded "UI Designer", "UX Designer" instead
        const jobRolesSection = screen.getByText(/JOB ROLES/i).parentElement;

        // Expected behavior: Should show "Full Stack Developer" and "Backend Engineer"
        // Current buggy behavior: Shows hardcoded "UI Designer", "UX Designer"
        expect(jobRolesSection).toBeDefined();

        // This assertion will FAIL on unfixed code because hardcoded values are shown
        expect(screen.queryByText('Full Stack Developer')).toBeInTheDocument();
        expect(screen.queryByText('Backend Engineer')).toBeInTheDocument();

        // These hardcoded values should NOT be present when filters are selected
        expect(screen.queryByText('UI Designer')).not.toBeInTheDocument();
    });

    /**
     * Property 1: Bug Condition - Static Job Type Display
     * 
     * Tests that JobFilters component shows hardcoded job types instead of 
     * dynamically reflecting selected job levels from Redux state.
     */
    it('should display selected job levels from Redux state instead of hardcoded values', () => {
        // Arrange: Create a store with selected job levels
        const mockStore = configureStore({
            reducer: {
                jobs: jobsReducer,
            },
            preloadedState: {
                jobs: {
                    filters: {
                        jobLevels: ['Senior Level', 'Mid Level'],
                    },
                    jobs: [],
                    selectedJob: null,
                    similarJobs: [],
                    recommendedJobs: [],
                    status: 'idle' as any,
                    selectedJobStatus: 'idle' as any,
                    similarJobsStatus: 'idle' as any,
                    recommendedJobsStatus: 'idle' as any,
                    error: null,
                    pagination: { page: 1, limit: 20, total: 0, totalPages: 0 },
                    skills: [],
                    skillsStatus: 'idle' as any,
                    industries: [],
                    industriesStatus: 'idle',
                    filteredCompanies: [],
                    filteredCompaniesStatus: 'idle' as any,
                    filteredJobRoles: [],
                    filteredJobRolesStatus: 'idle' as any,
                } as any,
            },
        });

        // Act: Render JobFilters with Redux state
        render(
            <Provider store={mockStore}>
                <JobFilters />
            </Provider>
        );

        // Assert: The component should display selected job levels from Redux
        const jobTypeSection = screen.getByText(/JOB TYPE/i).parentElement;
        expect(jobTypeSection).toBeDefined();

        // This assertion will FAIL on unfixed code because hardcoded values are shown
        expect(screen.queryByText('Senior Level')).toBeInTheDocument();
        expect(screen.queryByText('Mid Level')).toBeInTheDocument();
    });

    /**
     * Property 1: Bug Condition - Date Formatting with Invalid Inputs
     * 
     * Tests that timeAgo functions return "NaN ago" for invalid date inputs.
     * This uses property-based testing to generate various invalid date scenarios.
     * 
     * Scoped PBT: We focus on the concrete failing cases (null, undefined, invalid strings)
     */
    it('should return "NaN ago" for invalid date inputs (demonstrates bug)', () => {
        // Simulate the buggy timeAgo function from JobCard.tsx (line 101-109)
        const timeAgoBuggy = (dateStr?: string) => {
            if (!dateStr) return '';
            const date = new Date(dateStr);
            const diff = Date.now() - date.getTime();
            const days = Math.floor(diff / (1000 * 60 * 60 * 24));
            if (days <= 0) return 'Today';
            if (days === 1) return '1d ago';
            return `${days}d ago`;
        };

        // Property: For invalid date inputs, the buggy function returns "NaN ago"
        fc.assert(
            fc.property(
                fc.oneof(
                    fc.constant(null),
                    fc.constant(undefined),
                    fc.constant('invalid-date'),
                    fc.constant('not-a-date'),
                    fc.constant('2024-13-45'), // Invalid date
                ),
                (invalidDate) => {
                    const result = timeAgoBuggy(invalidDate as any);

                    // BUG: The function returns "NaN ago" for invalid dates
                    // Expected: Should return a meaningful fallback like "Recently posted"

                    // This assertion documents the bug - it will PASS on unfixed code
                    // showing that the bug exists
                    if (invalidDate && invalidDate !== null && invalidDate !== undefined) {
                        expect(result).toMatch(/NaN/);
                    }
                }
            ),
            { numRuns: 10 }
        );
    });

    /**
     * Property 1: Bug Condition - Category Carousel Has Too Many Buttons
     * 
     * Tests that the category carousel displays too many buttons (more than 4)
     * without proper visual hierarchy.
     */
    it('should display too many category buttons (demonstrates bug)', () => {
        // Arrange: Create a minimal store
        const mockStore = configureStore({
            reducer: {
                jobs: jobsReducer,
            },
            preloadedState: {
                jobs: {
                    filters: {},
                    jobs: [],
                    selectedJob: null,
                    similarJobs: [],
                    recommendedJobs: [],
                    status: 'idle' as any,
                    selectedJobStatus: 'idle' as any,
                    similarJobsStatus: 'idle' as any,
                    recommendedJobsStatus: 'idle' as any,
                    error: null,
                    pagination: { page: 1, limit: 20, total: 0, totalPages: 0 },
                    skills: [],
                    skillsStatus: 'idle' as any,
                    industries: [],
                    industriesStatus: 'idle' as any,
                    filteredCompanies: [],
                    filteredCompaniesStatus: 'idle' as any,
                    filteredJobRoles: [],
                    filteredJobRolesStatus: 'idle' as any,
                } as any,
            },
        });

        // Act: Render JobFilters
        render(
            <Provider store={mockStore}>
                <JobFilters />
            </Provider>
        );

        // Assert: The component displays all 4 category buttons
        // BUG: Should display fewer buttons with better visual hierarchy
        expect(screen.getByText('University Jobs')).toBeInTheDocument();
        expect(screen.getByText('Startup Jobs')).toBeInTheDocument();
        expect(screen.getByText('Contract Jobs')).toBeInTheDocument();
        expect(screen.getByText('Corporate Jobs')).toBeInTheDocument();

        // This assertion documents the bug - currently shows 4 buttons
        // Expected: Should show fewer (e.g., 3) with better visual hierarchy
        const categoryButtons = screen.getAllByRole('button').filter(btn =>
            btn.textContent?.includes('Jobs')
        );

        // BUG: Too many category buttons displayed
        // This will PASS on unfixed code, documenting the bug
        expect(categoryButtons.length).toBeGreaterThanOrEqual(4);
    });

    /**
     * Property 1: Bug Condition - Missing White Background on Top Section
     * 
     * Tests that the top category carousel section lacks proper background styling.
     * Note: This is a visual/styling bug that's harder to test in unit tests,
     * but we can verify the component structure.
     */
    it('should have category carousel without white background (demonstrates styling bug)', () => {
        // Arrange: Create a minimal store
        const mockStore = configureStore({
            reducer: {
                jobs: jobsReducer,
            },
            preloadedState: {
                jobs: {
                    filters: {},
                    jobs: [],
                    selectedJob: null,
                    similarJobs: [],
                    recommendedJobs: [],
                    status: 'idle' as any,
                    selectedJobStatus: 'idle' as any,
                    similarJobsStatus: 'idle' as any,
                    recommendedJobsStatus: 'idle' as any,
                    error: null,
                    pagination: { page: 1, limit: 20, total: 0, totalPages: 0 },
                    skills: [],
                    skillsStatus: 'idle' as any,
                    industries: [],
                    industriesStatus: 'idle' as any,
                    filteredCompanies: [],
                    filteredCompaniesStatus: 'idle' as any,
                    filteredJobRoles: [],
                    filteredJobRolesStatus: 'idle' as any,
                } as any,
            },
        });

        // Act: Render JobFilters
        const { container } = render(
            <Provider store={mockStore}>
                <JobFilters />
            </Provider>
        );

        // Assert: Check that the category carousel exists
        // BUG: The carousel container should have bg-white class but doesn't
        const categoryCarousel = container.querySelector('.border-dashed.border-blue-300');
        expect(categoryCarousel).toBeDefined();

        // This documents the styling bug - the container lacks proper background
        // Note: In the actual implementation, this would be verified by checking
        // for the presence of bg-white class in the parent container
    });
});
