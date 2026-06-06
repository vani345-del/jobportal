import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '@clerk/clerk-react';
import { useDispatch, useSelector } from 'react-redux';
import { ChevronLeft, Download, ExternalLink, CheckCircle2, AlertTriangle, X, Bookmark } from 'lucide-react';
import DashboardNavbar from '../../../components/layout/DashboardNavbar';
import { useToast } from '../../../context/ToastContext';
import type { AppDispatch, RootState } from '../../../store';
import { fetchJobMatchResult, applyFromMatch } from '../../../store/slices/jobMatchSlice';

// ─── Helpers ──────────────────────────────────────────────────────────────────

const getScoreColor = (score: number) => {
    if (score >= 80) return '#059669';
    if (score >= 65) return '#D97706';
    if (score >= 50) return '#6366F1';
    return '#DC2626';
};

const getScoreLabel = (score: number) => {
    if (score >= 80) return 'Excellent Fit';
    if (score >= 65) return 'Good Fit';
    if (score >= 50) return 'Average Fit';
    return 'Needs Improvement';
};

const getScoreSubtext = (score: number) => {
    if (score >= 80) return `Your profile is in the top 5% of candidates for this role`;
    if (score >= 65) return 'You are a strong match for this position';
    if (score >= 50) return 'Consider improving a few areas to boost your score';
    return 'Significant improvements needed to match this role';
};

// ─── Components ───────────────────────────────────────────────────────────────

const ScoreRingLarge: React.FC<{ score: number }> = ({ score }) => {
    const size = 160;
    const sw = 9;
    const r = (size - sw * 2) / 2;
    const circ = 2 * Math.PI * r;
    const offset = circ - (score / 100) * circ;
    const color = getScoreColor(score);

    return (
        <div className="relative flex items-center justify-center" style={{ width: size, height: size }}>
            <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90 absolute">
                <circle cx={size / 2} cy={size / 2} r={r} stroke="#F3F4F6" strokeWidth={sw} fill="none" />
                <circle
                    cx={size / 2} cy={size / 2} r={r}
                    stroke={color} strokeWidth={sw}
                    strokeLinecap="round"
                    strokeDasharray={circ}
                    strokeDashoffset={offset}
                    fill="none"
                />
            </svg>
            <div className="flex flex-col items-center z-10 text-center">
                <span className="text-4xl font-extrabold text-gray-900 leading-none">{score}%</span>
                <span className="text-xs font-bold text-gray-400 mt-1 uppercase tracking-wider">Match Score</span>
            </div>
        </div>
    );
};

const MetricCard: React.FC<{
    label: string;
    value: number;
    tag?: string;
    tagColor?: string;
}> = ({ label, value, tag, tagColor = 'text-emerald-600 bg-emerald-50' }) => {
    const barColor = getScoreColor(value);
    return (
        <div className="bg-white rounded-2xl border border-gray-100 p-5 shadow-sm">
            {tag && (
                <span className={`inline-block text-[10px] font-bold px-2 py-0.5 rounded-full mb-3 ${tagColor}`}>
                    {tag}
                </span>
            )}
            <p className="text-xs text-gray-500 mb-1">{label}</p>
            <p className="text-3xl font-extrabold text-gray-900 mb-3">{value}%</p>
            <div className="h-1.5 w-full bg-gray-100 rounded-full overflow-hidden">
                <div
                    className="h-full rounded-full transition-all duration-700"
                    style={{ width: `${value}%`, backgroundColor: barColor }}
                />
            </div>
        </div>
    );
};

// ─── Page ─────────────────────────────────────────────────────────────────────

