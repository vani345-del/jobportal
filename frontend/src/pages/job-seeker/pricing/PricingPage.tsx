import { SignedIn, SignedOut } from '@clerk/clerk-react';
import DashboardNavbar from '../../../components/layout/DashboardNavbar';
import Navbar from '../../../components/layout/Navbar';
import CareerCta from '../../../components/homepage/CareerCta';

export default function PricingPage() {
    return (
        <div className="h-dvh bg-linear-to-b from-[#CFF5FF] to-[#D1F6FF] font-[Inter,sans-serif] relative overflow-hidden flex flex-col">
            {/* Navigation */}
            <SignedIn>
                <DashboardNavbar />
            </SignedIn>
            <SignedOut>
                <Navbar />
            </SignedOut>

            <main className="relative z-10 flex-1 min-h-0 overflow-hidden">
                <CareerCta compact />
            </main>
        </div>
    );
}
