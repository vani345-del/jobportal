import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useOnboarding } from '../../context/OnboardingContext';
import ProgressBar from '../../components/onboarding/ProgressBar';
import OnboardingHeader from '../../components/onboarding/OnboardingHeader';
import OptionCard from '../../components/onboarding/OptionCard';
import logo from '../../assets/blacklogo1.png';

const OnboardingOne = () => {
    const navigate = useNavigate();
    const { updateOnboardingData, skipOnboarding, isOnboardingCompleted, loading: contextLoading } = useOnboarding();
    const [selectedOption, setSelectedOption] = useState<string | null>(null);

    useEffect(() => {
        if (isOnboardingCompleted) {
            navigate('/dashboard', { replace: true });
        }
    }, [isOnboardingCompleted, navigate]);

    if (contextLoading) {
        return (
            <div className="min-h-screen w-screen flex flex-col items-center justify-center bg-[#F3F1E4]">
                <div className="w-16 h-16 border-4 border-[#008459] border-t-transparent rounded-full animate-spin mb-4"></div>
                <p className="text-gray-600 font-medium font-jakarta text-lg sm:text-xl">Loading your profile...</p>
            </div>
        );
    }

    const options = [
        {
            value: 'actively_applying',
            label: "Yes, I'm actively Applying",
            imageName: 'Yesimactivelyapplying_qqf2yk',
        },
        {
            value: 'exploring',
            label: 'Exploring Opportunities',
            imageName: 'exploringOppertunities_ybreyk',
        },
        {
            value: 'not_looking',
            label: 'Not Looking Right Now',
            imageName: 'NotLookingrightnow_vdacdo',
        },
        {
            value: 'skip',
            label: 'Skip this Part',
            imageName: 'skipthispart_iiqbok',
        },
    ];

    const handleNext = () => {
        if (!selectedOption) {
            alert('Please select an option to continue');
            return;
        }
        // "Skip this Part" should move forward without persisting "skip" as intent.
        updateOnboardingData('jobIntent', selectedOption === 'skip' ? null : selectedOption);
        navigate('/onboarding/step-2');
    };

    const handleSkipOnboarding = () => {
        skipOnboarding();
    };

    return (
        <div
            className="min-h-screen w-screen flex flex-col items-center justify-center p-4 sm:p-6 md:p-8 lg:p-10 2xl:p-12"
            style={{
                background: 'linear-gradient(68.02deg, #F3F1E4 18.76%, #DDFFF4 98.03%)',
            }}
        >
            {/* Main Container */}
            <div className="w-full max-w-2xl lg:max-w-3xl 2xl:max-w-4xl flex flex-col gap-4 sm:gap-6 md:gap-8 lg:gap-10 2xl:gap-12">
                {/* Header Section */}
                <div className="flex-shrink-0 flex flex-col gap-3 sm:gap-4 md:gap-5 lg:gap-6">
                    {/* Top Bar */}
                    <div className="flex items-center justify-between gap-4">
                        <ProgressBar currentStep={1} totalSteps={4} />
                        <img
                            src={logo}
                            alt="CareerPanda"
                            className="h-20 sm:h-24 md:h-28 lg:h-32 2xl:h-36 object-contain"
                        />
                    </div>

                    {/* Header Content */}
                    <OnboardingHeader
                        icon="https://res.cloudinary.com/dinjlr7se/image/upload/v1769835923/onbording1bag_gfs6gs.png"
                        title="Set your intent,"
                        highlight="unlock your potential"
                        subtitle="Define where you want to go next in your career, and we'll help you get there faster."
                    />

                    {/* Question */}
                    <h2 className="text-lg sm:text-xl md:text-2xl lg:text-3xl 2xl:text-4xl font-semibold text-center text-gray-900">
                        Are you currently open to job opportunities? 🔎
                    </h2>
                </div>

                {/* Cards Grid Section */}
                <div className="flex-shrink-0 flex items-center justify-center w-full">
                    <div className="w-fit">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4 md:gap-6 lg:gap-8 2xl:gap-10 auto-rows-max justify-center">
                            {options.map((option) => (
                                <OptionCard
                                    key={option.value}
                                    value={option.value}
                                    imageName={option.imageName}
                                    label={option.label}
                                    selected={selectedOption}
                                    onChange={setSelectedOption}
                                />
                            ))}
                        </div>
                    </div>
                </div>

                {/* Footer Section */}
                <div className="flex-shrink-0 flex items-center justify-center gap-4 sm:gap-6 md:gap-8 lg:gap-10">
                    <button
                        onClick={handleSkipOnboarding}
                        className="text-xs sm:text-sm md:text-base lg:text-lg 2xl:text-xl text-gray-600 hover:text-gray-800 underline transition-colors"
                    >
                        Skip Onboarding ⏭️
                    </button>

                    <button
                        onClick={handleNext}
                        className="px-6 sm:px-8 md:px-10 lg:px-12 2xl:px-16 py-2 sm:py-2.5 md:py-3 lg:py-3.5 2xl:py-4 bg-gray-900 hover:bg-gray-800 text-white font-medium rounded-lg shadow-lg text-sm sm:text-base md:text-lg lg:text-xl 2xl:text-2xl transition-colors"
                    >
                        Next
                    </button>
                </div>
            </div>
        </div>
    );
};

export default OnboardingOne;