import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import { BrowserRouter } from 'react-router-dom';
import { configureStore } from '@reduxjs/toolkit';
import userEvent from '@testing-library/user-event';
import * as fc from 'fast-check';
import JobCard from './JobCard';
import jobsReducer from '../../../store/slices/jobsSlice';
import myJobsReducer from '../../../store/slices/myJobsSlice';

/**
 * Property 2: Preservation - Job Card Display and Interactions
 *
 * **Validates: Requirements 3.2, 3.3, 3.4, 3.5, 3.7**
 *
 * EXPECTED OUTCOME: Tests PASS (confirms baseline behavior to preserve)
 */

vi.mock('@clerk/clerk-react', () => ({
    useAuth: () => ({
        userId: 'test-user-123',
        isLoaded: true,
        isSignedIn: true,
        getToken: vi.fn().mockResolvedValue('mock-token-123')
    })
}));

const mockNavigate = vi.fn();
vi.mock('react-router-dom', async () => {
    const actual = await vi.importActual('react-router-dom');
    return { ...actual, useNavigate: () => mockNavigate };
});

const createMockStore = (myJobsState: Record<string, any> = {}) => {
    return configureStore({
        reducer: { jobs: jobsReducer, myJobs: myJobsReducer },
        preloadedState: {
            jobs: {
                jobs: [], selectedJob: null, similarJobs: [], recommendedJobs: [],
                status: 'idle' as any, selectedJobStatus: 'idle' as any, similarJobsStatus: 'idle' as any,
                error: null, filters: {},
                pagination: { page: 1, limit: 20, total: 0, totalPages: 0 },
                skills: [], skillsStatus: 'idle' as any, industries: [], industriesStatus: 'idle' as any,
                filteredCompanies: [], filteredCompaniesStatus: 'idle' as any,
                filteredJobRoles: [], filteredJobRolesStatus: 'idle' as any
            } as any,
            myJobs: { 
                jobs: [], 
                status: 'idle' as any, 
                error: null, 
                summary: { totalTracked: 0, applicationsSubmitted: 0, interviewStage: 0 }, 
                activeTab: 'all' as any, 
                optimisticUpdates: {}, 
                ...myJobsState 
            } as any
        }
    });
};

// Mock job in the mapped shape that JobCard expects (as produced by JobPage's mappedJobs)
const createMockJob = (overrides: Record<string, any> = {}) => ({
    id: '1',
    _rawId: 1,
    role: 'Software Engineer',
    company: 'Test Company',
    logo: '',
    location: 'New York, NY',
    type: 'Full-time',
    salary: '$80,000 - $120,000',
    experience: '3 yrs',
    posted: new Date().toISOString(),
    tags: ['React', 'TypeScript'],
    matchScore: 75,
    matchBand: 'Good Match',
    saved: false,
    applied: false,
    jobLink: 'https://example.com/job',
    ...overrides
});

