import React, { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { useAuth } from "@clerk/clerk-react";
import { useSelector } from "react-redux";
import {
    CheckCircle2,
    ChevronLeft,
    XCircle,
    AlertTriangle,
    TrendingUp,
    Sparkles,
    Check,
    RefreshCw
} from "lucide-react";
import { atsApi, type AtsHistoryItem, type AtsIssue, type AtsAnalysisResult } from "../../../services/atsApi";
import type { RootState } from "../../../store";
import { useSubscriptionUsage } from "../../../hooks/useSubscriptionUsage";
import { formatUtcToLocal } from "../../../lib/dateTime";

type PlanTier = "free" | "basic" | "premium";

interface AtsReportLocationState {
    from_editor?: boolean;
    editor_resume_id?: number;
}

const SECTION_CARD_BASE = "rounded-2xl border border-[#E8E6DA] bg-white p-4 md:p-6 shadow-sm";

const normalizePlan = (raw?: string | null): PlanTier => {
    const value = (raw || "").toLowerCase();
    if (value.includes("premium") || value.includes("pro")) return "premium";
    if (value.includes("basic")) return "basic";
    return "free";
};

const clampScore = (value: number): number => Math.max(0, Math.min(100, Math.round(value)));

const formatRunDate = (iso?: string): string => {
    if (!iso) return "";
    return formatUtcToLocal(iso, { format: "MMM D, YYYY h:mm A", fallback: "" });
};

const getErrorMessage = (err: unknown): string => {
    if (typeof err === "object" && err !== null) {
        const e = err as { response?: { data?: { message?: string } }; message?: string };
        return e.response?.data?.message || e.message || "Failed to load report";
    }
    return "Failed to load report";
};

const toneDotClass = (score: number, max: number): string => {
    const pct = (score / max) * 100;
    if (pct >= 80) return "bg-emerald-500";
    if (pct >= 50) return "bg-amber-500";
    return "bg-rose-500";
};

const ScoreRing: React.FC<{ score: number }> = ({ score }) => {
    const size = 140;
    const stroke = 10;
    const radius = (size - stroke) / 2;
    const circumference = 2 * Math.PI * radius;
    const offset = circumference - (clampScore(score) / 100) * circumference;
    const tone = score >= 80 ? "#059669" : score >= 50 ? "#FACC15" : "#EF4444";

    return (
        <div className="relative flex items-center justify-center">
            <svg width={size} height={size} className="-rotate-90">
                <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="#E5E7EB" strokeWidth={stroke} />
                <circle
                    cx={size / 2}
                    cy={size / 2}
                    r={radius}
                    fill="none"
                    stroke={tone}
                    strokeWidth={stroke}
                    strokeDasharray={circumference}
                    strokeDashoffset={offset}
                    strokeLinecap="round"
                    className="transition-all duration-700 ease-out"
                />
            </svg>
            <div className="absolute text-center flex flex-col items-center">
                <span className="text-4xl font-black text-gray-900 leading-none">
                    {clampScore(score)}
                    <span className="text-xl font-bold text-gray-500">/100</span>
                </span>
                <span className="text-[10px] font-bold text-gray-400 mt-1 uppercase tracking-widest">SCORE</span>
            </div>
        </div>
    );
};

const ProgressBar: React.FC<{ score: number; max: number; colorClass?: string }> = ({ score, max, colorClass }) => {
    const pct = clampScore((score / max) * 100);
    const bg = colorClass || (pct >= 80 ? "bg-emerald-600" : pct >= 50 ? "bg-amber-500" : "bg-rose-500");
    return (
        <div className="h-2 w-full overflow-hidden rounded-full bg-gray-100">
            <div className={`h-full rounded-full ${bg} transition-all duration-700`} style={{ width: `${pct}%` }} />
        </div>
    );
};

export const AtsReportPage: React.FC = () => {
    const { resumeId } = useParams<{ resumeId: string }>();
    const navigate = useNavigate();
    const location = useLocation();
    const { getToken } = useAuth();
    const { usage } = useSubscriptionUsage();

    const profileSubscription = useSelector((state: RootState) => state.user.profile?.subscription);
    const billingPlanName = useSelector((state: RootState) => {
        const name = state.billing.currentPlan?.name;
        return typeof name === "string" ? name : undefined;
    });

    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [report, setReport] = useState<AtsAnalysisResult | null>(null);
    const [meta, setMeta] = useState<{ resume_name: string; score: number; analyzed_on?: string } | null>(null);
    const [history, setHistory] = useState<AtsHistoryItem[]>([]);
    const [selectedRunId, setSelectedRunId] = useState<number | null>(null);
    const [retryCount, setRetryCount] = useState(0);

    const state = (location.state as AtsReportLocationState | null) ?? null;
    const fromEditor = state?.from_editor === true;
    const editorResumeId = state?.editor_resume_id;

    const runIdParam = useMemo(() => {
        const raw = new URLSearchParams(location.search).get("runId");
        if (!raw) return null;
        const parsed = Number(raw);
        return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
    }, [location.search]);

    const activePlan = useMemo(() => normalizePlan(billingPlanName || profileSubscription), [billingPlanName, profileSubscription]);

    useEffect(() => {
        window.scrollTo({ top: 0, behavior: "auto" });
    }, []);

    useEffect(() => {
        const load = async () => {
            if (!resumeId) {
                setError("Missing resume id.");
                setLoading(false);
                return;
            }
            try {
                setLoading(true);
                setError(null);

                const token = await getToken();
                if (!token) {
                    setError("Authentication required.");
                    return;
                }

                const historyPromise = atsApi.fetchHistory(Number(resumeId), token).catch(() => null);
                const reportPromise = runIdParam
                    ? atsApi.fetchReportRun(Number(resumeId), runIdParam, token)
                    : atsApi.fetchReport(Number(resumeId), token);

                const [reportRes, historyRes] = await Promise.all([reportPromise, historyPromise]);
                const data = reportRes.data.data;
                setMeta({
                    resume_name: data.resume_name,
                    score: clampScore(data.score),
                    analyzed_on: data.analyzed_on,
                });
                
                // Use the new payload
                setReport(data.report as unknown as AtsAnalysisResult);

                if (historyRes?.data?.data) {
                    setHistory(historyRes.data.data);
                    const defaultRunId = historyRes.data.data[0]?.run_id ?? null;
                    setSelectedRunId(runIdParam ?? defaultRunId);
                } else {
                    setHistory([]);
                    setSelectedRunId(runIdParam ?? null);
                }
            } catch (err: unknown) {
                setError(getErrorMessage(err));
            } finally {
                setLoading(false);
            }
        };

        void load();
    }, [getToken, resumeId, runIdParam, retryCount]);

    if (loading) {
        return (
            <div className="min-h-screen bg-[#F3F1E4] flex items-center justify-center">
                <div className="h-12 w-12 animate-spin rounded-full border-4 border-emerald-200 border-t-emerald-600" />
            </div>
        );
    }

    if (error || !report || !meta) {
        return (
            <div className="min-h-screen bg-[#F3F1E4] flex flex-col items-center justify-center gap-4 px-4 text-center">
                <p className="text-sm font-semibold text-rose-700">{error || "Report not available"}</p>
                <div className="flex gap-3">
                    <button onClick={() => { setError(null); setLoading(true); setRetryCount(c => c + 1); }} className="rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-bold text-white transition-colors hover:bg-emerald-700">Try Again</button>
                    <button onClick={() => navigate("/dashboard")} className="rounded-xl border border-gray-300 bg-white px-5 py-2.5 text-sm font-bold text-gray-700 transition-colors hover:bg-gray-50">Back to Dashboard</button>
                </div>
            </div>
        );
    }

    const handleRunChange = (nextRunId: number) => {
        if (!resumeId) return;
        setSelectedRunId(nextRunId);
        navigate(`/ats-check/report/${resumeId}?runId=${nextRunId}`, { replace: true, state });
    };

    const breakdown = report.score_breakdown || {};
    const brMetrics = [
        { label: "Resume Structure", obj: breakdown.resume_structure, max: 20 },
        { label: "ATS Compatibility", obj: breakdown.ats_compatibility, max: 15 },
        { label: "Content Quality", obj: breakdown.content_quality, max: 15 },
        { label: "Grammar & Spelling", obj: breakdown.grammar_spelling, max: 10 },
        { label: "Work Experience", obj: breakdown.work_experience, max: 15 },
        { label: "Achievements & Metrics", obj: breakdown.achievements_metrics, max: 10 },
        { label: "Skills Section", obj: breakdown.skills_section, max: 5 },
        { label: "Readability", obj: breakdown.readability, max: 5 },
        { label: "Action Verbs", obj: breakdown.action_verbs, max: 3 },
        { label: "Buzzword Detection", obj: breakdown.buzzwords, max: 2 },
    ];

    const top4Metrics = brMetrics.slice(0, 4);

    return (
        <div className="min-h-screen bg-[#F3F1E4] font-sans pb-20">
            <main className="mx-auto max-w-[1300px] px-4 py-6 sm:px-6 lg:px-8">
                <button
                    onClick={() => navigate(fromEditor && editorResumeId ? `/resume-builder/editor/${editorResumeId}` : "/dashboard")}
                    className="inline-flex items-center gap-1.5 text-sm font-bold text-gray-800 transition-colors hover:text-black mb-6"
                >
                    <ChevronLeft size={16} />
                    {fromEditor ? "Back to Resume Editor" : "Back to Dashboard"}
                </button>

                <div className="grid grid-cols-1 gap-6 lg:grid-cols-[300px_minmax(0,1fr)] xl:grid-cols-[340px_minmax(0,1fr)]">
                    {/* LEFT SIDEBAR */}
                    <aside className="lg:sticky lg:top-6 lg:h-fit space-y-5">
                        <div className={`${SECTION_CARD_BASE} flex flex-col items-center pt-8 pb-6`}>
                            <div className="w-full flex justify-between items-start mb-6 px-1">
                                <span className="text-xs font-bold text-gray-500 tracking-wider">ATS RESUME</span>
                                <span className="text-xs font-bold text-emerald-600 bg-emerald-50 px-3 py-1 rounded-full border border-emerald-200 capitalize">{activePlan} Plan</span>
                            </div>
                            
                            <ScoreRing score={report.overall_score} />
                            
                            <h2 className={`mt-6 text-2xl font-black text-center leading-tight ${report.overall_score >= 80 ? 'text-emerald-600' : report.overall_score >= 50 ? 'text-amber-500' : 'text-rose-500'}`}>
                                {report.ats_readiness?.level || "Strong ATS Readiness"}
                            </h2>
                            <p className="mt-2 text-sm text-gray-500 text-center px-4">
                                {report.ats_readiness?.description || `${report.potential_score?.improvement_points || 9} points within reach. Fix the top items to hit ${report.potential_score?.possible || 84}/100.`}
                            </p>

                            <div className="mt-5 bg-rose-50 text-rose-600 px-4 py-1.5 rounded-full text-xs font-bold border border-rose-100 max-w-[200px] truncate">
                                {meta.resume_name}
                            </div>
                        </div>

                        {history.length > 0 && (
                            <div className={SECTION_CARD_BASE}>
                                <div className="flex justify-between items-center mb-3">
                                    <span className="text-xs font-bold text-gray-500 tracking-wider">SCAN HISTORY</span>
                                    <span className="text-xs text-gray-400">{history.length} runs</span>
                                </div>
                                <select
                                    className="w-full bg-gray-50 border border-gray-200 text-gray-800 text-sm rounded-lg px-3 py-2.5 outline-none focus:ring-2 focus:ring-emerald-500"
                                    value={selectedRunId ?? history[0]?.run_id ?? ""}
                                    onChange={(e) => handleRunChange(Number(e.target.value))}
                                >
                                    {history.map((run) => (
                                        <option key={run.run_id} value={run.run_id}>
                                            {formatRunDate(run.analyzed_on)} · {clampScore(run.score)}/100
                                        </option>
                                    ))}
                                </select>
                                {meta.analyzed_on && <p className="mt-2 text-[11px] text-gray-400">Showing scan from {formatRunDate(meta.analyzed_on)}</p>}
                            </div>
                        )}

                        <div className={SECTION_CARD_BASE}>
                            <h3 className="text-xs font-bold text-gray-500 tracking-wider mb-5">SCORE CONTRIBUTIONS</h3>
                            <div className="space-y-4">
                                {brMetrics.map((m, i) => (
                                    <div key={i}>
                                        <div className="flex justify-between text-sm mb-1.5">
                                            <span className="font-semibold text-gray-800">{m.label}</span>
                                            <span className="font-bold text-amber-600" style={{color: (m.obj?.score / m.max) >= 0.8 ? '#059669' : '#D97706'}}>{m.obj?.score || 0}/{m.max}</span>
                                        </div>
                                        <ProgressBar score={m.obj?.score || 0} max={m.max} />
                                    </div>
                                ))}
                            </div>
                        </div>

                        <div className="space-y-3 pt-2">
                            <button
                                type="button"
                                onClick={() => navigate("/ats-check/analyze")}
                                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 text-sm font-bold text-white shadow-sm transition-all hover:bg-emerald-700 active:translate-y-px"
                            >
                                <RefreshCw size={15} /> Re-Analysis
                            </button>
                            <button
                                type="button"
                                onClick={() => {
                                    const params = new URLSearchParams({
                                        source: 'ats-optimize',
                                        resumeId: String(resumeId ?? ''),
                                    });
                                    if (selectedRunId) params.set('atsRunId', String(selectedRunId));
                                    navigate(`/resume-builder/templates?${params.toString()}`);
                                }}
                                className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-bold text-emerald-700 transition-colors hover:bg-emerald-100"
                            >
                                <Sparkles size={15} /> Optimize My Resume
                            </button>
                        </div>
                    </aside>

                    {/* MAIN CONTENT */}
                    <div className="space-y-5 min-w-0">
                        {/* Executive Summary */}
                        <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-5 md:p-6">
                            <h2 className="text-lg md:text-xl font-bold text-emerald-800 mb-2">{report.executive_summary?.headline || "Strong ATS foundation"}</h2>
                            <p className="text-sm md:text-base text-emerald-700 leading-relaxed">{report.executive_summary?.summary || report.overall_score_calculation}</p>
                        </div>

                        {/* Top 3 Metric Cards */}
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                            <div className="bg-white rounded-2xl border border-gray-200 p-5 shadow-sm text-center">
                                <div className="text-gray-400 mb-2 flex justify-center"><CheckCircle2 size={20}/></div>
                                <div className="text-xs font-bold text-gray-500 tracking-wider mb-2">ATS SCORE</div>
                                <div className="text-3xl font-black text-gray-900 mb-1">{report.overall_score}<span className="text-lg text-gray-400">/100</span></div>
                                <div className="inline-flex bg-emerald-50 text-emerald-700 px-3 py-1 rounded-full text-xs font-bold mt-1">{report.ats_readiness?.level || "Strong Readiness"}</div>
                                <p className="text-xs text-gray-500 mt-3">Earned across 10 weighted categories. See the full breakdown below.</p>
                            </div>
                            <div className="bg-white rounded-2xl border border-gray-200 p-5 shadow-sm text-center">
                                <div className="text-gray-400 mb-2 flex justify-center"><CheckCircle2 size={20}/></div>
                                <div className="text-xs font-bold text-gray-500 tracking-wider mb-2">ATS PARSING CONFIDENCE</div>
                                <div className="text-3xl font-black text-gray-900 mb-1">{report.ats_parseability?.confidence || 89}%</div>
                                <div className="w-full h-1.5 bg-gray-100 rounded-full mt-3 mb-2 mx-auto max-w-[120px]">
                                    <div className="h-full bg-emerald-500 rounded-full" style={{width: `${report.ats_parseability?.confidence || 89}%`}}></div>
                                </div>
                                <p className="text-xs text-gray-500 mt-2">{report.ats_parseability?.sections_detected?.length || 6} core sections detected and parsed cleanly.</p>
                            </div>
                            <div className="bg-emerald-50/50 rounded-2xl border border-emerald-100 p-5 shadow-sm text-center">
                                <div className="text-emerald-400 mb-2 flex justify-center"><TrendingUp size={20}/></div>
                                <div className="text-xs font-bold text-emerald-600 tracking-wider mb-2">POTENTIAL SCORE</div>
                                <div className="text-3xl font-black text-gray-900 mb-1">
                                    <span className="text-gray-400">{report.potential_score?.current || report.overall_score}</span> <span className="text-emerald-500">→</span> {report.potential_score?.possible || 84}<span className="text-lg text-gray-400">/100</span>
                                </div>
                                <p className="text-xs text-gray-600 mt-4">+{report.potential_score?.improvement_points || 9} points available from the fixes listed below.</p>
                            </div>
                        </div>

                        {/* Top 3 Improvement Opportunities */}
                        {report.top_improvements && report.top_improvements.length > 0 && (
                            <div className="pt-2">
                                <h3 className="text-sm font-bold text-gray-500 tracking-wider mb-4 flex items-center gap-2">
                                    <Sparkles size={16} className="text-gray-400" />
                                    TOP IMPROVEMENT OPPORTUNITIES
                                </h3>
                                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                    {report.top_improvements.map((imp, idx) => (
                                        <div key={idx} className={`bg-white rounded-2xl border p-4 shadow-sm ${imp.priority.toLowerCase() === 'high' ? 'border-rose-200' : 'border-gray-200'}`}>
                                            <div className="flex justify-between items-start mb-2">
                                                <h4 className="font-bold text-gray-900 text-sm leading-tight max-w-[80%]">{imp.title}</h4>
                                                <span className="bg-emerald-50 text-emerald-700 px-2 py-0.5 rounded text-xs font-bold shrink-0">+{imp.expected_gain} pts</span>
                                            </div>
                                            <div className={`text-[10px] font-bold uppercase tracking-wider mb-2 ${imp.priority.toLowerCase() === 'high' ? 'text-rose-600' : 'text-amber-600'}`}>{imp.priority} PRIORITY</div>
                                            <p className="text-xs text-gray-600 leading-relaxed">{imp.current_issue}</p>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}

                        {/* Score Breakdown Grid */}
                        <div className={`${SECTION_CARD_BASE} mt-6`}>
                            <div className="flex justify-between items-center mb-6">
                                <div>
                                    <h2 className="text-xl font-bold text-gray-900 mb-1">Score Breakdown</h2>
                                    <p className="text-sm text-gray-500">Exactly how your {report.overall_score}/100 was assigned — every point, by category.</p>
                                </div>
                                <span className="bg-gray-100 text-gray-600 text-xs font-bold px-3 py-1 rounded-full">10 categories</span>
                            </div>
                            
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-12 gap-y-6">
                                {brMetrics.map((m, i) => (
                                    <div key={i}>
                                        <div className="flex justify-between text-sm mb-2">
                                            <span className="font-semibold text-gray-700">{m.label}</span>
                                            <span className="font-bold" style={{color: (m.obj?.score / m.max) >= 0.8 ? '#059669' : ((m.obj?.score / m.max) >= 0.5 ? '#D97706' : '#EF4444')}}>
                                                {m.obj?.score || 0}/{m.max}
                                            </span>
                                        </div>
                                        <ProgressBar score={m.obj?.score || 0} max={m.max} />
                                    </div>
                                ))}
                            </div>
                        </div>

                        {/* ATS Parsing Confidence & Resume Strengths */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 mt-5">
                            <div className={`${SECTION_CARD_BASE} bg-white`}>
                                <div className="flex justify-between items-center mb-3">
                                    <h2 className="text-lg font-bold text-gray-900">ATS Parsing Confidence</h2>
                                    <span className="bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-bold px-2.5 py-1 rounded-full">
                                        {report.ats_parseability?.confidence}% confident
                                    </span>
                                </div>
                                <p className="text-sm text-gray-600 mb-5 leading-relaxed">{report.ats_parseability?.summary}</p>
                                
                                <div className="grid grid-cols-2 gap-3 mb-5">
                                    {report.ats_parseability?.sections_detected?.map((sec, i) => (
                                        <div key={i} className="flex items-center gap-2 bg-emerald-50/50 border border-emerald-100 rounded-lg p-2.5">
                                            <CheckCircle2 size={16} className="text-emerald-500 shrink-0" />
                                            <span className="text-xs font-semibold text-emerald-900 leading-tight">{sec} Detected</span>
                                        </div>
                                    ))}
                                </div>

                                {report.ats_parseability?.risks && report.ats_parseability.risks.length > 0 && (
                                    <div className="bg-amber-50/30 border border-amber-200/60 rounded-xl p-4">
                                        <div className="flex items-center gap-2 text-amber-600 font-bold text-xs uppercase tracking-wider mb-3">
                                            <AlertTriangle size={14} /> PARSING RISKS
                                        </div>
                                        <ul className="space-y-2">
                                            {report.ats_parseability.risks.map((risk, i) => (
                                                <li key={i} className="text-xs text-gray-700 flex items-start gap-2">
                                                    <span className="text-amber-500 mt-0.5">•</span>
                                                    <span className="leading-relaxed">{risk}</span>
                                                </li>
                                            ))}
                                        </ul>
                                    </div>
                                )}
                            </div>

                            <div className={`${SECTION_CARD_BASE} bg-[#F8FAF9] border-emerald-100`}>
                                <h2 className="text-lg font-bold text-gray-900 mb-2 flex items-center gap-2">
                                    <Sparkles size={20} className="text-emerald-600" /> Resume Strengths
                                </h2>
                                <p className="text-sm text-gray-600 mb-5">Keep these — they're already working in your favor.</p>
                                
                                <div className="space-y-3">
                                    {report.resume_strengths?.map((str, i) => (
                                        <div key={i} className="bg-emerald-50/60 border border-emerald-100 rounded-xl p-4">
                                            <div className="flex items-center gap-2 mb-1.5">
                                                <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
                                                <h4 className="font-bold text-emerald-900 text-sm">{str.title}</h4>
                                            </div>
                                            <p className="text-xs text-emerald-800/80 leading-relaxed pl-6">{str.description}</p>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </div>

                        {/* Must-Have Sections */}
                        {report.must_have_sections && (
                            <div className={`${SECTION_CARD_BASE} mt-5`}>
                                <div className="flex justify-between items-end mb-2">
                                    <h2 className="text-xl font-bold text-gray-900">Must-Have Sections</h2>
                                    <span className="bg-emerald-50 text-emerald-700 font-bold text-sm px-3 py-1 rounded-full">{report.must_have_sections.score}/{report.must_have_sections.max} pts</span>
                                </div>
                                <ProgressBar score={report.must_have_sections.score} max={report.must_have_sections.max} colorClass="bg-emerald-600" />
                                <p className="text-sm text-gray-500 mt-4 mb-5">These sections are mandatory for ATS parsing and recruiter readability.</p>
                                
                                <div className="space-y-3">
                                    {report.must_have_sections.items?.map((item: string, i) => (
                                        <div key={i} className="flex items-center justify-between gap-4 p-4 rounded-xl border bg-white border-emerald-100">
                                            <h4 className="font-bold text-sm text-gray-900">{item}</h4>
                                            <div className="shrink-0 flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border bg-emerald-50 border-emerald-200 text-emerald-600">
                                                <CheckCircle2 size={14}/> Clear
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}

                        {/* Recruiter Check */}
                        {report.recruiter_check && (
                            <div className={`${SECTION_CARD_BASE} mt-5 bg-[#FAFAFA]`}>
                                <div className="flex justify-between items-end mb-2">
                                    <h2 className="text-xl font-bold text-gray-900">Recruiter Check</h2>
                                    <span className="bg-amber-50 text-amber-700 font-bold text-sm px-3 py-1 rounded-full">{report.recruiter_check.score}/{report.recruiter_check.max} pts</span>
                                </div>
                                <ProgressBar score={report.recruiter_check.score} max={report.recruiter_check.max} colorClass="bg-amber-500" />
                                <p className="text-sm text-gray-500 mt-4 mb-5">Fast checks recruiters expect to see in the first scan.</p>
                                
                                <div className="space-y-3">
                                    {report.recruiter_check.items?.map((item: string, i) => (
                                        <div key={i} className="flex items-center justify-between gap-4 p-4 rounded-xl border bg-white border-emerald-100">
                                            <h4 className="font-bold text-sm text-gray-900">{item}</h4>
                                            <div className="shrink-0 flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border bg-emerald-50 border-emerald-200 text-emerald-600">
                                                <CheckCircle2 size={14}/> Clear
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}

                        {/* Achievements & Metrics */}
                        {report.achievements_analysis && (
                            <div className={`${SECTION_CARD_BASE} mt-5`}>
                                <div className="flex justify-between items-end mb-2">
                                    <h2 className="text-xl font-bold text-gray-900">Achievements & Metrics</h2>
                                    <span className="bg-rose-50 text-rose-700 font-bold text-sm px-3 py-1 rounded-full">{report.score_breakdown?.achievements_metrics?.score || 0}/10 pts</span>
                                </div>
                                <ProgressBar score={report.score_breakdown?.achievements_metrics?.score || 0} max={10} colorClass="bg-rose-500" />
                                <p className="text-sm text-gray-600 mt-4 mb-6 leading-relaxed">{report.score_breakdown?.achievements_metrics?.feedback}</p>
                                
                                <div className="grid grid-cols-2 gap-4 mb-6">
                                    <div className="bg-rose-50 border border-rose-100 rounded-xl p-4">
                                        <div className="text-xs font-bold text-rose-500 uppercase tracking-wider mb-2">DETECTED METRICS</div>
                                        <div className="text-4xl font-black text-rose-600 mb-1">{report.achievements_analysis.detected_metrics_count}</div>
                                        <div className="text-xs text-rose-700">quantified results found across all bullets</div>
                                    </div>
                                    <div className="bg-emerald-50 border border-emerald-100 rounded-xl p-4">
                                        <div className="text-xs font-bold text-emerald-600 uppercase tracking-wider mb-2">RECOMMENDED MINIMUM</div>
                                        <div className="text-4xl font-black text-emerald-600 mb-1">5</div>
                                        <div className="text-xs text-emerald-700">metrics expected for a strong technical resume</div>
                                    </div>
                                </div>

                                {report.achievements_analysis.examples && report.achievements_analysis.examples.length > 0 && (
                                    <>
                                        <h4 className="font-bold text-sm text-gray-900 mb-3">Before / After — from your actual bullets</h4>
                                        <div className="space-y-4">
                                            {report.achievements_analysis.examples.map((ex: any, i) => (
                                                <div key={i} className="border border-gray-100 rounded-xl overflow-hidden">
                                                    <div className="bg-rose-50/50 p-4 flex gap-4 border-b border-gray-100">
                                                        <span className="text-[10px] font-bold text-rose-600 tracking-wider mt-0.5 shrink-0">CURRENT</span>
                                                        <p className="text-sm text-gray-800 leading-relaxed">{ex.current}</p>
                                                    </div>
                                                    <div className="bg-emerald-50/50 p-4 flex gap-4">
                                                        <span className="text-[10px] font-bold text-emerald-600 tracking-wider mt-0.5 shrink-0">IMPROVED</span>
                                                        <p className="text-sm text-gray-800 leading-relaxed font-medium">{ex.improved}</p>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    </>
                                )}
                            </div>
                        )}

                        {/* Action Verbs */}
                        {report.action_verbs_analysis && (
                            <div className={`${SECTION_CARD_BASE} mt-5`}>
                                <div className="flex justify-between items-end mb-2">
                                    <h2 className="text-xl font-bold text-gray-900">Action Verbs</h2>
                                    <span className="bg-amber-50 text-amber-700 font-bold text-sm px-3 py-1 rounded-full">{report.score_breakdown?.action_verbs?.score || 0}/{report.score_breakdown?.action_verbs?.max || 3} pts</span>
                                </div>
                                <ProgressBar score={report.score_breakdown?.action_verbs?.score || 0} max={report.score_breakdown?.action_verbs?.max || 3} colorClass="bg-amber-500" />
                                <p className="text-sm text-gray-600 mt-4 mb-6 leading-relaxed">{report.score_breakdown?.action_verbs?.summary}</p>
                                
                                {((report.action_verbs_analysis.weak_verbs && report.action_verbs_analysis.weak_verbs.length > 0) || (report.action_verbs_analysis.weak_phrases && report.action_verbs_analysis.weak_phrases.length > 0)) && (
                                    <div className="border border-gray-200 rounded-xl overflow-hidden">
                                        <div className="grid grid-cols-2 bg-gray-50 p-3 border-b border-gray-200">
                                            <div className="text-[10px] font-bold text-gray-500 uppercase tracking-wider">WEAK PHRASE DETECTED</div>
                                            <div className="text-[10px] font-bold text-gray-500 uppercase tracking-wider">RECOMMENDED REPLACEMENTS</div>
                                        </div>
                                        {report.action_verbs_analysis.weak_verbs?.map((item: any, i: number) => (
                                            <div key={i} className="grid grid-cols-2 p-4 border-b border-gray-100 last:border-0 items-center gap-4">
                                                <div className="text-sm text-rose-600 font-medium">"{item.phrase}"</div>
                                                <div className="flex flex-wrap gap-2">
                                                    {item.replacements?.map((repl: string, j: number) => (
                                                        <span key={j} className="bg-emerald-50 text-emerald-700 border border-emerald-100 px-2.5 py-1 rounded text-xs font-semibold">{repl}</span>
                                                    ))}
                                                </div>
                                            </div>
                                        ))}
                                        {(!report.action_verbs_analysis.weak_verbs || report.action_verbs_analysis.weak_verbs.length === 0) && report.action_verbs_analysis.weak_phrases?.map((phrase: string, i: number) => (
                                            <div key={i} className="grid grid-cols-2 p-4 border-b border-gray-100 last:border-0 items-center gap-4">
                                                <div className="text-sm text-rose-600 font-medium">"{phrase}"</div>
                                                <div className="flex flex-wrap gap-2">
                                                    {report.action_verbs_analysis.recommended_replacements?.[i] && (
                                                        <span className="bg-emerald-50 text-emerald-700 border border-emerald-100 px-2.5 py-1 rounded text-xs font-semibold">{report.action_verbs_analysis.recommended_replacements[i]}</span>
                                                    )}
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        )}

                        {/* Buzzwords */}
                        {report.buzzwords_analysis && (
                            <div className={`${SECTION_CARD_BASE} mt-5`}>
                                <div className="flex justify-between items-end mb-2">
                                    <h2 className="text-xl font-bold text-gray-900">Buzzword Detection</h2>
                                    <span className="bg-amber-50 text-amber-700 font-bold text-sm px-3 py-1 rounded-full">{report.score_breakdown?.buzzwords?.score || 0}/{report.score_breakdown?.buzzwords?.max || 2} pts</span>
                                </div>
                                <ProgressBar score={report.score_breakdown?.buzzwords?.score || 0} max={report.score_breakdown?.buzzwords?.max || 2} colorClass="bg-amber-500" />
                                <p className="text-sm text-gray-600 mt-4 mb-4 leading-relaxed">{report.score_breakdown?.buzzwords?.summary}</p>
                                
                                {report.buzzwords_analysis.detected && report.buzzwords_analysis.detected.length > 0 && (
                                    <div className="flex flex-wrap gap-2 mb-6">
                                        {report.buzzwords_analysis.detected.map((bw: string, i: number) => (
                                            <span key={i} className="bg-rose-50 text-rose-600 border border-rose-100 px-3 py-1 rounded-full text-xs font-semibold">"{bw}"</span>
                                        ))}
                                    </div>
                                )}

                                {report.buzzwords_analysis.recommended_replacements && report.buzzwords_analysis.recommended_replacements.length > 0 && (
                                    <div className="space-y-3">
                                        {report.buzzwords_analysis.recommended_replacements.map((item: any, i: number) => (
                                            <div key={i} className="flex gap-4 p-4 rounded-xl bg-rose-50/30 border border-rose-100 items-center">
                                                <div className="text-rose-600 font-semibold text-sm w-1/4 shrink-0">"{item.buzzword}"</div>
                                                <div className="text-gray-400 text-sm">→</div>
                                                <div className="text-gray-700 text-sm">{item.replacement}</div>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        )}

                        {/* General Issues Table if any extra issues */}
                        {report.issues && report.issues.length > 0 && (
                            <div className={`${SECTION_CARD_BASE} mt-5`}>
                                <h2 className="text-xl font-bold text-gray-900 mb-4">Other Findings</h2>
                                <div className="space-y-4">
                                    {report.issues.map((issue, i) => (
                                        <div key={i} className={`p-4 rounded-xl border ${issue.severity === 'high' ? 'bg-rose-50 border-rose-200' : 'bg-amber-50 border-amber-200'}`}>
                                            <div className="flex justify-between items-start mb-2">
                                                <h4 className={`font-bold text-sm ${issue.severity === 'high' ? 'text-rose-800' : 'text-amber-800'}`}>{issue.title}</h4>
                                                <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded ${issue.severity === 'high' ? 'bg-rose-100 text-rose-700' : 'bg-amber-100 text-amber-700'}`}>{issue.severity} PRIORITY</span>
                                            </div>
                                            <p className="text-xs text-gray-700 mb-2">{issue.description}</p>
                                            <p className="text-xs font-semibold text-gray-900"><span className="text-emerald-600">Fix:</span> {issue.recommendation}</p>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}

                    </div>
                </div>
            </main>
        </div>
    );
};

export default AtsReportPage;
