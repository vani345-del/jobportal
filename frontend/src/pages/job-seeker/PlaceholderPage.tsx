import DashboardNavbar from '../../components/layout/DashboardNavbar';
import { useLocation } from 'react-router-dom';

export default function PlaceholderPage() {
    const location = useLocation();
    // Simple logic to get a readable title from the path
    const path = location.pathname.substring(1); // remove leading slash
    const pageName = path.split('/').pop()?.replace(/-/g, ' ') || 'Page';
    const title = pageName.charAt(0).toUpperCase() + pageName.slice(1);

    return (
        <div className="min-h-screen bg-[#fcfbf7]">
            <DashboardNavbar />
            <div className="max-w-7xl mx-auto px-4 py-20 text-center">
                <div className="bg-white rounded-2xl p-10 shadow-sm border border-gray-100 inline-block">
                    <h1 className="text-3xl font-bold text-gray-900 mb-4">{title}</h1>
                    <p className="text-gray-500">This feature is coming soon!</p>
                    <button
                        onClick={() => window.history.back()}
                        className="mt-6 px-6 py-2 bg-[#059669] text-white rounded-full font-medium hover:bg-[#047857] transition-colors"
                    >
                        Go Back
                    </button>
                </div>
            </div>
        </div>
    );
}
