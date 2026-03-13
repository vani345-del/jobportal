import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';
import userEvent from '@testing-library/user-event';
import * as fc from 'fast-check';
import DashboardNavbar from './DashboardNavbar';

// Mock Clerk
vi.mock('@clerk/clerk-react', () => ({
    useAuth: () => ({
        signOut: vi.fn(),
    }),
}));

// Helper to render component with required providers
const renderNavbar = (initialRoute = '/dashboard') => {
    window.history.pushState({}, '', initialRoute);
    return render(
        <BrowserRouter>
            <DashboardNavbar />
        </BrowserRouter>
    );
};

describe('DashboardNavbar - Preservation Property Tests', () => {
    beforeEach(() => {
        localStorage.clear();
        vi.clearAllMocks();
    });

    describe('Property 2.1: Existing Navigation Items', () => {
        /**
         * **Validates: Requirements 3.1, 3.3, 3.4**
         * 
         * This test observes and validates that all existing navigation items
         * navigate correctly on unfixed code. This establishes the baseline
         * behavior that must be preserved after the fix.
         */
        it('should display all expected navigation items for non-author users', () => {
            localStorage.setItem('userRole', 'job-seeker');
            renderNavbar();

            // Verify all main navigation items are present
            expect(screen.getByText('Dashboard')).toBeInTheDocument();
            expect(screen.getByText('Jobs')).toBeInTheDocument();
            expect(screen.getByText('My Jobs')).toBeInTheDocument();
            expect(screen.getByText('Companies')).toBeInTheDocument();
            expect(screen.getByText('AI Resume Builder')).toBeInTheDocument();
            expect(screen.getByText('Consultation')).toBeInTheDocument();
            expect(screen.getByText('Success Stories')).toBeInTheDocument();
            expect(screen.getByText('Notification')).toBeInTheDocument();
        });

        it('should navigate to correct routes when clicking navigation items', async () => {
            localStorage.setItem('userRole', 'job-seeker');
            renderNavbar();
            const user = userEvent.setup();

            // Click on Jobs
            const jobsLink = screen.getByText('Jobs');
            await user.click(jobsLink);
            expect(window.location.pathname).toBe('/jobs');

            // Click on My Jobs
            const myJobsLink = screen.getByText('My Jobs');
            await user.click(myJobsLink);
            expect(window.location.pathname).toBe('/my-jobs');

            // Click on Companies
            const companiesLink = screen.getByText('Companies');
            await user.click(companiesLink);
            expect(window.location.pathname).toBe('/companies');
        });

        /**
         * Property-based test: For all navigation items, clicking them navigates to the correct route
         */
        it('property: all navigation items navigate to correct routes', async () => {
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
                        const { unmount } = renderNavbar();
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
});
