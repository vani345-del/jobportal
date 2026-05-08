import React, { useEffect, useState, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '@clerk/clerk-react';

import { GeneratingAnimation } from '../cover-letters/components/GeneratingAnimation';
import { atsApi } from '../../../services/atsApi';


interface AtsGeneratingState {
    resume_id: number;
    from_editor?: boolean;
    editor_resume_id?: number;
}

const ATS_STEPS = [
    { icon: '⚡', text: 'Kickstarting resume analysis...' },
    { icon: '🐼', text: 'AI evaluating formatting and readability...' },
    { icon: '🎯', text: 'Checking recruiter-readiness and structure...' },
    { icon: '✨', text: 'AI finalizing your ATS score...' },
];

// Total visual step durations (ms) — used to animate before the API responds
const STEP_DURATIONS = [4000, 5000, 5000, 6000]; // 20s total visual budget

export const AtsGeneratingPage: React.FC = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const { getToken } = useAuth();
    const state = location.state as AtsGeneratingState | null;

    const [progress, setProgress] = useState(0);
    const [currentStepIndex, setCurrentStepIndex] = useState(0);
    const [completedSteps, setCompletedSteps] = useState<number[]>([]);
    const [status, setStatus] = useState<'running' | 'done' | 'error'>('running');
    const [errorMsg, setErrorMsg] = useState<string | null>(null);
    const [resumeId, setResumeId] = useState<number | null>(null);
    const [runId, setRunId] = useState<number | null>(null);
    const apiCalledRef = useRef(false);

    // Guard: redirect if no state
    useEffect(() => {
        if (!state?.resume_id) {
            navigate('/ats-check/analyze');
        }
    }, [state, navigate]);

    // Animate progress independently of the API call
    useEffect(() => {
        if (status !== 'running') return;
        const total = STEP_DURATIONS.reduce((a, b) => a + b, 0);
        let elapsed = 0;
        const interval = setInterval(() => {
            elapsed += 100;
            // Only go up to 90% visually — jump to 100 when API responds
            setProgress(Math.min((elapsed / total) * 90, 90));

            let cumulativeDuration = 0;
            for (let i = 0; i < STEP_DURATIONS.length; i++) {
                cumulativeDuration += STEP_DURATIONS[i];
                if (elapsed >= cumulativeDuration) {
                    setCompletedSteps(prev => prev.includes(i) ? prev : [...prev, i]);
                    if (i < ATS_STEPS.length - 1) setCurrentStepIndex(i + 1);
                }
            }
            if (elapsed >= total) clearInterval(interval);
        }, 100);
        return () => clearInterval(interval);
    }, [status]);

    // API call on mount
    useEffect(() => {
        if (!state?.resume_id || apiCalledRef.current) return;
        apiCalledRef.current = true;

        const run = async () => {
            try {
                const token = await getToken();
                if (!token) return;
                const res = await atsApi.analyze(
                    { resume_id: state.resume_id },
                    token,
                );
                const analyzedResumeId = res.data.data.resume_id;
                const runId = res.data.data.run_id;
                setResumeId(analyzedResumeId);
                setRunId(runId || null);
                // Mark all steps complete
                setCompletedSteps([0, 1, 2, 3]);
                setCurrentStepIndex(3);
                setProgress(100);
                setStatus('done');
            } catch (e: any) {
                console.error('ATS analysis failed', e);
                setErrorMsg(e.response?.data?.message || e.message || 'Analysis failed. Please try again.');
                setStatus('error');
            }
        };
        void run();
    }, []); // run once on mount

    // Navigate when done
    useEffect(() => {
        if (status === 'done' && resumeId) {
            const timer = setTimeout(() => {
                const targetUrl = runId
                    ? `/ats-check/report/${resumeId}?runId=${runId}`
                    : `/ats-check/report/${resumeId}`;
                navigate(targetUrl, {
                    state: {
                        from_editor: state?.from_editor,
                        editor_resume_id: state?.editor_resume_id,
                    }
                });
            }, 900);
            return () => clearTimeout(timer);
        }
    }, [status, resumeId, runId, navigate]);

    const handleRetry = () => {
        navigate('/ats-check/analyze', { state });
    };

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
                            <span className="text-[#10B981]">Hang tight!</span> AI is polishing your resume to perfection... ✏️
                        </h1>

                        {/* Subheading */}
                        <p className="mb-4 text-center text-sm text-gray-600">
                            Watch AI rewrite and tailor your resume to stand out from the crowd! ✨
                        </p>

                        {/* Progress Bar */}
                        <div className="mb-2 overflow-hidden rounded-full bg-gray-200">
                            <div
                                className="h-3 rounded-full bg-gradient-to-r from-[#10B981] to-[#047857] transition-all duration-300 ease-out"
                                style={{ width: `${progress}%` }}
                            />
                        </div>

                        {/* Progress Text */}
                        <p className="mb-4 text-center text-sm text-gray-600">
                            {Math.round(progress)}% done and counting! 🔥
                        </p>

                        {/* Steps */}
                        <div className="space-y-2 sm:space-y-3">
                            {ATS_STEPS.map((step, i) => {
                                const isDone = completedSteps.includes(i);
                                const isActive = currentStepIndex === i && !isDone;
                                return (
                                    <div
                                        key={i}
                                        className={`flex items-center gap-3 rounded-xl p-3 transition-all duration-500 ${isDone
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
                            AI-driven optimization scans hundreds of factors to shape your resume into a standout document.
                        </p>
                    </>
                ) : (
                    <>
                        {/* Error Icon */}
                        <div className="mb-6 flex justify-center">
                            <div className="flex h-20 w-20 items-center justify-center rounded-full bg-red-100">
                                <svg className="h-10 w-10 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                                </svg>
                            </div>
                        </div>
                        <h2 className="mb-4 text-center text-3xl font-bold text-gray-900">Analysis Failed</h2>
                        <p className="mb-8 text-center text-gray-600">{errorMsg}</p>
                        <div className="mx-auto max-w-md space-y-3">
                            <button
                                onClick={handleRetry}
                                className="w-full rounded-lg bg-[#10B981] px-6 py-3 text-sm font-semibold text-white hover:bg-[#047857] shadow-md hover:shadow-lg transition-all"
                            >
                                Try Again
                            </button>
                            <button
                                onClick={() => navigate('/ats-check/analyze')}
                                className="w-full rounded-lg border-2 border-gray-300 bg-white px-6 py-3 text-sm font-semibold text-gray-700 hover:bg-gray-50 transition-all"
                            >
                                Back to Analyzer
                            </button>
                        </div>
                    </>
                )}
            </div>
        </div>
    );
};

export default AtsGeneratingPage;
