import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSelector } from 'react-redux';
import type { RootState } from '../store';

export default function PendingVerification() {
    const navigate = useNavigate();
    const applicationStatus = useSelector(
        (state: RootState) => (state.user.profile as any)?.applicationStatus as string | null | undefined,
    );

    useEffect(() => {
        // Only redirect if explicitly APPROVED — never redirect on null/undefined (pre-load state)
        if (applicationStatus === 'APPROVED') {
            navigate('/dashboard', { replace: true });
        }
    }, [applicationStatus, navigate]);

    const isRejected = applicationStatus === 'REJECTED';

    return (
        <div
            className="flex min-h-screen items-center justify-center p-6 font-sans"
            style={{ background: 'linear-gradient(68.02deg, #F3F1E4 18.76%, #DDFFF4 98.03%)' }}
        >
            <div className="w-full max-w-[480px] bg-white rounded-[32px] p-10 text-center shadow-[0_10px_40px_rgba(0,0,0,0.06)]">
                <img
                    src="https://res.cloudinary.com/dinjlr7se/image/upload/v1775284249/Adobe_Express_-_file_45_1_bursjy.png"
                    alt={isRejected ? 'Application Rejected' : 'Application Pending'}
                    className="h-48 mx-auto mb-6 object-contain"
                />

                {isRejected ? (
                    <>
                        <h2 className="text-2xl font-bold text-gray-900 mb-3 font-jakarta">
                            Application Not Approved
                        </h2>
                        <p className="text-gray-500 text-sm leading-relaxed mb-2 font-jakarta">
                            Unfortunately, your consultant application was not approved at this time.
                        </p>
                        <p className="text-gray-400 text-xs mb-8 font-jakarta">
                            If you have questions, please contact our support team.
                        </p>
                        <button
                            onClick={() => navigate('/dashboard')}
                            className="w-full py-3.5 rounded-xl text-white font-semibold text-sm transition-all hover:opacity-90 font-jakarta mb-3"
                            style={{ backgroundColor: '#008459' }}
                        >
                            Go to Dashboard
                        </button>
                    </>
                ) : (
                    <>
                        <h2 className="text-2xl font-bold text-gray-900 mb-3 font-jakarta">
                            Application Under Review 🐼
                        </h2>
                        <p className="text-gray-500 text-sm leading-relaxed mb-2 font-jakarta">
                            Your consultant application is being reviewed by our team. This usually takes 1–3 business days.
                        </p>
                        <p className="text-gray-400 text-xs mb-8 font-jakarta">
                            You'll receive an email once a decision has been made.
                        </p>
                        <button
                            onClick={() => navigate('/dashboard')}
                            className="w-full py-3.5 rounded-xl text-white font-semibold text-sm transition-all hover:opacity-90 font-jakarta"
                            style={{ backgroundColor: '#008459' }}
                        >
                            Go to Job Seeker Dashboard
                        </button>
                    </>
                )}
            </div>
        </div>
    );
}
