import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import * as fc from 'fast-check';
import DashboardNavbar from '../../layout/DashboardNavbar';
import JobCard from './JobCard';
import SimilarJobsSection from './SimilarJobsSection';
import FreshCareerPicksWidget from './FreshCareerPicksWidget';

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

/**
 * Bug Condition Exploration Test for Dashboard Jobs Design Fixes
 * 
 * **Validates: Requirements 1.1, 1.2, 1.3, 1.4, 1.5, 1.6**
 * 
 * CRITICAL: This test MUST FAIL on unfixed code - failure confirms the design bugs exist
 * DO NOT attempt to fix the test or the code when it fails
 * 
 * This test encodes the expected behavior from Figma specifications:
 * - Navbar spacing should be consistent across all browsers
 * - Similar Jobs should use compact horizontal layout (logo left, info right)
 * - FreshCareerPicksWidget should match Figma width specifications
 * - Salary should display with bg-[#D4F6EC] background
 * - Mobile layout should match Figma mobile design with proper spacing and sizing
 * 
 * GOAL: Surface counterexamples that demonstrate the design bugs exist
 */

// Mock store setup
const createMockStore = () => {
    return configureStore({
        reducer: {
            jobs: (state = { savedJobs: [] }) => state,
            myJobs: (state = { jobs: [], loading: false }) => state,
        },
    });
};

