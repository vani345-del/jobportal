import Navbar from '../components/layout/Navbar';
import Footer from '../components/layout/Footer';
import Hero from '../components/sections/Hero';
import CompanyLogos from '../components/sections/CompanyLogos';
import Features from '../components/sections/Features';
import ServicesGrid from '../components/sections/ServicesGrid';
import AtsScanner from '../components/sections/AtsScanner';
import ResumeUploadProcess from '../components/sections/ResumeUploadProcess';
import CommunityHub from '../components/sections/CommunityHub';
import SuccessStories from '../components/sections/SuccessStories';
import CareerCta from '../components/sections/CareerCta';
import FaqSection from '../components/sections/FaqSection';
import StrategySection from '../components/sections/StrategySection';

export default function Home() {
    return (
        <div className="min-h-screen bg-background text-primary selection:bg-accent selection:text-white overflow-x-hidden">
            <Navbar />
            <Hero />
            <CompanyLogos />
            <Features />
            <ServicesGrid />
            <AtsScanner />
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
