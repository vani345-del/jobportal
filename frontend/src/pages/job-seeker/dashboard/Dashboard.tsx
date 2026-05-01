import { useSelector } from 'react-redux';
import { useOnboarding } from '../../../context/OnboardingContext';
import type { RootState } from '../../../store';
import DashboardNavbar from '../../../components/layout/DashboardNavbar';
import WelcomeBanner from './components/WelcomeBanner';
import ConsultantStatusBanner from './components/ConsultantStatusBanner';
import SelfMarketingStatusBanner from './components/SelfMarketingStatusBanner';
import Timeline from './components/Timeline';
import ToolsGrid from './components/ToolsGrid';
import CareerDocsSection from './components/CareerDocsSection';
import JobsSection from './components/JobsSection';
import CompaniesSection from './components/CompaniesSection';
import BlogsSection from './components/BlogsSection';
import TrialBanner from '../../../components/subscription/TrialBanner';

export default function Dashboard() {
    const { loading: onboardingLoading } = useOnboarding();
    const userProfile = useSelector((state: RootState) => state.user.profile);
    const userStatus = useSelector((state: RootState) => state.user.status);
    const isUserSyncing = typeof document !== 'undefined' && document.body.dataset.userSyncing === 'true';
    
    // Show loading if onboarding is still being checked or user profile is not loaded
    const isLoading = onboardingLoading || ((isUserSyncing || userStatus === 'loading') && !userProfile?.id);
    
    if (isLoading) {
        return (
            <div className="fixed inset-0 z-[9999] flex flex-col items-center justify-center bg-gradient-to-br from-[#F3F1E4] to-[#DDFFF4]">
                <div className="w-8 h-8 border-2 border-[#059669] border-t-transparent rounded-full animate-spin mb-3"></div>
                <p className="text-gray-700 font-medium text-sm">Loading your dashboard...</p>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-[#F3F1E4]">
            <DashboardNavbar />

            <main className="max-w-[1400px] xl:max-w-[1800px] mx-auto px-4 lg:px-8 py-6 md:py-8 space-y-8 md:space-y-10">
                <ConsultantStatusBanner />
                <SelfMarketingStatusBanner />
                <TrialBanner />
                <WelcomeBanner />
                <Timeline />
                <ToolsGrid />
                <JobsSection />
                <CompaniesSection />
                <BlogsSection />
                <CareerDocsSection />
            </main>
        </div>
    );
}
