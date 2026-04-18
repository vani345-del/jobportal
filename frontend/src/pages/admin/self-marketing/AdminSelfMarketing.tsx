import DashboardNavbar from '../../../components/layout/DashboardNavbar';
import SelfMarketingQueueTab from '../approvals/self-marketing/SelfMarketingQueueTab';

export default function AdminSelfMarketing() {
    return (
        <div className="min-h-screen" style={{ background: '#F3F1E4' }}>
            <DashboardNavbar />
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
                <SelfMarketingQueueTab />
            </div>
        </div>
    );
}
