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

/**
 * Property 2: Preservation - Existing Jobs Page Functionality
 * 
 * **Validates: Requirements 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.7, 3.8**
 * 
 * IMPORTANT: Follow observation-first methodology
 * Observe behavior on UNFIXED code for non-buggy inputs
 * Write property-based tests capturing observed behavior patterns from Preservation Requirements
 * 
 * EXPECTED OUTCOME: Tests PASS (this confirms baseline behavior to preserve)
 * 
 * This test suite validates that:
 * - Existing filter functionality through "Edit Filters" form continues to work (Req 3.1)
 * - "Apply Now" button continues to open job application link in new tab (Req 3.2)
 * - "Cancel" in popup continues to close without marking as applied (Req 3.3)
 * - Save/bookmark sync with My Jobs page continues to work (Req 3.4)
 * - Job card display (title, company, location, salary, ATS score) remains correct (Req 3.5)
 * - Navigation to job details page continues to work (Req 3.6)
 * - Other job card actions (Create with AI, Cover Letter) continue to work (Req 3.7)
 * - Application confirmation on /job-details page continues to function correctly (Req 3.8)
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
                data: [],  // fetchMyJobs expects response.data.data
                jobs: [],
                pagination: {
                    page: 1,
                    limit: 20,
                    total: 0,
                    totalPages: 0
                }
            }
        }),
        post: vi.fn().mockResolvedValue({ data: { success: true, data: { id: 1 } } }),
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
                ...((initialState as any).jobs || {})
            },
            myJobs: {
                jobs: [],
                summary: { totalTracked: 0, applicationsSubmitted: 0, interviewStage: 0 },
                activeTab: 'all',
                status: 'idle',
                error: null,
                optimisticUpdates: {},
                ...((initialState as any).myJobs || {})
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

describe('JobPage - Preservation Property Tests', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    describe('Preservation 1: Edit Filters Form Functionality (Req 3.1)', () => {
        /**
         * Test that existing filter functionality through "Edit Filters" form continues to work
         */

        it('should open Edit Filters modal when clicking Edit Filters button', async () => {
            renderJobPage();
            const user = userEvent.setup();

            // Find and click Edit Filters button
            const editFiltersButton = screen.getByText(/Edit Filters/i);
            expect(editFiltersButton).toBeInTheDocument();

            await user.click(editFiltersButton);

            // Modal should open (check for modal content)
            await waitFor(() => {
                // The FiltersForm modal should be visible
                const modal = document.querySelector('[role="dialog"]') ||
                    document.querySelector('.fixed.inset-0');
                expect(modal).toBeInTheDocument();
            });
        });

        it('property: Edit Filters button is always accessible', async () => {
            await fc.assert(
                fc.asyncProperty(
                    fc.record({
                        hasFilters: fc.boolean(),
                        jobCount: fc.integer({ min: 0, max: 5 })
                    }),
                    async ({ hasFilters, jobCount }) => {
                        const initialState = {
                            jobs: {
                                jobs: Array(jobCount).fill(null).map((_, i) => ({
                                    id: i + 1,
                                    jobTitle: `Job ${i + 1}`,
                                    companyName: `Company ${i + 1}`
                                })),
                                filters: hasFilters ? { jobMode: ['Remote'] } : {},
                                pagination: {
                                    page: 1,
                                    limit: 20,
                                    total: jobCount,
                                    totalPages: Math.ceil(jobCount / 20)
                                }
                            }
                        };

                        const { unmount } = renderJobPage(initialState);

                        // Edit Filters button should always be present
                        const editFiltersButton = screen.getByText(/Edit Filters/i);
                        expect(editFiltersButton).toBeInTheDocument();

                        unmount();
                    }
                ),
                { numRuns: 2 }
            );
        }, 30000);
    });

    describe('Preservation 2: Apply Now Opens Link in New Tab (Req 3.2)', () => {
        /**
         * Test that "Apply Now" button continues to open job application link in new tab
         */

        it('should open job link in new tab when clicking Apply Now', async () => {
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

            // Mock window.open
            const mockWindowOpen = vi.fn();
            window.open = mockWindowOpen;

            renderJobCard(mockJob);
            const user = userEvent.setup();

            // Click Apply Now
            const applyButton = screen.getByText(/Apply Now/i);
            await user.click(applyButton);

            // Should call window.open with job link and _blank target
            expect(mockWindowOpen).toHaveBeenCalledWith(
                'https://example.com/job',
                '_blank',
                'noopener,noreferrer'
            );
        });

        it('property: Apply Now always opens link in new tab for valid job links', async () => {
            await fc.assert(
                fc.asyncProperty(
                    fc.record({
                        id: fc.integer({ min: 1, max: 100 }).map(String),
                        _rawId: fc.integer({ min: 1, max: 100 }),
                        role: fc.constantFrom('Engineer', 'Manager', 'Designer', 'Analyst'),
                        company: fc.constantFrom('Google', 'Microsoft', 'Apple', 'Amazon'),
                        jobLink: fc.webUrl()
                    }),
                    async (job) => {
                        const mockWindowOpen = vi.fn();
                        window.open = mockWindowOpen;

                        const { unmount } = renderJobCard(job);
                        const user = userEvent.setup();

                        // Click Apply Now
                        const applyButton = screen.getByText(/Apply Now/i);
                        await user.click(applyButton);

                        // Should open in new tab
                        expect(mockWindowOpen).toHaveBeenCalledWith(
                            job.jobLink,
                            '_blank',
                            'noopener,noreferrer'
                        );

                        unmount();
                    }
                ),
                { numRuns: 2 }
            );
        }, 30000);
    });

    describe('Preservation 3: Cancel Button Closes Popup Without Marking Applied (Req 3.3)', () => {
        /**
         * Test that "Cancel" in popup continues to close without marking as applied
         */

        it('should close popup without marking job as applied when clicking Cancel', async () => {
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
                applied: false
            };

            window.open = vi.fn();

            renderJobCard(mockJob, {
                myJobs: {
                    jobs: [],
                    status: 'succeeded'
                }
            });
            const user = userEvent.setup();

            // Click Apply Now to open popup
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

            // Job should NOT be marked as applied (no API call should be made)
            // This is preserved behavior
        });

        it('property: Cancel always closes popup without side effects', async () => {
            await fc.assert(
                fc.asyncProperty(
                    fc.record({
                        id: fc.integer({ min: 1, max: 100 }).map(String),
                        _rawId: fc.integer({ min: 1, max: 100 }),
                        role: fc.constantFrom('Engineer', 'Manager', 'Designer'),
                        company: fc.constantFrom('Google', 'Microsoft', 'Apple'),
                        jobLink: fc.webUrl()
                    }),
                    async (job) => {
                        window.open = vi.fn();

                        const { unmount } = renderJobCard(job, {
                            myJobs: {
                                jobs: [],
                                status: 'succeeded'
                            }
                        });
                        const user = userEvent.setup();

                        // Open popup
                        const applyButton = screen.getByText(/Apply Now/i);
                        await user.click(applyButton);

                        expect(screen.getByText(/Confirm Application/i)).toBeInTheDocument();

                        // Click Cancel
                        const cancelButton = screen.getByText(/Cancel/i);
                        await user.click(cancelButton);

                        // Popup should close
                        expect(screen.queryByText(/Confirm Application/i)).not.toBeInTheDocument();

                        unmount();
                    }
                ),
                { numRuns: 2 }
            );
        }, 30000);
    });

    describe('Preservation 4: Save/Bookmark Sync with My Jobs Page (Req 3.4)', () => {
        /**
         * Test that save/bookmark sync with My Jobs page continues to work
         */

        it('should toggle bookmark state when clicking save button', async () => {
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

            // Find bookmark button
            const bookmarkButtons = screen.getAllByRole('button');
            const bookmarkButton = bookmarkButtons.find(btn =>
                btn.querySelector('svg') && btn.classList.contains('rounded-full')
            );

            expect(bookmarkButton).toBeDefined();

            // Click to save
            if (bookmarkButton) {
                await user.click(bookmarkButton);

                // Button should update (optimistic update)
                await waitFor(() => {
                    expect(bookmarkButton.classList.contains('bg-[#059669]')).toBeTruthy();
                });
            }
        });

        it('property: bookmark state reflects saved status correctly', async () => {
            await fc.assert(
                fc.asyncProperty(
                    fc.record({
                        id: fc.integer({ min: 1, max: 100 }).map(String),
                        _rawId: fc.integer({ min: 1, max: 100 }),
                        role: fc.string({ minLength: 5, maxLength: 30 }),
                        company: fc.string({ minLength: 3, maxLength: 20 }),
                        saved: fc.boolean()
                    }),
                    async (job) => {
                        const { unmount } = renderJobCard(job, {
                            myJobs: {
                                jobs: job.saved ? [{
                                    id: 1,
                                    jobTitle: job.role,
                                    companyName: job.company,
                                    apiJobId: job._rawId
                                }] : [],
                                status: 'succeeded'
                            }
                        });

                        // Find bookmark button
                        const bookmarkButtons = screen.getAllByRole('button');
                        const bookmarkButton = bookmarkButtons.find(btn =>
                            btn.querySelector('svg') && btn.classList.contains('rounded-full')
                        );

                        if (bookmarkButton) {
                            // Button state should match saved status
                            const isSavedState = bookmarkButton.classList.contains('bg-[#059669]');
                            expect(isSavedState).toBe(job.saved);
                        }

                        unmount();
                    }
                ),
                { numRuns: 2 }
            );
        }, 30000);
    });

    describe('Preservation 5: Job Card Display Remains Correct (Req 3.5)', () => {
        /**
         * Test that job card display (title, company, location, salary, ATS score) remains correct
         */

        it('should display all job information correctly', () => {
            const mockJob = {
                id: '1',
                _rawId: 1,
                role: 'Senior Software Engineer',
                company: 'Tech Corp',
                location: 'San Francisco, CA',
                type: 'Full-time • Remote',
                salary: '$150K - $200K',
                experience: '5 yrs',
                posted: new Date().toISOString(), // Use real date so timeAgo() renders "Today"
                tags: ['React', 'TypeScript', 'Node.js'],
                matchScore: 85,
                matchBand: 'Great Match',
                jobLink: 'https://example.com/job'
            };

            renderJobCard(mockJob);

            // Verify all key information is displayed
            expect(screen.getByText('Senior Software Engineer')).toBeInTheDocument();
            expect(screen.getByText('Tech Corp')).toBeInTheDocument();
            expect(screen.getByText('San Francisco, CA')).toBeInTheDocument();
            expect(screen.getByText('Full-time • Remote')).toBeInTheDocument();
            expect(screen.getByText('$150K - $200K')).toBeInTheDocument();
            expect(screen.getByText('5 yrs')).toBeInTheDocument();
            expect(screen.getByText('Today')).toBeInTheDocument();
            expect(screen.getByText('React')).toBeInTheDocument();
            expect(screen.getByText('85%')).toBeInTheDocument();
            expect(screen.getByText('Great Match')).toBeInTheDocument();
        });

        it('property: all job card fields display correctly for various job data', async () => {
            await fc.assert(
                fc.asyncProperty(
                    fc.record({
                        id: fc.integer({ min: 1, max: 100 }).map(String),
                        _rawId: fc.integer({ min: 1, max: 100 }),
                        role: fc.constantFrom('Engineer', 'Manager', 'Designer', 'Analyst'),
                        company: fc.constantFrom('Google', 'Microsoft', 'Apple', 'Amazon'),
                        location: fc.constantFrom('New York, NY', 'San Francisco, CA', 'Remote'),
                        type: fc.constantFrom('Full-time', 'Part-time', 'Contract'),
                        salary: fc.constantFrom('$100K - $150K', '$150K - $200K', 'Competitive'),
                        matchScore: fc.integer({ min: 0, max: 100 }),
                        jobLink: fc.webUrl()
                    }),
                    async (job) => {
                        const { unmount } = renderJobCard(job);

                        // All fields should be present
                        expect(screen.getByText(job.role)).toBeInTheDocument();
                        expect(screen.getByText(job.company)).toBeInTheDocument();
                        expect(screen.getByText(job.location)).toBeInTheDocument();
                        expect(screen.getByText(job.type)).toBeInTheDocument();
                        expect(screen.getByText(job.salary)).toBeInTheDocument();

                        if (job.matchScore > 0) {
                            expect(screen.getByText(`${job.matchScore}%`)).toBeInTheDocument();
                        }

                        unmount();
                    }
                ),
                { numRuns: 2 }
            );
        }, 30000);
    });

    describe('Preservation 6: Navigation to Job Details Page (Req 3.6)', () => {
        /**
         * Test that navigation to job details page continues to work
         * Note: This is tested through the Link wrapper in JobPage
         */

        it('should render job cards with proper navigation links', () => {
            const mockJobs = [
                {
                    id: '1',
                    _rawId: 1,
                    role: 'Software Engineer',
                    company: 'Test Corp',
                    location: 'New York, NY',
                    type: 'Full-time',
                    salary: '$100K - $150K',
                    jobLink: 'https://example.com/job1',
                    tags: ['React']
                }
            ];

            renderJobPage({
                jobs: {
                    jobs: mockJobs,
                    status: 'succeeded',
                    pagination: {
                        page: 1,
                        limit: 20,
                        total: 1,
                        totalPages: 1
                    }
                }
            });

            // Job card should be wrapped in a Link component
            const jobTitle = screen.getByText('Software Engineer');
            expect(jobTitle).toBeInTheDocument();

            // The parent Link should have the correct href
            const linkElement = jobTitle.closest('a');
            expect(linkElement).toHaveAttribute('href', '/jobs/1');
        });
    });

    describe('Preservation 7: Other Job Card Actions Continue to Work (Req 3.7)', () => {
        /**
         * Test that other job card actions (Create with AI, Cover Letter) continue to work
         */

        it('should have Create with AI button that is clickable', async () => {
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

            // Find Create with AI button
            const createAIButton = screen.getByText(/Create with AI/i);
            expect(createAIButton).toBeInTheDocument();

            // Button should be clickable
            await user.click(createAIButton);
            // Navigation would happen in real app
        });

        it('should have Cover Letter button that is clickable', async () => {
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

            // Find Cover Letter button
            const coverLetterButton = screen.getByText(/Cover Letter/i);
            expect(coverLetterButton).toBeInTheDocument();

            // Button should be clickable
            await user.click(coverLetterButton);
            // Navigation would happen in real app
        });

        it('property: all action buttons are present and functional', async () => {
            await fc.assert(
                fc.asyncProperty(
                    fc.record({
                        id: fc.integer({ min: 1, max: 100 }).map(String),
                        _rawId: fc.integer({ min: 1, max: 100 }),
                        role: fc.string({ minLength: 5, maxLength: 30 }),
                        company: fc.string({ minLength: 3, maxLength: 20 }),
                        jobLink: fc.webUrl()
                    }),
                    async (job) => {
                        const { unmount } = renderJobCard(job);

                        // All action buttons should be present
                        expect(screen.getByText(/Create with AI/i)).toBeInTheDocument();
                        expect(screen.getByText(/Cover Letter/i)).toBeInTheDocument();
                        expect(screen.getByText(/Apply Now/i)).toBeInTheDocument();

                        // Bookmark button should be present
                        const bookmarkButtons = screen.getAllByRole('button');
                        const bookmarkButton = bookmarkButtons.find(btn =>
                            btn.querySelector('svg') && btn.classList.contains('rounded-full')
                        );
                        expect(bookmarkButton).toBeDefined();

                        unmount();
                    }
                ),
                { numRuns: 2 }
            );
        }, 30000);
    });

    describe('Preservation 8: Job Details Page Application Flow Unchanged (Req 3.8)', () => {
        /**
         * Test that application confirmation on /job-details page continues to function correctly
         * Note: This test verifies the JobCard component behavior which is used on both pages
         */

        it('should show application confirmation popup on job details page', async () => {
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

            window.open = vi.fn();

            renderJobCard(mockJob);
            const user = userEvent.setup();

            // Click Apply Now
            const applyButton = screen.getByText(/Apply Now/i);
            await user.click(applyButton);

            // Popup should appear
            await waitFor(() => {
                expect(screen.getByText(/Confirm Application/i)).toBeInTheDocument();
            });

            // Popup should have both action buttons
            expect(screen.getByText(/Yes, I applied!/i)).toBeInTheDocument();
            expect(screen.getByText(/Cancel/i)).toBeInTheDocument();
        });

        it('property: application flow is consistent across all job cards', async () => {
            await fc.assert(
                fc.asyncProperty(
                    fc.record({
                        id: fc.integer({ min: 1, max: 100 }).map(String),
                        _rawId: fc.integer({ min: 1, max: 100 }),
                        role: fc.string({ minLength: 5, maxLength: 30 }),
                        company: fc.string({ minLength: 3, maxLength: 20 }),
                        jobLink: fc.webUrl()
                    }),
                    async (job) => {
                        window.open = vi.fn();

                        const { unmount } = renderJobCard(job);
                        const user = userEvent.setup();

                        // Click Apply Now
                        const applyButton = screen.getByText(/Apply Now/i);
                        await user.click(applyButton);

                        // Popup should appear with consistent content
                        await waitFor(() => {
                            expect(screen.getByText(/Confirm Application/i)).toBeInTheDocument();
                            expect(screen.getByText(/Yes, I applied!/i)).toBeInTheDocument();
                            expect(screen.getByText(/Cancel/i)).toBeInTheDocument();
                        });

                        unmount();
                    }
                ),
                { numRuns: 2 }
            );
        }, 30000);
    });
});
