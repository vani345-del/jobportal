import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useOnboarding } from '../../context/OnboardingContext';
import ProgressBar from '../../components/onboarding/ProgressBar';
import OnboardingHeader from '../../components/onboarding/OnboardingHeader';
import logo from '../../assets/blacklogo1.png';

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
            className="min-h-screen w-screen flex flex-col items-center justify-center p-4 sm:p-6 md:p-8 lg:p-10 2xl:p-12"
            style={{ background: 'linear-gradient(68.02deg, #F3F1E4 18.76%, #DDFFF4 98.03%)' }}
        >
            <div className="w-full max-w-4xl 2xl:max-w-5xl flex flex-col gap-6 sm:gap-8 md:gap-10">

                {/* Header Section */}
                <div className="flex-shrink-0 flex flex-col gap-4">
                    <div className="flex items-start justify-between">
                        <ProgressBar currentStep={3} totalSteps={3} />
                        <img src={logo} alt="CareerPanda" className="h-16 sm:h-20 md:h-24 lg:h-32 2xl:h-36 object-contain" />
                    </div>
                    <OnboardingHeader
                        icon="https://res.cloudinary.com/dinjlr7se/image/upload/v1769835924/buldonbording3_a6aqvc.png"
                        title="Clarity in your path brings"
                        highlight="opportunities closer!"
                        subtitle="Find your best job matches instantly."
                    />
                    <h3 className="text-sm sm:text-base md:text-lg lg:text-2xl 2xl:text-4xl font-semibold text-center text-gray-900 leading-tight mt-4">
                        Define Your Job Preferences & Career Targets 🎯
                    </h3>
                </div>

                {/* Main Content: Form Inputs */}
                <div className="w-full flex flex-col items-center gap-6 2xl:gap-10">
                    <div className="flex flex-col gap-2 w-full">
                        <label className="text-sm sm:text-base md:text-lg 2xl:text-xl font-medium text-gray-700">What roles are you Targeting?</label>
                        <div className="relative">
                            <span className="absolute left-4 2xl:left-6 top-1/2 -translate-y-1/2 text-lg sm:text-xl 2xl:text-2xl">💼</span>
                            <input
                                type="text"
                                value={roles}
                                onChange={(e) => setRoles(e.target.value)}
                                placeholder="Eg: Web Developer, AI/ML Engineer"
                                className="w-full pl-12 sm:pl-14 2xl:pl-16 pr-4 py-3 sm:py-4 bg-white/70 border-2 border-gray-200 rounded-xl focus:border-teal-500 focus:outline-none text-sm sm:text-base 2xl:text-lg placeholder:text-gray-400"
                            />
                        </div>
                    </div>

                    <div className="flex flex-col gap-2 w-full">
                        <label className="text-sm sm:text-base md:text-lg 2xl:text-xl font-medium text-gray-700">Do you have specific companies in mind?</label>
                        <div className="relative">
                            <span className="absolute left-4 2xl:left-6 top-1/2 -translate-y-1/2 text-lg sm:text-xl 2xl:text-2xl">🏢</span>
                            <input
                                type="text"
                                value={companies}
                                onChange={(e) => setCompanies(e.target.value)}
                                placeholder="Eg: Google, Facebook, Amazon"
                                className="w-full pl-12 sm:pl-14 2xl:pl-16 pr-4 py-3 sm:py-4 bg-white/70 border-2 border-gray-200 rounded-xl focus:border-teal-500 focus:outline-none text-sm sm:text-base 2xl:text-lg placeholder:text-gray-400"
                            />
                        </div>
                    </div>
                </div>

                {/* Footer */}
                <div className="flex-shrink-0 flex items-center justify-center gap-6 mt-4">
                    <button onClick={() => navigate('/onboarding/step-2')} className="px-8 sm:px-10 py-2.5 sm:py-3 border-2 border-gray-300 hover:border-gray-400 text-gray-700 font-medium rounded-lg text-sm sm:text-base">Back</button>
                    <button onClick={handleCompleteSetup} disabled={isSubmitting} className="px-10 sm:px-12 py-2.5 sm:py-3 bg-gray-900 hover:bg-gray-800 text-white font-medium rounded-lg shadow-lg text-sm sm:text-base">{isSubmitting ? 'Completing...' : 'Complete Setup'}</button>
                </div>
            </div>
        </div>
    );
};

export default OnboardingThree;
