import { SignedIn, SignedOut } from '@clerk/clerk-react';
import DashboardNavbar from '../../../components/layout/DashboardNavbar';
import Navbar from '../../../components/layout/Navbar';
import BillingNavigation from '../../../components/billing/BillingNavigation';
import CareerCta from '../../../components/homepage/CareerCta';

export default function PricingPage() {
    return (
        <div className="min-h-screen bg-gradient-to-b from-[#CFF5FF] to-[#D1F6FF] font-[Inter,sans-serif] relative overflow-hidden">
            {/* Navigation */}
            <SignedIn>
                <DashboardNavbar />
            </SignedIn>
            <SignedOut>
                <Navbar />
            </SignedOut>

            <main className="relative z-10">
                <SignedIn>
                    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
                        <BillingNavigation />
                    </div>
                </SignedIn>
                <CareerCta />
            </main>

            {/* Grass Decorative Element - Note: CareerCta already has its own grass, but keeping this for background continuity if needed, or removing if it looks double */}
            {/* The previous version had a grass absolute div at the bottom, but CareerCta also has one. 
                I'll keep it simple as the user requested "only careerCta.tsx should be their" (plus nav) */}
        </div>
    );
}
