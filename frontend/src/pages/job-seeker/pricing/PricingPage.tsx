import { SignedIn, SignedOut } from '@clerk/clerk-react';
import DashboardNavbar from '../../../components/layout/DashboardNavbar';
import Navbar from '../../../components/layout/Navbar';
import CareerCta from '../../../components/homepage/CareerCta';

export default function PricingPage() {
    return (
        <div className="min-h-screen bg-[#F5FBFF] font-[Inter,sans-serif] relative">
            {/* Navigation */}
            <SignedIn>
                <DashboardNavbar />
            </SignedIn>
            <SignedOut>
                <Navbar />
            </SignedOut>

            <main className="relative z-10">
                <CareerCta />
            </main>
        </div>
    );
}
