import Navbar from '../../../components/layout/Navbar';
import Footer from '../../../components/layout/Footer';
import Hero from '../../../components/homepage/Hero';
import CompanyLogos from '../../../components/homepage/CompanyLogos';
import Features from '../../../components/homepage/Features';
import ServicesGrid from '../../../components/homepage/ServicesGrid';
import AtsScanner from '../../../components/homepage/AtsScanner';
import ResumeUploadProcess from '../../../components/homepage/ResumeUploadProcess';
import CommunityHub from '../../../components/homepage/CommunityHub';
import SuccessStories from '../../../components/homepage/SuccessStories';
import CareerCta from '../../../components/homepage/CareerCta';
import FaqSection from '../../../components/homepage/FaqSection';
import StrategySection from '../../../components/homepage/StrategySection';

export default function Home() {
    return (
        <div className="min-h-screen bg-background text-primary selection:bg-accent selection:text-white overflow-x-hidden">
            <Navbar />
            <Hero />
            <CompanyLogos />
            <Features />
            <ServicesGrid />
            <AtsScanner compactHome />
            <ResumeUploadProcess />
            <CommunityHub />
            <SuccessStories />
            <CareerCta />
            <FaqSection />
            <StrategySection />
            <Footer />
        </div>
    );
}