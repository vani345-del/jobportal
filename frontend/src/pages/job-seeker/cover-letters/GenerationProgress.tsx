import React, { useEffect, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@clerk/clerk-react';
import UpgradeModal from '../../../components/modals/UpgradeModal';
import {
    generateCoverLetter,
    selectGenerateStatus,
    selectGenerateError,
    clearGenerateError,
    type GenerateCoverLetterDto,
} from '../../../store/slices/cover-letters/coverLettersSlice';
import {
    selectWizardState,
    resetWizard,
} from '../../../store/slices/cover-letters/wizardSlice';
import type { AppDispatch } from '../../../store';
import { GeneratingAnimation } from './components/GeneratingAnimation';
import { coverLettersApi } from './api/coverLettersApi';
import { shouldRouteToSuccessAfterGeneration } from './flowRouting';

const GENERATION_STEPS = [
    {
        icon: '🔍',
        text: 'Gathering insights from the job description...',
        duration: 4000,
    },
    {
        icon: '👔',
        text: 'Understanding what the employer truly values...',
        duration: 5000,
    },
    {
        icon: '🎯',
        text: 'Fine-tuning the message to make a strong impression...',
        duration: 6000,
    },
    {
        icon: '📝',
        text: 'Your tailored cover letter will be ready shortly!',
        duration: 5000,
    },
];

export const GenerationProgress: React.FC = () => {
    const dispatch = useDispatch<AppDispatch>();
    const navigate = useNavigate();
    const { getToken } = useAuth();

    const wizardState = useSelector(selectWizardState);
    const generateStatus = useSelector(selectGenerateStatus);
    const generateError = useSelector(selectGenerateError);

    const [currentStepIndex, setCurrentStepIndex] = useState(0);
    const [completedSteps, setCompletedSteps] = useState<number[]>([]);
    const [progress, setProgress] = useState(0);
    const [generatedCoverLetterId, setGeneratedCoverLetterId] = useState<number | null>(null);
    const [showUpgradeModal, setShowUpgradeModal] = useState(false);
    const [usageStats, setUsageStats] = useState<any>(null);
    const hasTriggeredGenerationRef = useRef(false);
    // Prevents the routing effect from firing a second time after resetWizard() sets
    // entryPointSource to null, which would otherwise re-evaluate isJobCardFlow as false
    // and navigate to the editor instead of the success page.
    const hasNavigatedRef = useRef(false);

    // Avoid flashing a stale failed state from a previous attempt when entering this screen.
    useEffect(() => {
        dispatch(clearGenerateError());
    }, [dispatch]);

    // Progress through steps
    useEffect(() => {
        if (generateStatus === 'generating') {
            const totalDuration = GENERATION_STEPS.reduce((sum, step) => sum + step.duration, 0);
            let elapsed = 0;

            const interval = setInterval(() => {
                elapsed += 100;
                const newProgress = Math.min((elapsed / totalDuration) * 90, 90); // Cap at 90% until backend succeeds
                setProgress(newProgress);

                // Update current step and mark completed
                let cumulativeDuration = 0;
                for (let i = 0; i < GENERATION_STEPS.length; i++) {
                    cumulativeDuration += GENERATION_STEPS[i].duration;
                    if (elapsed >= cumulativeDuration && !completedSteps.includes(i)) {
                        setCompletedSteps((prev) => [...prev, i]);
                        if (i < GENERATION_STEPS.length - 1) {
                            setCurrentStepIndex(i + 1);
                        }
                    }
                }

                if (elapsed >= totalDuration) {
                    clearInterval(interval);
                }
            }, 100);

            return () => clearInterval(interval);
        }
    }, [generateStatus]);

    // Trigger generation on mount
    useEffect(() => {
        const triggerGeneration = async () => {
            const { selectedTemplateId, selectedResumeId, jobDetails } = wizardState;

            // Validate wizard state
            if (!selectedTemplateId || !selectedResumeId || !jobDetails) {
                navigate('/cover-letters/templates');
                return;
            }

            try {
                const token = await getToken();
                if (!token) {
                    navigate('/login');
                    return;
                }

                if (wizardState.contextTrackedJobId) {
                    const existingResponse = await coverLettersApi.fetchExistingByJob(
                        wizardState.contextTrackedJobId,
                        token,
                    );
                    const existing = existingResponse?.data?.data;
                    if (existing?.exists && existing.cover_letter?.id) {
                        dispatch(resetWizard());
                        navigate(`/cover-letters/success/${existing.cover_letter.id}`, {
                            state: { fromExistingCoverLetterByJob: true },
                        });
                        return;
                    }
                }

                const dto: GenerateCoverLetterDto = {
                    template_id: selectedTemplateId,
                    resume_id: selectedResumeId,
                    job_title: jobDetails.job_title,
                    company_name: jobDetails.company_name,
                    job_description: jobDetails.job_description,
                    job_id: wizardState.contextTrackedJobId || undefined,
                };

                const result = await dispatch(generateCoverLetter({ dto, token })).unwrap();
                setGeneratedCoverLetterId(result.id);
            } catch (error: any) {
                // Check if it's a subscription limit error
                if (error?.includes?.('limit') || error?.includes?.('upgrade')) {
                    // Fetch usage stats for upgrade modal
                    try {
                        const response = await coverLettersApi.canCreateCoverLetter(token);
                        if (!response.data.allowed && response.data.usageStats) {
                            setUsageStats(response.data.usageStats);
                            setShowUpgradeModal(true);
                        }
                    } catch (statsError) {
                        console.error('Failed to fetch usage stats:', statsError);
                    }
                }
                // Error is handled by Redux state
                console.error('Generation failed:', error);
            }
        };

        if (generateStatus === 'idle' && !hasTriggeredGenerationRef.current) {
            hasTriggeredGenerationRef.current = true;
            triggerGeneration();
        }
    }, [dispatch, generateStatus, getToken, navigate, wizardState]);

    // Navigate based on flow type after completion
    useEffect(() => {
        if (generateStatus === 'succeeded' && generatedCoverLetterId && !hasNavigatedRef.current) {
            // Lock immediately so that when resetWizard() below sets entryPointSource → null
            // and triggers a re-render, this effect does NOT re-run the routing logic.
            hasNavigatedRef.current = true;

            setCompletedSteps([0, 1, 2, 3]);
            setProgress(100);
            setCurrentStepIndex(3);

            const isJobCardFlow = shouldRouteToSuccessAfterGeneration(wizardState.entryPointSource);

            setTimeout(() => {
                dispatch(resetWizard());
                if (isJobCardFlow) {
                    // Job card flow → download/success page
                    navigate(`/cover-letters/success/${generatedCoverLetterId}`);
                } else {
                    // Manual flow → editor
                    navigate(`/cover-letters/editor/${generatedCoverLetterId}`);
                }
            }, 800);
        }
    }, [generateStatus, generatedCoverLetterId, dispatch, navigate, wizardState.entryPointSource]);

    const handleRetry = async () => {
        dispatch(clearGenerateError());
        setCurrentStepIndex(0);
        setCompletedSteps([]);
        setProgress(0);

        const { selectedTemplateId, selectedResumeId, jobDetails } = wizardState;

        if (!selectedTemplateId || !selectedResumeId || !jobDetails) {
            navigate('/cover-letters/templates');
            return;
        }

        try {
            const token = await getToken();
            if (!token) {
                navigate('/login');
                return;
            }

            const dto: GenerateCoverLetterDto = {
                template_id: selectedTemplateId,
                resume_id: selectedResumeId,
                job_title: jobDetails.job_title,
                company_name: jobDetails.company_name,
                job_description: jobDetails.job_description,
                job_id: wizardState.contextTrackedJobId || undefined,
            };

            const result = await dispatch(generateCoverLetter({ dto, token })).unwrap();
            setGeneratedCoverLetterId(result.id);
        } catch (error) {
            console.error('Retry failed:', error);
        }
    };

    const handleBackToJobDetails = () => {
        dispatch(clearGenerateError());
        navigate('/cover-letters/job-details');
    };

    // Determine error message type
    const getErrorMessage = (): string => {
        if (!generateError) return '';

        const errorLower = generateError.toLowerCase();

        if (errorLower.includes('limit') || errorLower.includes('upgrade')) {
            return 'You have reached your cover letter limit for this month. Please upgrade your plan to continue.';
        }

        if (errorLower.includes('rate limit') || errorLower.includes('too many requests')) {
            return 'You have reached the generation limit (10 per hour). Please try again later.';
        }

        if (
            errorLower.includes('timeout') ||
            errorLower.includes('taking longer than expected')
        ) {
            return 'Generation is taking longer than expected. Please try again.';
        }

        return generateError;
    };

    const isSubscriptionError = (): boolean => {
        if (!generateError) return false;
        const errorLower = generateError.toLowerCase();
        return errorLower.includes('limit') && errorLower.includes('upgrade');
    };

    return (
        <div className="generation-progress flex min-h-screen items-center justify-center bg-[#F3F1E4] px-4 py-4 sm:py-8">
            <div className="w-full max-w-xl">
                {generateStatus === 'idle' || generateStatus === 'generating' || generateStatus === 'succeeded' ? (
                    <>
                        {/* Animated Illustration */}
                        <div className="mb-3 sm:mb-5">
                            <GeneratingAnimation />
                        </div>

                        {/* Heading */}
                        <h1 className="mb-1 text-center text-xl sm:text-2xl font-bold text-gray-900">
                            {generateStatus === 'idle' ? (
                                <><span className="text-[#10B981]">Preparing...</span> setting up your cover letter generation</>
                            ) : (
                                <><span className="text-[#10B981]">Just a moment!</span> Your personalized cover letter is coming together...</>
                            )}
                        </h1>

                        {/* Subheading */}
                        <p className="mb-4 text-center text-sm text-gray-600">
                            {generateStatus === 'idle'
                                ? 'Loading your selected template and job details.'
                                : 'Watch AI rewrite and tailor your resume to stand out from the crowd! ✨'}
                        </p>

                        {/* Progress Bar */}
                        <div className="mb-2 overflow-hidden rounded-full bg-gray-200">
                            <div
                                className="h-3 rounded-full bg-linear-to-r from-[#10B981] to-panda-green transition-all duration-300 ease-out"
                                style={{ width: `${progress}%` }}
                            />
                        </div>

                        {/* Progress Text */}
                        <p className="mb-4 text-center text-sm text-gray-600">
                            {Math.round(progress)}% done and counting! 🔥
                        </p>

                        {/* Generation Steps */}
                        <div className="space-y-2 sm:space-y-3">
                            {GENERATION_STEPS.map((step, index) => {
                                const isCompleted = completedSteps.includes(index);
                                const isCurrent = currentStepIndex === index && !isCompleted;

                                return (
                                    <div
                                        key={index}
                                        className={`flex items-center gap-3 rounded-xl p-3 transition-all duration-500 ${isCompleted
                                            ? 'bg-[#D1F4E0] border-2 border-[#10B981]'
                                            : isCurrent
                                                ? 'bg-white border-2 border-[#10B981] shadow-md'
                                                : 'bg-white border-2 border-gray-200'
                                            }`}
                                    >
                                        {/* Icon */}
                                        <div className="shrink-0 text-lg sm:text-xl">
                                            {step.icon}
                                        </div>

                                        {/* Text */}
                                        <p
                                            className={`flex-1 text-sm font-medium ${isCompleted || isCurrent
                                                ? 'text-[#10B981]'
                                                : 'text-gray-400'
                                                }`}
                                        >
                                            {step.text}
                                        </p>

                                        {/* Checkmark */}
                                        {isCompleted && (
                                            <div className="shrink-0">
                                                <svg
                                                    className="h-6 w-6 text-[#10B981]"
                                                    fill="currentColor"
                                                    viewBox="0 0 20 20"
                                                >
                                                    <path
                                                        fillRule="evenodd"
                                                        d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
                                                        clipRule="evenodd"
                                                    />
                                                </svg>
                                            </div>
                                        )}
                                    </div>
                                );
                            })}
                        </div>

                        {/* Footer Text */}
                        <p className="mt-4 text-center text-xs text-gray-500">
                            AI-driven optimization scans hundreds of factors to shape your resume into a standout document
                        </p>
                    </>
                ) : generateStatus === 'failed' ? (
                    <>
                        {/* Error Icon */}
                        <div className="mb-6 flex justify-center">
                            <div className="flex h-20 w-20 items-center justify-center rounded-full bg-red-100">
                                <svg
                                    className="h-10 w-10 text-red-600"
                                    fill="none"
                                    stroke="currentColor"
                                    viewBox="0 0 24 24"
                                >
                                    <path
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                        strokeWidth={2}
                                        d="M6 18L18 6M6 6l12 12"
                                    />
                                </svg>
                            </div>
                        </div>

                        {/* Error Message */}
                        <h2 className="mb-4 text-center text-3xl font-bold text-gray-900">
                            Generation Failed
                        </h2>
                        <p className="mb-8 text-center text-gray-600">{getErrorMessage()}</p>

                        {/* Action Buttons */}
                        <div className="mx-auto max-w-md space-y-3">
                            {isSubscriptionError() ? (
                                <>
                                    <button
                                        onClick={() => setShowUpgradeModal(true)}
                                        className="w-full rounded-lg bg-[#10B981] px-6 py-3 text-sm font-semibold text-white hover:bg-panda-green shadow-md hover:shadow-lg transition-all"
                                    >
                                        Upgrade Plan
                                    </button>
                                    <button
                                        onClick={() => navigate('/dashboard')}
                                        className="w-full rounded-lg border-2 border-gray-300 bg-white px-6 py-3 text-sm font-semibold text-gray-700 hover:bg-gray-50 transition-all"
                                    >
                                        Back to Dashboard
                                    </button>
                                </>
                            ) : (
                                <>
                                    <button
                                        onClick={handleRetry}
                                        className="w-full rounded-lg bg-[#10B981] px-6 py-3 text-sm font-semibold text-white hover:bg-panda-green shadow-md hover:shadow-lg transition-all"
                                    >
                                        Try Again
                                    </button>
                                    <button
                                        onClick={handleBackToJobDetails}
                                        className="w-full rounded-lg border-2 border-gray-300 bg-white px-6 py-3 text-sm font-semibold text-gray-700 hover:bg-gray-50 transition-all"
                                    >
                                        Back to Job Details
                                    </button>
                                </>
                            )}
                        </div>
                    </>
                ) : null}
            </div>

            {showUpgradeModal && (
                <UpgradeModal
                    isOpen={showUpgradeModal}
                    onClose={() => setShowUpgradeModal(false)}
                    usageStats={usageStats}
                    featureType="cover_letter"
                />
            )}
        </div>
    );
};
