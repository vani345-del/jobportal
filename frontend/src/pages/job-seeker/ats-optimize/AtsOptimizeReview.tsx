import React, { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '@clerk/clerk-react';
import { atsApi, type AtsReport } from '../../../services/atsApi';
import { atsOptimizeApi, type AtsImprovement } from '../../../services/atsOptimizeApi';

// ─── Types ────────────────────────────────────────────────────────────────────

interface ReviewLocationState {
    sourceResumeId?: number;
    atsRunId?: number;
    beforeScore?: number;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

const ScoreRing: React.FC<{ score: number; size?: number }> = ({ score, size = 120 }) => {
    const radius = 50;
    const circumference = 2 * Math.PI * radius;
    const strokeDashoffset = circumference - (score / 100) * circumference;
    const color = score >= 60 ? '#10B981' : '#EF4444';

    return (
        <div className="relative flex items-center justify-center">
            <svg width={size} height={size} className="transform -rotate-90">
                <circle
                    cx={size / 2}
                    cy={size / 2}
                    r={radius}
                    fill="none"
                    stroke="#F3F4F6"
                    strokeWidth="7"
                />
                <circle
                    cx={size / 2}
                    cy={size / 2}
                    r={radius}
                    fill="none"
                    stroke={color}
                    strokeWidth="7"
                    strokeLinecap="round"
                    strokeDasharray={circumference}
                    strokeDashoffset={strokeDashoffset}
                    className="transition-all duration-1000 ease-out"
                />
            </svg>
            <div className="absolute flex flex-col items-center">
                <span className="text-xl sm:text-2xl font-bold" style={{ color }}>
                    {score}%
                </span>
                <span className="text-[10px] text-gray-500 uppercase tracking-wide font-semibold">Score</span>
            </div>
        </div>
    );
};

const CATEGORY_MAX = {
    resume_structure: 20,
    formatting_compatibility: 15,
    content_quality: 15,
    grammar_spelling: 10,
    work_experience: 15,
    achievements_metrics: 10,
    skills_section: 5,
    readability: 5,
    action_verbs: 3,
    buzzwords: 2,
} as const;

const CATEGORY_LABELS: Record<keyof typeof CATEGORY_MAX, string> = {
    resume_structure: 'Resume Structure',
    formatting_compatibility: 'Formatting',
    content_quality: 'Content Quality',
    grammar_spelling: 'Grammar and Spelling',
    work_experience: 'Work Experience',
    achievements_metrics: 'Achievements and Metrics',
    skills_section: 'Skills Section',
    readability: 'Readability',
    action_verbs: 'Action Verbs',
    buzzwords: 'Buzzwords',
};

/**
 * Format improvement text — handles both plain text and JSON-stringified skill arrays.
 * Converts [{"name": "X", "category": "Y"}, ...] or {"name":"X"}, {"name":"Y"}, ...
 * to "Y: X1, X2, X3" grouped by category.
 */
const formatImprovementText = (text: string): string => {
    if (!text) return '—';
    const trimmed = text.trim();
    
    // Detect JSON-like content (starts with [ or { and contains "name" or "category")
    if ((trimmed.startsWith('[') || trimmed.startsWith('{')) && 
        (trimmed.includes('"name"') || trimmed.includes('"category"'))) {
        try {
            // If it starts with { but not [, wrap in array brackets so JSON.parse works
            const jsonStr = trimmed.startsWith('{') ? `[${trimmed}]` : trimmed;
            const parsed = JSON.parse(jsonStr);
            if (Array.isArray(parsed) && parsed.length > 0) {
                // Group by category
                const grouped: Record<string, string[]> = {};
                for (const item of parsed) {
                    if (item && typeof item === 'object' && item.name) {
                        const cat = item.category || 'Skills';
                        if (!grouped[cat]) grouped[cat] = [];
                        grouped[cat].push(item.name);
                    }
                }
                const formatted = Object.entries(grouped)
                    .map(([cat, items]) => `${cat}: ${items.join(', ')}`)
                    .join('\n');
                return formatted || trimmed;
            }
        } catch {
            // Not valid JSON, return as-is
        }
    }
    
    return trimmed;
};

const normalizeSection = (value?: string) => (value || '').trim().toLowerCase();

const METRIC_SIGNAL = /%|\b\d+\b|increase|decrease|reduced|improved|saved|grew|raised|cut|boosted|delivered|achieved/i;

const buildImprovementStats = (improvements: AtsImprovement[]) => {
    const byType = {
        grammar: 0,
        pronoun: 0,
        buzzword: 0,
        action_verb: 0,
        summary: 0,
        formatting: 0,
        structure: 0,
    } as Record<AtsImprovement['type'], number>;

    const bySection = {
        experiences: 0,
        skills: 0,
        educations: 0,
        projects: 0,
        certifications: 0,
        publications: 0,
        summary: 0,
        headline: 0,
    } as Record<string, number>;

    let metrics = 0;

    for (const imp of improvements) {
        byType[imp.type] += 1;
        const rawSection = normalizeSection(imp.section);
        const section = rawSection === 'experience' ? 'experiences'
            : rawSection === 'education' ? 'educations'
                : rawSection;
        if (section in bySection) {
            bySection[section] += 1;
        }

        const text = `${imp.original || ''} ${imp.improved || ''} ${imp.reason || ''}`;
        if (section === 'experiences' && METRIC_SIGNAL.test(text)) {
            metrics += 1;
        }
    }

    return { byType, bySection, metrics };
};

const applyCategoryBoost = (base: number, max: number, count: number) => {
    if (count <= 0 || base >= max) return base;
    const remaining = Math.max(0, max - base);
    if (remaining === 0) return base;
    const ratio = Math.min(0.75, 0.25 + 0.15 * Math.min(3, count));
    const delta = Math.max(1, Math.ceil(remaining * ratio));
    return Math.min(max, base + delta);
};

const getBaseScore = (report: any, key: string): number => {
    if (report?.score_breakdown && report.score_breakdown[key]) {
        return report.score_breakdown[key].score || 0;
    }
    if (report?.category_scores && report.category_scores[key] !== undefined) {
        return report.category_scores[key] || 0;
    }
    return 0;
};

const estimateAfterScore = (report: any, improvements: AtsImprovement[]) => {
    const stats = buildImprovementStats(improvements);

    const summaryCount = stats.byType.summary + stats.bySection.summary + stats.bySection.headline;
    const contentCount = summaryCount + stats.bySection.experiences + stats.bySection.projects + stats.bySection.certifications + stats.bySection.publications + stats.bySection.educations;

    const updated: Record<string, number> = {
        grammar_spelling: applyCategoryBoost(getBaseScore(report, 'grammar_spelling'), CATEGORY_MAX.grammar_spelling, stats.byType.grammar + stats.byType.pronoun),
        action_verbs: applyCategoryBoost(getBaseScore(report, 'action_verbs'), CATEGORY_MAX.action_verbs, stats.byType.action_verb),
        buzzwords: applyCategoryBoost(getBaseScore(report, 'buzzwords'), CATEGORY_MAX.buzzwords, stats.byType.buzzword),
        formatting_compatibility: applyCategoryBoost(getBaseScore(report, 'formatting_compatibility'), CATEGORY_MAX.formatting_compatibility, stats.byType.formatting),
        resume_structure: applyCategoryBoost(getBaseScore(report, 'resume_structure'), CATEGORY_MAX.resume_structure, stats.byType.structure + (summaryCount > 0 ? 1 : 0)),
        content_quality: applyCategoryBoost(getBaseScore(report, 'content_quality'), CATEGORY_MAX.content_quality, contentCount),
        work_experience: applyCategoryBoost(getBaseScore(report, 'work_experience'), CATEGORY_MAX.work_experience, stats.bySection.experiences),
        skills_section: applyCategoryBoost(getBaseScore(report, 'skills_section'), CATEGORY_MAX.skills_section, stats.bySection.skills),
        achievements_metrics: applyCategoryBoost(getBaseScore(report, 'achievements_metrics'), CATEGORY_MAX.achievements_metrics, stats.metrics),
        readability: applyCategoryBoost(getBaseScore(report, 'readability'), CATEGORY_MAX.readability, stats.byType.grammar + stats.byType.pronoun + stats.byType.formatting + stats.byType.summary),
    };

    const baseSum = (Object.keys(CATEGORY_MAX) as Array<keyof typeof CATEGORY_MAX>)
        .reduce((sum, key) => sum + Math.min(CATEGORY_MAX[key], Math.max(0, Math.round(getBaseScore(report, key)))), 0);

    const updatedSum = (Object.keys(CATEGORY_MAX) as Array<keyof typeof CATEGORY_MAX>)
        .reduce((sum, key) => sum + Math.min(CATEGORY_MAX[key], Math.max(0, Math.round(updated[key]))), 0);

    const delta = Math.max(0, updatedSum - baseSum);

    return { delta, updated };
};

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
    const [atsReport, setAtsReport] = useState<AtsReport | null>(null);
    const [sourceResumeId, setSourceResumeId] = useState<number | null>(storedSourceId ?? null);
    const [activeFilter, setActiveFilter] = useState<string>('all');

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

                // Resolve sourceResumeId (from state or from result)
                const srcId = storedSourceId ?? null;
                if (srcId) setSourceResumeId(srcId);

                // Fetch before score from ATS run if not in state
                let bScore = storedBeforeScore ?? null;
                const runId = storedAtsRunId ?? resultData.source_ats_run_id;
                if (srcId && runId) {
                    try {
                        const runRes = await atsApi.fetchReportRun(srcId, runId, token);
                        const report = runRes.data.data.report;
                        setAtsReport(report || null);
                        const runScore = clampScore(runRes.data.data.score);
                        const effectiveBefore = bScore != null ? clampScore(bScore) : runScore;
                        setBeforeScore(effectiveBefore);
                    } catch {
                        setAtsReport(null);
                    }
                } else if (bScore != null) {
                    setBeforeScore(clampScore(bScore));
                }

            } catch (err: any) {
                setError(err?.response?.data?.message || err?.message || 'Failed to load review');
            } finally {
                setLoading(false);
            }
        };

        void load();
    }, [optimizedResumeId, getToken, storedSourceId, storedAtsRunId, storedBeforeScore]);

    const typeGroups = useMemo(() => {
        const groups: Record<string, AtsImprovement[]> = { all: improvements };
        for (const imp of improvements) {
            if (!groups[imp.type]) groups[imp.type] = [];
            groups[imp.type].push(imp);
        }
        return groups;
    }, [improvements]);

    const filteredImprovements = (typeGroups[activeFilter] ?? improvements).filter((imp) => {
        // Filter out improvements where formatted before/after are identical
        const formattedBefore = formatImprovementText(imp.original || '');
        const formattedAfter = formatImprovementText(imp.improved || '');
        if (formattedBefore === formattedAfter) return false;
        // Also filter normalized comparison (ignore case/whitespace)
        const normBefore = formattedBefore.replace(/\s+/g, ' ').trim().toLowerCase();
        const normAfter = formattedAfter.replace(/\s+/g, ' ').trim().toLowerCase();
        if (normBefore === normAfter) return false;
        // Filter out formatting-only changes (same words, just different punctuation/spacing)
        const tokensBefore = formattedBefore.replace(/[^\w]+/g, ' ').trim().toLowerCase().split(/\s+/).sort();
        const tokensAfter = formattedAfter.replace(/[^\w]+/g, ' ').trim().toLowerCase().split(/\s+/).sort();
        if (JSON.stringify(tokensBefore) === JSON.stringify(tokensAfter)) return false;
        // Additional filter: strip bullet prefixes and compare (safety net for formatting-only improvements)
        const stripBulletPrefixes = (text: string) =>
            text.replace(/^[•\-\*▪▸]\s*/gm, '').replace(/\n[•\-\*▪▸]\s*/g, '\n').trim();
        const strippedBefore = stripBulletPrefixes(formattedBefore);
        const strippedAfter = stripBulletPrefixes(formattedAfter);
        if (strippedBefore.toLowerCase() === strippedAfter.toLowerCase()) return false;
        return true;
    });
    const uniqueTypes = Array.from(new Set(improvements.map((i) => i.type)));
    const filterOptions = ['all', ...uniqueTypes];

    const scoreEstimate = useMemo(() => {
        if (!atsReport) return null;
        return estimateAfterScore(atsReport, improvements);
    }, [atsReport, improvements]);

    const afterScore = useMemo(() => {
        const base = beforeScore != null ? clampScore(beforeScore) : 0;
        if (scoreEstimate) return clampScore(base + scoreEstimate.delta);
        return base || null;
    }, [scoreEstimate, beforeScore]);

    const categoryImprovements = useMemo(() => {
        if (!atsReport || !scoreEstimate) return [] as Array<{ key: keyof typeof CATEGORY_MAX; label: string; before: number; after: number; delta: number }>;
        return (Object.keys(CATEGORY_MAX) as Array<keyof typeof CATEGORY_MAX>)
            .map((key) => {
                const before = getBaseScore(atsReport, key);
                const after = scoreEstimate.updated[key];
                const delta = Math.round(after - before);
                return { key, label: CATEGORY_LABELS[key], before, after, delta };
            })
            .filter((item) => item.delta > 0)
            .sort((a, b) => b.delta - a.delta);
    }, [atsReport, scoreEstimate]);

    const missingDetails = useMemo(() => {
        if (!atsReport) return [] as string[];
        const rc = atsReport.recruiter_check;
        const must = atsReport.must_have_sections;
        const items: string[] = [];

        if (rc && !rc.linkedin_present) {
            items.push('LinkedIn URL missing');
        }
        if (rc && !rc.phone_present) {
            items.push('Phone number missing');
        }
        if (rc && !rc.address_present) {
            items.push('Address missing');
        }
        if (must && must.professional_summary === false) {
            items.push('Professional summary missing');
        }
        if (must && must.skills === false) {
            items.push('Skills section missing');
        }
        if (must && must.work_experience === false) {
            items.push('Work experience details missing');
        }

        return items;
    }, [atsReport]);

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

    const scoreLabel = afterScore == null
        ? 'Estimate Pending'
        : afterScore >= 85
            ? 'Excellent Score'
            : afterScore >= 70
                ? 'Good Match'
                : 'Needs Work';
    const scoreSublabel =
        afterScore == null
            ? 'Preparing your ATS improvement estimate.'
            : afterScore >= 85
                ? 'Your resume is now highly optimized for ATS systems and should perform exceptionally well.'
                : afterScore >= 70
                    ? 'Your resume is in great shape for ATS, having addressed several key formatting and content gaps.'
                    : 'Your resume has been improved, though further refinements could help reach a top ATS score.';
    const scoreNote = atsReport
        ? 'Estimated from ATS report and resolved issues (no re-scan)'
        : 'Estimated from resolved issues (no re-scan)';

    return (
        <div className="min-h-screen bg-[#FDFEFF] font-sans">
            <main className="max-w-7xl mx-auto px-4 py-8 pb-28">

                {/* Header */}
                <div className="text-center mb-10 px-4">
                    <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 mb-2">
                        ATS Optimization Review 🌟
                    </h1>
                    <p className="text-sm text-gray-500 max-w-xl mx-auto">
                        We've analyzed and improved your resume to beat ATS filters. 
                        Review the changes below and download your optimized version.
                    </p>
                </div>

                {/* Main Content Layout */}
                <div className="flex flex-col lg:flex-row gap-8">
                    
                    {/* Left: Score Panel */}
                    <aside className="w-full lg:w-[350px] shrink-0 space-y-6">
                        <div className="bg-white rounded-2xl border border-gray-100 p-6 shadow-sm">
                            <div className="flex justify-center mb-6">
                                <ScoreRing score={afterScore ?? (beforeScore ?? 0)} />
                            </div>
                            <p className="text-[10px] text-gray-400 text-center mb-4">
                                {scoreNote}
                            </p>

                            <div className="text-center mb-6">
                                <p className="text-lg font-bold text-emerald-600 mb-2">
                                    {afterScore != null && afterScore >= 85
                                        ? 'Ready for Submission!'
                                        : 'Optimization Complete!'}
                                </p>
                                <p className="text-xs text-gray-500 leading-relaxed max-w-[220px] mx-auto">
                                    {scoreSublabel}
                                </p>
                            </div>

                            {/* Before / After Comparison */}
                            <div className="grid grid-cols-2 gap-4 mb-6">
                                <div className="bg-gray-50 rounded-xl p-4 text-center">
                                    <p className="text-[10px] text-gray-400 uppercase font-bold tracking-wider mb-1">Before</p>
                                    <p className="text-2xl font-bold text-gray-400">{beforeScore ?? '—'}%</p>
                                    <p className="text-[10px] text-gray-400 font-medium">Original</p>
                                </div>
                                <div className="bg-emerald-50 rounded-xl p-4 text-center relative overflow-hidden ring-1 ring-emerald-100">
                                    {afterScore != null && beforeScore != null && afterScore > beforeScore && (
                                        <div className="absolute top-0 right-0 bg-emerald-200 text-emerald-800 text-[9px] font-bold px-1.5 py-0.5 rounded-bl-lg">
                                            +{afterScore - beforeScore}%
                                        </div>
                                    )}
                                    <p className="text-[10px] text-emerald-600 uppercase font-bold tracking-wider mb-1">After</p>
                                    <p className="text-2xl font-bold text-emerald-700">
                                        {afterScore ?? '—'}%
                                    </p>
                                    <p className="text-[10px] text-emerald-600 font-medium">{scoreLabel}</p>
                                </div>
                            </div>

                            {/* Info Banner */}
                            <div className="rounded-xl bg-blue-50 border border-blue-100 p-4">
                                <div className="flex gap-2.5">
                                    <span className="text-lg shrink-0">💡</span>
                                    <div>
                                        <p className="text-xs font-bold text-blue-800 uppercase tracking-wide mb-1">What was fixed?</p>
                                        <p className="text-[10.5px] text-blue-700 leading-relaxed">
                                            AI corrected grammar, removed personal pronouns, replaced weak buzzwords with action verbs, and improved the professional summary for better ATS parsing.
                                        </p>
                                    </div>
                                </div>
                            </div>

                            {missingDetails.length > 0 && (
                                <div className="mt-4 rounded-xl border border-amber-100 bg-amber-50 p-4">
                                    <p className="text-xs font-bold text-amber-800 uppercase tracking-wide mb-2">Missing details</p>
                                    <ul className="space-y-1.5 text-xs text-amber-800">
                                        {missingDetails.map((item) => (
                                            <li key={item} className="flex items-center gap-2">
                                                <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
                                                {item}
                                            </li>
                                        ))}
                                    </ul>
                                    <button
                                        onClick={() => navigate(`/resume-builder/editor/${optimizedResumeId}`)}
                                        className="mt-2 text-xs font-semibold text-emerald-700 hover:text-emerald-800"
                                    >
                                        Update resume details
                                    </button>
                                </div>
                            )}

                            {categoryImprovements.length > 0 && (
                                <div className="mt-4">
                                    <p className="text-sm font-semibold text-gray-800 mb-2">Category gains</p>
                                    <div className="space-y-1.5">
                                        {categoryImprovements.slice(0, 6).map((item) => (
                                            <div key={item.key} className="flex items-center justify-between text-xs">
                                                <span className="text-gray-600">{item.label}</span>
                                                <span className="text-emerald-600 font-semibold">+{item.delta}</span>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </div>
                    </aside>

                    {/* Right: Improvements Panel */}
                    <div className="flex-1 space-y-6">
                        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                            <h2 className="text-base font-semibold text-gray-900">
                                Improvements Identified
                                <span className="ml-2 rounded-full bg-gray-100 px-2.5 py-0.5 text-xs font-semibold text-gray-500">
                                    {improvements.length}
                                </span>
                            </h2>

                            {filterOptions.length > 1 && (
                                <div className="flex flex-wrap gap-2">
                                    {filterOptions.map((opt) => (
                                        <button
                                            key={opt}
                                            onClick={() => setActiveFilter(opt)}
                                            className={`rounded-full px-3 py-1.5 text-[11px] font-semibold transition-all ${
                                                activeFilter === opt
                                                    ? 'bg-emerald-600 text-white shadow-md'
                                                    : 'bg-gray-50 text-gray-500 hover:bg-gray-100'
                                            }`}
                                        >
                                            {opt.charAt(0).toUpperCase() + opt.slice(1).replace('_', ' ')}
                                        </button>
                                    ))}
                                </div>
                            )}
                        </div>

                        {filteredImprovements.length === 0 ? (
                            <div className="text-center py-12 bg-white rounded-2xl border border-gray-100 shadow-sm">
                                <p className="text-3xl mb-3">🐼</p>
                                <p className="text-gray-500 font-medium">No results found for this filter.</p>
                            </div>
                        ) : (
                            <div className="space-y-4">
                                {filteredImprovements.map((imp, idx) => {
                                    const info = TYPE_LABELS[imp.type] ?? TYPE_LABELS.grammar;
                                    const sectionLabel = SECTION_LABELS[imp.section] || imp.section;

                                    return (
                                        <div
                                            key={idx}
                                            className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm"
                                        >
                                            <div className="flex flex-wrap items-center gap-2 mb-3">
                                                <span className={`rounded-full border px-2.5 py-1 text-[10px] font-semibold ${info.bg} ${info.border} ${info.color}`}>
                                                    {info.label}
                                                </span>
                                                <span className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider">
                                                    {sectionLabel}
                                                </span>
                                            </div>
                                            <p className="text-sm font-medium text-gray-800 mb-4">
                                                {imp.reason}
                                            </p>
                                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                                <div className="rounded-xl border border-rose-100 bg-rose-50 p-4">
                                                    <p className="text-[10px] font-bold uppercase text-rose-500 mb-1">Before</p>
                                                    <p className="text-xs leading-relaxed text-rose-800 whitespace-pre-line">
                                                        {formatImprovementText(imp.original || '')}
                                                    </p>
                                                </div>
                                                <div className="rounded-xl border border-emerald-100 bg-emerald-50 p-4">
                                                    <p className="text-[10px] font-bold uppercase text-emerald-600 mb-1">After</p>
                                                    <p className="text-xs leading-relaxed text-emerald-800 whitespace-pre-line">
                                                        {formatImprovementText(imp.improved || '')}
                                                    </p>
                                                </div>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </div>
                </div>

                {/* Sticky Bottom Actions Container */}
                <div className="fixed bottom-0 left-0 right-0 z-10 bg-white/80 backdrop-blur-md border-t border-gray-100 p-4 sm:px-10">
                    <div className="max-w-7xl mx-auto flex items-center justify-between">
                        <div className="hidden sm:flex items-center gap-3">
                             <div className="flex -space-x-1.5 h-6">
                                {[1, 2, 3].map(i => (
                                    <div key={i} className={`w-6 h-6 rounded-full border-2 border-white bg-emerald-100 flex items-center justify-center text-[10px] text-emerald-600 font-bold`}>
                                        {i === 1 ? '✓' : i === 2 ? '📄' : '✨'}
                                    </div>
                                ))}
                             </div>
                             <span className="text-xs font-semibold text-gray-500">Analysis verified by CareerPanda AI</span>
                        </div>
                        
                        <div className="flex items-center gap-4 w-full sm:w-auto">
                            <button
                                onClick={() => navigate(sourceResumeId ? `/ats-check/report/${sourceResumeId}` : '/ats-check')}
                                className="flex-1 sm:flex-none px-6 py-3 rounded-xl border border-gray-200 bg-white text-sm font-bold text-gray-600 hover:bg-gray-50 transition-all active:scale-95"
                            >
                                Back to Scan
                            </button>
                            <button
                                onClick={() => navigate(`/resume-builder/success/${optimizedResumeId}`)}
                                className="flex-1 sm:flex-none px-8 py-3 rounded-xl bg-emerald-600 text-sm font-bold text-white hover:bg-emerald-700 shadow-lg shadow-emerald-200 transition-all flex items-center justify-center gap-2 active:scale-95"
                            >
                                Continue to Download
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M13 7l5 5m0 0l-5 5m5-5H6" />
                                </svg>
                            </button>
                        </div>
                    </div>
                </div>
            </main>
        </div>
    );
};

export default AtsOptimizeReview;
