import React, { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@clerk/clerk-react';
import { useDispatch, useSelector } from 'react-redux';
import { ChevronLeft, CheckCircle2, AlertTriangle, TrendingUp } from 'lucide-react';
import DashboardNavbar from '../../../components/layout/DashboardNavbar';
import type { AppDispatch, RootState } from '../../../store';
import {
    fetchJobMatchHistory,
    fetchHistoryDetail,
    setSelectedHistoryId,
} from '../../../store/slices/jobMatchSlice';
import type { JobMatchResult } from '../../../services/jobMatchApi';
import { formatUtcToLocal } from '../../../lib/dateTime';

// ─── Helpers ──────────────────────────────────────────────────────────────────

const getScoreColor = (score: number) => {
    if (score >= 80) return '#059669';
    if (score >= 65) return '#D97706';
    return '#DC2626';
};

const getScoreBg = (score: number) => {
    if (score >= 80) return 'bg-emerald-100 text-emerald-700';
    if (score >= 65) return 'bg-amber-100 text-amber-700';
    return 'bg-red-100 text-red-700';
};

const getMatchLabel = (score: number) => {
    if (score >= 80) return 'Excellent Fit';
    if (score >= 65) return 'Good Fit';
    if (score >= 50) return 'Average Fit';
    return 'Needs Improvement';
};

const formatDate = (iso?: string | null) => {
    if (!iso) return '—';
    return formatUtcToLocal(iso, { format: 'MMM D, YYYY', fallback: '—' });
};

// ─── Mini Score Ring ─────────────────────────────────────────────────────────

const ScoreRing: React.FC<{ score: number; size?: number }> = ({ score, size = 48 }) => {
    const sw = 3.5;
    const r = (size - sw * 2) / 2;
    const circ = 2 * Math.PI * r;
    const offset = circ - (score / 100) * circ;
    const color = getScoreColor(score);
    return (
        <div className="relative flex items-center justify-center shrink-0" style={{ width: size, height: size }}>
            <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90 absolute">
                <circle cx={size / 2} cy={size / 2} r={r} stroke="#F3F4F6" strokeWidth={sw} fill="none" />
                <circle cx={size / 2} cy={size / 2} r={r} stroke={color} strokeWidth={sw}
                    strokeLinecap="round" strokeDasharray={circ} strokeDashoffset={offset} fill="none" />
            </svg>
            <span className="text-[10px] font-bold text-gray-800 z-10">{score}%</span>
        </div>
    );
};

// ─── Detail Panel ─────────────────────────────────────────────────────────────

const DetailPanel: React.FC<{ result: JobMatchResult | null; loading: boolean }> = ({ result, loading }) => {
    if (loading) {
        return (
            <div className="flex items-center justify-center py-24 text-gray-400">
                <div className="w-5 h-5 border-2 border-emerald-400 border-t-transparent rounded-full animate-spin mr-2" />
                Loading...
            </div>
        );
    }

    if (!result) {
        return (
            <div className="flex flex-col items-center justify-center py-24 text-center text-gray-400 px-6">
                <TrendingUp size={40} className="mb-3 text-gray-200" />
                <p className="font-semibold text-gray-500">Select a match to view details</p>
                <p className="text-xs mt-1">Click any job match from the list to see the full analysis</p>
            </div>
        );
    }

    const analysis = result.aiAnalysis;
    const score = result.matchScore ?? 0;
    const skillScore = result.skillMatchScore ?? analysis?.skillMatchScore ?? 0;
    const expScore = result.experienceMatchScore ?? analysis?.experienceMatchScore ?? 0;
    const kwScore = result.keywordMatchScore ?? analysis?.keywordMatchScore ?? 0;
    const matchedSkills = analysis?.skillInventoryAnalysis?.matched || analysis?.matchedSkills || [];
    const missingSkills = analysis?.skillInventoryAnalysis?.missing || analysis?.missingSkills || [];
    const advice = analysis?.optimizationAdvice || [];

    return (
        <div className="space-y-5 p-5">
            {/* Header */}
            <div>
                <h3 className="font-extrabold text-gray-900 text-base">{result.jobTitle}</h3>
                {result.companyName && <p className="text-sm text-gray-500">{result.companyName}</p>}
                <p className="text-xs text-gray-400 mt-0.5">{formatDate(result.createdOn)}</p>
            </div>

            {/* Score Summary */}
            <div className="flex items-center gap-4 bg-gray-50 rounded-xl p-4">
                <ScoreRing score={score} size={56} />
                <div>
                    <p className="font-bold text-gray-900">{getMatchLabel(score)}</p>
                    <p className="text-xs text-gray-400 mt-0.5">Overall Match Score</p>
                </div>
            </div>

            {/* Metrics */}
            <div className="grid grid-cols-3 gap-2">
                {[
                    { label: 'Skills', value: skillScore },
                    { label: 'Experience', value: expScore },
                    { label: 'Keywords', value: kwScore },
                ].map((m, i) => (
                    <div key={i} className="bg-gray-50 rounded-lg p-2.5 text-center">
                        <p className="text-lg font-extrabold text-gray-900">{m.value}%</p>
                        <p className="text-[10px] text-gray-400">{m.label}</p>
                        <div className="h-1 w-full bg-gray-200 rounded-full mt-1.5 overflow-hidden">
                            <div className="h-full rounded-full" style={{ width: `${m.value}%`, backgroundColor: getScoreColor(m.value) }} />
                        </div>
                    </div>
                ))}
            </div>

            {/* Skill Alignment */}
            {(matchedSkills.length > 0 || missingSkills.length > 0) && (
                <div>
                    <p className="text-xs font-bold text-gray-700 uppercase tracking-wider mb-2">Skill Alignment</p>
                    {matchedSkills.length > 0 && (
                        <div className="mb-2">
                            <p className="text-[10px] text-gray-400 mb-1">Matched</p>
                            <div className="flex flex-wrap gap-1">
                                {matchedSkills.slice(0, 8).map((s: string, i: number) => (
                                    <span key={i} className="px-2 py-0.5 bg-emerald-50 text-emerald-700 text-[10px] rounded-full border border-emerald-100 inline-flex items-center gap-1">
                                        <CheckCircle2 size={8} /> {s}
                                    </span>
                                ))}
                                {matchedSkills.length > 8 && (
                                    <span className="text-[10px] text-gray-400">+{matchedSkills.length - 8} more</span>
                                )}
                            </div>
                        </div>
                    )}
                    {missingSkills.length > 0 && (
                        <div>
                            <p className="text-[10px] text-gray-400 mb-1">Missing Keywords</p>
                            <div className="flex flex-wrap gap-1">
                                {missingSkills.slice(0, 5).map((s: string, i: number) => (
                                    <span key={i} className="px-2 py-0.5 bg-red-50 text-red-600 text-[10px] rounded-full border border-red-100 inline-flex items-center gap-1">
                                        <AlertTriangle size={8} /> {s}
                                    </span>
                                ))}
                            </div>
                        </div>
                    )}
                </div>
            )}

            {/* Optimization Suggestions */}
            {advice.length > 0 && (
                <div>
                    <p className="text-xs font-bold text-gray-700 uppercase tracking-wider mb-2">Optimization Suggestions</p>
                    <ul className="space-y-2">
                        {advice.slice(0, 4).map((tip: string, i: number) => (
                            <li key={i} className="flex items-start gap-2">
                                <span className="shrink-0 w-4 h-4 rounded-full bg-emerald-100 flex items-center justify-center mt-0.5">
                                    <svg width="8" height="8" viewBox="0 0 8 8" fill="none">
                                        <path d="M1.5 4l2 2 3-3" stroke="#059669" strokeWidth="1.5" strokeLinecap="round" />
                                    </svg>
                                </span>
                                <p className="text-[11px] text-gray-600 leading-relaxed">{tip}</p>
                            </li>
                        ))}
                    </ul>
                </div>
            )}
        </div>
    );
};

// ─── Page ─────────────────────────────────────────────────────────────────────

export const JobMatchHistory: React.FC = () => {
    const navigate = useNavigate();
    const { getToken } = useAuth();
    const dispatch = useDispatch<AppDispatch>();

    const { history, historyLoading, selectedHistoryId, selectedHistoryResult, selectedHistoryLoading } =
        useSelector((s: RootState) => s.jobMatch);

    useEffect(() => {
        const load = async () => {
            const token = await getToken();
            if (token) dispatch(fetchJobMatchHistory({ token }));
        };
        void load();
    }, [getToken, dispatch]);

    const handleSelectItem = async (id: number) => {
        dispatch(setSelectedHistoryId(id));
        const token = await getToken();
        if (token) dispatch(fetchHistoryDetail({ id, token }));
    };

    return (
        <div className="min-h-screen bg-[#F6F5EE] font-['Plus_Jakarta_Sans',sans-serif]">
            <DashboardNavbar />
            <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-4">

                {/* Header */}
                <div className="flex items-center gap-3">
                    <button
                        onClick={() => navigate('/job-match')}
                        className="flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-800 transition-colors"
                    >
                        <ChevronLeft size={16} /> Back to Job Match Hub
                    </button>
                </div>

                <div className="flex items-center justify-between">
                    <div>
                        <h1 className="text-2xl font-extrabold text-gray-900">Job Match History</h1>
                        <p className="text-sm text-gray-500 mt-0.5">Review all your previous AI job match analyses</p>
                    </div>
                    <button
                        onClick={() => navigate('/job-match/analyze')}
                        className="inline-flex items-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white px-5 py-2 rounded-xl font-bold text-sm transition-colors shadow-sm"
                    >
                        ✨ New Analysis
                    </button>
                </div>

                {/* Split Panel */}
                <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden" style={{ minHeight: 600 }}>
                    <div className="grid grid-cols-1 md:grid-cols-5 h-full">

                        {/* Left: List */}
                        <div className="md:col-span-2 border-r border-gray-100 overflow-y-auto" style={{ maxHeight: 700 }}>
                            {historyLoading ? (
                                <div className="flex items-center justify-center py-24 text-gray-400">
                                    <div className="w-5 h-5 border-2 border-emerald-400 border-t-transparent rounded-full animate-spin mr-2" />
                                    Loading...
                                </div>
                            ) : history.length === 0 ? (
                                <div className="flex flex-col items-center justify-center py-24 text-center px-6">
                                    <span className="text-4xl mb-3">🤖</span>
                                    <p className="font-semibold text-gray-500 text-sm">No history yet</p>
                                    <p className="text-xs text-gray-400 mt-1 mb-4">Run your first AI job match to see results here.</p>
                                    <button
                                        onClick={() => navigate('/job-match/analyze')}
                                        className="text-xs text-emerald-600 font-semibold hover:text-emerald-700"
                                    >
                                        Start Analysis →
                                    </button>
                                </div>
                            ) : (
                                <div>
                                    <div className="px-4 py-3 border-b border-gray-100 sticky top-0 bg-white z-10">
                                        <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider">
                                            {history.length} Match{history.length !== 1 ? 'es' : ''}
                                        </p>
                                    </div>
                                    {history.map((item: JobMatchResult) => {
                                        const score = item.matchScore ?? 0;
                                        const isSelected = selectedHistoryId === item.id;
                                        return (
                                            <button
                                                key={item.id}
                                                onClick={() => handleSelectItem(item.id)}
                                                className={`w-full text-left px-4 py-3.5 border-b border-gray-50 transition-colors ${
                                                    isSelected ? 'bg-emerald-50 border-l-2 border-l-emerald-500' : 'hover:bg-gray-50'
                                                }`}
                                            >
                                                <div className="flex items-center gap-3">
                                                    <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-gray-100 to-gray-200 flex items-center justify-center text-sm shrink-0">
                                                        🏢
                                                    </div>
                                                    <div className="flex-1 min-w-0">
                                                        <p className="font-semibold text-gray-900 text-xs truncate">{item.jobTitle || 'Untitled'}</p>
                                                        <p className="text-[10px] text-gray-400 truncate">{item.companyName || '—'}</p>
                                                        <p className="text-[10px] text-gray-300 mt-0.5">{formatDate(item.createdOn)}</p>
                                                    </div>
                                                    <div className="shrink-0 flex flex-col items-center gap-1">
                                                        <ScoreRing score={score} size={40} />
                                                        <span className={`text-[8px] font-bold px-1.5 py-0.5 rounded-full ${getScoreBg(score)}`}>
                                                            {score >= 65 ? 'Good' : 'Low'}
                                                        </span>
                                                    </div>
                                                </div>
                                            </button>
                                        );
                                    })}
                                </div>
                            )}
                        </div>

                        {/* Right: Detail */}
                        <div className="md:col-span-3 overflow-y-auto" style={{ maxHeight: 700 }}>
                            <DetailPanel result={selectedHistoryResult} loading={selectedHistoryLoading} />

                            {/* View Full Report */}
                            {selectedHistoryResult && (
                                <div className="px-5 pb-5">
                                    <button
                                        onClick={() => navigate(`/job-match/results/${selectedHistoryResult.id}`)}
                                        className="w-full bg-emerald-600 hover:bg-emerald-700 text-white py-2.5 rounded-xl font-bold text-sm transition-colors"
                                    >
                                        View Full Report →
                                    </button>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            </main>
        </div>
    );
};

export default JobMatchHistory;
