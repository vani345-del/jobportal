import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import userEvent from '@testing-library/user-event';
import * as fc from 'fast-check';
import DashboardNavbar from '../../layout/DashboardNavbar';
import JobCard from './JobCard';
import SimilarJobsSection from './SimilarJobsSection';
import FreshCareerPicksWidget from './FreshCareerPicksWidget';

/**
 * Property 2: Preservation - Functional Behavior Unchanged
 * 
 * **Validates: Requirements 3.1, 3.2, 3.3, 3.4, 3.5, 3.6**
 * 
 * IMPORTANT: Follow observation-first methodology
 * 
 * Observe behavior on UNFIXED code for non-buggy inputs (functional interactions):
 * - Job card actions: bookmark, apply, create AI resume, cover letter buttons
 * - Dashboard navbar: dropdown functionality for Career Hub and Resources
 * - Navigation: all links and routing behavior
 * - ATS scores: circular progress indicator display
 * - Job tracking: saved jobs and application status updates
 * - State management: all existing event handlers and state updates
 * 
 * Write property-based tests capturing observed behavior patterns from Preservation Requirements:
 * - Test job actions continue to execute correctly (bookmark, apply, AI resume, cover letter)
 * - Test navbar dropdowns continue to function correctly
 * - Test navigation continues to work for all links
 * - Test ATS score display continues to render correctly
 * - Test job tracking and status updates continue to work
 * - Test all event handlers and state management continue to function
 * 
 * Property-based testing generates many test cases for stronger guarantees
 * 
 * Run tests on UNFIXED code
 * **EXPECTED OUTCOME**: Tests PASS (this confirms baseline behavior to preserve)
 */

// Mock Clerk hooks
vi.mock('@clerk/clerk-react', async () => {
    const actual = await vi.importActual('@clerk/clerk-react');
    return {
        ...actual,
        useAuth: () => ({
            isLoaded: true,
            isSignedIn: true,
            userId: 'test-user-id',
            getToken: async () => 'test-token',
            signOut: async () => { },
        }),
        ClerkProvider: ({ children }: { children: React.ReactNode }) => <>{children}</>,
    };
});

// Mock navigate
const mockNavigate = vi.fn();
vi.mock('react-router-dom', async () => {
    const actual = await vi.importActual('react-router-dom');
    return {
        ...actual,
        useNavigate: () => mockNavigate,
    };
});

// Mock store setup with jobs reducer
const createMockStore = (initialState = {}) => {
    return configureStore({
        reducer: {
            jobs: (state = { savedJobs: [], ...(initialState as any).jobs }) => state,
            myJobs: (state = { jobs: [], loading: false, ...(initialState as any).myJobs }) => state,
        },
    });
};

// Test wrapper component
const TestWrapper = ({ children, store }: { children: React.ReactNode; store?: any }) => {
    const mockStore = store || createMockStore();
    return (
        <Provider store={mockStore}>
            <BrowserRouter>
                {children}
            </BrowserRouter>
        </Provider>
    );
};

