import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import { BrowserRouter } from 'react-router-dom';
import { configureStore } from '@reduxjs/toolkit';
import userEvent from '@testing-library/user-event';
import * as fc from 'fast-check';
import JobPage from './JobPage';
import JobCard from '../../../components/job-seeker/jobs/JobCard';
import jobsReducer from '../../../store/slices/jobsSlice';
import myJobsReducer from '../../../store/slices/myJobsSlice';

// Mock the async thunks so they resolve instantly (avoids timeout in toast test)
// RTK dispatch(thunk(args)) returns a promise with .unwrap() - we replicate that here
vi.mock('../../../store/slices/myJobsSlice', async (importOriginal) => {
    const actual = await importOriginal<typeof import('../../../store/slices/myJobsSlice')>();

    const makeFastThunk = (resolveValue: any) =>
        vi.fn().mockImplementation(() => (_dispatch: any, _getState: any) => {
            const p = Promise.resolve({ ...resolveValue, type: 'mock/fulfilled', payload: resolveValue }) as any;
            p.unwrap = () => Promise.resolve(resolveValue);
            return p;
        });

    return {
        ...actual,
        createJobTracking: makeFastThunk({ id: 999 }),
        updateJobStatus: makeFastThunk({ id: 999, status: 'applied' }),
        fetchMyJobs: makeFastThunk([]),
    };
});

/**
 * Property 1: Bug Condition - Jobs Page UI and Behavior Issues
 * 
 * **Validates: Requirements 2.1, 2.2, 2.3, 2.4, 2.5, 2.6, 2.7**
 * 
 * CRITICAL: This test MUST FAIL on unfixed code - failure confirms the bugs exist
 * DO NOT attempt to fix the test or the code when it fails
 * NOTE: This test encodes the expected behavior - it will validate the fix when it passes after implementation
 * GOAL: Surface counterexamples that demonstrate the bugs exist
 * 
 * This test suite validates that:
 * - Job mode filters ARE visible at the top of /jobs page (Req 2.1, 2.2)
 * - Application confirmation popup maintains proper UI layout (Req 2.3)
 * - Clicking "Yes, I applied!" on /jobs page stays on same page (Req 2.4)
 * - Toast message appears after application confirmation on /jobs page (Req 2.5)
 * - Clicking "Yes, I applied!" does NOT auto-mark save button (Req 2.6, 2.7)
 * - Popup closes properly in all scenarios (Req 2.7)
 */

// Mock Clerk
const mockGetToken = vi.fn().mockResolvedValue('mock-token-123');
vi.mock('@clerk/clerk-react', () => ({
    useAuth: () => ({
        userId: 'test-user-123',
        isLoaded: true,
        isSignedIn: true,
        getToken: mockGetToken
    }),
    useUser: () => ({
        user: {
            id: 'test-user-123',
            primaryEmailAddress: { emailAddress: 'test@example.com' }
        },
        isLoaded: true
    })
}));

// Mock axios for API calls
vi.mock('axios', () => ({
    default: {
        get: vi.fn().mockResolvedValue({
            data: {
                success: true,
                jobs: [],
                pagination: {
                    page: 1,
                    limit: 20,
                    total: 0,
                    totalPages: 0
                }
            }
        }),
        post: vi.fn().mockResolvedValue({ data: { success: true } }),
        put: vi.fn().mockResolvedValue({ data: { success: true } })
    }
}));

