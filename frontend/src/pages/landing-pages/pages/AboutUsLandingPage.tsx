import Navbar from '../../../components/layout/Navbar';
import Footer from '../../../components/layout/Footer';
import AboutHero from '../components/about/AboutHero';
import StorySection from '../components/about/StorySection';
import ServicesCards from '../components/about/ServicesCards';
import JourneySection from '../components/about/JourneySection';
import StatsSection from '../components/about/StatsSection';
import FAQSection from '../components/about/FAQSection';

export default function AboutUsLandingPage() {
  return (
    <div className="min-h-screen bg-[#F3F1E4] text-[#0F1729] selection:bg-gray-800 selection:text-white overflow-x-hidden">
      <Navbar />

      <main>
        <AboutHero />
        <StorySection />
        <ServicesCards />
        <JourneySection />
        <StatsSection />
        <FAQSection />
      </main>

      <Footer />
    </div>
  );
}
