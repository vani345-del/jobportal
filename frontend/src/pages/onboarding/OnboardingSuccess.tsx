import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useOnboarding } from '../../context/OnboardingContext';
import { useUser } from '@clerk/clerk-react';

const OnboardingSuccess = () => {
    const navigate = useNavigate();
    const { completeOnboarding, isOnboardingCompleted } = useOnboarding();
    const { user } = useUser();

    useEffect(() => {
        if (isOnboardingCompleted) {
            navigate('/dashboard', { replace: true });
        }
    }, [isOnboardingCompleted, navigate]);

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
            className="min-h-screen w-screen flex flex-col items-center justify-center p-4 sm:p-6 md:p-8"
            style={{
                background: 'linear-gradient(68.02deg, #F3F1E4 18.76%, #DDFFF4 98.03%)',
            }}
        >
            <div className="bg-white rounded-[24px] shadow-xl p-6 md:p-10 lg:p-12 2xl:p-14 [@media(min-width:2560px)]:p-20 w-full max-w-3xl 2xl:max-w-4xl [@media(min-width:2560px)]:max-w-6xl flex flex-col items-center text-center">

                {/* Success Message */}
                <h1 className="text-2xl md:text-3xl lg:text-4xl 2xl:text-5xl [@media(min-width:2560px)]:text-6xl font-bold text-gray-900 mb-3 2xl:mb-4 [@media(min-width:2560px)]:mb-6">
                    Success! Your journey starts now.
                </h1>
                <p className="text-gray-500 text-sm md:text-base lg:text-lg 2xl:text-xl [@media(min-width:2560px)]:text-2xl max-w-xl 2xl:max-w-2xl [@media(min-width:2560px)]:max-w-4xl mb-8 2xl:mb-10 [@media(min-width:2560px)]:mb-16">
                    Your profile is now personalized. You can update or complete any section at any time.
                </p>

                {/* Next Steps Section */}
                <div className="w-full max-w-2xl 2xl:max-w-3xl [@media(min-width:2560px)]:max-w-5xl text-left mb-8 2xl:mb-10 [@media(min-width:2560px)]:mb-16">
                    <h3 className="text-base md:text-lg 2xl:text-2xl [@media(min-width:2560px)]:text-3xl font-bold text-gray-900 mb-3 2xl:mb-4 [@media(min-width:2560px)]:mb-6">
                        Next Steps to Finish Your Profile
                    </h3>

                    {/* Green Banner */}
                    <div className="bg-[#0F8A5F] rounded-xl 2xl:rounded-2xl [@media(min-width:2560px)]:rounded-3xl p-5 md:p-6 2xl:p-8 [@media(min-width:2560px)]:p-10 mb-5 2xl:mb-8 [@media(min-width:2560px)]:mb-10 relative overflow-hidden">
                        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-3 2xl:gap-5 [@media(min-width:2560px)]:gap-8 mb-4 2xl:mb-6 [@media(min-width:2560px)]:mb-8 text-white">
                            <p className="text-sm md:text-base 2xl:text-xl [@media(min-width:2560px)]:text-2xl font-medium pr-8">
                                Hey {user?.firstName || 'there'}! Your profile's not complete yet ! let's finish it up.
                            </p>
                            <span className="text-xs md:text-sm 2xl:text-lg [@media(min-width:2560px)]:text-xl whitespace-nowrap opacity-90">0% Completed</span>
                        </div>

                        {/* Custom Progress Bar */}
                        <div className="relative w-full h-2.5 2xl:h-4 [@media(min-width:2560px)]:h-5 bg-white/20 rounded-full">
                            <div className="absolute top-1/2 -translate-y-1/2 left-0">
                                {/* Panda Handle */}
                                <div className="w-6 h-6 2xl:w-9 2xl:h-9 [@media(min-width:2560px)]:w-12 [@media(min-width:2560px)]:h-12 rounded-full bg-white flex items-center justify-center shadow-lg transform -translate-x-1/4">
                                    <span className="text-sm 2xl:text-xl [@media(min-width:2560px)]:text-2xl">🐼</span>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Action Buttons */}
                    <div className="flex flex-wrap gap-3 2xl:gap-4 [@media(min-width:2560px)]:gap-6">
                        <button onClick={handleSkip} className="px-6 2xl:px-8 [@media(min-width:2560px)]:px-12 py-2 2xl:py-3 [@media(min-width:2560px)]:py-4 rounded-lg 2xl:rounded-lg [@media(min-width:2560px)]:rounded-xl border border-gray-200 text-gray-500 hover:border-gray-300 hover:bg-gray-50 transition-colors text-xs md:text-sm 2xl:text-lg [@media(min-width:2560px)]:text-xl font-medium">
                            Skip
                        </button>
                        <button onClick={handleWorkOnProfile} className="px-6 2xl:px-8 [@media(min-width:2560px)]:px-12 py-2 2xl:py-3 [@media(min-width:2560px)]:py-4 rounded-lg 2xl:rounded-lg [@media(min-width:2560px)]:rounded-xl border border-gray-200 text-gray-700 hover:border-gray-300 hover:bg-gray-50 transition-colors text-xs md:text-sm 2xl:text-lg [@media(min-width:2560px)]:text-xl font-medium flex items-center gap-2 2xl:gap-3 [@media(min-width:2560px)]:gap-4">
                            <svg className="w-4 h-4 2xl:w-5 2xl:h-5 [@media(min-width:2560px)]:w-6 [@media(min-width:2560px)]:h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path>
                                <circle cx="12" cy="7" r="4"></circle>
                            </svg>
                            Work on profile
                        </button>
                    </div>
                </div>

                {/* Dashboard Button */}
                <button
                    onClick={handleDashboard}
                    className="bg-[#2B2B2B] text-white text-base md:text-lg 2xl:text-2xl [@media(min-width:2560px)]:text-3xl px-10 2xl:px-14 [@media(min-width:2560px)]:px-20 py-3 2xl:py-4 [@media(min-width:2560px)]:py-6 rounded-xl 2xl:rounded-2xl [@media(min-width:2560px)]:rounded-3xl hover:bg-black transition-all shadow-lg w-full max-w-sm 2xl:max-w-xl [@media(min-width:2560px)]:max-w-3xl font-medium"
                >
                    Go to Dashboard
                </button>

            </div>
        </div>
    );
};

export default OnboardingSuccess;
