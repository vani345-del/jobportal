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
                <section className="rounded-3xl bg-white border border-gray-200 shadow-sm overflow-hidden">
                    <div className="bg-[#F0FBF6] border-b border-emerald-100 px-6 py-4 sm:px-8 sm:py-5">
                        <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#0F9D58]">
                            Consultant Expertise
                        </p>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-[320px_1fr] gap-0">
                        <div className="bg-[#FAFBFC] border-b lg:border-b-0 lg:border-r border-gray-100 px-6 py-8 flex items-center justify-center">
                            <img
                                src="https://res.cloudinary.com/dinjlr7se/image/upload/v1775284249/Adobe_Express_-_file_45_1_bursjy.png"
                                alt="Verification underway"
                                className="h-40 sm:h-48 object-contain"
                            />
                        </div>

                        <div className="px-6 py-8 sm:px-10 sm:py-10">
                            <h1 className="text-[34px] sm:text-[40px] leading-tight font-bold text-[#111827]">
                                Verification is underway
                            </h1>

                            <p className="text-[17px] text-gray-600 mt-4 leading-relaxed max-w-[680px]">
                                Your request for <span className="font-semibold text-gray-800">{serviceName}</span> has been submitted successfully.
                                Verification will take some time while admin reviews your enrollment.
                            </p>

                            <div className="mt-7 flex flex-col sm:flex-row items-start sm:items-center gap-3">
                                <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-emerald-300 bg-emerald-50 text-emerald-700 text-sm font-semibold">
                                    <span className="w-2 h-2 rounded-full bg-emerald-500" />
                                    Estimated Time: 24 - 48 hrs
                                </div>

                                <button
                                    onClick={() => navigate('/consultant/profile/expertise', { replace: true })}
                                    className="px-5 py-2.5 rounded-lg bg-[#0F9D58] text-white text-sm font-semibold hover:bg-[#0d8b4e] transition-colors"
                                >
                                    Go to Services
                                </button>
                            </div>
                        </div>
                    </div>
                </section>
            </main>
        </div>
    );
}