const renderJobCard = (job: any, myJobsState: Record<string, any> = {}) => {
    const store = createMockStore(myJobsState);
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

describe('JobCard - Preservation Property Tests', () => {
    beforeEach(() => { vi.clearAllMocks(); });

    describe('Property 2.11: Job Card Display Preservation (Req 3.5)', () => {
        it('should display all job information correctly', () => {
            const job = createMockJob({
                role: 'Senior Software Engineer',
                company: 'Tech Corp',
                location: 'San Francisco, CA',
                type: 'Full-time • Remote',
                salary: '$150K - $200K',
                experience: '5 yrs',
                tags: ['React', 'TypeScript', 'Node.js'],
                matchScore: 85,
                matchBand: 'Great Match'
            });
            renderJobCard(job);

            expect(screen.getByText('Senior Software Engineer')).toBeInTheDocument();
            expect(screen.getByText('Tech Corp')).toBeInTheDocument();
            expect(screen.getByText('San Francisco, CA')).toBeInTheDocument();
            expect(screen.getByText('Full-time • Remote')).toBeInTheDocument();
            expect(screen.getByText('$150K - $200K')).toBeInTheDocument();
            expect(screen.getByText('5 yrs')).toBeInTheDocument();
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
                        matchScore: fc.integer({ min: 1, max: 100 }),
                        jobLink: fc.webUrl()
                    }),
                    async (job) => {
                        const { unmount } = renderJobCard(job);
                        expect(screen.getByText(job.role)).toBeInTheDocument();
                        expect(screen.getByText(job.company)).toBeInTheDocument();
                        expect(screen.getByText(job.location)).toBeInTheDocument();
                        expect(screen.getByText(job.type)).toBeInTheDocument();
                        expect(screen.getByText(job.salary)).toBeInTheDocument();
                        expect(screen.getByText(`${job.matchScore}%`)).toBeInTheDocument();
                        unmount();
                    }
                ),
                { numRuns: 2 }
            );
        });
    });

    describe('Property 2.12: Apply Now Opens Link in New Tab (Req 3.2)', () => {
        it('should open job link in new tab when clicking Apply Now', async () => {
            const mockWindowOpen = vi.fn();
            window.open = mockWindowOpen;
            const job = createMockJob({ jobLink: 'https://example.com/job' });
            renderJobCard(job);
            const user = userEvent.setup();

            await user.click(screen.getByText(/Apply Now/i));

            expect(mockWindowOpen).toHaveBeenCalledWith(
                'https://example.com/job', '_blank', 'noopener,noreferrer'
            );
        });

        it('property: Apply Now always opens link in new tab for valid job links', async () => {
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
                        const mockWindowOpen = vi.fn();
                        window.open = mockWindowOpen;
                        const { unmount } = renderJobCard(job);
                        const user = userEvent.setup();

                        await user.click(screen.getByText(/Apply Now/i));

                        expect(mockWindowOpen).toHaveBeenCalledWith(
                            job.jobLink, '_blank', 'noopener,noreferrer'
                        );
                        unmount();
                    }
                ),
                { numRuns: 2 }
            );
        });
    });

    describe('Property 2.13: Cancel Button Closes Popup Without Marking Applied (Req 3.3)', () => {
        it('should close popup without marking job as applied when clicking Cancel', async () => {
            window.open = vi.fn();
            const job = createMockJob({ applied: false });
            renderJobCard(job, { jobs: [], status: 'succeeded' });
            const user = userEvent.setup();

            await user.click(screen.getByText(/Apply Now/i));
            expect(screen.getByText(/Confirm Application/i)).toBeInTheDocument();

            await user.click(screen.getByText(/Cancel/i));
            expect(screen.queryByText(/Confirm Application/i)).not.toBeInTheDocument();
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
                        const { unmount } = renderJobCard(job, { jobs: [], status: 'succeeded' });
                        const user = userEvent.setup();

                        await user.click(screen.getByText(/Apply Now/i));
                        expect(screen.getByText(/Confirm Application/i)).toBeInTheDocument();

                        await user.click(screen.getByText(/Cancel/i));
                        expect(screen.queryByText(/Confirm Application/i)).not.toBeInTheDocument();

                        unmount();
                    }
                ),
                { numRuns: 2 }
            );
        }, 30000);
    });

    describe('Property 2.14: Save/Bookmark State Reflects Saved Status (Req 3.4)', () => {
        it('should show unsaved state for unsaved job', () => {
            const job = createMockJob({ saved: false });
            renderJobCard(job, { jobs: [], status: 'succeeded' });

            const bookmarkButton = screen.getAllByRole('button').find(btn =>
                btn.querySelector('svg') && btn.classList.contains('rounded-full')
            );
            expect(bookmarkButton).toBeDefined();
            expect(bookmarkButton!.classList.contains('bg-[#059669]')).toBe(false);
        });

        it('should show saved state for saved job', () => {
            const job = createMockJob({ saved: true });
            renderJobCard(job, { jobs: [], status: 'succeeded' });

            const bookmarkButton = screen.getAllByRole('button').find(btn =>
                btn.querySelector('svg') && btn.classList.contains('rounded-full')
            );
            expect(bookmarkButton).toBeDefined();
            expect(bookmarkButton!.classList.contains('bg-[#059669]')).toBe(true);
        });

        it('property: bookmark state reflects saved status correctly', async () => {
            await fc.assert(
                fc.asyncProperty(
                    fc.record({
                        id: fc.integer({ min: 1, max: 100 }).map(String),
                        _rawId: fc.integer({ min: 1, max: 100 }),
                        role: fc.constantFrom('Engineer', 'Manager', 'Designer'),
                        company: fc.constantFrom('Google', 'Microsoft', 'Apple'),
                        saved: fc.boolean()
                    }),
                    async (job) => {
                        const { unmount } = renderJobCard(job, { jobs: [], status: 'succeeded' });

                        const bookmarkButton = screen.getAllByRole('button').find(btn =>
                            btn.querySelector('svg') && btn.classList.contains('rounded-full')
                        );
                        if (bookmarkButton) {
                            expect(bookmarkButton.classList.contains('bg-[#059669]')).toBe(job.saved);
                        }
                        unmount();
                    }
                ),
                { numRuns: 2 }
            );
        });
    });

    describe('Property 2.15: Other Job Card Actions Continue to Work (Req 3.7)', () => {
        it('should have all action buttons present', () => {
            renderJobCard(createMockJob());
            expect(screen.getByText(/Create with AI/i)).toBeInTheDocument();
            expect(screen.getByText(/Cover Letter/i)).toBeInTheDocument();
            expect(screen.getByText(/Apply Now/i)).toBeInTheDocument();
        });

        it('should navigate to resume builder when clicking Create with AI', async () => {
            const job = createMockJob({ _rawId: 42, role: 'Software Engineer' });
            renderJobCard(job);
            const user = userEvent.setup();

            await user.click(screen.getByText(/Create with AI/i));
            expect(mockNavigate).toHaveBeenCalledWith(
                expect.stringContaining('/resume-builder/job-optimizer/input')
            );
        });

        it('should navigate to cover letters when clicking Cover Letter', async () => {
            const job = createMockJob({ role: 'Software Engineer', company: 'Test Corp' });
            renderJobCard(job);
            const user = userEvent.setup();

            await user.click(screen.getByText(/Cover Letter/i));
            expect(mockNavigate).toHaveBeenCalledWith(
                expect.stringContaining('/cover-letters/templates')
            );
        });

        it('property: all action buttons are present for any job', async () => {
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
                        const { unmount } = renderJobCard(job);
                        expect(screen.getByText(/Create with AI/i)).toBeInTheDocument();
                        expect(screen.getByText(/Cover Letter/i)).toBeInTheDocument();
                        expect(screen.getByText(/Apply Now/i)).toBeInTheDocument();
                        unmount();
                    }
                ),
                { numRuns: 2 }
            );
        });
    });

    describe('Property 2.16: Application Confirmation Popup (Req 3.8)', () => {
        it('should show application confirmation popup when clicking Apply Now', async () => {
            window.open = vi.fn();
            renderJobCard(createMockJob());
            const user = userEvent.setup();

            await user.click(screen.getByText(/Apply Now/i));

            expect(screen.getByText(/Confirm Application/i)).toBeInTheDocument();
            expect(screen.getByText(/Yes, I applied!/i)).toBeInTheDocument();
            expect(screen.getByText(/Cancel/i)).toBeInTheDocument();
        });

        it('property: application flow is consistent across all job cards', async () => {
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
                        const { unmount } = renderJobCard(job);
                        const user = userEvent.setup();

                        await user.click(screen.getByText(/Apply Now/i));

                        expect(screen.getByText(/Confirm Application/i)).toBeInTheDocument();
                        expect(screen.getByText(/Yes, I applied!/i)).toBeInTheDocument();
                        expect(screen.getByText(/Cancel/i)).toBeInTheDocument();

                        unmount();
                    }
                ),
                { numRuns: 2 }
            );
        });
    });
});
