/**
 * Preservation Property Tests — Task 2
 * Job Optimizer Navigation Fixes
 *
 * These tests capture the EXISTING manual flow behavior that must be preserved.
 * They should PASS on unfixed code to confirm baseline behavior.
 *
 * Property 3: Preservation - Manual Flow Navigation and Data Handling
 *
 * Validates: Requirements 3.1, 3.2, 3.3, 3.4, 3.5
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import * as fc from 'fast-check';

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

describe('Preservation Property Tests — Task 2: Manual Flow Behavior', () => {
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
     * Property 1: Manual entry users see review page before success page
     *
     * **Validates: Requirements 3.1**
     *
     * For all manual flow inputs (source === 'manual' or undefined),
     * navigation shows review page before success page.
     *
     * This test should PASS on unfixed code - this is the current behavior.
     */
    it('Property 1: manual entry users see review page before success page', async () => {
        // Setup: Dispatch job context with source='manual' (manual flow)
        store.dispatch(
            setJobContext({
                jobTitle: 'Data Scientist',
                jobDescription: 'We are looking for a data scientist with expertise in machine learning and Python.',
                source: 'manual',
            })
        );
        store.dispatch(setSelectedResumeId(1));
        store.dispatch(setSelectedTemplateId(1));

        // Render OptimizationProgress
        render(
            <Provider store={store}>
                <MemoryRouter initialEntries={['/resume-builder/job-optimizer/progress']}>
                    <Routes>
                        <Route path="/resume-builder/job-optimizer/progress" element={<OptimizationProgress />} />
                        <Route
                            path="/resume-builder/job-optimizer/success/:id"
                            element={<div data-testid="success-page">Success Page</div>}
                        />
                        <Route
                            path="/resume-builder/job-optimizer/review"
                            element={<div data-testid="review-page">Review Page</div>}
                        />
                    </Routes>
                </MemoryRouter>
            </Provider>
        );

        // Wait for optimization to complete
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
                // Should navigate to review page for manual flow
                expect(screen.queryByTestId('review-page')).toBeTruthy();
            },
            { timeout: 2000 }
        );

        // Assert: Should see review page (current behavior)
        expect(screen.getByTestId('review-page')).toBeTruthy();

        // Assert: Should NOT see success page directly
        expect(screen.queryByTestId('success-page')).toBeNull();
    });

    /**
     * Property 2: Manual entry data persists in Redux when user clicks "Choose Template"
     *
     * **Validates: Requirements 3.2**
     *
     * For all manual entry data, job context persists in Redux when user clicks "Choose Template".
     * Redux should NOT be populated during initial render, only on form submission.
     *
     * This test should PASS on unfixed code - this is the current behavior.
     */
    it('Property 2: manually entered job title and description persist in Redux on form submission', async () => {
        const user = userEvent.setup();

        // Render JobInputForm without any pre-filled data (manual flow)
        render(
            <Provider store={store}>
                <MemoryRouter initialEntries={['/resume-builder/job-optimizer/input']}>
                    <Routes>
                        <Route path="/resume-builder/job-optimizer/input" element={<JobInputForm />} />
                        <Route
                            path="/resume-builder/job-optimizer/select-template"
                            element={<div data-testid="template-selection">Template Selection</div>}
                        />
                        <Route path="/resume-builder" element={<div>Resume Builder</div>} />
                        <Route path="/resume-builder/templates" element={<div>Templates</div>} />
                        <Route path="/resume-builder/editor/:id" element={<div>Editor</div>} />
                    </Routes>
                </MemoryRouter>
            </Provider>
        );

        // Wait for component to mount
        await waitFor(() => {
            expect(screen.getByText('Job-Optimized Resume Builder')).toBeTruthy();
        });

        // Assert: Redux should be empty initially
        let state = store.getState() as { jobOptimizer: JobOptimizerState };
        expect(state.jobOptimizer.jobContext).toBeNull();

        // User manually enters job title and description
        const jobTitleInput = screen.getByPlaceholderText('e.g., Senior Software Engineer');
        const jobDescriptionTextarea = screen.getByPlaceholderText('Paste the full job description here...');

        await user.clear(jobTitleInput);
        await user.type(jobTitleInput, 'UX Designer');

        await user.clear(jobDescriptionTextarea);
        await user.type(
            jobDescriptionTextarea,
            'We are seeking a talented UX designer to create intuitive user experiences for our products. Must have 3+ years of experience.'
        );

        // Wait for inputs to be populated
        await waitFor(() => {
            expect((jobTitleInput as HTMLInputElement).value).toBe('UX Designer');
        });

        // Assert: Redux should still be empty (not populated until form submission)
        state = store.getState() as { jobOptimizer: JobOptimizerState };
        expect(state.jobOptimizer.jobContext).toBeNull();

        // User clicks "Choose Template" button (the actual button, not the stepper label)
        const chooseTemplateButton = screen.getByRole('button', { name: /Choose Template/i });
        await user.click(chooseTemplateButton);

        // Wait for navigation to template selection
        await waitFor(
            () => {
                expect(screen.queryByTestId('template-selection')).toBeTruthy();
            },
            { timeout: 2000 }
        );

        // Assert: Redux should now contain the manually entered data
        state = store.getState() as { jobOptimizer: JobOptimizerState };
        expect(state.jobOptimizer.jobContext).not.toBeNull();
        expect(state.jobOptimizer.jobContext?.jobTitle).toBe('UX Designer');
        expect(state.jobOptimizer.jobContext?.jobDescription).toContain('UX designer');
        expect(state.jobOptimizer.jobContext?.source).toBe('manual');
    });

    /**
     * Property 3: Template selection works for manual flow
     *
     * **Validates: Requirements 3.3**
     *
     * Template selection should work identically for manual flow.
     * Selected resume ID should persist in Redux.
     *
     * This test should PASS on unfixed code - this is the current behavior.
     */
    it('Property 3: template selection works for manual flow', async () => {
        const user = userEvent.setup();

        // Pre-populate Redux with a selected resume (simulating user selection)
        store.dispatch(setSelectedResumeId(1));

        // Render JobInputForm
        render(
            <Provider store={store}>
                <MemoryRouter initialEntries={['/resume-builder/job-optimizer/input']}>
                    <Routes>
                        <Route path="/resume-builder/job-optimizer/input" element={<JobInputForm />} />
                        <Route
                            path="/resume-builder/job-optimizer/select-template"
                            element={<div data-testid="template-selection">Template Selection</div>}
                        />
                        <Route path="/resume-builder" element={<div>Resume Builder</div>} />
                        <Route path="/resume-builder/templates" element={<div>Templates</div>} />
                        <Route path="/resume-builder/editor/:id" element={<div>Editor</div>} />
                    </Routes>
                </MemoryRouter>
            </Provider>
        );

        // Wait for component to mount
        await waitFor(() => {
            expect(screen.getByText('Job-Optimized Resume Builder')).toBeTruthy();
        });

        // Assert: Resume should be selected in Redux
        let state = store.getState() as { jobOptimizer: JobOptimizerState };
        expect(state.jobOptimizer.selectedResumeId).toBe(1);

        // User enters job details
        const jobTitleInput = screen.getByPlaceholderText('e.g., Senior Software Engineer');
        const jobDescriptionTextarea = screen.getByPlaceholderText('Paste the full job description here...');

        await user.clear(jobTitleInput);
        await user.type(jobTitleInput, 'Backend Engineer');

        await user.clear(jobDescriptionTextarea);
        await user.type(
            jobDescriptionTextarea,
            'We are looking for a backend engineer with strong experience in Node.js and databases. Must have 5+ years of experience.'
        );

        // Click "Choose Template"
        const chooseTemplateButton = screen.getByRole('button', { name: /Choose Template/i });
        await user.click(chooseTemplateButton);

        // Wait for navigation
        await waitFor(
            () => {
                expect(screen.queryByTestId('template-selection')).toBeTruthy();
            },
            { timeout: 2000 }
        );

        // Assert: Selected resume ID should persist
        const finalState = store.getState() as { jobOptimizer: JobOptimizerState };
        expect(finalState.jobOptimizer.selectedResumeId).toBe(1);
    });

    /**
     * Property 4: Optimization API call works identically for manual flow
     *
     * **Validates: Requirements 3.4**
     *
     * The optimization API call and progress display should work identically for manual flow.
     * Optimized resume ID should be stored in Redux after optimization succeeds.
     *
     * This test should PASS on unfixed code - this is the current behavior.
     */
    it('Property 4: optimization API call and progress display work identically for manual flow', async () => {
        // Setup: Dispatch job context with source='manual'
        store.dispatch(
            setJobContext({
                jobTitle: 'Frontend Developer',
                jobDescription: 'We are seeking a frontend developer with expertise in React and TypeScript. Must have 3+ years of experience.',
                source: 'manual',
            })
        );
        store.dispatch(setSelectedResumeId(1));
        store.dispatch(setSelectedTemplateId(1));

        // Render OptimizationProgress
        render(
            <Provider store={store}>
                <MemoryRouter initialEntries={['/resume-builder/job-optimizer/progress']}>
                    <Routes>
                        <Route path="/resume-builder/job-optimizer/progress" element={<OptimizationProgress />} />
                        <Route
                            path="/resume-builder/job-optimizer/review"
                            element={<div data-testid="review-page">Review Page</div>}
                        />
                        <Route path="/resume-builder/job-optimizer/input" element={<div>Input Page</div>} />
                    </Routes>
                </MemoryRouter>
            </Provider>
        );

        // Wait for optimization lifecycle to begin or complete
        await waitFor(
            () => {
                const state = store.getState() as { jobOptimizer: JobOptimizerState };
                expect(['optimizing', 'succeeded']).toContain(state.jobOptimizer.optimizationStatus);
            },
            { timeout: 2000 }
        );

        // Assert: Progress UI should be visible (either pre-guard spinner or full animation text)
        const hasPreparingText = screen.queryByText(/Preparing optimization/i) !== null;
        const hasCraftingText = screen.queryByText(/Your optimized resume is being crafted/i) !== null;
        expect(hasPreparingText || hasCraftingText).toBe(true);

        // Wait for optimization to complete
        await waitFor(
            () => {
                const state = store.getState() as { jobOptimizer: JobOptimizerState };
                expect(state.jobOptimizer.optimizationStatus).toBe('succeeded');
            },
            { timeout: 3000 }
        );

        // Assert: Optimized resume ID should be stored in Redux
        const state = store.getState() as { jobOptimizer: JobOptimizerState };
        expect(state.jobOptimizer.optimizedResumeId).toBe(999);
    });

    /**
     * Property-Based Test: Manual flow navigation is consistent across all valid inputs
     *
     * **Validates: Requirements 3.1, 3.2, 3.3, 3.4, 3.5**
     *
     * For any valid manual flow input (job title and description),
     * the system should always navigate to review page after optimization.
     *
     * This property-based test generates random job titles and descriptions
     * to verify the behavior is consistent across all inputs.
     *
     * This test should PASS on unfixed code - this is the current behavior.
     */
    it('Property-Based: manual flow always shows review page for any valid input', async () => {
        await fc.assert(
            fc.asyncProperty(
                // Generate random job titles (5-50 characters)
                fc.string({ minLength: 5, maxLength: 50 }),
                // Generate random job descriptions (50-200 characters)
                fc.string({ minLength: 50, maxLength: 200 }),
                async (jobTitle, jobDescription) => {
                    // Skip if strings are only whitespace
                    if (!jobTitle.trim() || !jobDescription.trim()) {
                        return true;
                    }

                    // Create a fresh store for each property test
                    const testStore = configureStore({
                        reducer: {
                            jobOptimizer: jobOptimizerReducer,
                            jobs: myJobsReducer,
                        },
                    });

                    // Setup: Dispatch job context with source='manual'
                    testStore.dispatch(
                        setJobContext({
                            jobTitle: jobTitle.trim(),
                            jobDescription: jobDescription.trim(),
                            source: 'manual',
                        })
                    );
                    testStore.dispatch(setSelectedResumeId(1));
                    testStore.dispatch(setSelectedTemplateId(1));

                    // Render OptimizationProgress
                    const { unmount } = render(
                        <Provider store={testStore}>
                            <MemoryRouter initialEntries={['/resume-builder/job-optimizer/progress']}>
                                <Routes>
                                    <Route path="/resume-builder/job-optimizer/progress" element={<OptimizationProgress />} />
                                    <Route
                                        path="/resume-builder/job-optimizer/review"
                                        element={<div data-testid="review-page">Review Page</div>}
                                    />
                                    <Route
                                        path="/resume-builder/job-optimizer/success/:id"
                                        element={<div data-testid="success-page">Success Page</div>}
                                    />
                                </Routes>
                            </MemoryRouter>
                        </Provider>
                    );

                    // Wait for optimization to complete
                    await waitFor(
                        () => {
                            const state = testStore.getState() as { jobOptimizer: JobOptimizerState };
                            expect(state.jobOptimizer.optimizationStatus).toBe('succeeded');
                        },
                        { timeout: 3000 }
                    );

                    // Wait for navigation
                    await waitFor(
                        () => {
                            expect(screen.queryByTestId('review-page')).toBeTruthy();
                        },
                        { timeout: 2000 }
                    );

                    // Property: Manual flow should ALWAYS navigate to review page
                    const reviewPageVisible = screen.queryByTestId('review-page') !== null;
                    const successPageVisible = screen.queryByTestId('success-page') !== null;

                    unmount();

                    // Assert: Review page should be visible, success page should NOT be visible
                    return reviewPageVisible && !successPageVisible;
                }
            ),
            {
                numRuns: 5, // Run 5 random test cases (reduced for faster execution)
                timeout: 30000, // 30 second timeout for all runs
            }
        );
    }, 35000); // Vitest timeout for the entire test
});
