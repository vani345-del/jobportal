import { useLocation, useNavigate } from 'react-router-dom';
import DashboardNavbar from '../../../components/layout/DashboardNavbar';

export default function ConsultantServiceRequestPending() {
    const navigate = useNavigate();
    const location = useLocation();

    const serviceName =
        (location.state as { serviceName?: string } | null)?.serviceName ||
        'your selected service';

    return (
        <div className="min-h-screen bg-[#F3F1E4]">
            <DashboardNavbar />

            <main className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-10">
                <div className="max-w-[760px] mx-auto bg-white rounded-[22px] border border-gray-200 shadow-[0_8px_30px_rgba(15,23,42,0.08)] overflow-hidden">
                    <div className="px-6 py-8 sm:px-10 sm:py-10 text-center">
                        <img
                            src="https://res.cloudinary.com/dinjlr7se/image/upload/v1775284249/Adobe_Express_-_file_45_1_bursjy.png"
                            alt="Verification underway"
                            className="h-40 sm:h-48 mx-auto object-contain"
                        />

                        <h1 className="text-[34px] sm:text-[38px] leading-tight font-bold text-[#111827] mt-3">
                            Verification is underway
                        </h1>

                        <p className="text-[17px] text-gray-600 mt-3 leading-relaxed max-w-[620px] mx-auto">
                            Your request for <span className="font-semibold text-gray-800">{serviceName}</span> has been submitted successfully.
                            Verification will take some time while admin reviews your enrollment.
                        </p>
                    </div>

                    <div className="border-t border-gray-200 px-6 py-4 bg-[#F9FAFB] flex flex-col sm:flex-row items-center justify-between gap-3">
                        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-emerald-300 bg-emerald-50 text-emerald-700 text-sm font-semibold">
                            <span className="w-2 h-2 rounded-full bg-emerald-500" />
                            Estimated Time: 24 - 48 hrs
                        </div>

                        <button
                            onClick={() => navigate('/consultant/profile/expertise', { replace: true })}
                            className="px-4 py-2 rounded-lg bg-[#0F9D58] text-white text-sm font-semibold hover:bg-[#0d8b4e] transition-colors"
                        >
                            Go to Services
                        </button>
                    </div>
                </div>
            </main>
        </div>
    );
}