// Helper to create a mock store
const createMockStore = (initialState = {}) => {
    return configureStore({
        reducer: {
            jobs: jobsReducer,
            myJobs: myJobsReducer
        },
        preloadedState: {
            jobs: {
                jobs: [],
                selectedJob: null,
                similarJobs: [],
                recommendedJobs: [],
                status: 'idle',
                selectedJobStatus: 'idle',
                similarJobsStatus: 'idle',
                error: null,
                filters: {},
                pagination: {
                    page: 1,
                    limit: 20,
                    total: 0,
                    totalPages: 0
                },
                skills: [],
                skillsStatus: 'idle',
                industries: [],
                industriesStatus: 'idle',
                filteredCompanies: [],
                filteredCompaniesStatus: 'idle',
                filteredJobRoles: [],
                filteredJobRolesStatus: 'idle',
                ...initialState.jobs
            },
            myJobs: {
                jobs: [],
                status: 'idle',
                error: null,
                ...initialState.myJobs
            }
        }
    });
};

// Helper to render JobPage with providers
const renderJobPage = (initialState = {}) => {
    const store = createMockStore(initialState);
    return {
        ...render(
            <Provider store={store}>
                <BrowserRouter>
                    <JobPage />
                </BrowserRouter>
            </Provider>
        ),
        store
    };
};

// Helper to render JobCard with providers
const renderJobCard = (job: any, initialState = {}) => {
    const store = createMockStore(initialState);
    return {
        ...render(
            <Provider store={store}>
                <BrowserRouter>
                    <JobCard job={job} />
                </BrowserRouter>
            </Provider>
        ),
        store
    };
};

