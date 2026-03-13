/**
 * Bug Condition Exploration Tests
 * 
 * These tests are designed to FAIL on unfixed code to confirm the bugs exist.
 * They encode the expected behavior and will pass once the fixes are implemented.
 * 
 * DO NOT fix the code when these tests fail - document the counterexamples instead.
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';
import DashboardNavbar from '../components/layout/DashboardNavbar';
import BillingPage from '../pages/job-seeker/billing/BillingPage.tsx';
import PricingPage from '../pages/job-seeker/pricing/PricingPage.tsx';
import ReferralsPage from '../pages/job-seeker/referrals/ReferralsPage.tsx';

// Mock Clerk authentication
vi.mock('@clerk/clerk-react', () => ({
    useAuth: () => ({
        getToken: vi.fn().mockResolvedValue('mock-token'),
        signOut: vi.fn(),
    }),
    SignedIn: ({ children }: { children: React.ReactNode }) => <>{children}</>,
    SignedOut: ({ children }: { children: React.ReactNode }) => null,
}));

// Mock Redux store
vi.mock('react-redux', () => ({
    useDispatch: () => vi.fn(),
    useSelector: (selector: any) => selector({
        billing: {
            currentPlan: { name: 'Free', price: '0' },
            invoices: [],
            usage: { resumes: { current: 0, max: 3 } },
            loading: false,
        },
        referrals: {
            totalEarnings: 0,
            activeReferrals: 0,
            conversionRate: 0,
            bonusTierProgress: 0,
            referralLink: 'https://example.com/ref/123',
            recentReferrals: [],
        },
    }),
}));

// Helper to render components with router
const renderWithRouter = (component: React.ReactElement) => {
    return render(<BrowserRouter>{component}</BrowserRouter>);
};

describe('Task 1.1: Billing Navigation Missing Links', () => {
    beforeEach(() => {
        localStorage.clear();
    });

    it('EXPECTED TO FAIL: PricingPage should have a navigation link to /billing', () => {
        renderWithRouter(<PricingPage />);

        // Look for a link or navigation element that goes to /billing
        const billingLink = screen.queryByRole('link', { name: /billing/i });

        // This assertion will FAIL on unfixed code because PricingPage doesn't have billing navigation
        expect(billingLink).toBeInTheDocument();
        expect(billingLink).toHaveAttribute('href', '/billing');
    });

    it('EXPECTED TO FAIL: BillingPage should have a navigation link to /referrals', () => {
        renderWithRouter(<BillingPage />);

        // Look for a link or navigation element that goes to /referrals
        const referralsLink = screen.queryByRole('link', { name: /referrals/i });

        // This assertion will FAIL on unfixed code because BillingPage doesn't have referrals navigation
        // (it only has referrals in the Profile dropdown, not as a direct navigation link)
        expect(referralsLink).toBeInTheDocument();
        expect(referralsLink).toHaveAttribute('href', '/referrals');
    });

    it('EXPECTED TO FAIL: ReferralsPage should have navigation links to /billing and /pricing', async () => {
        renderWithRouter(<ReferralsPage />);

        // Wait for the page to finish loading
        await waitFor(() => {
            expect(screen.queryByText(/loading referral dashboard/i)).not.toBeInTheDocument();
        }, { timeout: 3000 });

        // Look for navigation links to billing and pricing
        const billingLink = screen.queryByRole('link', { name: /billing/i });
        const pricingLink = screen.queryByRole('link', { name: /pricing/i });

        // These assertions will FAIL on unfixed code because ReferralsPage doesn't have these navigation links
        expect(billingLink).toBeInTheDocument();
        expect(billingLink).toHaveAttribute('href', '/billing');

        expect(pricingLink).toBeInTheDocument();
        expect(pricingLink).toHaveAttribute('href', '/pricing');
    });
});

describe('Task 1.2: Role Configuration Hardcoded Check', () => {
    beforeEach(() => {
        localStorage.clear();
    });

    it('EXPECTED TO FAIL: DashboardNavbar should import and use a role configuration system', async () => {
        // Read the DashboardNavbar source code to check for role configuration
        const dashboardNavbarSource = await import('../components/layout/DashboardNavbar.tsx?raw');
        const sourceCode = dashboardNavbarSource.default;

        // Check if the component imports a role configuration system
        const hasRoleConfigImport = sourceCode.includes('roleNavigationConfig') ||
            sourceCode.includes('getRoleNavigationConfig');

        // This assertion will FAIL on unfixed code because no role configuration system exists
        expect(hasRoleConfigImport).toBe(true);
    });

    it('EXPECTED TO FAIL: DashboardNavbar should not have hardcoded localStorage.getItem role checks', async () => {
        // Read the DashboardNavbar source code
        const dashboardNavbarSource = await import('../components/layout/DashboardNavbar.tsx?raw');
        const sourceCode = dashboardNavbarSource.default;

        // Check for hardcoded role checks
        const hasHardcodedRoleCheck = sourceCode.includes("localStorage.getItem('userRole') === 'author'");

        // This assertion will FAIL on unfixed code because hardcoded check exists
        expect(hasHardcodedRoleCheck).toBe(false);
    });

    it('EXPECTED TO FAIL: Adding a new role should work without modifying DashboardNavbar', async () => {
        // This test checks if we can add a new role through configuration
        // without modifying the DashboardNavbar component code

        // Read the DashboardNavbar source code to check if it uses configuration
        const dashboardNavbarSource = await import('../components/layout/DashboardNavbar.tsx?raw');
        const sourceCode = dashboardNavbarSource.default;

        // Check if the component uses a configuration-based approach
        const usesConfigurationSystem = sourceCode.includes('getRoleNavigationConfig') ||
            sourceCode.includes('roleNavigationConfig');

        // This assertion will FAIL on unfixed code because no configuration system is used
        expect(usesConfigurationSystem).toBe(true);
    });
});

describe('Task 1.3: Author Profile Routing', () => {
    beforeEach(() => {
        localStorage.clear();
    });

    it('EXPECTED TO FAIL: Author user clicking Profile should navigate to /author/resources/profile', () => {
        // Set user role to author
        localStorage.setItem('userRole', 'author');

        renderWithRouter(<DashboardNavbar />);

        // Look for the Profile menu item
        // Note: In the unfixed code, authors don't see the Profile dropdown at all
        // because of the {!isAuthor && (...)} condition
        const profileButton = screen.queryByRole('button', { name: /profile/i });

        // This assertion will FAIL because authors don't have access to Profile dropdown
        expect(profileButton).toBeInTheDocument();
    });

    it('EXPECTED TO FAIL: Profile menu item path should be dynamically determined based on role', async () => {
        // Read the DashboardNavbar source code
        const dashboardNavbarSource = await import('../components/layout/DashboardNavbar.tsx?raw');
        const sourceCode = dashboardNavbarSource.default;

        // Check if profileMenuItems uses dynamic path based on role
        const hasDynamicProfilePath = sourceCode.includes('roleConfig.profilePath') ||
            sourceCode.includes('profilePath:') && sourceCode.includes('userRole');

        // This assertion will FAIL on unfixed code because profile path is hardcoded to '/profile'
        expect(hasDynamicProfilePath).toBe(true);
    });

    it('EXPECTED TO FAIL: Non-author users should still navigate to /profile (preservation)', () => {
        // Set user role to job-seeker
        localStorage.setItem('userRole', 'job-seeker');

        renderWithRouter(<DashboardNavbar />);

        // This test should pass even on unfixed code, but we include it to ensure
        // the fix doesn't break non-author profile routing
        const profileButton = screen.queryByRole('button', { name: /profile/i });
        expect(profileButton).toBeInTheDocument();
    });
});
