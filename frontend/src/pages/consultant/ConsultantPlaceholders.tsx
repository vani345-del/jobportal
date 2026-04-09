import DashboardNavbar from '../../components/layout/DashboardNavbar';

interface PlaceholderProps {
    title: string;
    description: string;
}

function ConsultantPlaceholder({ title, description }: PlaceholderProps) {
    return (
        <div className="min-h-screen" style={{ background: '#F3F1E4' }}>
            <DashboardNavbar />
            <div className="max-w-[1340px] mx-auto px-4 sm:px-6 lg:px-8 py-8">
                <div className="bg-white rounded-2xl p-12 text-center shadow-sm border border-gray-100">
                    <div className="w-16 h-16 bg-emerald-50 rounded-2xl flex items-center justify-center mx-auto mb-4">
                        <svg className="w-8 h-8 text-[#008459]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
                        </svg>
                    </div>
                    <h2 className="text-[22px] font-bold text-gray-900 font-jakarta mb-2">{title}</h2>
                    <p className="text-[14px] text-gray-500 font-jakarta">{description}</p>
                </div>
            </div>
        </div>
    );
}

export function ConsultantExpertise() {
    return <ConsultantPlaceholder title="My Services & Expertise" description="Define and manage your consultation services, pricing, and availability." />;
}

export function ConsultantEarnings() {
    return <ConsultantPlaceholder title="Earnings & Payouts" description="Track your consultation earnings, platform commissions, and payout history." />;
}

export function ConsultantSettings() {
    return <ConsultantPlaceholder title="Consultant Settings" description="Update your profile, notification preferences, and availability settings." />;
}

export function ConsultantCalendar() {
    return <ConsultantPlaceholder title="My Calendar" description="View upcoming consultations and manage your schedule." />;
}

export function ConsultantScheduled() {
    return <ConsultantPlaceholder title="Scheduled Sessions" description="View detailed information about your upcoming and past consultation sessions." />;
}

export function ConsultantFeedback() {
    return <ConsultantPlaceholder title="Client Feedback" description="View ratings and reviews from your consultation clients." />;
}
