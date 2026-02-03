interface ProgressBarProps {
    currentStep: number;
    totalSteps: number;
}

/**
 * Progress bar component for onboarding pages
 * Shows current step out of total steps with visual progress
 */
const ProgressBar = ({ currentStep, totalSteps }: ProgressBarProps) => {


    return (
        <div className="mb-8">
            <p className="text-sm md:text-base font-medium text-gray-800 mb-2">
                Question {String(currentStep).padStart(2, '0')} of {totalSteps}
            </p>
            <div className="w-full md:w-64 flex gap-2">
                {Array.from({ length: totalSteps }).map((_, index) => (
                    <div
                        key={index}
                        className={`h-2 rounded-full flex-1 transition-all duration-300 ${index < currentStep ? 'bg-teal-500' : 'bg-gray-200'
                            }`}
                    />
                ))}
            </div>
        </div>
    );
};

export default ProgressBar;
