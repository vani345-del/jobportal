/**
 * Bug Condition Exploration Tests — Task 1
 * Job Optimizer Navigation Fixes
 *
 * These tests encode the EXPECTED behavior after the fix.
 * They are EXPECTED TO FAIL on unfixed code — failure confirms the bugs exist.
 *
 * DO NOT modify these tests to make them pass.
 * DO NOT fix the source code in this task.
 *
 * Bug 1: Job-match flow should navigate directly to success page after optimization
 * Bug 2: Job context should persist in Redux after back navigation
 *
 * Validates: Requirements 1.1, 1.2, 1.3, 2.1, 2.2, 2.3, 2.4
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

// Mock Clerk
const mockGetToken = vi.fn().mockResolvedValue('mock-clerk-token');
vi.mock('@clerk/clerk-react', () => ({
    useAuth: () => ({
        getToken: mockGetToken,
        isLoaded: true,
        isSignedIn: true,
    }),
}));

// Mock DashboardNavbar
vi.mock('../../components/layout/DashboardNavbar', () => ({
    default: () => <div data-testid="dashboard-navbar" />,
}));

// Mock GeneratingAnimation
vi.mock('../../pages/job-seeker/cover-letters/components/GeneratingAnimation', () => ({
    GeneratingAnimation: () => <div data-testid="generating-animation" />,
}));

import jobOptimizerReducer, {
    setJobContext,
    setSelectedResumeId,
    setSelectedTemplateId,
    optimizeResume,
    type JobOptimizerState,
} from '../../store/slices/resume-builder/jobOptimizerSlice';
import myJobsReducer from '../../store/slices/myJobsSlice';
import OptimizationProgress from '../../pages/job-seeker/resume-builder/job-optimizer/OptimizationProgress';
import JobInputForm from '../../pages/job-seeker/resume-builder/job-optimizer/JobInputForm';

// Mock the API
vi.mock('../../pages/job-seeker/resume-builder/api/resumeBuilderApi', () => ({
    resumeBuilderApi: {
        optimizeResume: vi.fn().mockResolvedValue({
            data: {
                data: {
                    id: 999,
                    reused_existing: false,
                },
            },
        }),
        fetchUserResumesForSelection: vi.fn().mockResolvedValue({
            data: {
                data: [
                    {
                        id: 1,
                        headline: 'Test Resume',
                        created_on: '2024-01-01',
                        updated_on: '2024-01-01',
                        completeness_percent: 100,
                        template_name: 'Template 1',
                        file_name: 'resume.pdf',
                        is_manual: false,
                        status: 'completed',
                    },
                ],
            },
        }),
        fetchExistingOptimizationByJob: vi.fn().mockResolvedValue({
            data: {
                data: {
                    exists: false,
                },
            },
        }),
    },
}));

// Mock myJobsSlice actions
vi.mock('../../store/slices/myJobsSlice', () => ({
    default: vi.fn(() => ({
        selectedJob: null,
    })),
    ensureJobTracking: vi.fn(() => ({
        unwrap: vi.fn().mockResolvedValue({ id: 123 }),
    })),
    fetchMyJobById: vi.fn(() => ({
        unwrap: vi.fn().mockResolvedValue({
            jobTitle: 'Senior Software Engineer',
            jobDescription: 'We are looking for a senior software engineer with 5+ years of experience in React and Node.js.',
        }),
    })),
}));

describe('Bug Condition Exploration Tests — Task 1: Job Optimizer Navigation Fixes', () => {
    let store: ReturnType<typeof configureStore>;

    beforeEach(() => {
        vi.clearAllMocks();

        // Create a fresh store for each test
        store = configureStore({
            reducer: {
                jobOptimizer: jobOptimizerReducer,
                jobs: myJobsReducer,
            },
        });
    });

    /**
     * Test 1: Job-match flow navigation should go directly to success page
     *
     * Bug Condition (1.1, 2.1, 2.4): OptimizationProgress always navigates to review page
     * after optimization succeeds, regardless of source.
     *
     * EXPECTED TO FAIL on unfixed code - currently navigates to review page.
     * After fix: should navigate to success page for job-match flow.
     *
     * Validates: Requirements 1.1, 2.1, 2.4
     */
    it('Test 1: job-match flow should navigate directly to success page after optimization', async () => {
        // Setup: Dispatch job context with source='job-listing' (job-match flow)
        store.dispatch(
            setJobContext({
                jobTitle: 'Senior Software Engineer',
                jobDescription: 'We are looking for a senior software engineer with 5+ years of experience.',
                source: 'job-listing',
                jobId: 123,
            })
        );
        store.dispatch(setSelectedResumeId(1));
        store.dispatch(setSelectedTemplateId(1));

        // Track navigation
        const navigatedPaths: string[] = [];
        const MockNavigationTracker = () => {
            const location = window.location;
            navigatedPaths.push(location.pathname);
            return null;
        };

        // Render OptimizationProgress with navigation tracking
        render(
            <Provider store={store}>
                <MemoryRouter initialEntries={['/resume-builder/job-optimizer/progress']}>
                    <Routes>
                        <Route path="/resume-builder/job-optimizer/progress" element={<OptimizationProgress />} />
                        <Route
                            path="/resume-builder/job-optimizer/success/:id"
                            element={
                                <>
                                    <div data-testid="success-page">Success Page</div>
                                    <MockNavigationTracker />
                                </>
                            }
                        />
                        <Route
                            path="/resume-builder/job-optimizer/review"
                            element={
                                <>
                                    <div data-testid="review-page">Review Page</div>
                                    <MockNavigationTracker />
                                </>
                            }
                        />
                    </Routes>
                </MemoryRouter>
            </Provider>
        );

        // Wait for optimization to complete and navigation to occur
        await waitFor(
            () => {
                const state = store.getState() as { jobOptimizer: JobOptimizerState };
                expect(state.jobOptimizer.optimizationStatus).toBe('succeeded');
            },
            { timeout: 3000 }
        );

        // Wait for navigation to complete
        await waitFor(
            () => {
                // Should navigate to success page, NOT review page
                expect(screen.queryByTestId('success-page')).toBeTruthy();
            },
            { timeout: 2000 }
        );

        // Assert: Should NOT see review page
        expect(screen.queryByTestId('review-page')).toBeNull();

        // Assert: Should see success page
        expect(screen.getByTestId('success-page')).toBeTruthy();
    });

    /**
     * Test 2: Job context should persist in Redux immediately after hydration
     *
     * Bug Condition (1.2, 1.3, 2.2, 2.3): JobInputForm receives job context via location.state
     * but only stores it in local state initially. Redux is only updated when user clicks
     * "Choose Template". On back navigation, location.state is lost and Redux is empty.
     *
     * EXPECTED TO FAIL on unfixed code - Redux jobContext will be null after hydration.
     * After fix: Redux should contain job context immediately after hydration.
     *
     * Validates: Requirements 1.2, 1.3, 2.2, 2.3
     */
    it('Test 2: job context should persist in Redux immediately after hydration from job-match flow', async () => {
        // Setup: Simulate navigation from job-match with location.state
        const locationState = {
            jobTitle: 'Product Manager',
            jobDescription: 'We are seeking an experienced product manager to lead our product team and drive innovation.',
            resumeId: 1,
        };

        render(
            <Provider store={store}>
                <MemoryRouter
                    initialEntries={[
                        {
                            pathname: '/resume-builder/job-optimizer/input',
                            search: '?jobId=abc123&trackedJobId=123',
                            state: locationState,
                        },
                    ]}
                >
                    <Routes>
                        <Route path="/resume-builder/job-optimizer/input" element={<JobInputForm />} />
                        <Route path="/resume-builder/job-optimizer/select-template" element={<div>Template Selection</div>} />
                        <Route path="/resume-builder" element={<div>Resume Builder</div>} />
                        <Route path="/resume-builder/templates" element={<div>Templates</div>} />
                        <Route path="/resume-builder/editor/:id" element={<div>Editor</div>} />
                    </Routes>
                </MemoryRouter>
            </Provider>
        );

        // Wait for component to mount and hydrate
        await waitFor(
            () => {
                expect(screen.getByText('Job-Optimized Resume Builder')).toBeTruthy();
            },
            { timeout: 2000 }
        );

        // Wait for hydration to complete (check for job title in input)
        await waitFor(
            () => {
                const jobTitleInput = screen.getByPlaceholderText('e.g., Senior Software Engineer') as HTMLInputElement;
                expect(jobTitleInput.value).toBe('Product Manager');
            },
            { timeout: 2000 }
        );

        // Assert: Redux should contain job context immediately after hydration
        // This is the key assertion - Redux should be populated BEFORE user clicks "Choose Template"
        const state = store.getState() as { jobOptimizer: JobOptimizerState };
        expect(state.jobOptimizer.jobContext).not.toBeNull();
        expect(state.jobOptimizer.jobContext?.jobTitle).toBe('Product Manager');
        expect(state.jobOptimizer.jobContext?.jobDescription).toContain('product manager');
        expect(state.jobOptimizer.jobContext?.source).toBe('job-listing');
        expect(state.jobOptimizer.jobContext?.jobId).toBe(123);
    });

    /**
     * Test 3: Manual flow should NOT populate Redux until user clicks "Choose Template"
     *
     * This test verifies preservation behavior - manual flow should continue to work as before.
     * Redux should only be populated when user submits the form, not during hydration.
     *
     * This test should PASS on unfixed code (preservation check).
     *
     * Validates: Requirements 3.1, 3.2
     */
    it('Test 3: manual flow should NOT populate Redux until form submission', async () => {
        // Setup: Simulate manual navigation (no jobId or trackedJobId in query params)
        render(
            <Provider store={store}>
                <MemoryRouter initialEntries={['/resume-builder/job-optimizer/input']}>
                    <Routes>
                        <Route path="/resume-builder/job-optimizer/input" element={<JobInputForm />} />
                        <Route path="/resume-builder/job-optimizer/select-template" element={<div>Template Selection</div>} />
                        <Route path="/resume-builder" element={<div>Resume Builder</div>} />
                        <Route path="/resume-builder/templates" element={<div>Templates</div>} />
                        <Route path="/resume-builder/editor/:id" element={<div>Editor</div>} />
                    </Routes>
                </MemoryRouter>
            </Provider>
        );

        // Wait for component to mount
        await waitFor(
            () => {
                expect(screen.getByText('Job-Optimized Resume Builder')).toBeTruthy();
            },
            { timeout: 2000 }
        );

        // Assert: Redux should be empty initially for manual flow
        const state = store.getState() as { jobOptimizer: JobOptimizerState };
        expect(state.jobOptimizer.jobContext).toBeNull();

        // This confirms the preservation requirement: manual flow should NOT trigger early Redux dispatch
    });
});