// Test wrapper component
const TestWrapper = ({ children }: { children: React.ReactNode }) => {
    const store = createMockStore();
    return (
        <Provider store={store}>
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

describe('Bug Condition Exploration: Design Elements Match Figma Specifications', () => {

    describe('Property 1: Bug Condition - Design Elements Match Figma', () => {

        it('NAVBAR: should have consistent spacing across all browsers (EXPECTED TO FAIL)', () => {
            /**
             * Bug 1.1: Navbar spacing inconsistency across browsers
             * 
             * Expected behavior (from Figma):
             * - Navigation items should use consistent spacing units
             * - space-x-0.5 xl:space-x-1 should be replaced with fixed spacing
             * - px-1.5 xl:px-3 should be consistent across all nav items
             * 
             * Current behavior (bug):
             * - Uses responsive spacing that may render differently across browsers
             * - Inconsistent spacing between navigation elements
             */

            const { container } = render(
                <TestWrapper>
                    <DashboardNavbar />
                </TestWrapper>
            );

            // Check for consistent spacing classes
            const navContainer = container.querySelector('.space-x-0\\.5');

            // This assertion WILL FAIL because the current code uses space-x-0.5 xl:space-x-1
            // which is inconsistent. The fix should use fixed spacing like space-x-2 or gap-2
            expect(navContainer).toBeNull(); // Should not use space-x-0.5

            // Check that navigation uses consistent gap instead
            const desktopNav = container.querySelector('.lg\\:flex');
            const hasConsistentGap = desktopNav?.className.includes('gap-2') ||
                desktopNav?.className.includes('gap-3') ||
                desktopNav?.className.includes('gap-4');

            // This WILL FAIL on unfixed code - navbar should use gap-X for consistency
            expect(hasConsistentGap).toBe(true);
        });

        it('SIMILAR JOBS: should use compact horizontal layout instead of full JobCard (EXPECTED TO FAIL)', () => {
            /**
             * Bug 1.2 & 1.6: Similar Jobs section uses full JobCard instead of compact layout
             * 
             * Expected behavior (from Figma):
             * - Compact horizontal layout with logo on left (48x48px)
             * - Job info on right: title, company, location, salary
             * - Salary with bg-[#D4F6EC] background
             * - Minimal actions: bookmark and "View Details"
             * 
             * Current behavior (bug):
             * - Uses full JobCard component with all details
             * - Shows ATS score card, all metadata, multiple action buttons
             */

            fc.assert(
                fc.property(
                    fc.array(jobArbitrary, { minLength: 2, maxLength: 5 }),
                    (jobs) => {
                        const { container } = render(
                            <TestWrapper>
                                <SimilarJobsSection
                                    jobs={jobs}
                                    loading={false}
                                    currentJobId={-1}
                                />
                            </TestWrapper>
                        );

                        // Check if it's using JobCard (which is the bug)
                        // JobCard has distinctive features: ATS score card, metadata grid, multiple buttons
                        const hasATSScoreCard = container.textContent?.includes('ATS Score');
                        const hasMetadataGrid = container.querySelector('.grid-cols-2');

                        // Check individual job cards for button count
                        const jobCards = container.querySelectorAll('.flex.items-center');
                        const hasMinimalActions = Array.from(jobCards).every(card => {
                            const buttonsInCard = card.querySelectorAll('button').length;
                            return buttonsInCard <= 2; // Should have at most 2 buttons per card
                        });

                        // This WILL FAIL on unfixed code - Similar Jobs should NOT use full JobCard
                        // It should use a compact component instead
                        expect(hasATSScoreCard).toBe(false); // Should not show ATS score in Similar Jobs
                        expect(hasMetadataGrid).toBeNull(); // Should not have metadata grid
                        expect(hasMinimalActions).toBe(true); // Should have minimal actions only

                        // Should have compact horizontal layout
                        const compactLayout = container.querySelector('.flex.items-center');
                        expect(compactLayout).not.toBeNull(); // Should have horizontal flex layout
                    }
                ),
                { numRuns: 10 } // Scoped PBT: limited runs for deterministic bugs
            );
        });

        it('FRESH CAREER PICKS: should match Figma width specifications (EXPECTED TO FAIL)', () => {
            /**
             * Bug 1.3: FreshCareerPicksWidget has insufficient width
             * 
             * Expected behavior (from Figma):
             * - Widget should have increased width matching Figma design
             * - Should be visually prominent in the sidebar
             * 
             * Current behavior (bug):
             * - Widget appears narrower than Figma specification
             * - May need parent container width adjustment
             */

            fc.assert(
                fc.property(
                    fc.array(jobArbitrary, { minLength: 5, maxLength: 10 }),
                    (jobs) => {
                        const { container } = render(
                            <TestWrapper>
                                <FreshCareerPicksWidget
                                    jobs={jobs}
                                    onJobClick={() => { }}
                                />
                            </TestWrapper>
                        );

                        // Check widget container width
                        const widget = container.querySelector('.lg\\:block');
                        const widgetClasses = widget?.className || '';

                        // This WILL FAIL on unfixed code - widget should have explicit width
                        // Current code doesn't specify sufficient width
                        const hasExplicitWidth = widgetClasses.includes('w-') &&
                            !widgetClasses.includes('w-auto') &&
                            !widgetClasses.includes('w-full');

                        // Widget should have minimum width specified (e.g., w-80, w-96, min-w-[320px])
                        expect(hasExplicitWidth).toBe(true);
                    }
                ),
                { numRuns: 10 }
            );
        });

        it('SALARY DISPLAY: should have #D4F6EC background color (EXPECTED TO FAIL)', () => {
            /**
             * Bug 1.4: Salary displays without #D4F6EC background color
             * 
             * Expected behavior (from Figma):
             * - Salary should display with bg-[#D4F6EC] background
             * - Should have appropriate padding and border-radius
             * 
             * Current behavior (bug):
             * - Salary displays as plain text without background
             * - Missing the specified background color
             */

            fc.assert(
                fc.property(
                    jobArbitrary,
                    (job) => {
                        const { container } = render(
                            <TestWrapper>
                                <JobCard job={job} />
                            </TestWrapper>
                        );

                        // Find salary element
                        const salaryElements = Array.from(container.querySelectorAll('*')).filter(
                            el => el.textContent?.includes('Competitive') ||
                                el.textContent?.includes('k') ||
                                (job.salary && el.textContent?.includes(job.salary))
                        );

                        // Check if any salary element has the correct background color
                        const hasSalaryBackground = salaryElements.some(el => {
                            const classes = el.className || '';
                            return classes.includes('bg-[#D4F6EC]');
                        });

                        // This WILL FAIL on unfixed code - salary should have bg-[#D4F6EC]
                        expect(hasSalaryBackground).toBe(true);
                    }
                ),
                { numRuns: 20 }
            );
        });

        it('FRESH CAREER PICKS SALARY: should have #D4F6EC background color (EXPECTED TO FAIL)', () => {
            /**
             * Bug 1.4: Salary in FreshCareerPicksWidget displays without #D4F6EC background
             */

            fc.assert(
                fc.property(
                    fc.array(jobArbitrary, { minLength: 5, maxLength: 10 }),
                    (jobs) => {
                        const { container } = render(
                            <TestWrapper>
                                <FreshCareerPicksWidget
                                    jobs={jobs}
                                    onJobClick={() => { }}
                                />
                            </TestWrapper>
                        );

                        // Find salary elements in widget
                        const salaryElements = Array.from(container.querySelectorAll('*')).filter(
                            el => el.textContent?.includes('Not disclosed') ||
                                el.textContent?.includes('k -')
                        );

                        // Check if any salary element has the correct background color
                        const hasSalaryBackground = salaryElements.some(el => {
                            const classes = el.className || '';
                            return classes.includes('bg-[#D4F6EC]');
                        });

                        // This WILL FAIL on unfixed code
                        expect(hasSalaryBackground).toBe(true);
                    }
                ),
                { numRuns: 10 }
            );
        });

        it('MOBILE LAYOUT: should properly adapt to match Figma mobile design (EXPECTED TO FAIL)', () => {
            /**
             * Bug 1.5: Mobile layout does not properly adapt to match Figma
             * 
             * Expected behavior (from Figma):
             * - Proper spacing and component sizing on mobile
             * - Responsive breakpoints should match Figma mobile design
             * 
             * Current behavior (bug):
             * - Layout may not adapt appropriately for mobile viewports
             * - Spacing and sizing issues on mobile devices
             */

            fc.assert(
                fc.property(
                    jobArbitrary,
                    (job) => {
                        // Simulate mobile viewport
                        vi.stubGlobal('innerWidth', 375);

                        const { container } = render(
                            <TestWrapper>
                                <JobCard job={job} />
                            </TestWrapper>
                        );

                        // Check for mobile-specific responsive classes
                        const hasProperMobileLayout = container.querySelector('.sm\\:p-7') !== null;
                        const hasFlexCol = container.querySelector('.flex-col') !== null;
                        const hasMobileGap = container.querySelector('.gap-8') !== null;

                        // This WILL FAIL if mobile layout doesn't match Figma specifications
                        // The current implementation may not have proper mobile spacing
                        expect(hasProperMobileLayout).toBe(true);
                        expect(hasFlexCol).toBe(true);
                        expect(hasMobileGap).toBe(true);

                        // Check that mobile layout uses appropriate spacing (should be smaller on mobile)
                        const mobileContainer = container.querySelector('.p-6');
                        expect(mobileContainer).not.toBeNull();
                    }
                ),
                { numRuns: 10 }
            );
        });
    });
});
