import React from 'react';
import type { WizardStep } from '../../../../store/slices/cover-letters/wizardSlice';

interface WizardNavigationProps {
    currentStep: WizardStep;
    canProceed: boolean;
    onBack?: () => void;
    onNext?: () => void;
    showBack?: boolean;
    showNext?: boolean;
    compact?: boolean;
    hideActions?: boolean;
}

const steps: { key: WizardStep; label: string; number: number; image: string }[] = [
    { key: 'template', label: 'Choose Template', number: 1, image: 'https://res.cloudinary.com/dinjlr7se/image/upload/v1772104513/Adobe_Express_-_file_14_1_oxu4b3.png' },
    { key: 'resume', label: 'Resume Selection', number: 2, image: 'https://res.cloudinary.com/dinjlr7se/image/upload/v1772104479/Adobe_Express_-_file_17_1_bljfev.png' },
    { key: 'job-details', label: 'Job Description', number: 3, image: 'https://res.cloudinary.com/dinjlr7se/image/upload/v1772104479/Adobe_Express_-_file_18_1_d50nxl.png' },
    { key: 'generating', label: 'Generate', number: 4, image: 'https://res.cloudinary.com/dinjlr7se/image/upload/v1772104479/Adobe_Express_-_file_18_1_d50nxl.png' },
];

export const WizardNavigation: React.FC<WizardNavigationProps> = ({
    currentStep,
    canProceed,
    onBack,
    onNext,
    showBack = true,
    showNext = true,
    compact = false,
    hideActions = false,
}) => {
    const currentStepNumber =
        steps.find((s) => s.key === currentStep)?.number || 1;

    return (
        <div className="wizard-navigation">
            {/* Step Indicators */}
            <div className={`${compact ? 'mb-4 sm:mb-5 px-1 sm:px-2' : 'mb-8 px-2'} flex items-center justify-center overflow-x-auto`}>
                <div className="flex items-center">
                    {steps.slice(0, 3).map((step, index) => (
                        <React.Fragment key={step.key}>
                            {/* Step Circle */}
                            <div className="flex flex-col items-center">
                                <div
                                    className={`flex items-center justify-center rounded-full overflow-hidden transition-colors ${compact ? 'h-8 w-8 sm:h-10 sm:w-10 md:h-12 md:w-12' : 'h-10 w-10 sm:h-14 sm:w-14 md:h-16 md:w-16'} ${step.number === currentStepNumber
                                            ? 'bg-[#10B981] shadow-lg'
                                            : 'bg-gray-200'
                                        }`}
                                >
                                    <img
                                        src={step.image}
                                        alt={step.label}
                                        className={`object-contain ${compact ? 'h-5 w-5 sm:h-6 sm:w-6 md:h-7 md:w-7' : 'h-6 w-6 sm:h-8 sm:w-8 md:h-10 md:w-10'} ${step.number === currentStepNumber ? '' : 'opacity-50'
                                            }`}
                                    />
                                </div>
                                <span
                                    className={`${compact ? 'mt-0.5 sm:mt-1 text-[9px] sm:text-[11px] md:text-xs' : 'mt-1 text-[10px] sm:text-xs md:text-sm'} font-medium whitespace-nowrap ${step.number === currentStepNumber
                                            ? 'text-[#10B981] font-semibold'
                                            : 'text-gray-400'
                                        }`}
                                >
                                    {step.label}
                                </span>
                            </div>

                            {/* Connector Line */}
                            {index < 2 && (
                                <div
                                    className={`h-0.5 shrink-0 transition-colors ${compact ? 'w-5 sm:w-10 md:w-14 mb-4 sm:mb-5' : 'w-8 sm:w-16 md:w-24 mb-5'} ${step.number < currentStepNumber
                                            ? 'bg-[#10B981]'
                                            : 'bg-gray-300'
                                        }`}
                                />
                            )}
                        </React.Fragment>
                    ))}
                </div>
            </div>

            {!hideActions && (
                <div className="flex items-center justify-between">
                    {showBack && onBack ? (
                        <button
                            onClick={onBack}
                            className="flex items-center gap-2 rounded-md border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
                        >
                            <svg
                                className="h-4 w-4"
                                fill="none"
                                stroke="currentColor"
                                viewBox="0 0 24 24"
                            >
                                <path
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    strokeWidth={2}
                                    d="M15 19l-7-7 7-7"
                                />
                            </svg>
                            Back
                        </button>
                    ) : (
                        <div />
                    )}

                    {showNext && onNext && (
                        <button
                            onClick={onNext}
                            disabled={!canProceed}
                            className={`flex items-center gap-2 rounded-md px-6 py-2 text-sm font-medium ${canProceed
                                ? 'bg-blue-600 text-white hover:bg-blue-700'
                                : 'cursor-not-allowed bg-gray-300 text-gray-500'
                                }`}
                        >
                            Next
                            <svg
                                className="h-4 w-4"
                                fill="none"
                                stroke="currentColor"
                                viewBox="0 0 24 24"
                            >
                                <path
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    strokeWidth={2}
                                    d="M9 5l7 7-7 7"
                                />
                            </svg>
                        </button>
                    )}
                </div>
            )}
        </div>
    );
};
