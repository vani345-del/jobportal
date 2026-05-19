import React, { useEffect, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '@clerk/clerk-react';
import { atsApi } from '../../../services/atsApi';
import { atsOptimizeApi, type AtsImprovement } from '../../../services/atsOptimizeApi';

// ─── Types ────────────────────────────────────────────────────────────────────

interface ReviewLocationState {
    sourceResumeId?: number;
    atsRunId?: number;
    beforeScore?: number;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

const TYPE_LABELS: Record<AtsImprovement['type'], { label: string; color: string; bg: string; border: string }> = {
    grammar:      { label: 'Grammar',      color: 'text-blue-700',   bg: 'bg-blue-50',   border: 'border-blue-200' },
    pronoun:      { label: 'Pronoun',      color: 'text-purple-700', bg: 'bg-purple-50', border: 'border-purple-200' },
    buzzword:     { label: 'Buzzword',     color: 'text-amber-700',  bg: 'bg-amber-50',  border: 'border-amber-200' },
    action_verb:  { label: 'Action Verb',  color: 'text-emerald-700',bg: 'bg-emerald-50',border: 'border-emerald-200' },
    summary:      { label: 'Summary',      color: 'text-indigo-700', bg: 'bg-indigo-50', border: 'border-indigo-200' },
    formatting:   { label: 'Formatting',   color: 'text-orange-700', bg: 'bg-orange-50', border: 'border-orange-200' },
    structure:    { label: 'Structure',    color: 'text-rose-700',   bg: 'bg-rose-50',   border: 'border-rose-200' },
};

const SECTION_LABELS: Record<string, string> = {
    experiences: 'Work Experience',
    educations: 'Education',
    skills: 'Skills',
    projects: 'Projects',
    certifications: 'Certifications',
    publications: 'Publications',
    summary: 'Professional Summary',
    headline: 'Headline',
};

const clampScore = (v: number) => Math.max(0, Math.min(100, Math.round(v)));

const ScoreDeltaBadge: React.FC<{ before: number; after: number }> = ({ before, after }) => {
    const delta = after - before;
    if (delta === 0) return null;
    const color = delta > 0 ? 'text-emerald-700 bg-emerald-50 border-emerald-200' : 'text-rose-700 bg-rose-50 border-rose-200';
    return (
        <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-bold ${color}`}>
            {delta > 0 ? '↑' : '↓'} {Math.abs(delta)} pts
        </span>
    );
};

// ─── Page ─────────────────────────────────────────────────────────────────────

export const AtsOptimizeReview: React.FC = () => {
    const { optimizedResumeId } = useParams<{ optimizedResumeId: string }>();
    const navigate = useNavigate();
    const location = useLocation();
    const { getToken } = useAuth();

    const locationState = (location.state as ReviewLocationState) ?? {};
    const storedSourceId = locationState.sourceResumeId;
    const storedAtsRunId = locationState.atsRunId;
    const storedBeforeScore = locationState.beforeScore;

    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [improvements, setImprovements] = useState<AtsImprovement[]>([]);
    const [beforeScore, setBeforeScore] = useState<number | null>(storedBeforeScore ?? null);
    const [afterScore, setAfterScore] = useState<number | null>(null);
    const [optimizedHeadline, setOptimizedHeadline] = useState('');
    const [sourceResumeId, setSourceResumeId] = useState<number | null>(storedSourceId ?? null);
    const [activeFilter, setActiveFilter] = useState<string>('all');
    const [expandedIds, setExpandedIds] = useState<Set<number>>(new Set());

    useEffect(() => {
        if (!optimizedResumeId) return;

        const load = async () => {
            try {
                setLoading(true);
                const token = await getToken();
                if (!token) throw new Error('Authentication required');

                const optId = Number(optimizedResumeId);

                // Fetch improvement list + optimized resume metadata
                const [resultRes] = await Promise.all([
                    atsOptimizeApi.fetchResult(optId, token),
                ]);

                const resultData = resultRes.data.data;
                setImprovements(resultData.improvements || []);
                setOptimizedHeadline(resultData.headline || '');

                // Resolve sourceResumeId (from state or from result)
                const srcId = storedSourceId ?? null;
                if (srcId) setSourceResumeId(srcId);

                // Fetch before score from ATS run if not in state
                let bScore = storedBeforeScore ?? null;
                const runId = storedAtsRunId ?? resultData.source_ats_run_id;
                if (bScore == null && srcId && runId) {
                    try {
                        const runRes = await atsApi.fetchReportRun(srcId, runId, token);
                        bScore = clampScore(runRes.data.data.score);
                        setBeforeScore(bScore);
                    } catch {
                        // best-effort
                    }
                } else if (bScore != null) {
                    setBeforeScore(clampScore(bScore));
                }

                // Estimate after score from improvement count
                // Real recalculation would require re-running the full ATS pipeline.
                // We compute a conservative estimate: each meaningful improvement adds ~2-4 pts.
                const improvementCount = (resultData.improvements || []).length;
                const estimatedLift = Math.min(improvementCount * 3, 25);
                const afterEst = bScore != null
                    ? Math.min(100, clampScore(bScore + estimatedLift))
                    : null;
                setAfterScore(afterEst);

            } catch (err: any) {
                setError(err?.response?.data?.message || err?.message || 'Failed to load review');
            } finally {
                setLoading(false);
            }
        };

        void load();
    }, [optimizedResumeId, getToken, storedSourceId, storedAtsRunId, storedBeforeScore]);

    const typeGroups = React.useMemo(() => {
        const groups: Record<string, AtsImprovement[]> = { all: improvements };
        for (const imp of improvements) {
            if (!groups[imp.type]) groups[imp.type] = [];
            groups[imp.type].push(imp);
        }
        return groups;
    }, [improvements]);

    const filteredImprovements = typeGroups[activeFilter] ?? improvements;

    const toggleExpand = (idx: number) => {
        setExpandedIds((prev) => {
            const next = new Set(prev);
            if (next.has(idx)) next.delete(idx);
            else next.add(idx);
            return next;
        });
    };

    if (loading) {
        return (
            <div className="flex min-h-screen items-center justify-center bg-[#F3F1E4]">
                <div className="flex flex-col items-center gap-3 text-center">
                    <div className="h-12 w-12 animate-spin rounded-full border-4 border-emerald-200 border-t-emerald-600" />
                    <p className="text-sm font-medium text-gray-600">Loading your optimized resume review...</p>
                </div>
            </div>
        );
    }

    if (error) {
        return (
            <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-[#F3F1E4] px-4 text-center">
                <p className="text-sm font-semibold text-rose-700">{error}</p>
                <button
                    onClick={() => navigate('/ats-check')}
                    className="rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-emerald-700"
                >
                    Back to ATS Scanner
                </button>
            </div>
        );
    }

    const uniqueTypes = Array.from(new Set(improvements.map((i) => i.type)));
    const filterOptions = ['all', ...uniqueTypes];

    return (
        <div className="min-h-screen bg-[#F3F1E4]">
            <main className="mx-auto max-w-5xl px-4 py-6 sm:px-6 lg:px-8 md:py-10">

                {/* Back */}
                <button
                    onClick={() => navigate(sourceResumeId ? `/ats-check/report/${sourceResumeId}` : '/ats-check')}
                    className="inline-flex items-center gap-1.5 text-sm font-bold text-gray-700 hover:text-gray-900 transition-colors mb-6"
                >
                    <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                    </svg>
                    Back to ATS Report
                </button>

                {/* Header */}
                <div className="rounded-2xl bg-white border border-gray-200 shadow-sm p-6 mb-6">
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                        <div>
                            <div className="flex items-center gap-2 mb-1">
                                <span className="text-2xl">🐼</span>
                                <h1 className="text-2xl font-extrabold text-gray-900">ATS Optimization Review</h1>
                            </div>
                            <p className="text-sm text-gray-500">
                                {optimizedHeadline || 'Your AI-optimized resume is ready. Review every change below.'}
                            </p>
                        </div>
                        <div className="flex gap-2">
                            <button
                                onClick={() => navigate(`/resume-builder/editor/${optimizedResumeId}`)}
                                className="rounded-xl border border-gray-300 bg-white px-4 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50 transition-colors"
                            >
                                Edit Resume
                            </button>
                            <button
                                onClick={() => navigate(`/resume-builder/success/${optimizedResumeId}`)}
                                className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 transition-colors flex items-center gap-2"
                            >
                                <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                                </svg>
                                Download Resume
                            </button>
                        </div>
                    </div>
                </div>

                {/* Score Comparison */}
                {(beforeScore != null || afterScore != null) && (
                    <div className="rounded-2xl bg-white border border-gray-200 shadow-sm p-6 mb-6">
                        <h2 className="text-lg font-bold text-gray-900 mb-4">ATS Score Impact</h2>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-center">
                            {/* Before */}
                            <div className="text-center rounded-xl border border-rose-200 bg-rose-50 p-4">
                                <p className="text-xs font-bold uppercase tracking-wide text-rose-500 mb-1">Before</p>
                                <p className="text-5xl font-black text-rose-700">
                                    {beforeScore != null ? clampScore(beforeScore) : '—'}
                                </p>
                                <p className="text-xs text-rose-600 mt-1">Original Score</p>
                            </div>

                            {/* Arrow + delta */}
                            <div className="flex flex-col items-center gap-2">
                                <svg className="h-8 w-8 text-emerald-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M13 7l5 5m0 0l-5 5m5-5H6" />
                                </svg>
                                {beforeScore != null && afterScore != null && (
                                    <ScoreDeltaBadge before={beforeScore} after={afterScore} />
                                )}
                                <p className="text-xs text-gray-500 text-center">
                                    Estimated improvement based on {improvements.length} fix{improvements.length !== 1 ? 'es' : ''}
                                </p>
                            </div>

                            {/* After */}
                            <div className="text-center rounded-xl border border-emerald-200 bg-emerald-50 p-4">
                                <p className="text-xs font-bold uppercase tracking-wide text-emerald-500 mb-1">After</p>
                                <p className="text-5xl font-black text-emerald-700">
                                    {afterScore != null ? clampScore(afterScore) : '—'}
                                </p>
                                <p className="text-xs text-emerald-600 mt-1">Optimized Score</p>
                            </div>
                        </div>

                        {/* Progress bars */}
                        {beforeScore != null && afterScore != null && (
                            <div className="mt-5 space-y-2">
                                <div>
                                    <div className="flex justify-between text-xs font-medium text-gray-500 mb-1">
                                        <span>Before</span>
                                        <span>{clampScore(beforeScore)}/100</span>
                                    </div>
                                    <div className="h-2.5 rounded-full bg-gray-100 overflow-hidden">
                                        <div
                                            className="h-full rounded-full bg-rose-400 transition-all duration-700"
                                            style={{ width: `${clampScore(beforeScore)}%` }}
                                        />
                                    </div>
                                </div>
                                <div>
                                    <div className="flex justify-between text-xs font-medium text-gray-500 mb-1">
                                        <span>After (estimated)</span>
                                        <span>{clampScore(afterScore)}/100</span>
                                    </div>
                                    <div className="h-2.5 rounded-full bg-gray-100 overflow-hidden">
                                        <div
                                            className="h-full rounded-full bg-emerald-500 transition-all duration-700"
                                            style={{ width: `${clampScore(afterScore)}%` }}
                                        />
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>
                )}

                {/* Improvements List */}
                <div className="rounded-2xl bg-white border border-gray-200 shadow-sm p-6">
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
                        <h2 className="text-lg font-bold text-gray-900">
                            Changes Made
                            <span className="ml-2 rounded-full border border-gray-200 bg-gray-100 px-2.5 py-0.5 text-sm font-semibold text-gray-600">
                                {improvements.length}
                            </span>
                        </h2>

                        {/* Filter pills */}
                        {filterOptions.length > 1 && (
                            <div className="flex flex-wrap gap-2">
                                {filterOptions.map((opt) => {
                                    const info = opt === 'all' ? null : TYPE_LABELS[opt as AtsImprovement['type']];
                                    const count = opt === 'all' ? improvements.length : (typeGroups[opt]?.length ?? 0);
                                    return (
                                        <button
                                            key={opt}
                                            onClick={() => setActiveFilter(opt)}
                                            className={`rounded-full border px-3 py-1 text-xs font-bold transition-colors ${
                                                activeFilter === opt
                                                    ? 'bg-gray-900 border-gray-900 text-white'
                                                    : 'bg-white border-gray-200 text-gray-600 hover:border-gray-400'
                                            }`}
                                        >
                                            {info ? info.label : 'All'} ({count})
                                        </button>
                                    );
                                })}
                            </div>
                        )}
                    </div>

                    {filteredImprovements.length === 0 ? (
                        <div className="text-center py-10">
                            <p className="text-2xl mb-2">🐼</p>
                            <p className="text-gray-500 font-medium">No improvements logged for this filter.</p>
                            <p className="text-sm text-gray-400 mt-1">Try selecting a different category above.</p>
                        </div>
                    ) : (
                        <div className="space-y-3">
                            {filteredImprovements.map((imp, idx) => {
                                const info = TYPE_LABELS[imp.type] ?? { label: imp.type, color: 'text-gray-700', bg: 'bg-gray-50', border: 'border-gray-200' };
                                const sectionLabel = SECTION_LABELS[imp.section] || imp.section;
                                const isExpanded = expandedIds.has(idx);

                                return (
                                    <div
                                        key={idx}
                                        className="rounded-xl border border-gray-200 overflow-hidden"
                                    >
                                        {/* Header row */}
                                        <button
                                            onClick={() => toggleExpand(idx)}
                                            className="w-full flex items-center justify-between gap-3 px-4 py-3 text-left hover:bg-gray-50 transition-colors"
                                        >
                                            <div className="flex items-center gap-3 min-w-0">
                                                <span className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${info.bg} ${info.border} ${info.color}`}>
                                                    {info.label}
                                                </span>
                                                <span className="text-xs font-semibold text-gray-500 shrink-0">
                                                    {sectionLabel}
                                                </span>
                                                <p className="text-sm font-medium text-gray-700 truncate">
                                                    {imp.reason}
                                                </p>
                                            </div>
                                            <svg
                                                className={`h-4 w-4 shrink-0 text-gray-400 transition-transform ${isExpanded ? 'rotate-180' : ''}`}
                                                fill="none" stroke="currentColor" viewBox="0 0 24 24"
                                            >
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                                            </svg>
                                        </button>

                                        {/* Expanded before/after diff */}
                                        {isExpanded && (
                                            <div className="px-4 pb-4 grid grid-cols-1 sm:grid-cols-2 gap-3 border-t border-gray-100 pt-3">
                                                {/* Before */}
                                                <div className="rounded-xl border border-rose-200 bg-rose-50 p-3">
                                                    <p className="text-[10px] font-bold uppercase tracking-wider text-rose-500 mb-1.5">
                                                        ✗ Before
                                                    </p>
                                                    <p className="text-xs leading-relaxed text-rose-800">
                                                        {imp.original || '(no original text)'}
                                                    </p>
                                                </div>

                                                {/* After */}
                                                <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3">
                                                    <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-500 mb-1.5">
                                                        ✓ After
                                                    </p>
                                                    <p className="text-xs leading-relaxed text-emerald-800">
                                                        {imp.improved || '(improved version)'}
                                                    </p>
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>

                {/* Bottom CTA */}
                <div className="mt-6 flex flex-col sm:flex-row gap-3 justify-center">
                    <button
                        onClick={() => navigate(`/resume-builder/editor/${optimizedResumeId}`)}
                        className="rounded-xl border-2 border-gray-300 bg-white px-6 py-3 text-sm font-semibold text-gray-700 hover:bg-gray-50 transition-colors"
                    >
                        Edit Further in Builder
                    </button>
                    <button
                        onClick={() => navigate(`/resume-builder/success/${optimizedResumeId}`)}
                        className="rounded-xl bg-emerald-600 px-8 py-3 text-sm font-bold text-white hover:bg-emerald-700 transition-colors shadow-md flex items-center gap-2 justify-center"
                    >
                        <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                        </svg>
                        Download Optimized Resume
                    </button>
                </div>

            </main>
        </div>
    );
};

export default AtsOptimizeReview;
