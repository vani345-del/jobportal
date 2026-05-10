import React, { useEffect, useState, useRef } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@clerk/clerk-react';
import {
    optimizeResume,
    selectOptimizationStatus,
    selectJobOptimizerError,
    selectJobOptimizerErrorCode,
    selectSelectedResumeId,
    selectJobOptimizerTemplateId,
    selectJobContext,
    selectOptimizedResumeId,
    selectReusedExistingOptimization,
    setError,
    setSourceResumeSnapshot,
} from '../../../../store/slices/resume-builder/jobOptimizerSlice';
import type { AppDispatch, RootState } from '../../../../store';
import { GeneratingAnimation } from '../../cover-letters/components/GeneratingAnimation';
import { resumeBuilderApi } from '../api/resumeBuilderApi';

const OPTIMIZATION_STEPS = [
    {
        icon: '🚀',
        text: 'Kickstarting resume optimization',
        duration: 8000,
    },
    {
        icon: '🔍',
        text: 'AI analyzing job description',
        duration: 10000,
    },
    {
        icon: '🎯',
        text: 'Aligning skills with role',
        duration: 12000,
    },
    {
        icon: '✨',
        text: 'AI tailoring your resume',
        duration: 15000,
    },
];

export const OptimizationProgress: React.FC = () => {
    const dispatch = useDispatch<AppDispatch>();
    const navigate = useNavigate();
    const { getToken } = useAuth();

    const jobContext = useSelector((state: RootState) => selectJobContext(state));
    const selectedResumeId = useSelector((state: RootState) => selectSelectedResumeId(state));
    const selectedTemplateId = useSelector((state: RootState) => selectJobOptimizerTemplateId(state));
    const optimizationStatus = useSelector((state: RootState) => selectOptimizationStatus(state));
    const optimizedResumeId = useSelector((state: RootState) => selectOptimizedResumeId(state));
    const reusedExistingOptimization = useSelector((state: RootState) => selectReusedExistingOptimization(state));
    const error = useSelector((state: RootState) => selectJobOptimizerError(state));
    const errorCode = useSelector((state: RootState) => selectJobOptimizerErrorCode(state));

    const [currentStepIndex, setCurrentStepIndex] = useState(0);
    const [completedSteps, setCompletedSteps] = useState<number[]>([]);
    const [progress, setProgress] = useState(0);
    const [localOptimizedId, setLocalOptimizedId] = useState<number | null>(null);
    const optimizationTriggeredRef = useRef(false);
    const [guardReady, setGuardReady] = useState(false);

    // Delay the navigation guard so Redux state has time to propagate
    useEffect(() => {
        const timer = setTimeout(() => setGuardReady(true), 300);
        return () => clearTimeout(timer);
    }, []);

    // Navigation guards — only run after guard is ready
    useEffect(() => {
        if (!guardReady) return;
        if (!jobContext || !selectedResumeId || !selectedTemplateId) {
            navigate('/resume-builder/job-optimizer/input');
        }
    }, [guardReady, jobContext, selectedResumeId, selectedTemplateId, navigate]);

    // Progress through steps — NO dependency on completedSteps to avoid reset
    useEffect(() => {
        if (optimizationStatus === 'optimizing') {
            const totalDuration = OPTIMIZATION_STEPS.reduce((sum, step) => sum + step.duration, 0);
            let elapsed = 0;

            const interval = setInterval(() => {
                elapsed += 100;
                const newProgress = Math.min((elapsed / totalDuration) * 90, 90);
                setProgress(newProgress);

                // Update current step and mark completed
                let cumulativeDuration = 0;
                for (let i = 0; i < OPTIMIZATION_STEPS.length; i++) {
                    cumulativeDuration += OPTIMIZATION_STEPS[i].duration;
                    if (elapsed >= cumulativeDuration) {
                        setCompletedSteps((prev) => {
                            if (prev.includes(i)) return prev;
                            return [...prev, i];
                        });
                        if (i < OPTIMIZATION_STEPS.length - 1) {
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
    }, [optimizationStatus]); // Only depends on optimizationStatus

    // Trigger optimization on mount (once)
    useEffect(() => {
        const triggerOptimization = async () => {
            if (!jobContext || !selectedResumeId || !selectedTemplateId) {
                navigate('/resume-builder/job-optimizer/input');
                return;
            }

            try {
                const token = await getToken();
                if (!token) {
                    dispatch(setError('Authentication required'));
                    return;
                }

                // Fetch and store source resume snapshot before optimization
                // (source may be deleted during optimization if it's an uploaded file)
                try {
                    const sourceRes = await resumeBuilderApi.fetchResume(selectedResumeId, token);
                    dispatch(setSourceResumeSnapshot(sourceRes.data.data));
                } catch {
                    // Non-critical: review page will still work with fallback
                }

                const result = await dispatch(
                    optimizeResume({
                        dto: {
                            resume_id: selectedResumeId,
                            template_id: selectedTemplateId,
                            job_title: jobContext.jobTitle,
                            job_description: jobContext.jobDescription,
                            job_id: jobContext.jobId,
                            ...(jobContext.jobMatchResultId ? { job_match_result_id: jobContext.jobMatchResultId } : {}),
                        },
                        token,
                    })
                ).unwrap();
                setLocalOptimizedId(result.id);
                // Persist session so the review page survives a hard refresh
                try {
                    sessionStorage.setItem('cp_job_optimizer_session', JSON.stringify({
                        jobContext,
                        selectedResumeId,
                        optimizedResumeId: result.id,
                    }));
                } catch { /* non-critical */ }
            } catch (error) {
                console.error('Optimization failed:', error);
            }
        };

        if (optimizationStatus === 'idle' && !optimizationTriggeredRef.current) {
            optimizationTriggeredRef.current = true;
            triggerOptimization();
        }
    }, []); // Run once on mount, like cover letter flow

    // Navigate after completion: tailored-resume → download, job-match/manual → review
    useEffect(() => {
        if (optimizationStatus === 'succeeded' && (localOptimizedId || optimizedResumeId)) {
            // Mark all steps as completed
            setCompletedSteps([0, 1, 2, 3]);
            setProgress(100);

            // Wait a moment to show completion, then navigate based on source
            setTimeout(() => {
                const resumeId = localOptimizedId || optimizedResumeId;

                // Tailored resume flow (from job-card): skip review, go directly to download
                if (jobContext?.isTailoredResumeFlow) {
                    navigate(`/resume-builder/job-optimizer/success/${resumeId}`);
                } else {
                    // Job-match flow OR manual flow: show review page first
                    navigate('/resume-builder/job-optimizer/review');
                }
            }, 1000);
        }
    }, [optimizationStatus, localOptimizedId, optimizedResumeId, jobContext, navigate]);


    const handleRetry = async () => {
        dispatch(setError(null));
        setCurrentStepIndex(0);
        setCompletedSteps([]);
        setProgress(0);
        setLocalOptimizedId(null);
        optimizationTriggeredRef.current = false;

        if (!jobContext || !selectedResumeId || !selectedTemplateId) {
            navigate('/resume-builder/job-optimizer/input');
            return;
        }

        try {
            const token = await getToken();
            if (token) {
                const result = await dispatch(
                    optimizeResume({
                        dto: {
                            resume_id: selectedResumeId,
                            template_id: selectedTemplateId,
                            job_title: jobContext.jobTitle,
                            job_description: jobContext.jobDescription,
                            job_id: jobContext.jobId,
                            ...(jobContext.jobMatchResultId ? { job_match_result_id: jobContext.jobMatchResultId } : {}),
                        },
                        token,
                    })
                ).unwrap();
                setLocalOptimizedId(result.id);
                try {
                    sessionStorage.setItem('cp_job_optimizer_session', JSON.stringify({
                        jobContext,
                        selectedResumeId,
                        optimizedResumeId: result.id,
                    }));
                } catch { /* non-critical */ }
            }
        } catch (error) {
            console.error('Retry failed:', error);
        }
    };

    const handleBackToTemplateSelection = () => {
        dispatch(setError(null));
        navigate('/resume-builder/job-optimizer/select-template');
    };

    const handleChooseDifferentResume = () => {
        dispatch(setError(null));
        // Send the user back to the input screen where they can pick another
        // resume from the list or upload a new file. This is the right action
        // when we couldn't read text from the previously selected file.
        navigate('/resume-builder/job-optimizer/input');
    };

    // Whether the failure was specifically caused by an unreadable upload
    // (e.g. a scanned PDF without selectable text). In that case the only
    // useful next step is choosing a different resume — "Try Again" with the
    // same file would just fail again, so we surface a tailored CTA instead.
    const isUnreadableResumeError = errorCode === 'RESUME_TEXT_UNREADABLE';

    // Determine error message type
    const getErrorMessage = (): string => {
        if (!error) return '';

        // error can be a string, array, or object from Redux — safely coerce
        const errorStr = (Array.isArray(error)
            ? error.map((e: any) => (typeof e === 'string' ? e : e?.message || JSON.stringify(e))).join(', ')
            : typeof error === 'string'
                ? error
                : (error as any)?.message || JSON.stringify(error)) || 'Optimization failed';

        const errorLower = errorStr.toLowerCase();

        if (errorLower.includes('rate limit') || errorLower.includes('too many requests')) {
            return 'You have reached the optimization limit (10 per hour). Please try again later.';
        }

        if (
            errorLower.includes('timeout') ||
            errorLower.includes('taking longer than expected')
        ) {
            return 'Optimization is taking longer than expected. Please try again.';
        }

        return errorStr;
    };

    // Show loading spinner while waiting for Redux state to settle
    if (!guardReady) {
        return (
            <div className="optimization-progress flex min-h-screen items-center justify-center bg-[#F3F1E4] px-4 py-4 sm:py-8">
                <div className="text-center">
                    <div className="mb-4 inline-block h-12 w-12 animate-spin rounded-full border-4 border-emerald-200 border-t-emerald-600" />
                    <p className="text-gray-600">Preparing optimization...</p>
                </div>
            </div>
        );
    }

    return (
        <div className="optimization-progress flex min-h-screen items-center justify-center bg-[#F3F1E4] px-4 py-4 sm:py-8">
            <div className="w-full max-w-xl">
                {optimizationStatus === 'optimizing' || optimizationStatus === 'succeeded' ? (
                    <>
                        <div className="mb-3 sm:mb-5">
                            <GeneratingAnimation />
                        </div>

                        <h1 className="mb-1 text-center text-xl sm:text-2xl font-bold text-gray-900">
                            <span className="text-[#10B981]">Just a moment!</span> Your optimized resume is being crafted...
                        </h1>

                        <p className="mb-4 text-center text-sm text-gray-600">
                            Watch AI tailor your resume to match the job requirements! ✨
                        </p>

                        {reusedExistingOptimization && (
                            <div className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">
                                Already optimized for this tracked job. Showing your existing optimized resume.
                            </div>
                        )}

                        <div className="mb-2 overflow-hidden rounded-full bg-gray-200">
                            <div
                                className="h-3 rounded-full bg-gradient-to-r from-[#10B981] to-[#059669] transition-all duration-300 ease-out"
                                style={{ width: `${progress}%` }}
                            />
                        </div>

                        <p className="mb-4 text-center text-sm text-gray-600">
                            {Math.round(progress)}% done and counting! 🔥
                        </p>

                        <div className="space-y-2 sm:space-y-3">
                            {OPTIMIZATION_STEPS.map((step, index) => {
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
                                        <div className="flex-shrink-0 text-lg sm:text-xl">
                                            {step.icon}
                                        </div>

                                        <p
                                            className={`flex-1 text-sm font-medium ${isCompleted || isCurrent
                                                ? 'text-[#10B981]'
                                                : 'text-gray-400'
                                                }`}
                                        >
                                            {step.text}
                                        </p>

                                        {isCompleted && (
                                            <div className="flex-shrink-0">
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

                        <p className="mt-4 text-center text-xs text-gray-500">
                            AI-driven optimization analyzes job requirements to enhance your resume for maximum impact
                        </p>
                    </>
                ) : optimizationStatus === 'failed' ? (
                    <>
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

                        <h2 className="mb-4 text-center text-3xl font-bold text-gray-900">
                            {isUnreadableResumeError ? "We couldn't read your resume" : 'Optimization Failed'}
                        </h2>
                        <p className="mb-8 text-center text-gray-600">{getErrorMessage()}</p>

                        <div className="mx-auto max-w-md space-y-3">
                            {isUnreadableResumeError ? (
                                <>
                                    <button
                                        onClick={handleChooseDifferentResume}
                                        className="w-full rounded-lg bg-[#10B981] px-6 py-3 text-sm font-semibold text-white hover:bg-[#059669] shadow-md hover:shadow-lg transition-all"
                                    >
                                        Choose a different resume
                                    </button>
                                    <button
                                        onClick={handleBackToTemplateSelection}
                                        className="w-full rounded-lg border-2 border-gray-300 bg-white px-6 py-3 text-sm font-semibold text-gray-700 hover:bg-gray-50 transition-all"
                                    >
                                        Back to Template Selection
                                    </button>
                                </>
                            ) : (
                                <>
                                    <button
                                        onClick={handleRetry}
                                        className="w-full rounded-lg bg-[#10B981] px-6 py-3 text-sm font-semibold text-white hover:bg-[#059669] shadow-md hover:shadow-lg transition-all"
                                    >
                                        Try Again
                                    </button>
                                    <button
                                        onClick={handleBackToTemplateSelection}
                                        className="w-full rounded-lg border-2 border-gray-300 bg-white px-6 py-3 text-sm font-semibold text-gray-700 hover:bg-gray-50 transition-all"
                                    >
                                        Back to Template Selection
                                    </button>
                                </>
                            )}
                        </div>
                    </>
                ) : (
                    // optimizationStatus === 'idle' — optimization not yet triggered.
                    // Show spinner to avoid a visual flash between guard-ready and thunk firing.
                    <div className="flex flex-col items-center justify-center py-16">
                        <div className="mb-4 inline-block h-12 w-12 animate-spin rounded-full border-4 border-emerald-200 border-t-emerald-600" />
                        <p className="text-gray-600 text-sm">Preparing your optimization...</p>
                    </div>
                )}
            </div>
        </div>
    );
};

export default OptimizationProgress;
