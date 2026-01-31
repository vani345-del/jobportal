interface ProgressBarProps {
    currentStep: number;
    totalSteps: number;
}

/**
 * Progress bar component for onboarding pages
 * Shows current step out of total steps with visual progress
 */
const ProgressBar = ({ currentStep, totalSteps }: ProgressBarProps) => {
    const percentage = (currentStep / totalSteps) * 100;

    return (
        <div className="mb-8">
            <p className="text-sm md:text-base font-medium text-gray-800 mb-2">
                Question {String(currentStep).padStart(2, '0')} of {totalSteps}
            </p>
            <div className="w-full md:w-64 h-2 bg-gray-200 rounded-full overflow-hidden">
                <div
                    className="h-full bg-teal-500 transition-all duration-300 rounded-full"
                    style={{ width: `${percentage}%` }}
                />
            </div>
        </div>
    );
};

export default ProgressBar;
