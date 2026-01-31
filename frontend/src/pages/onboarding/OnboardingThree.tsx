import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useOnboarding } from '../../context/OnboardingContext';
import ProgressBar from '../../components/onboarding/ProgressBar';
import OnboardingHeader from '../../components/onboarding/OnboardingHeader';

const OnboardingThree = () => {
    const navigate = useNavigate();
    const { updateOnboardingData } = useOnboarding();
    const [roles, setRoles] = useState('');
    const [companies, setCompanies] = useState('');
    const [isSubmitting, setIsSubmitting] = useState(false);

    const handleCompleteSetup = async () => {
        if (!roles.trim()) { alert('Please enter target role'); return; }
        setIsSubmitting(true);
        updateOnboardingData('preferences', { roles: roles.trim(), companies: companies.trim() });
        // NOTE: We do NOT complete onboarding here anymore, we move to the success page.
        // await completeOnboarding(); 
        navigate('/onboarding/success');
        setIsSubmitting(false);
    };

    return (
        <div
            className="h-screen w-screen overflow-hidden flex flex-col items-center justify-center p-[2vh] md:p-[3vh]"
            style={{ background: 'linear-gradient(68.02deg, #F3F1E4 18.76%, #DDFFF4 98.03%)' }}
        >
            <div className="w-full h-full max-w-4xl 2xl:max-w-5xl flex flex-col justify-between 2xl:justify-center 2xl:gap-16">

                {/* Header Section */}
                <div className="flex-shrink-0 flex flex-col gap-[1vh] mb-[1vh] 2xl:gap-6">
                    <div className="flex items-start justify-between">
                        <ProgressBar currentStep={3} totalSteps={3} />
                        <img src="/src/assets/blacklogo1.png" alt="CareerPanda" className="h-16 sm:h-20 md:h-24 lg:h-32 2xl:h-36 object-contain" />
                    </div>
                    <OnboardingHeader
                        icon="https://res.cloudinary.com/dinjlr7se/image/upload/v1769835924/buldonbording3_a6aqvc.png"
                        title="Clarity in your path brings"
                        highlight="opportunities closer!"
                        subtitle="Find your best job matches instantly."
                    />
                    <h3 className="text-xs sm:text-sm md:text-base lg:text-2xl 2xl:text-4xl font-semibold text-center text-gray-900 leading-tight mt-[1vh] 2xl:mt-6">
                        Define Your Job Preferences & Career Targets 🎯
                    </h3>
                </div>

                {/* Main Content: Form Inputs (Flexible) */}
                <div className="flex-1 2xl:flex-none min-h-0 w-full mb-[2vh] flex flex-col items-center justify-center gap-[3vh] 2xl:gap-12">
                    <div className="flex flex-col gap-[1vh] 2xl:gap-3 w-full">
                        <label className="text-xs sm:text-sm md:text-base lg:text-lg 2xl:text-xl font-medium text-gray-700">What roles are you Targeting?</label>
                        <div className="relative">
                            <span className="absolute left-4 2xl:left-8 top-1/2 -translate-y-1/2 text-base sm:text-lg md:text-xl 2xl:text-2xl">💼</span>
                            <input
                                type="text"
                                value={roles}
                                onChange={(e) => setRoles(e.target.value)}
                                placeholder="Eg: Web Developer, AI/ML Engineer"
                                className="w-full pl-10 sm:pl-12 md:pl-14 2xl:pl-20 pr-4 py-3 sm:py-3.5 2xl:py-5 bg-white/70 border-2 border-gray-200 rounded-xl 2xl:rounded-2xl focus:border-teal-500 focus:outline-none text-xs sm:text-sm md:text-base 2xl:text-xl placeholder:text-gray-400"
                            />
                        </div>
                    </div>

                    <div className="flex flex-col gap-[1vh] 2xl:gap-3 w-full">
                        <label className="text-xs sm:text-sm md:text-base lg:text-lg 2xl:text-xl font-medium text-gray-700">Do you have specific companies in mind?</label>
                        <div className="relative">
                            <span className="absolute left-4 2xl:left-8 top-1/2 -translate-y-1/2 text-base sm:text-lg md:text-xl 2xl:text-2xl">🏢</span>
                            <input
                                type="text"
                                value={companies}
                                onChange={(e) => setCompanies(e.target.value)}
                                placeholder="Eg: Google, Facebook, Amazon"
                                className="w-full pl-10 sm:pl-12 md:pl-14 2xl:pl-20 pr-4 py-3 sm:py-3.5 2xl:py-5 bg-white/70 border-2 border-gray-200 rounded-xl 2xl:rounded-2xl focus:border-teal-500 focus:outline-none text-xs sm:text-sm md:text-base 2xl:text-xl placeholder:text-gray-400"
                            />
                        </div>
                    </div>
                </div>

                {/* Footer */}
                <div className="flex-shrink-0 flex items-center justify-center gap-6 2xl:gap-8 pb-2 2xl:pb-0">
                    <button onClick={() => navigate('/onboarding/step-2')} className="px-[6vw] sm:px-8 2xl:px-12 py-2.5 2xl:py-4 border-2 border-gray-300 hover:border-gray-400 text-gray-700 font-medium rounded-lg 2xl:rounded-xl text-xs sm:text-sm 2xl:text-xl">Back</button>
                    <button onClick={handleCompleteSetup} disabled={isSubmitting} className="px-[8vw] sm:px-10 2xl:px-16 py-2.5 2xl:py-4 bg-gray-900 hover:bg-gray-800 text-white font-medium rounded-lg 2xl:rounded-xl shadow-lg text-xs sm:text-sm 2xl:text-xl">{isSubmitting ? 'Completing...' : 'Complete Setup'}</button>
                </div>
            </div>
        </div>
    );
};

export default OnboardingThree;
