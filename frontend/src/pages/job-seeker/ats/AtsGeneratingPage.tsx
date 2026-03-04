import React, { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '@clerk/clerk-react';
import { AlertCircle, RefreshCw } from 'lucide-react';
import { GeneratingAnimation } from '../cover-letters/components/GeneratingAnimation';
import { atsApi } from '../../../services/atsApi';


interface AtsGeneratingState {
    resume_id: number;
    job_title: string;
    job_description: string;
}

const ATS_STEPS = [
    { icon: '⚡', text: 'Kickstarting resume optimization...' },
    { icon: '🐼', text: 'AI analyzing the job description...' },
    { icon: '🎯', text: 'Aligning your skills with the role...' },
    { icon: '✨', text: 'AI tailoring your resume...' },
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
        if (!state?.resume_id) return;
        const run = async () => {
            try {
                const token = await getToken();
                if (!token) return;
                const res = await atsApi.analyze(
                    { resume_id: state.resume_id, job_title: state.job_title, job_description: state.job_description },
                    token,
                );
                setResumeId(res.data.data.resume_id);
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
                navigate(`/ats-check/report/${resumeId}`);
            }, 900);
            return () => clearTimeout(timer);
        }
    }, [status, resumeId, navigate]);

    const handleRetry = () => {
        navigate('/ats-check/analyze', { state });
    };

    return (
        <div className="flex min-h-screen items-center justify-center px-4 py-8">
            <div className="w-full max-w-md">
                {status === 'error' ? (
                    <div className="bg-white rounded-3xl shadow-sm border border-gray-100 p-8 text-center space-y-4">
                        <div className="w-16 h-16 bg-red-50 rounded-full flex items-center justify-center mx-auto">
                            <AlertCircle size={28} className="text-red-500" />
                        </div>
                        <h2 className="text-lg font-bold text-gray-900">Analysis Failed</h2>
                        <p className="text-sm text-gray-500">{errorMsg}</p>
                        <button onClick={handleRetry}
                            className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 shadow-md">
                            <RefreshCw size={14} /> Try Again
                        </button>
                    </div>
                ) : (
                    <div className="space-y-6 text-center">
                        {/* Animation */}
                        <GeneratingAnimation />

                        {/* Headline */}
                        <div>
                            <h1 className="text-xl sm:text-2xl font-bold text-gray-900 mb-1">
                                <span className="text-[#1B6CA8]">Hang tight!</span> AI is polishing your resume to perfection... ✏️
                            </h1>
                            <p className="text-sm text-gray-500">Watch AI rewrite and tailor your resume to stand out from the crowd! ✨</p>
                        </div>

                        {/* Progress bar */}
                        <div>
                            <div className="overflow-hidden rounded-full bg-gray-200 h-3">
                                <div
                                    className="h-3 rounded-full bg-gradient-to-r from-[#1B6CA8] to-[#10B981] transition-all duration-300 ease-out"
                                    style={{ width: `${progress}%` }}
                                />
                            </div>
                            <p className="mt-2 text-sm text-gray-600 text-left">
                                {Math.round(progress)}% done and counting! 🔥
                            </p>
                        </div>

                        {/* Steps */}
                        <div className="space-y-2 sm:space-y-3 text-left">
                            {ATS_STEPS.map((step, index) => {
                                const isCompleted = completedSteps.includes(index);
                                const isCurrent = currentStepIndex === index && !isCompleted;
                                return (
                                    <div key={index} className={`flex items-center gap-3 rounded-xl p-2.5 sm:p-3 transition-all duration-500 ${isCompleted
                                        ? 'bg-[#D1F4E0] border-2 border-[#10B981]'
                                        : isCurrent
                                            ? 'bg-white border-2 border-[#10B981] shadow-md'
                                            : 'bg-white border-2 border-gray-200'
                                        }`}>
                                        <span className="text-xl shrink-0">{step.icon}</span>
                                        <p className={`flex-1 text-sm font-semibold ${isCompleted || isCurrent ? 'text-[#10B981]' : 'text-gray-400'
                                            }`}>
                                            {step.text}
                                        </p>
                                        {isCompleted && (
                                            <div className="w-6 h-6 rounded-full bg-[#10B981] flex items-center justify-center shrink-0">
                                                <svg className="w-3.5 h-3.5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                                                    <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                                                </svg>
                                            </div>
                                        )}
                                    </div>
                                );
                            })}
                        </div>

                        <p className="text-xs text-gray-400">
                            AI-driven optimization scans hundreds of factors to shape your resume into a standout document.
                        </p>
                    </div>
                )}
            </div>
        </div>
    );
};

export default AtsGeneratingPage;