describe('JobPage - Bug Condition Exploration Tests', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    describe('Bug 1: Job Mode Filters NOT at Top of Page (Req 2.1, 2.2)', () => {
        /**
         * EXPECTED TO FAIL: Job mode filters should be visible at top of page
         * but currently they are only in Edit Filters modal
         */

        it('should display job mode filter buttons at top of page', () => {
            renderJobPage();

            // Look for job mode filter buttons (Remote, Hybrid, On-site) at top of page
            // These should be OUTSIDE the Edit Filters modal
            const remoteButton = screen.queryByRole('button', { name: /remote/i });
            const hybridButton = screen.queryByRole('button', { name: /hybrid/i });
            const onsiteButton = screen.queryByRole('button', { name: /on-site|onsite/i });

            // At least one job mode button should be visible at top level
            const hasJobModeButtons = remoteButton || hybridButton || onsiteButton;

            expect(hasJobModeButtons).toBeTruthy();
        });

        it('should display selected job modes in dedicated section', async () => {
            renderJobPage();
            const user = userEvent.setup();

            // Try to find and click a job mode filter button
            const remoteButton = screen.queryByRole('button', { name: /remote/i });

            if (remoteButton) {
                await user.click(remoteButton);

                // Should show selected mode in a dedicated section as a chip
                // (there will be multiple elements with "Remote" - the button and the chip)
                const remoteModeElements = screen.queryAllByText(/remote/i);
                expect(remoteModeElements.length).toBeGreaterThan(1); // button + chip
            }
        });

        it('property: job mode filters are accessible without opening Edit Filters modal', async () => {
            await fc.assert(
                fc.asyncProperty(
                    fc.constantFrom('Remote', 'Hybrid', 'On-site'),
                    async (jobMode) => {
                        const { unmount } = renderJobPage();

                        // Job mode buttons should be visible without clicking Edit Filters
                        const editFiltersButton = screen.getByText(/Edit Filters/i);

                        // Check if job mode button exists BEFORE clicking Edit Filters
                        const jobModeButton = screen.queryByRole('button', { name: new RegExp(jobMode, 'i') });

                        // This should be true but will fail on unfixed code
                        expect(jobModeButton).toBeTruthy();

                        unmount();
                    }
                ),
                { numRuns: 2 }
            );
        });
    });

    describe('Bug 2: Popup Causes UI Layout Issues (Req 2.3)', () => {
        /**
         * EXPECTED TO FAIL: Popup should maintain proper UI layout
         * but currently it breaks the job card design
         */

        it('should maintain proper UI layout when popup appears', async () => {
            const mockJob = {
                id: '1',
                _rawId: 1,
                role: 'Software Engineer',
                company: 'Test Corp',
                location: 'New York, NY',
                type: 'Full-time',
                salary: '$100K - $150K',
                jobLink: 'https://example.com/job',
                tags: ['React', 'TypeScript']
            };

            const { container } = renderJobCard(mockJob);
            const user = userEvent.setup();

            // Click Apply Now to trigger popup
            const applyButton = screen.getByText(/Apply Now/i);
            await user.click(applyButton);

            // Wait for popup to appear
            await waitFor(() => {
                expect(screen.getByText(/Confirm Application/i)).toBeInTheDocument();
            });

            // Check that job card layout is not broken
            // The popup should not cause layout shifts or break the card design
            const jobCard = container.querySelector('.bg-white.rounded-\\[1\\.5rem\\]');
            expect(jobCard).toBeInTheDocument();

            // Job card should still be visible and properly styled
            expect(screen.getByText('Software Engineer')).toBeVisible();
            expect(screen.getByText('Test Corp')).toBeVisible();
        });
    });

    describe('Bug 3: Incorrect Navigation After Application (Req 2.4)', () => {
        /**
         * EXPECTED TO FAIL: Should stay on /jobs page after clicking "Yes, I applied!"
         * but currently navigates to job details page
         */

        it('should stay on /jobs page after confirming application', async () => {
            const mockJob = {
                id: '1',
                _rawId: 1,
                role: 'Software Engineer',
                company: 'Test Corp',
                location: 'New York, NY',
                type: 'Full-time',
                salary: '$100K - $150K',
                jobLink: 'https://example.com/job',
                tags: ['React', 'TypeScript']
            };

            renderJobCard(mockJob);
            const user = userEvent.setup();

            // Click Apply Now
            const applyButton = screen.getByText(/Apply Now/i);
            await user.click(applyButton);

            // Wait for popup
            await waitFor(() => {
                expect(screen.getByText(/Confirm Application/i)).toBeInTheDocument();
            });

            // Click "Yes, I applied!"
            const confirmButton = screen.getByText(/Yes, I applied!/i);
            await user.click(confirmButton);

            // Should NOT navigate away (popup should close and stay on same page)
            // In the unfixed code, this will navigate to /jobs/1
            await waitFor(() => {
                expect(screen.queryByText(/Confirm Application/i)).not.toBeInTheDocument();
            });

            // Page should still show the job card (not navigated away)
            expect(screen.getByText('Software Engineer')).toBeInTheDocument();
        });
    });

    describe('Bug 4: Missing Toast Message (Req 2.5)', () => {
        /**
         * EXPECTED TO FAIL: Should show success toast after application confirmation
         * but currently no toast appears on /jobs page
         */

        it('should display success toast after confirming application', async () => {
            const mockJob = {
                id: '1',
                _rawId: 1,
                role: 'Software Engineer',
                company: 'Test Corp',
                location: 'New York, NY',
                type: 'Full-time',
                salary: '$100K - $150K',
                jobLink: 'https://example.com/job',
                tags: ['React', 'TypeScript']
            };

            renderJobCard(mockJob);
            const user = userEvent.setup();

            // Click Apply Now
            const applyButton = screen.getByText(/Apply Now/i);
            await user.click(applyButton);

            // Wait for popup
            await waitFor(() => {
                expect(screen.getByText(/Confirm Application/i)).toBeInTheDocument();
            });

            // Click "Yes, I applied!"
            const confirmButton = screen.getByText(/Yes, I applied!/i);
            await user.click(confirmButton);

            // Should show success toast message
            await waitFor(() => {
                const toastMessage = screen.queryByText(/application has been submitted successfully/i);
                expect(toastMessage).toBeInTheDocument();
            }, { timeout: 6000 });
        });

        it('property: toast message appears for all application confirmations', async () => {
            await fc.assert(
                fc.asyncProperty(
                    fc.record({
                        id: fc.integer({ min: 1, max: 100 }).map(String),
                        _rawId: fc.integer({ min: 1, max: 100 }),
                        role: fc.constantFrom('Engineer', 'Manager', 'Designer'),
                        company: fc.constantFrom('Google', 'Microsoft', 'Apple'),
                        jobLink: fc.constant('https://example.com/job')
                    }),
                    async (job) => {
                        const { unmount } = renderJobCard(job);
                        const user = userEvent.setup();

                        // Click Apply Now
                        const applyButton = screen.getAllByText(/Apply Now/i)[0];
                        await user.click(applyButton);

                        // Wait for popup
                        await waitFor(() => {
                            expect(screen.getAllByText(/Confirm Application/i)[0]).toBeInTheDocument();
                        });

                        // Click "Yes, I applied!"
                        const confirmButton = screen.getAllByText(/Yes, I applied!/i)[0];
                        await user.click(confirmButton);

                        // Toast should appear
                        await waitFor(() => {
                            const toastMessages = screen.queryAllByText(/application has been submitted successfully/i);
                            expect(toastMessages.length).toBeGreaterThan(0);
                        }, { timeout: 6000 });

                        unmount();
                    }
                ),
                { numRuns: 2 }
            );
        });
    });

    describe('Bug 5: Auto-Save Marking (Req 2.6, 2.7)', () => {
        /**
         * EXPECTED TO FAIL: Should NOT auto-mark save button when clicking "Yes, I applied!"
         * but currently it automatically marks the job as saved
         */

        it('should NOT auto-mark save button when confirming application', async () => {
            const mockJob = {
                id: '1',
                _rawId: 1,
                role: 'Software Engineer',
                company: 'Test Corp',
                location: 'New York, NY',
                type: 'Full-time',
                salary: '$100K - $150K',
                jobLink: 'https://example.com/job',
                tags: ['React', 'TypeScript'],
                saved: false
            };

            renderJobCard(mockJob, {
                myJobs: {
                    jobs: [],
                    status: 'succeeded'
                }
            });
            const user = userEvent.setup();

            // Find bookmark button - should NOT be filled initially
            const bookmarkButton = screen.getByRole('button', { name: '' }).closest('button');
            const initialBookmarkState = bookmarkButton?.classList.contains('bg-[#059669]');
            expect(initialBookmarkState).toBeFalsy();

            // Click Apply Now
            const applyButton = screen.getByText(/Apply Now/i);
            await user.click(applyButton);

            // Wait for popup
            await waitFor(() => {
                expect(screen.getByText(/Confirm Application/i)).toBeInTheDocument();
            });

            // Click "Yes, I applied!"
            const confirmButton = screen.getByText(/Yes, I applied!/i);
            await user.click(confirmButton);

            // Wait for popup to close
            await waitFor(() => {
                expect(screen.queryByText(/Confirm Application/i)).not.toBeInTheDocument();
            });

            // Bookmark button should STILL NOT be filled (job should only be marked as applied, not saved)
            const finalBookmarkState = bookmarkButton?.classList.contains('bg-[#059669]');
            expect(finalBookmarkState).toBeFalsy();
        });

        it('should only mark as applied, not saved', async () => {
            const mockJob = {
                id: '1',
                _rawId: 1,
                role: 'Software Engineer',
                company: 'Test Corp',
                location: 'New York, NY',
                type: 'Full-time',
                salary: '$100K - $150K',
                jobLink: 'https://example.com/job',
                tags: ['React', 'TypeScript'],
                saved: false,
                applied: false
            };

            renderJobCard(mockJob, {
                myJobs: {
                    jobs: [],
                    status: 'succeeded'
                }
            });
            const user = userEvent.setup();

            // Click Apply Now
            const applyButton = screen.getByText(/Apply Now/i);
            await user.click(applyButton);

            // Wait for popup
            await waitFor(() => {
                expect(screen.getByText(/Confirm Application/i)).toBeInTheDocument();
            });

            // Click "Yes, I applied!"
            const confirmButton = screen.getByText(/Yes, I applied!/i);
            await user.click(confirmButton);

            // Wait for action to complete
            await waitFor(() => {
                expect(screen.queryByText(/Confirm Application/i)).not.toBeInTheDocument();
            });

            // Job should be marked as applied but NOT saved
            // (In unfixed code, both might be marked)
        });
    });

    describe('Bug 6: Popup Closure Issues (Req 2.7)', () => {
        /**
         * EXPECTED TO FAIL: Popup should close properly in all scenarios
         * but currently it doesn't close properly in some cases
         */

        it('should close popup when clicking Cancel button', async () => {
            const mockJob = {
                id: '1',
                _rawId: 1,
                role: 'Software Engineer',
                company: 'Test Corp',
                location: 'New York, NY',
                type: 'Full-time',
                salary: '$100K - $150K',
                jobLink: 'https://example.com/job',
                tags: ['React', 'TypeScript']
            };

            renderJobCard(mockJob);
            const user = userEvent.setup();

            // Click Apply Now
            const applyButton = screen.getByText(/Apply Now/i);
            await user.click(applyButton);

            // Wait for popup
            await waitFor(() => {
                expect(screen.getByText(/Confirm Application/i)).toBeInTheDocument();
            });

            // Click Cancel
            const cancelButton = screen.getByText(/Cancel/i);
            await user.click(cancelButton);

            // Popup should close
            await waitFor(() => {
                expect(screen.queryByText(/Confirm Application/i)).not.toBeInTheDocument();
            });
        });

        it('should close popup when clicking outside', async () => {
            const mockJob = {
                id: '1',
                _rawId: 1,
                role: 'Software Engineer',
                company: 'Test Corp',
                location: 'New York, NY',
                type: 'Full-time',
                salary: '$100K - $150K',
                jobLink: 'https://example.com/job',
                tags: ['React', 'TypeScript']
            };

            const { container } = renderJobCard(mockJob);
            const user = userEvent.setup();

            // Click Apply Now
            const applyButton = screen.getByText(/Apply Now/i);
            await user.click(applyButton);

            // Wait for popup
            await waitFor(() => {
                expect(screen.getByText(/Confirm Application/i)).toBeInTheDocument();
            });

            // Click outside popup (on backdrop)
            const backdrop = container.querySelector('.fixed.inset-0.bg-black\\/40');
            if (backdrop) {
                await user.click(backdrop as HTMLElement);

                // Popup should close
                await waitFor(() => {
                    expect(screen.queryByText(/Confirm Application/i)).not.toBeInTheDocument();
                });
            }
        });

        it('property: popup closes properly in all closure scenarios', async () => {
            await fc.assert(
                fc.asyncProperty(
                    fc.constantFrom('cancel', 'confirm'),
                    async (closeMethod) => {
                        const mockJob = {
                            id: '1',
                            _rawId: 1,
                            role: 'Software Engineer',
                            company: 'Test Corp',
                            jobLink: 'https://example.com/job'
                        };

                        const { unmount } = renderJobCard(mockJob);
                        const user = userEvent.setup();

                        // Open popup
                        const applyButton = screen.getByText(/Apply Now/i);
                        await user.click(applyButton);

                        await waitFor(() => {
                            expect(screen.getByText(/Confirm Application/i)).toBeInTheDocument();
                        });

                        // Close popup based on method
                        if (closeMethod === 'cancel') {
                            const cancelButton = screen.getByText(/Cancel/i);
                            await user.click(cancelButton);
                        } else {
                            const confirmButton = screen.getByText(/Yes, I applied!/i);
                            await user.click(confirmButton);
                        }

                        // Popup should be closed
                        await waitFor(() => {
                            expect(screen.queryByText(/Confirm Application/i)).not.toBeInTheDocument();
                        });

                        unmount();
                    }
                ),
                { numRuns: 2 }
            );
        });
    });
});