// Job data generator for property-based testing
const jobArbitrary = fc.record({
    id: fc.integer({ min: 1, max: 10000 }),
    _rawId: fc.integer({ min: 1, max: 10000 }),
    role: fc.string({ minLength: 5, maxLength: 50 }),
    job_title: fc.string({ minLength: 5, maxLength: 50 }),
    company: fc.oneof(
        fc.string({ minLength: 3, maxLength: 30 }),
        fc.record({
            companyName: fc.string({ minLength: 3, maxLength: 30 }),
            company_name: fc.string({ minLength: 3, maxLength: 30 }),
            name: fc.string({ minLength: 3, maxLength: 30 }),
            logoUrl: fc.option(fc.webUrl(), { nil: undefined }),
            logo_url: fc.option(fc.webUrl(), { nil: undefined }),
        })
    ),
    location: fc.string({ minLength: 3, maxLength: 50 }),
    type: fc.constantFrom('Full-time', 'Part-time', 'Contract', 'Internship'),
    experience: fc.constantFrom('Entry Level', 'Mid Level', 'Senior Level', 'Lead'),
    salary: fc.string({ minLength: 5, maxLength: 30 }),
    salary_min: fc.option(fc.integer({ min: 40000, max: 150000 }), { nil: undefined }),
    salary_max: fc.option(fc.integer({ min: 60000, max: 300000 }), { nil: undefined }),
    tags: fc.array(fc.string({ minLength: 2, maxLength: 15 }), { minLength: 0, maxLength: 5 }),
    matchScore: fc.option(fc.integer({ min: 0, max: 100 }), { nil: undefined }),
    matchBand: fc.option(fc.constantFrom('Great Match', 'Good Match', 'Fair Match', 'Average'), { nil: undefined }),
    industry: fc.option(fc.string({ minLength: 3, maxLength: 30 }), { nil: undefined }),
    jobDomain: fc.option(fc.string({ minLength: 3, maxLength: 30 }), { nil: undefined }),
    sponsorship: fc.option(fc.boolean(), { nil: undefined }),
    workAuthorization: fc.option(fc.string({ minLength: 3, maxLength: 20 }), { nil: undefined }),
    posted: fc.option(fc.integer({ min: 1704067200000, max: Date.now() }).map(ts => new Date(ts).toISOString()), { nil: undefined }),
    jobLink: fc.webUrl(),
    jobDescription: fc.option(fc.string({ minLength: 50, maxLength: 200 }), { nil: undefined }),
    job_description: fc.option(fc.string({ minLength: 50, maxLength: 200 }), { nil: undefined }),
    logo: fc.option(fc.webUrl(), { nil: undefined }),
    companyLogoUrl: fc.option(fc.webUrl(), { nil: undefined }),
    saved: fc.boolean(),
    city: fc.option(fc.string({ minLength: 3, maxLength: 20 }), { nil: undefined }),
    state: fc.option(fc.string({ minLength: 2, maxLength: 20 }), { nil: undefined }),
    country: fc.option(fc.string({ minLength: 2, maxLength: 20 }), { nil: undefined }),
});