export const JobMatchResults: React.FC = () => {
    const { id } = useParams<{ id: string }>();
    const navigate = useNavigate();
    const { getToken } = useAuth();
    const dispatch = useDispatch<AppDispatch>();
    const { showToast } = useToast();
    const agentManaged = useSelector((state: RootState) => state.agentManaged);
    const { currentResult } = useSelector((s: RootState) => s.jobMatch);

    const [showApplyModal, setShowApplyModal] = useState(false);
    const [applyLoading, setApplyLoading] = useState(false);

    // Case 2: has a saved job linked (jobId is not null)
    const isSavedJob = !!(currentResult?.jobId);

    useEffect(() => {
        const load = async () => {
            if (!id) return;
            const token = await getToken();
            if (token) dispatch(fetchJobMatchResult({ id: parseInt(id), token }));
        };
        void load();
    }, [id, getToken, dispatch]);

    /**
     * Case 1 – manual paste: open modal to mark as applied on-site.
     * Case 2 – saved job: open the external link first, then show the confirmation modal.
     */
    const handleApplyClick = () => {
        if (!currentResult || currentResult.isApplied) return;
        if (isSavedJob) {
            // We'll open the link AFTER getting it from the API on confirm.
            // Show modal immediately – user can see the job name and confirm.
        }
        setShowApplyModal(true);
    };

    /** Called when user confirms in the modal (both cases). */
    const handleConfirmApply = async () => {
        if (!currentResult) return;
        setApplyLoading(true);
        const token = await getToken();
        if (token) {
            const action = await dispatch(applyFromMatch({ id: currentResult.id, token }));
            if (applyFromMatch.fulfilled.match(action) && action.payload.jobLink) {
                // Case 2: open the external application link in a new tab
                window.open(action.payload.jobLink, '_blank', 'noopener,noreferrer');
            }
        }
        setApplyLoading(false);
        setShowApplyModal(false);
    };

    const handleDownloadOptimized = () => {
        if (!currentResult) return;
        if (agentManaged?.isManagedByAgent) {
            showToast('Your assigned career agent is currently managing this feature on your behalf.', 'error');
            return;
        }

        // Build query params to indicate this is from job-match flow
        const queryParams = new URLSearchParams();
        if (currentResult.id) {
            queryParams.set('jobMatchResultId', currentResult.id.toString());
        }

        navigate(`/resume-builder/job-optimizer/input?${queryParams.toString()}`, {
            state: {
                resumeId: currentResult.resumeId,
                jobTitle: currentResult.jobTitle,
                jobDescription: currentResult.jobDescription,
                jobMatchResultId: currentResult.id,
                trackedJobId: currentResult.jobId,
            },
        });
    };

    if (!currentResult) {
        return (
            <div className="min-h-screen bg-[#F6F5EE] font-jakarta">
                <DashboardNavbar />
                <div className="flex items-center justify-center py-32 text-gray-400">
                    <div className="w-6 h-6 border-2 border-emerald-400 border-t-transparent rounded-full animate-spin mr-3" />
                    Loading results...
                </div>
            </div>
        );
    }

    const analysis = currentResult.aiAnalysis;
    const score = currentResult.matchScore ?? 0;
    const skillScore = currentResult.skillMatchScore ?? analysis?.skillMatchScore ?? 0;
    const expScore = currentResult.experienceMatchScore ?? analysis?.experienceMatchScore ?? 0;
    const kwScore = currentResult.keywordMatchScore ?? analysis?.keywordMatchScore ?? 0;
    const matchedSkills = analysis?.skillInventoryAnalysis?.matched || analysis?.matchedSkills || [];
    const missingSkills = analysis?.skillInventoryAnalysis?.missing || analysis?.missingSkills || [];
    const advice = analysis?.optimizationAdvice || [];

    return (
        <div className="min-h-screen bg-[#F6F5EE] font-jakarta">
            <DashboardNavbar />
            <main className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">

                {/* ── Header ──────────────────────────────────────────────── */}
                <div className="flex items-center justify-between">
                    <button
                        onClick={() => navigate('/jobmatch')}
                        className="flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-800 transition-colors"
                    >
                        <ChevronLeft size={16} /> Back to Job compass
                    </button>
                    <div className="flex items-center gap-2 bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-1.5">
                        <span className="w-5 h-5 rounded-full bg-emerald-500 flex items-center justify-center">
                            <svg width="10" height="10" viewBox="0 0 10 10" fill="none">
                                <path d="M2 5l2.5 2.5 4-4" stroke="white" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                            </svg>
                        </span>
                        <span className="text-xs font-bold text-emerald-700">AI Status · Analysis Complete</span>
                    </div>
                </div>

                <div>
                    <h1 className="text-2xl font-extrabold text-gray-900">AI Job Match Results</h1>
                    <p className="text-sm text-gray-500 mt-1">
                        Analysis for{' '}
                        <span className="text-emerald-600 font-semibold">{currentResult.jobTitle || 'your job'}</span>
                        {currentResult.companyName && (
                            <> at <span className="text-emerald-600 font-semibold">{currentResult.companyName}</span></>
                        )}
                    </p>
                </div>

                {/* ── Score Section ────────────────────────────────────────── */}
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                    {/* Overall Score */}
                    <div className="md:col-span-1 bg-white rounded-2xl border border-gray-100 shadow-sm p-6 flex flex-col items-center justify-center text-center">
                        <ScoreRingLarge score={score} />
                        <p className="mt-3 font-extrabold text-gray-900 text-lg">{getScoreLabel(score)}</p>
                        <p className="text-xs text-gray-400 mt-1 leading-relaxed">{getScoreSubtext(score)}</p>
                    </div>

                    {/* Metric Cards */}
                    <div className="md:col-span-3 grid grid-cols-1 sm:grid-cols-3 gap-4">
                        <MetricCard
                            label="SKILL MATCH"
                            value={skillScore}
                            tag={skillScore >= 80 ? '+12% vs avg' : undefined}
                        />
                        <MetricCard
                            label="EXPERIENCE"
                            value={expScore}
                            tag="AI Assessment"
                            tagColor="text-blue-600 bg-blue-50"
                        />
                        <MetricCard
                            label="KEYWORDS"
                            value={kwScore}
                            tag="Optimized"
                            tagColor="text-purple-600 bg-purple-50"
                        />
                    </div>
                </div>

                {/* ── Skill Inventory & Advice ─────────────────────────────── */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {/* Skill Inventory */}
                    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
                        <h3 className="font-bold text-gray-900 mb-4 flex items-center gap-2">
                            <span className="text-base">📋</span> Skill Inventory Analysis
                        </h3>

                        {/* Matched */}
                        <div className="mb-4">
                            <div className="flex items-center justify-between mb-2">
                                <span className="text-xs font-semibold text-gray-600 uppercase tracking-wider">
                                    Matched Skills ({matchedSkills.length})
                                </span>
                                <span className="text-xs font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full">
                                    Well Covered
                                </span>
                            </div>
                            <div className="flex flex-wrap gap-1.5">
                                {matchedSkills.length > 0 ? (
                                    matchedSkills.map((skill: string, i: number) => (
                                        <span
                                            key={i}
                                            className="inline-flex items-center gap-1 px-2.5 py-1 bg-emerald-50 text-emerald-700 rounded-lg text-xs font-medium border border-emerald-100"
                                        >
                                            <CheckCircle2 size={10} /> {skill}
                                        </span>
                                    ))
                                ) : (
                                    <span className="text-xs text-gray-400">No matched skills data</span>
                                )}
                            </div>
                        </div>

                        {/* Missing */}
                        <div>
                            <div className="flex items-center justify-between mb-2">
                                <span className="text-xs font-semibold text-gray-600 uppercase tracking-wider">
                                    Missing Skills ({missingSkills.length})
                                </span>
                                {missingSkills.length > 0 && (
                                    <span className="text-xs font-bold text-red-600 bg-red-50 px-2 py-0.5 rounded-full">
                                        Action Required
                                    </span>
                                )}
                            </div>
                            <div className="flex flex-wrap gap-1.5">
                                {missingSkills.length > 0 ? (
                                    missingSkills.map((skill: string, i: number) => (
                                        <span
                                            key={i}
                                            className="inline-flex items-center gap-1 px-2.5 py-1 bg-red-50 text-red-600 rounded-lg text-xs font-medium border border-red-100"
                                        >
                                            <AlertTriangle size={10} /> {skill}
                                        </span>
                                    ))
                                ) : (
                                    <span className="text-xs text-gray-400">No missing skills — great job!</span>
                                )}
                            </div>
                        </div>
                    </div>

                    {/* AI Advice */}
                    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
                        <h3 className="font-bold text-gray-900 mb-4 flex items-center gap-2">
                            <span className="text-base">💡</span> AI Optimization Advice
                        </h3>
                        <div className="space-y-3">
                            {advice.length > 0 ? (
                                advice.map((tip: string, i: number) => (
                                    <div key={i} className="flex items-start gap-2.5">
                                        <span className="shrink-0 w-5 h-5 rounded-full bg-emerald-100 flex items-center justify-center mt-0.5">
                                            <svg width="10" height="10" viewBox="0 0 10 10" fill="none">
                                                <path d="M5 1v4l2.5 2.5" stroke="#059669" strokeWidth="1.5" strokeLinecap="round" />
                                            </svg>
                                        </span>
                                        <p className="text-xs text-gray-700 leading-relaxed">{tip}</p>
                                    </div>
                                ))
                            ) : (
                                <p className="text-xs text-gray-400">
                                    No optimization advice available for this analysis.
                                </p>
                            )}
                        </div>

                        {/* Panda note */}
                        {score >= 75 && (
                            <div className="mt-4 bg-amber-50 border border-amber-100 rounded-xl p-3 flex items-start gap-2.5">
                                <span className="text-lg shrink-0">🐼</span>
                                <p className="text-xs text-amber-800 leading-relaxed">
                                    "You're almost there! Use the download button below to get an optimized version of your resume automatically."
                                </p>
                            </div>
                        )}
                    </div>
                </div>

                {/* ── Actions ──────────────────────────────────────────────── */}
                <div className="flex flex-col sm:flex-row items-center gap-3 justify-center pb-4">
                    <button
                        onClick={handleDownloadOptimized}
                        className={`inline-flex items-center gap-2 px-7 py-3 rounded-xl font-bold transition-all shadow-md text-sm ${agentManaged?.isManagedByAgent ? 'bg-gray-300 text-gray-500 cursor-not-allowed shadow-none opacity-50' : 'bg-gray-900 hover:bg-gray-800 text-white hover:shadow-lg'}`}
                    >
                        <Download size={16} /> {agentManaged?.isManagedByAgent ? 'Handled by Agent' : 'Personalized AI Resume'}
                    </button>

                    {/* Case 1 – manual paste: show Mark as Applied */}
                    {!isSavedJob && (
                        <button
                            onClick={handleApplyClick}
                            disabled={currentResult.isApplied}
                            className={`inline-flex items-center gap-2 px-7 py-3 rounded-xl font-bold transition-all shadow-md hover:shadow-lg text-sm ${currentResult.isApplied
                                ? 'bg-gray-100 text-gray-400 cursor-not-allowed'
                                : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                                }`}
                        >
                            <Bookmark size={16} />
                            {currentResult.isApplied ? 'Applied ✓' : 'Mark as Applied'}
                        </button>
                    )}

                    {/* Case 2 – saved job: show Apply Now (opens external link) */}
                    {isSavedJob && (
                        <button
                            onClick={handleApplyClick}
                            disabled={currentResult.isApplied}
                            className={`inline-flex items-center gap-2 px-7 py-3 rounded-xl font-bold transition-all shadow-md hover:shadow-lg text-sm ${currentResult.isApplied
                                ? 'bg-gray-100 text-gray-400 cursor-not-allowed'
                                : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                                }`}
                        >
                            <ExternalLink size={16} />
                            {currentResult.isApplied ? 'Applied ✓' : 'Apply Now'}
                        </button>
                    )}
                </div>
            </main>

            {/* ── Confirmation Modal ──────────────────────────────────── */}
            {showApplyModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm">
                    <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm mx-4 p-6 relative">
                        <button
                            onClick={() => setShowApplyModal(false)}
                            className="absolute top-4 right-4 text-gray-400 hover:text-gray-600 transition-colors"
                        >
                            <X size={18} />
                        </button>

                        {isSavedJob ? (
                            /* Case 2 – Saved job: open external link + track */
                            <>
                                <div className="flex items-center gap-3 mb-4">
                                    <div className="w-10 h-10 rounded-full bg-emerald-100 flex items-center justify-center shrink-0">
                                        <ExternalLink size={18} className="text-emerald-600" />
                                    </div>
                                    <div>
                                        <h3 className="font-bold text-gray-900 text-base">Apply to this Job</h3>
                                        <p className="text-xs text-gray-500">The job link will open in a new tab</p>
                                    </div>
                                </div>
                                <p className="text-sm text-gray-700 mb-6">
                                    Confirm to open the application page for{' '}
                                    <span className="font-semibold text-gray-900">{currentResult.jobTitle || 'this job'}</span>
                                    {currentResult.companyName && (
                                        <> at <span className="font-semibold text-gray-900">{currentResult.companyName}</span></>
                                    )}
                                    . This will also be tracked as <span className="font-semibold text-emerald-700">Applied</span> in your My Jobs tracker.
                                </p>
                            </>
                        ) : (
                            /* Case 1 – Manual: mark as applied on-site */
                            <>
                                <div className="flex items-center gap-3 mb-4">
                                    <div className="w-10 h-10 rounded-full bg-emerald-100 flex items-center justify-center shrink-0">
                                        <Bookmark size={18} className="text-emerald-600" />
                                    </div>
                                    <div>
                                        <h3 className="font-bold text-gray-900 text-base">Mark as Applied</h3>
                                        <p className="text-xs text-gray-500">This will be tracked in My Jobs</p>
                                    </div>
                                </div>
                                <p className="text-sm text-gray-700 mb-6">
                                    Have you applied for{' '}
                                    <span className="font-semibold text-gray-900">{currentResult.jobTitle || 'this job'}</span>?
                                    {' '}Confirming will add it to your <span className="font-semibold text-emerald-700">Applied</span> tracker.
                                </p>
                            </>
                        )}

                        <div className="flex gap-3">
                            <button
                                onClick={() => setShowApplyModal(false)}
                                className="flex-1 py-2.5 rounded-xl border border-gray-200 text-sm font-semibold text-gray-600 hover:bg-gray-50 transition-colors"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={handleConfirmApply}
                                disabled={applyLoading}
                                className="flex-1 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold transition-colors disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                            >
                                {applyLoading ? (
                                    <><div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" /> Saving...</>
                                ) : isSavedJob ? (
                                    <><ExternalLink size={15} /> Open & Track Applied</>
                                ) : (
                                    <><CheckCircle2 size={15} /> Yes, I Applied</>
                                )}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default JobMatchResults;
