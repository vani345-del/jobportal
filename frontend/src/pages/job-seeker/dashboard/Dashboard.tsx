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