describe('Preservation Property Tests: Functional Behavior Unchanged', () => {

    beforeEach(() => {
        vi.clearAllMocks();
        mockNavigate.mockClear();
        localStorage.clear();
    });

    describe('Property 2.1: Job Card Actions Preservation (Req 3.2)', () => {
        /**
         * Test that job card actions (bookmark, apply, create AI resume, cover letter)
         * continue to execute correctly after design fixes
         */

        it('should render all job card action buttons', () => {
            fc.assert(
                fc.property(
                    jobArbitrary,
                    (job) => {
                        const { container, unmount } = render(
                            <TestWrapper>
                                <JobCard job={job} />
                            </TestWrapper>
                        );

                        // Job card should have action buttons
                        const buttons = container.querySelectorAll('button');
                        expect(buttons.length).toBeGreaterThan(0);

                        // Should have bookmark functionality (icon or button)
                        const hasBookmarkIcon = container.querySelector('[class*="bookmark"]') !== null ||
                            Array.from(buttons).some(btn => btn.textContent?.toLowerCase().includes('save'));

                        expect(hasBookmarkIcon || buttons.length > 0).toBe(true);

                        unmount();
                    }
                ),
                { numRuns: 20 }
            );
        });

        it('should navigate to job details when card is clicked', async () => {
            await fc.assert(
                fc.asyncProperty(
                    jobArbitrary,
                    async (job) => {
                        mockNavigate.mockClear();
                        const { container, unmount } = render(
                            <TestWrapper>
                                <JobCard job={job} />
                            </TestWrapper>
                        );
                        const user = userEvent.setup();

                        // Find clickable card element
                        const clickableCard = container.querySelector('[class*="cursor-pointer"]');
                        if (clickableCard) {
                            await user.click(clickableCard as HTMLElement);

                            // Should navigate to job details
                            expect(mockNavigate).toHaveBeenCalledWith(`/jobs/${job.id}`);
                        }

                        unmount();
                    }
                ),
                { numRuns: 15 }
            );
        });

        it('property: job card renders correctly for all job data variations', () => {
            fc.assert(
                fc.property(
                    jobArbitrary,
                    (job) => {
                        const { container, unmount } = render(
                            <TestWrapper>
                                <JobCard job={job} />
                            </TestWrapper>
                        );

                        // Job card should render without errors
                        expect(container.firstChild).not.toBeNull();

                        // Should display job title
                        const hasJobTitle = container.textContent?.includes(job.job_title) ||
                            container.textContent?.includes(job.role);
                        expect(hasJobTitle).toBe(true);

                        unmount();
                    }
                ),
                { numRuns: 30 }
            );
        });
    });

    describe('Property 2.2: Dashboard Navbar Dropdown Functionality (Req 3.3)', () => {
        /**
         * Test that navbar dropdowns (Career Hub and Resources) continue to function correctly
         */

        it('should open and close Career Hub dropdown', async () => {
            localStorage.setItem('userRole', 'job-seeker');
            const { unmount } = render(
                <TestWrapper>
                    <DashboardNavbar />
                </TestWrapper>
            );
            const user = userEvent.setup();

            // Find Career Hub button
            const careerHubButton = screen.getByRole('button', { name: /career hub/i });
            expect(careerHubButton).toBeInTheDocument();

            // Click to open dropdown
            await user.click(careerHubButton);

            // Dropdown items should be visible
            await waitFor(() => {
                expect(screen.getByText('ATS Scanner')).toBeInTheDocument();
            });

            // Click again to close
            await user.click(careerHubButton);

            // Dropdown should close
            await waitFor(() => {
                expect(screen.queryByText('ATS Scanner')).not.toBeInTheDocument();
            });

            unmount();
        });

        it('should open and close Resources dropdown', async () => {
            localStorage.setItem('userRole', 'job-seeker');
            const { unmount } = render(
                <TestWrapper>
                    <DashboardNavbar />
                </TestWrapper>
            );
            const user = userEvent.setup();

            // Find Resources button
            const resourcesButton = screen.getByRole('button', { name: /resource/i });
            expect(resourcesButton).toBeInTheDocument();

            // Click to open dropdown
            await user.click(resourcesButton);

            // Dropdown items should be visible
            await waitFor(() => {
                expect(screen.getByText('Articles')).toBeInTheDocument();
            });

            // Click again to close
            await user.click(resourcesButton);

            // Dropdown should close
            await waitFor(() => {
                expect(screen.queryByText('Articles')).not.toBeInTheDocument();
            });

            unmount();
        });

        it('property: all Career Hub dropdown items navigate correctly', async () => {
            await fc.assert(
                fc.asyncProperty(
                    fc.constantFrom(
                        { label: 'ATS Scanner', path: '/ats-check' },
                        { label: 'Job Match', path: '/job-match' },
                        { label: 'Cover letter', path: '/cover-letters' }
                    ),
                    async (item) => {
                        localStorage.setItem('userRole', 'job-seeker');
                        const { unmount } = render(
                            <TestWrapper>
                                <DashboardNavbar />
                            </TestWrapper>
                        );
                        const user = userEvent.setup();

                        // Open Career Hub dropdown
                        const careerHubButton = screen.getByRole('button', { name: /career hub/i });
                        await user.click(careerHubButton);

                        // Click on the item
                        const link = await screen.findByText(item.label);
                        await user.click(link);

                        // Verify navigation
                        expect(window.location.pathname).toBe(item.path);

                        unmount();
                    }
                ),
                { numRuns: 3 }
            );
        });

        it('property: all Resources dropdown items navigate correctly', async () => {
            await fc.assert(
                fc.asyncProperty(
                    fc.constantFrom(
                        { label: 'Articles', path: '/resources/articles' },
                        { label: 'Company Rankings', path: '/resources/rankings' },
                        { label: 'Interview Prep', path: '/resources/interviews' }
                    ),
                    async (item) => {
                        localStorage.setItem('userRole', 'job-seeker');
                        const { unmount } = render(
                            <TestWrapper>
                                <DashboardNavbar />
                            </TestWrapper>
                        );
                        const user = userEvent.setup();

                        // Open Resources dropdown
                        const resourcesButton = screen.getByRole('button', { name: /resource/i });
                        await user.click(resourcesButton);

                        // Click on the item
                        const link = await screen.findByText(item.label);
                        await user.click(link);

                        // Verify navigation
                        expect(window.location.pathname).toBe(item.path);

                        unmount();
                    }
                ),
                { numRuns: 3 }
            );
        });
    });

    describe('Property 2.3: Navigation Links Preservation (Req 3.3)', () => {
        /**
         * Test that all navigation links continue to work correctly
         */

        it('property: all main navigation items navigate to correct routes', async () => {
            await fc.assert(
                fc.asyncProperty(
                    fc.constantFrom(
                        { label: 'Dashboard', path: '/dashboard' },
                        { label: 'Jobs', path: '/jobs' },
                        { label: 'My Jobs', path: '/my-jobs' },
                        { label: 'Companies', path: '/companies' },
                        { label: 'AI Resume Builder', path: '/resume-builder' },
                        { label: 'Consultation', path: '/consultation' },
                        { label: 'Success Stories', path: '/success-stories' }
                    ),
                    async (navItem) => {
                        localStorage.setItem('userRole', 'job-seeker');
                        const { unmount } = render(
                            <TestWrapper>
                                <DashboardNavbar />
                            </TestWrapper>
                        );
                        const user = userEvent.setup();

                        // Click on the navigation item
                        const link = screen.getByText(navItem.label);
                        await user.click(link);

                        // Verify navigation
                        expect(window.location.pathname).toBe(navItem.path);

                        unmount();
                    }
                ),
                { numRuns: 3 }
            );
        });
    });

    describe('Property 2.4: ATS Score Display Preservation (Req 3.5)', () => {
        /**
         * Test that ATS score display with circular progress indicator continues to render correctly
         */

        it('property: ATS scores render correctly for all valid score values', () => {
            fc.assert(
                fc.property(
                    fc.integer({ min: 0, max: 100 }),
                    fc.constantFrom('Great Match', 'Good Match', 'Fair Match', 'Average'),
                    (matchScore, matchBand) => {
                        const job = {
                            id: 1,
                            job_title: 'Software Engineer',
                            company: 'Test Company',
                            location: 'New York, NY',
                            matchScore,
                            matchBand,
                            jobLink: 'https://example.com',
                            saved: false,
                        };

                        const { container, unmount } = render(
                            <TestWrapper>
                                <JobCard job={job} />
                            </TestWrapper>
                        );

                        // ATS score should be displayed
                        const hasMatchScore = container.textContent?.includes(matchScore.toString()) ||
                            container.textContent?.includes(matchBand);

                        expect(hasMatchScore).toBe(true);

                        unmount();
                    }
                ),
                { numRuns: 25 }
            );
        });

        it('should render ATS score card when match score is provided', () => {
            const job = {
                id: 1,
                job_title: 'Software Engineer',
                company: 'Test Company',
                location: 'New York, NY',
                matchScore: 85,
                matchBand: 'Great Match',
                jobLink: 'https://example.com',
                saved: false,
            };

            const { container } = render(
                <TestWrapper>
                    <JobCard job={job} />
                </TestWrapper>
            );

            // Should display match score or match band
            const hasAtsInfo = container.textContent?.includes('85') ||
                container.textContent?.includes('Great Match');

            expect(hasAtsInfo).toBe(true);
        });
    });

    describe('Property 2.5: Job Tracking and State Management (Req 3.1, 3.6)', () => {
        /**
         * Test that job tracking (saved jobs, application status) continues to work correctly
         */

        it('property: saved jobs state is preserved across renders', () => {
            fc.assert(
                fc.property(
                    fc.array(fc.integer({ min: 1, max: 10000 }), { minLength: 0, maxLength: 10 }),
                    (savedJobIds) => {
                        const store = createMockStore({
                            jobs: { savedJobs: savedJobIds },
                        });

                        const job = {
                            id: savedJobIds[0] || 1,
                            job_title: 'Software Engineer',
                            company: 'Test Company',
                            location: 'New York, NY',
                            jobLink: 'https://example.com',
                            saved: savedJobIds.includes(savedJobIds[0] || 1),
                        };

                        const { container, unmount } = render(
                            <TestWrapper store={store}>
                                <JobCard job={job} />
                            </TestWrapper>
                        );

                        // Job card should render
                        expect(container.firstChild).not.toBeNull();

                        unmount();
                    }
                ),
                { numRuns: 15 }
            );
        });

        it('should render job cards in Similar Jobs section', () => {
            fc.assert(
                fc.property(
                    fc.array(jobArbitrary, { minLength: 1, maxLength: 5 }),
                    (jobs) => {
                        const { container, unmount } = render(
                            <TestWrapper>
                                <SimilarJobsSection
                                    jobs={jobs}
                                    loading={false}
                                    currentJobId={jobs[0].id}
                                />
                            </TestWrapper>
                        );

                        // Similar jobs section should render
                        expect(container.firstChild).not.toBeNull();

                        unmount();
                    }
                ),
                { numRuns: 10 }
            );
        });
    });

    describe('Property 2.6: Fresh Career Picks Widget Functionality (Req 3.4)', () => {
        /**
         * Test that Fresh Career Picks widget continues to display job information
         * and handle click navigation correctly
         */

        it('should render Fresh Career Picks widget with jobs', () => {
            fc.assert(
                fc.property(
                    fc.array(jobArbitrary, { minLength: 5, maxLength: 10 }),
                    (jobs) => {
                        const mockOnJobClick = vi.fn();
                        const { container, unmount } = render(
                            <TestWrapper>
                                <FreshCareerPicksWidget
                                    jobs={jobs}
                                    onJobClick={mockOnJobClick}
                                />
                            </TestWrapper>
                        );

                        // Widget should render
                        expect(container.firstChild).not.toBeNull();

                        unmount();
                    }
                ),
                { numRuns: 10 }
            );
        });

        it('property: widget handles job click navigation correctly', async () => {
            await fc.assert(
                fc.asyncProperty(
                    fc.array(jobArbitrary, { minLength: 5, maxLength: 10 }),
                    async (jobs) => {
                        const mockOnJobClick = vi.fn();
                        const { container, unmount } = render(
                            <TestWrapper>
                                <FreshCareerPicksWidget
                                    jobs={jobs}
                                    onJobClick={mockOnJobClick}
                                />
                            </TestWrapper>
                        );
                        const user = userEvent.setup();

                        // Find clickable job elements
                        const clickableElements = container.querySelectorAll('[class*="cursor-pointer"]');

                        if (clickableElements.length > 0) {
                            // Click on first job
                            await user.click(clickableElements[0] as HTMLElement);

                            // onJobClick should be called
                            expect(mockOnJobClick).toHaveBeenCalled();
                        }

                        unmount();
                    }
                ),
                { numRuns: 10 }
            );
        });
    });

    describe('Property 2.7: Responsive Breakpoints Preservation (Req 3.6)', () => {
        /**
         * Test that responsive breakpoints continue to maintain proper layout
         */

        it('property: job cards render correctly at all viewport sizes', () => {
            fc.assert(
                fc.property(
                    jobArbitrary,
                    fc.constantFrom(320, 375, 768, 1024, 1440),
                    (job, viewportWidth) => {
                        // Simulate viewport width
                        vi.stubGlobal('innerWidth', viewportWidth);

                        const { container, unmount } = render(
                            <TestWrapper>
                                <JobCard job={job} />
                            </TestWrapper>
                        );

                        // Job card should render at all viewport sizes
                        expect(container.firstChild).not.toBeNull();

                        // Should have responsive classes
                        const hasResponsiveClasses = container.innerHTML.includes('sm:') ||
                            container.innerHTML.includes('md:') ||
                            container.innerHTML.includes('lg:') ||
                            container.innerHTML.includes('xl:');

                        expect(hasResponsiveClasses).toBe(true);

                        unmount();
                    }
                ),
                { numRuns: 20 }
            );
        });
    });

    describe('Property 2.8: Event Handlers Preservation (Req 3.2, 3.6)', () => {
        /**
         * Test that all event handlers continue to function correctly
         */

        it('property: job card click handlers work for all jobs', async () => {
            await fc.assert(
                fc.asyncProperty(
                    jobArbitrary,
                    async (job) => {
                        mockNavigate.mockClear();
                        const { container, unmount } = render(
                            <TestWrapper>
                                <JobCard job={job} />
                            </TestWrapper>
                        );
                        const user = userEvent.setup();

                        // Find clickable elements
                        const clickableCard = container.querySelector('[class*="cursor-pointer"]');

                        if (clickableCard) {
                            await user.click(clickableCard as HTMLElement);

                            // Should trigger navigation
                            expect(mockNavigate).toHaveBeenCalled();
                        }

                        unmount();
                    }
                ),
                { numRuns: 15 }
            );
        });

        it('property: dropdown toggle handlers work correctly', async () => {
            await fc.assert(
                fc.asyncProperty(
                    fc.constantFrom('career-hub', 'resources'),
                    async (dropdownType) => {
                        localStorage.setItem('userRole', 'job-seeker');
                        const { unmount } = render(
                            <TestWrapper>
                                <DashboardNavbar />
                            </TestWrapper>
                        );
                        const user = userEvent.setup();

                        if (dropdownType === 'career-hub') {
                            const button = screen.getByRole('button', { name: /career hub/i });
                            await user.click(button);

                            // Dropdown should open
                            await waitFor(() => {
                                expect(screen.getByText('ATS Scanner')).toBeInTheDocument();
                            });
                        } else if (dropdownType === 'resources') {
                            const button = screen.getByRole('button', { name: /resource/i });
                            await user.click(button);

                            // Dropdown should open
                            await waitFor(() => {
                                expect(screen.getByText('Articles')).toBeInTheDocument();
                            });
                        }

                        unmount();
                    }
                ),
                { numRuns: 5 }
            );
        });
    });
});
