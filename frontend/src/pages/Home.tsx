import Navbar from '../components/layout/Navbar';
import Hero from '../components/sections/Hero';
import CompanyLogos from '../components/sections/CompanyLogos';
import Features from '../components/sections/Features';

export default function Home() {
    return (
        <div className="min-h-screen bg-background text-primary selection:bg-accent selection:text-white">
            <Navbar />
            <Hero />
            <CompanyLogos />
            <Features />
        </div>
    );
}
