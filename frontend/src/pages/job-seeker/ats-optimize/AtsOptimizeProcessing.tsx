import React, { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '@clerk/clerk-react';
import { atsOptimizeApi } from '../../../services/atsOptimizeApi';
import { GeneratingAnimation } from '../cover-letters/components/GeneratingAnimation';
import UpgradeModal from '../../../components/modals/UpgradeModal';

// ─── Steps ────────────────────────────────────────────────────────────────────

const STEPS = [
    { icon: '📋', text: 'Reading your ATS report and flagged issues...' },
    { icon: '🐼', text: 'AI is fixing grammar, pronouns, and structure...' },
    { icon: '🎯', text: 'Strengthening bullets with action verbs...' },
    { icon: '✨', text: 'Your ATS-optimized resume is almost ready!' },
];

interface AtsProcessingState {
    resumeId: number;
    templateId: number;
    atsRunId?: number;
    token?: string;
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export const AtsOptimizeProcessing: React.FC = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const { getToken } = useAuth();

    const state = location.state as AtsProcessingState | null;

    // Also support query params as fallback (from template selection redirect)
    const params = new URLSearchParams(location.search);
    const resumeId = state?.resumeId ?? (Number(params.get('resumeId')) || 0);
    const templateId = state?.templateId ?? (Number(params.get('templateId')) || 0);
    const atsRunId = state?.atsRunId ?? (params.get('atsRunId') ? Number(params.get('atsRunId')) : undefined);

    const [progress, setProgress] = useState(0);
    const [currentStep, setCurrentStep] = useState(0);
    const [completedSteps, setCompletedSteps] = useState<number[]>([]);
    const [status, setStatus] = useState<'running' | 'done' | 'error'>('running');
    const [errorMsg, setErrorMsg] = useState<string | null>(null);
    const [showUpgradeModal, setShowUpgradeModal] = useState(false);
    const [upgradeMessage, setUpgradeMessage] = useState('');
    const hasFiredRef = useRef(false);

    // Guard — redirect if missing params
    useEffect(() => {
        if (!resumeId || !templateId) {
            navigate('/ats-check');
        }
    }, [resumeId, templateId, navigate]);

    // Visual progress animation — same pattern as JobMatchProcessing
    useEffect(() => {
        if (status !== 'running') return;
        let elapsed = 0;
        const softCap = 95;
        const hardCap = 98;

        const interval = setInterval(() => {
            elapsed += 100;
            const eased = softCap * (1 - Math.exp(-elapsed / 22000));
            const nextProgress = Math.min(Math.max(eased, 3), hardCap);
            setProgress((prev) => Math.max(prev, nextProgress));

            const stageBoundaries = [18, 45, 72, 90];
            stageBoundaries.forEach((boundary, index) => {
                if (nextProgress >= boundary) {
                    setCompletedSteps((prev) => prev.includes(index) ? prev : [...prev, index]);
                    if (index < STEPS.length - 1) {
                        setCurrentStep((cur) => Math.max(cur, index + 1));
                    }
                }
            });
        }, 100);

        return () => clearInterval(interval);
    }, [status]);

    // API call
    useEffect(() => {
        if (!resumeId || !templateId) return;
        if (hasFiredRef.current) return;
        hasFiredRef.current = true;

        const run = async () => {
            try {
                const token = state?.token || (await getToken());
                if (!token) throw new Error('Authentication required');

                const response = await atsOptimizeApi.optimize(
                    { resume_id: resumeId, template_id: templateId, ats_run_id: atsRunId },
                    token,
                );

                const { optimized_resume_id, before_score } = response.data.data;

                setCompletedSteps([0, 1, 2, 3]);
                setCurrentStep(3);
                setProgress(100);
                setStatus('done');

                setTimeout(() => {
                    navigate(
                        `/ats-optimize/review/${optimized_resume_id}`,
                        {
                            replace: true,
                            state: {
                                sourceResumeId: resumeId,
                                atsRunId,
                                beforeScore: before_score,
                            },
                        },
                    );
                }, 800);
            } catch (err: any) {
                const code = err?.response?.data?.code;
                const msg =
                    err?.response?.data?.message ||
                    err?.message ||
                    'Optimization failed. Please try again.';

                if (code === 'SUBSCRIPTION_LIMIT' || err?.response?.status === 402) {
                    setUpgradeMessage(msg);
                    setShowUpgradeModal(true);
                    setStatus('error');
                    setErrorMsg(null); // Don't show generic error when upgrade modal is shown
                } else {
                    setStatus('error');
                    setErrorMsg(msg);
                }
            }
        };

        void run();
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const handleRetry = () => navigate(`/ats-check/report/${resumeId}`);

    return (
        <div className="flex min-h-screen items-center justify-center bg-[#F3F1E4] px-4 py-4 sm:py-8 font-['Plus_Jakarta_Sans',sans-serif]">
            <div className="w-full max-w-xl">
                {status !== 'error' ? (
                    <>
                        {/* Animated Illustration */}
                        <div className="mb-3 sm:mb-5">
                            <GeneratingAnimation />
                        </div>

                        {/* Heading */}
                        <h1 className="mb-1 text-center text-xl sm:text-2xl font-bold text-gray-900">
                            <span className="text-[#10B981]">Just a moment!</span> AI is fixing your ATS issues...
                        </h1>

                        {/* Subheading */}
                        <p className="mb-4 text-center text-sm text-gray-600">
                            We're applying targeted improvements based on your ATS report ✨
                        </p>

                        {/* Progress Bar */}
                        <div className="mb-2 overflow-hidden rounded-full bg-gray-200">
                            <div
                                className="h-3 rounded-full bg-gradient-to-r from-[#10B981] to-emerald-600 transition-all duration-300 ease-out"
                                style={{ width: `${progress}%` }}
                            />
                        </div>

                        {/* Progress Text */}
                        <p className="mb-4 text-center text-sm text-gray-600">
                            {Math.round(progress)}% done and counting! 🔥
                        </p>

                        {/* Steps */}
                        <div className="space-y-2 sm:space-y-3">
                            {STEPS.map((step, i) => {
                                const isDone = completedSteps.includes(i);
                                const isActive = currentStep === i && !isDone;
                                return (
                                    <div
                                        key={i}
                                        className={`flex items-center gap-3 rounded-xl p-3 transition-all duration-500 ${
                                            isDone
                                                ? 'bg-[#D1F4E0] border-2 border-[#10B981]'
                                                : isActive
                                                ? 'bg-white border-2 border-[#10B981] shadow-md'
                                                : 'bg-white border-2 border-gray-200'
                                        }`}
                                    >
                                        <div className="shrink-0 text-lg sm:text-xl">{step.icon}</div>
                                        <p className={`flex-1 text-sm font-medium ${isDone || isActive ? 'text-[#10B981]' : 'text-gray-400'}`}>
                                            {step.text}
                                        </p>
                                        {isDone && (
                                            <div className="shrink-0">
                                                <svg className="h-6 w-6 text-[#10B981]" fill="currentColor" viewBox="0 0 20 20">
                                                    <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                                                </svg>
                                            </div>
                                        )}
                                        {isActive && (
                                            <div className="shrink-0 w-5 h-5 border-2 border-[#10B981] border-t-transparent rounded-full animate-spin" />
                                        )}
                                    </div>
                                );
                            })}
                        </div>

                        {/* Footer */}
                        <p className="mt-4 text-center text-xs text-gray-500">
                            AI fixes grammar, removes pronouns, strengthens bullets — all based on your real ATS scan
                        </p>
                    </>
                ) : (
                    <>
                        {/* Error Icon — only show if not showing upgrade modal */}
                        {!showUpgradeModal && (
                        <>
                        <div className="mb-6 flex justify-center">
                            <div className="flex h-20 w-20 items-center justify-center rounded-full bg-red-100">
                                <svg className="h-10 w-10 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                                </svg>
                            </div>
                        </div>
                        <h2 className="mb-4 text-center text-3xl font-bold text-gray-900">Optimization Failed</h2>
                        <p className="mb-8 text-center text-gray-600">{errorMsg}</p>
                        <div className="mx-auto max-w-md space-y-3">
                            <button
                                onClick={handleRetry}
                                className="w-full rounded-lg bg-[#10B981] px-6 py-3 text-sm font-semibold text-white hover:bg-emerald-700 shadow-md hover:shadow-lg transition-all"
                            >
                                Back to ATS Report
                            </button>
                            <button
                                onClick={() => navigate('/ats-check')}
                                className="w-full rounded-lg border-2 border-gray-300 bg-white px-6 py-3 text-sm font-semibold text-gray-700 hover:bg-gray-50 transition-all"
                            >
                                Back to ATS Scanner
                            </button>
                        </div>
                        </>
                        )}
                    </>
                )}
            </div>

            {/* Upgrade Modal for subscription limit */}
            <UpgradeModal
                isOpen={showUpgradeModal}
                onClose={() => {
                    setShowUpgradeModal(false);
                    navigate(`/ats-check/report/${resumeId}`);
                }}
                message={upgradeMessage}
                featureType="resume"
            />
        </div>
    );
};

export default AtsOptimizeProcessing;
