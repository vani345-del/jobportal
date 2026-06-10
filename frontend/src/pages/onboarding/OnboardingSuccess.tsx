import { useNavigate } from 'react-router-dom';
import { useOnboarding } from '../../context/OnboardingContext';
import { useUser } from '@clerk/clerk-react';

const OnboardingSuccess = () => {
    const navigate = useNavigate();
    const { completeOnboarding } = useOnboarding();
    const { user } = useUser();

    const handleSkip = async () => {
        await completeOnboarding();
        navigate('/dashboard');
    };

    const handleWorkOnProfile = async () => {
        await completeOnboarding();
        navigate('/profile');
    };

    const handleDashboard = async () => {
        await completeOnboarding();
        navigate('/dashboard');
    };

    return (
        <div
            className="min-h-screen flex flex-col items-center justify-center w-full px-4 py-8 sm:px-6 sm:py-10 lg:px-8 lg:py-14"
            style={{
                background: 'linear-gradient(68.02deg, #F3F1E4 18.76%, #DDFFF4 98.03%)',
            }}
        >
            <div className="mx-auto w-full max-w-3xl rounded-3xl border border-white/80 bg-white/95 p-5 shadow-xl backdrop-blur-sm sm:p-8 lg:p-10">
                <div className="text-center">
                    <h1 className="text-2xl font-bold text-gray-900 sm:text-3xl lg:text-4xl">
                        Success! Your journey starts now.
                    </h1>
                    <p className="mx-auto mt-3 max-w-2xl text-sm text-gray-600 sm:text-base">
                        Your profile is now personalized. You can update or complete any section at any time.
                    </p>
                </div>

                <div className="mt-7 rounded-2xl border border-emerald-100 bg-emerald-50 p-4 sm:p-6">
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <p className="text-sm font-medium text-emerald-900 sm:text-base">
                            Hey {user?.firstName || 'there'}! Your profile is not complete yet. Let&apos;s finish it up.
                        </p>
                        <span className="inline-flex w-fit items-center rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-800 sm:text-sm">
                            0% Completed
                        </span>
                    </div>

                    <div className="mt-5">
                        <div className="relative h-3 w-full rounded-full bg-emerald-200/70">
                            <div className="absolute inset-y-0 left-0 w-[8%] rounded-full bg-emerald-600" />
                            <div className="absolute left-[8%] top-1/2 flex h-8 w-8 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-white shadow-md">
                                <span className="text-base" aria-hidden="true">🐼</span>
                            </div>
                        </div>
                    </div>
                </div>

                <div className="mt-8">
                    <h3 className="text-base font-bold text-gray-900 sm:text-lg">
                        Next Steps to Finish Your Profile
                    </h3>
                    <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <button
                            onClick={handleSkip}
                            className="h-11 rounded-xl border border-gray-200 bg-white px-5 text-sm font-medium text-gray-600 transition-colors hover:bg-gray-50"
                        >
                            Skip
                        </button>
                        <button
                            onClick={handleWorkOnProfile}
                            className="flex h-11 items-center justify-center gap-2 rounded-xl border border-gray-200 bg-white px-5 text-sm font-medium text-gray-800 transition-colors hover:bg-gray-50"
                        >
                            <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path>
                                <circle cx="12" cy="7" r="4"></circle>
                            </svg>
                            Work on profile
                        </button>
                    </div>
                </div>

                <button
                    onClick={handleDashboard}
                    className="mt-8 h-12 w-full rounded-xl bg-[#2B2B2B] px-6 text-base font-semibold text-white transition-colors hover:bg-black sm:text-lg"
                >
                    Go to Dashboard
                </button>
            </div>
        </div>
    );
};

export default OnboardingSuccess;
