import React, { useEffect, useId, useMemo, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { useAuth } from "@clerk/clerk-react";
import { useSelector } from "react-redux";
import {
    AlertTriangle,
    CheckCircle2,
    ChevronLeft,
    ChevronRight,
    RefreshCw,
    Sparkles,
    XCircle,
} from "lucide-react";
import { atsApi, type AtsHistoryItem, type AtsIssue, type AtsReport } from "../../../services/atsApi";
import type { RootState } from "../../../store";
import { useSubscriptionUsage } from "../../../hooks/useSubscriptionUsage";
import SubscriptionLimitOverlay from "../../../components/subscription/SubscriptionLimitOverlay";
import { formatUtcToLocal } from "../../../lib/dateTime";

type PlanTier = "free" | "basic" | "premium";

interface AtsReportLocationState {
    from_editor?: boolean;
    editor_resume_id?: number;
}

const SECTION_CARD_BASE = "rounded-2xl border border-[#E8E6DA] bg-white p-4 md:p-5 shadow-[0_6px_18px_rgba(15,23,42,0.05)]";
const LOCK_STRIP_ICON_URL = "https://res.cloudinary.com/dinjlr7se/image/upload/v1775033546/Frame_1_srgj00.png";
const PREMIUM_MIDDLE_CARD_URL = "https://res.cloudinary.com/dinjlr7se/image/upload/v1775033768/Frame_2242_jeizqe.png";

const PLAN_WEIGHT: Record<PlanTier, number> = {
    free: 0,
    basic: 1,
    premium: 2,
};

const clampScore = (value: number): number => Math.max(0, Math.min(100, Math.round(value)));

const toPercent = (value: number, max: number): number => {
    if (!Number.isFinite(value) || !Number.isFinite(max) || max <= 0) return 0;
    return clampScore((value / max) * 100);
};

const scoreTier = (score: number): "good" | "warn" | "bad" => {
    if (score >= 75) return "good";
    if (score >= 50) return "warn";
    return "bad";
};

const normalizePlan = (raw?: string | null): PlanTier => {
    const value = (raw || "").toLowerCase();
    if (value.includes("premium") || value.includes("pro")) return "premium";
    if (value.includes("basic")) return "basic";
    return "free";
};

const canAccessPlan = (active: PlanTier, required: PlanTier): boolean => PLAN_WEIGHT[active] >= PLAN_WEIGHT[required];

const scoreLabel = (score: number): string => {
    if (score >= 85) return "You are an ATS Boss!";
    if (score >= 70) return "little bit more Boss!";
    if (score >= 55) return "Getting there, Panda!";
    return "Needs Panda magic";
};

const scoreSummary = (score: number): string => {
    if (score >= 85) return "Impressive result! Your resume is performing at a high level and clearly highlights your strengths.";
    if (score >= 70) return "Your resume got a Panda review. A few tweaks can make it shine.";
    if (score >= 55) return "A few improvements and Panda will be very proud. Keep going.";
    return "Your resume needs a stronger structure and clearer impact. Panda can help fix it fast.";
};

const cleanText = (value?: string): string => {
    if (!value) return "";
    return value
        .replace(/\uFFFD/g, "")
        .replace(/[\u2018\u2019]/g, "'")
        .replace(/[\u201C\u201D]/g, '"')
        .replace(/\s+/g, " ")
        .trim();
};

const safeShortText = (value: string, fallback: string): string => {
    const text = cleanText(value);
    if (!text) return fallback;
    if (text.length <= 220) return text;
    return `${text.slice(0, 217).trim()}...`;
};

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

const dedupeIssues = (issues?: AtsIssue[]): AtsIssue[] => {
    if (!issues || issues.length === 0) return [];
    const seen = new Set<string>();
    const output: AtsIssue[] = [];

    for (const issue of issues) {
        const normalized: AtsIssue = {
            ...issue,
            label: cleanText(issue.label),
            explanation: cleanText(issue.explanation),
            suggestion: cleanText(issue.suggestion),
        };
        const key = `${normalized.label}|${normalized.explanation}|${normalized.suggestion}`;
        if (!seen.has(key)) {
            seen.add(key);
            output.push(normalized);
        }
    }
    return output;
};

const sectionCardClass = (issues: number): string =>
    `${SECTION_CARD_BASE} ${issues > 0 ? "bg-[#FFF8F8] border-[#F4CECE]" : ""}`;

const toneDotClass = (score: number): string => {
    const tone = scoreTier(score);
    if (tone === "good") return "bg-emerald-500";
    if (tone === "warn") return "bg-amber-500";
    return "bg-rose-500";
};

const toneFillClass = (score: number): string => {
    const tone = scoreTier(score);
    if (tone === "good") return "from-emerald-400 to-emerald-600";
    if (tone === "warn") return "from-amber-300 to-amber-500";
    return "from-rose-400 to-rose-600";
};

const sectionBadgeClass = (issues: number): string =>
    issues > 0
        ? "bg-rose-50 border-rose-200 text-rose-700"
        : "bg-emerald-50 border-emerald-200 text-emerald-700";

const issueLabel = (count: number): string => (count === 1 ? "Issue" : "Issues");

const ScoreRing: React.FC<{ score: number; issuesCount: number }> = ({ score, issuesCount }) => {
    const gradientId = useId().replace(/:/g, "");
    const size = 166;
    const stroke = 14;
    const radius = (size - stroke) / 2;
    const circumference = 2 * Math.PI * radius;
    const offset = circumference - (clampScore(score) / 100) * circumference;
    const tone = scoreTier(score);
    const gradientStart = tone === "good" ? "#6EE7B7" : tone === "warn" ? "#FCD34D" : "#FDA4AF";
    const gradientEnd = tone === "good" ? "#059669" : tone === "warn" ? "#D97706" : "#E11D48";

    return (
        <div className="relative flex h-45 w-45 items-center justify-center rounded-3xl border border-[#E0E7E4] bg-[#F7FAF8]">
            <svg width={size} height={size} className="-rotate-90">
                <defs>
                    <linearGradient id={gradientId} x1="0%" y1="0%" x2="100%" y2="100%">
                        <stop offset="0%" stopColor={gradientStart} />
                        <stop offset="100%" stopColor={gradientEnd} />
                    </linearGradient>
                </defs>
                <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="#E5E7EB" strokeWidth={stroke} />
                <circle
                    cx={size / 2}
                    cy={size / 2}
                    r={radius}
                    fill="none"
                    stroke={`url(#${gradientId})`}
                    strokeWidth={stroke}
                    strokeDasharray={circumference}
                    strokeDashoffset={offset}
                    strokeLinecap="round"
                    className="transition-all duration-700 ease-out"
                />
            </svg>
            <div className="absolute text-center">
                <p className="text-4xl font-extrabold leading-none text-gray-900">
                    {clampScore(score)}
                    <span className="text-lg font-bold text-gray-500">/100</span>
                </p>
                <p className="mt-1 text-[11px] font-bold uppercase tracking-[0.22em] text-gray-500">Score</p>
                {issuesCount > 0 && (
                    <p className="mt-1 text-[10px] font-semibold text-rose-600">
                        {issuesCount} {issueLabel(issuesCount)}
                    </p>
                )}
            </div>
        </div>
    );
};

const MetricProgressRow: React.FC<{ label: string; value: number }> = ({ label, value }) => (
    <div className="rounded-xl border border-gray-100 bg-white px-3 py-2.5">
        <div className="mb-1.5 flex items-center justify-between gap-2">
            <p className="text-xs font-semibold text-gray-700">{label}</p>
            <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${toneDotClass(value)}`} />
        </div>
        <div className="h-2 overflow-hidden rounded-full bg-gray-100">
            <div className={`h-full rounded-full bg-linear-to-r ${toneFillClass(value)} transition-all duration-700`} style={{ width: `${clampScore(value)}%` }} />
        </div>
    </div>
);

const SectionHeader: React.FC<{ title: string; score: number; issues: number }> = ({ title, score, issues }) => (
    <>
        <div className="mb-2 flex flex-wrap items-start justify-between gap-2">
            <h2 className={`text-[22px] font-bold leading-tight ${issues > 0 ? "text-rose-800" : "text-gray-900"}`}>{title}</h2>
            <span className={`inline-flex items-center rounded-full border px-2.5 py-1 text-[11px] font-semibold ${sectionBadgeClass(issues)}`}>
                {issues > 0 ? `${issues} ${issueLabel(issues)}` : "No issues"}
            </span>
        </div>
        <div className="mb-3 h-2 overflow-hidden rounded-full bg-gray-100">
            <div className={`h-full rounded-full bg-linear-to-r ${toneFillClass(score)} transition-all duration-700`} style={{ width: `${clampScore(score)}%` }} />
        </div>
    </>
);

const FixButton: React.FC<{ label: string; onClick: () => void }> = ({ label, onClick }) => (
    <button
        type="button"
        onClick={onClick}
        className="mt-2 inline-flex items-center gap-1.5 rounded-lg border border-violet-300 bg-violet-50 px-3 py-1.5 text-[11px] font-bold text-violet-700 transition-colors hover:bg-violet-100"
    >
        {label}
    </button>
);

const CheckRowCard: React.FC<{ title: string; description: string; ok: boolean }> = ({ title, description, ok }) => (
    <div className={`flex items-start justify-between gap-3 rounded-xl border px-3.5 py-3 ${ok ? "border-emerald-200 bg-emerald-50/50" : "border-rose-200 bg-rose-50"}`}>
        <div className="min-w-0">
            <p className={`text-sm font-bold ${ok ? "text-gray-900" : "text-rose-800"}`}>{title}</p>
            <p className={`mt-1 text-xs leading-relaxed ${ok ? "text-gray-600" : "text-rose-700"}`}>{description}</p>
        </div>
        {ok ? (
            <span className="shrink-0 inline-flex items-center gap-1 rounded-full border border-emerald-300 bg-white px-2.5 py-1 text-[11px] font-bold text-emerald-700">
                <CheckCircle2 size={12} /> Clear
            </span>
        ) : (
            <span className="shrink-0 inline-flex items-center gap-1 rounded-full border border-rose-300 bg-white px-2.5 py-1 text-[11px] font-bold text-rose-700">
                <XCircle size={12} /> Issue
            </span>
        )}
    </div>
);

const IssueCard: React.FC<{ issue: AtsIssue; tone: "red" | "amber"; onFixClick: () => void }> = ({ issue, tone, onFixClick }) => (
    <div className={`rounded-xl border px-3.5 py-3 ${tone === "red" ? "border-rose-200 bg-rose-50" : "border-amber-200 bg-amber-50"}`}>
        <p className={`text-xs font-bold uppercase tracking-wide ${tone === "red" ? "text-rose-700" : "text-amber-700"}`}>
            {issue.label || "Issue"}
        </p>
        <p className="mt-1 text-xs leading-relaxed text-gray-700">{issue.explanation || "Update this section to improve ATS readability."}</p>
        {issue.suggestion && <p className="mt-1 text-xs font-medium text-gray-600">Suggestion: {issue.suggestion}</p>}
        <FixButton label="Fix it now Panda!" onClick={onFixClick} />
    </div>
);

const LockedFeature: React.FC<{
    requiredPlan: PlanTier;
    activePlan: PlanTier;
    onUpgrade: () => void;
    children: React.ReactNode;
}> = ({ requiredPlan, activePlan, onUpgrade, children }) => {
    if (canAccessPlan(activePlan, requiredPlan)) {
        return <>{children}</>;
    }

    return (
        <div className="group relative overflow-hidden rounded-2xl">
            <div className="pointer-events-none select-none opacity-45 blur-[1.5px]">{children}</div>
            <div className="pointer-events-none absolute inset-0 bg-white/30 transition-opacity duration-200 md:bg-white/20 md:group-hover:bg-white/35" />
            <div className="absolute inset-0 flex items-center justify-center p-3 sm:p-4">
                <button
                    type="button"
                    onClick={onUpgrade}
                    className="pointer-events-auto inline-flex items-center justify-center gap-2 rounded-lg bg-black px-4 py-2 text-xs font-bold text-white shadow-lg transition-all duration-250 ease-out hover:bg-gray-800 md:transform-gpu md:opacity-0 md:scale-90 md:group-hover:opacity-100 md:group-hover:scale-100 md:group-focus-within:opacity-100 md:group-focus-within:scale-100"
                >
                    <img src={LOCK_STRIP_ICON_URL} alt="Upgrade" className="h-4 w-4 shrink-0 object-contain" />
                    Upgrade to Premium
                </button>
            </div>
        </div>
    );
};

const AtsLimitLockedFeature: React.FC<{
    atsLimitReached: boolean;
    onUpgrade: () => void;
    children: React.ReactNode;
}> = ({ atsLimitReached, onUpgrade, children }) => {
    if (!atsLimitReached) {
        return <>{children}</>;
    }

    return (
        <div className="group relative overflow-hidden rounded-2xl">
            <div className="pointer-events-none select-none opacity-45 blur-[1.5px]">{children}</div>
            <div className="pointer-events-none absolute inset-0 bg-white/30 transition-opacity duration-200 md:bg-white/20 md:group-hover:bg-white/35" />
            <div className="absolute inset-0 flex items-center justify-center p-3 sm:p-4">
                <button
                    type="button"
                    onClick={onUpgrade}
                    className="pointer-events-auto inline-flex items-center justify-center gap-2 rounded-lg bg-black px-4 py-2 text-xs font-bold text-white shadow-lg transition-all duration-250 ease-out hover:bg-gray-800 md:transform-gpu md:opacity-0 md:scale-90 md:group-hover:opacity-100 md:group-hover:scale-100 md:group-focus-within:opacity-100 md:group-focus-within:scale-100"
                >
                    <img src={LOCK_STRIP_ICON_URL} alt="Upgrade" className="h-4 w-4 shrink-0 object-contain" />
                    Upgrade to Premium
                </button>
            </div>
        </div>
    );
};

export const AtsReportPage: React.FC = () => {
    const { resumeId } = useParams<{ resumeId: string }>();
    const navigate = useNavigate();
    const location = useLocation();
    const { getToken } = useAuth();
    const { usage, checkLimit } = useSubscriptionUsage();

    const profileSubscription = useSelector((state: RootState) => state.user.profile?.subscription);
    const billingPlanName = useSelector((state: RootState) => {
        const name = state.billing.currentPlan?.name;
        return typeof name === "string" ? name : undefined;
    });

    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [report, setReport] = useState<AtsReport | null>(null);
    const [meta, setMeta] = useState<{ resume_name: string; score: number; issues_count: number; analyzed_on?: string } | null>(null);
    const [selectedSection, setSelectedSection] = useState("resume-index");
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

    // Check if user has reached ATS limit
    const atsLimitReached = useMemo(() => {
        console.log('[ATS Debug] Usage object:', usage);
        if (!usage) {
            console.log('[ATS Debug] No usage data - returning false');
            return false;
        }
        
        const current = usage.atsRuns.current;
        const max = usage.atsRuns.max;
        // Only restrict when EXCEEDED (current > max), not when reached (current >= max)
        const limitExceeded = current > max && max > 0;
        
        console.log('[ATS Debug] ATS Runs:', { current, max, limitExceeded });
        console.log('[ATS Debug] Plan name:', usage.planName);
        
        return limitExceeded;
    }, [usage]);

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
                    issues_count: data.issues_count,
                    analyzed_on: data.analyzed_on,
                });
                setReport(data.report);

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
            <div className="min-h-screen bg-[#F3F1E4]">
                <div className="flex min-h-screen items-center justify-center px-4">
                    <div className="flex flex-col items-center gap-3 text-center">
                        <div className="h-12 w-12 animate-spin rounded-full border-4 border-emerald-200 border-t-emerald-600" />
                        <p className="text-sm font-medium text-gray-600">Panda is reviewing your resume...</p>
                    </div>
                </div>
            </div>
        );
    }

    if (error || !report || !meta) {
        return (
            <div className="min-h-screen bg-[#F3F1E4]">
                <div className="flex min-h-screen flex-col items-center justify-center gap-4 px-4 text-center">
                    <p className="text-sm font-semibold text-rose-700">{error || "Report not available"}</p>
                    <div className="flex gap-3">
                        <button
                            onClick={() => {
                                setError(null);
                                setLoading(true);
                                setRetryCount(c => c + 1);
                            }}
                            className="rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-bold text-white transition-colors hover:bg-emerald-700"
                        >
                            Try Again
                        </button>
                        <button
                            onClick={() => navigate("/ats-check")}
                            className="rounded-xl border border-gray-300 bg-white px-5 py-2.5 text-sm font-bold text-gray-700 transition-colors hover:bg-gray-50"
                        >
                            Back to ATS Scanner
                        </button>
                    </div>
                </div>
            </div>
        );
    }

    const {
        category_scores,
        must_have_sections,
        grammar_readability,
        recruiter_check,
        important_content,
        buzzwords,
        personal_pronouns,
        best_practices,
    } = report;

    const scores = {
        sectionStructure: toPercent(category_scores.resume_structure, 20),
        atsCompatibility: toPercent(category_scores.formatting_compatibility, 15),
        contentQuality: toPercent(category_scores.content_quality, 15),
        grammar: toPercent(category_scores.grammar_spelling, 10),
        workExperience: toPercent(category_scores.work_experience, 15),
        achievements: toPercent(category_scores.achievements_metrics, 10),
        skills: toPercent(category_scores.skills_section, 5),
        readability: toPercent(category_scores.readability, 5),
        actionVerbs: toPercent(category_scores.action_verbs, 3),
        buzzwords: toPercent(category_scores.buzzwords, 2),
    };

    const sidebarMetrics = [
        { label: "Content Quality", value: scores.contentQuality },
        { label: "Section Structure", value: scores.sectionStructure },
        { label: "ATS Compatibility", value: scores.atsCompatibility },
        { label: "Job Alignment", value: scores.workExperience },
    ];

    const mustHaveRows: Array<{ key: keyof AtsReport["must_have_sections"]; title: string; description: string }> = [
        {
            key: "contact_details",
            title: "Contact Details",
            description: "This section shares your essential contact info so recruiters can easily reach you.",
        },
        {
            key: "professional_summary",
            title: "Professional Summary",
            description: "A concise overview of your experience and strengths.",
        },
        {
            key: "education",
            title: "Academic Background",
            description: "Showcases your education, degrees, and key academic achievements.",
        },
        {
            key: "skills",
            title: "Core Skills",
            description: "Highlights your technical expertise and professional abilities.",
        },
        {
            key: "work_experience",
            title: "Work Experience",
            description: "Shows your role history and measurable impact across positions.",
        },
    ];

    const mustHaveIssues = mustHaveRows.filter((item) => !must_have_sections[item.key]).length;

    const recruiterRows = [
        {
            title: "Phone Number",
            ok: recruiter_check.phone_present,
            description: recruiter_check.phone_present
                ? "Your phone number is available and recruiter-ready."
                : "Phone number is missing. Add a reachable contact number.",
        },
        {
            title: "Email Address",
            ok: recruiter_check.email_present,
            description: recruiter_check.email_present
                ? "Email is present, valid, and looks professional."
                : "Email is missing. Add a professional email address.",
        },
        {
            title: "LinkedIn URL",
            ok: recruiter_check.linkedin_present,
            description: recruiter_check.linkedin_present
                ? "LinkedIn profile URL is valid and well-formatted."
                : "LinkedIn URL should match a public profile format.",
        },
        {
            title: "Address",
            ok: recruiter_check.address_present,
            description: recruiter_check.address_present
                ? "Address is present for recruiter location context."
                : "Address is missing. Add city and state for relevance.",
        },
        {
            title: "Headline",
            ok: recruiter_check.headline_present,
            description: recruiter_check.headline_present
                ? "Headline is present and supports first-impression clarity."
                : "Headline is missing. Add a short role-focused headline.",
        },
    ];

    const recruiterIssues = recruiterRows.filter((row) => !row.ok).length;
    const recruiterScore = clampScore(((recruiterRows.length - recruiterIssues) / recruiterRows.length) * 100);

    const spellingIssues = dedupeIssues(grammar_readability.spelling_issues);
    const grammarIssues = dedupeIssues(grammar_readability.grammar_issues);
    const passiveVoiceIssues = dedupeIssues(grammar_readability.passive_voice);
    const bulletLengthIssues = dedupeIssues(grammar_readability.bullet_point_issues);
    const readabilityIssues = dedupeIssues(grammar_readability.readability_issues);

    const grammarIssuesCount = spellingIssues.length + grammarIssues.length;
    const readabilityIssuesCount = readabilityIssues.length + passiveVoiceIssues.length + bulletLengthIssues.length;

    const inlinePronouns = (`${important_content.headline_feedback || ""} ${important_content.summary_feedback || ""}`.match(/\b(i|me|my|mine|myself)\b/gi) || []).map((word) => word.toLowerCase());
    const pronounWords = Array.from(new Set([...(personal_pronouns.detected || []).map((word) => word.toLowerCase()), ...inlinePronouns]));
    const pronounIssues = pronounWords.length;

    const buzzwordTags = Array.from(new Set((buzzwords.detected || []).map((word) => cleanText(word)).filter(Boolean)));
    const buzzwordIssues = buzzwordTags.length;

    const formattingIssues = scores.atsCompatibility >= 75 ? 0 : 1;
    const contentQualityIssues = pronounIssues > 0 ? 1 : 0;
    const workExperienceIssues = best_practices.experience_order_ok ? 0 : 1;
    const achievementsIssues = scores.achievements >= 75 ? 0 : 1;
    const skillsIssues = scores.skills >= 60 ? 0 : 1;
    const actionVerbIssues = scores.actionVerbs >= 50 ? 0 : 1;

    const missingSections = mustHaveRows.filter((item) => !must_have_sections[item.key]).map((item) => item.title);
    const backTarget = fromEditor && editorResumeId ? `/resume-builder/editor/${editorResumeId}` : "/dashboard";
    const fixTarget = fromEditor && editorResumeId ? `/resume-builder/editor/${editorResumeId}` : "/resume-builder";

    const reportSections: Array<{ id: string; label: string; score: number; issues: number }> = [
        { id: "resume-index", label: "Resume Index", score: meta.score, issues: meta.score < 75 ? 1 : 0 },
        { id: "must-have-sections", label: "Must-Have Sections", score: scores.sectionStructure, issues: mustHaveIssues },
        { id: "recruiter-check", label: "Recruiter Check", score: recruiterScore, issues: recruiterIssues },
        { id: "ats-compatibility", label: "Formatting & ATS", score: scores.atsCompatibility, issues: formattingIssues },
        { id: "content-quality", label: "Content Quality", score: scores.contentQuality, issues: contentQualityIssues },
        { id: "work-experience", label: "Work Experience", score: scores.workExperience, issues: workExperienceIssues },
        { id: "grammar", label: "Grammar & Spelling", score: scores.grammar, issues: grammarIssuesCount },
        { id: "readability", label: "Readability", score: scores.readability, issues: readabilityIssuesCount },
        { id: "achievements", label: "Achievements", score: scores.achievements, issues: achievementsIssues },
        { id: "skills", label: "Skills Section", score: scores.skills, issues: skillsIssues },
        { id: "action-verbs", label: "Action Verbs", score: scores.actionVerbs, issues: actionVerbIssues },
        { id: "buzzwords", label: "Buzzword Detection", score: scores.buzzwords, issues: buzzwordIssues },
    ];

    const handleRunChange = (nextRunId: number) => {
        if (!resumeId) return;
        setSelectedRunId(nextRunId);
        navigate(`/ats-check/report/${resumeId}?runId=${nextRunId}`, {
            replace: true,
            state,
        });
    };

    const jumpToSection = (id: string): void => {
        const node = document.getElementById(id);
        if (!node) return;
        setSelectedSection(id);
        const y = node.getBoundingClientRect().top + window.scrollY - 96;
        window.scrollTo({ top: Math.max(0, y), behavior: "smooth" });
    };

    const headlineFeedback = safeShortText(
        important_content.headline_feedback,
        "Headline is present. Consider refining it to include role, specialty, and impact.",
    );
    const summaryFeedback = safeShortText(
        important_content.summary_feedback,
        "Summary is present. Keep it concise and focused on measurable outcomes.",
    );
    const experienceFeedback = safeShortText(
        important_content.experience_feedback,
        "Strengthen each bullet with measurable outcomes and clear action verbs.",
    );

    return (
        <div className="min-h-screen bg-[#F3F1E4]">
            <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 md:py-8">
                <button
                    onClick={() => navigate(backTarget)}
                    className="inline-flex items-center gap-1.5 text-sm font-bold text-gray-700 transition-colors hover:text-gray-900"
                >
                    <ChevronLeft size={16} />
                    {fromEditor ? "Back to Resume Editor" : "Back to Dashboard"}
                </button>

                <div className="mt-4 grid grid-cols-1 gap-5 lg:grid-cols-[295px_minmax(0,1fr)] xl:grid-cols-[320px_minmax(0,1fr)]">
                    <aside className="lg:sticky lg:top-6 lg:h-fit">
                        <div className={`${SECTION_CARD_BASE} space-y-4`}>
                            <div className="flex items-center justify-between gap-2">
                                <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">ATS Resume</p>
                                <span className="inline-flex items-center rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-700 capitalize">
                                    {activePlan} plan
                                </span>
                            </div>

                            <div className="flex flex-col items-center gap-3">
                                <ScoreRing score={meta.score} issuesCount={meta.issues_count} />
                                <div className="text-center">
                                    <p className="text-2xl font-extrabold text-emerald-700 leading-tight">{scoreLabel(meta.score)} 🐼</p>
                                    <p className="mt-1 text-xs text-gray-600">{scoreSummary(meta.score)}</p>
                                </div>
                                <p className="max-w-full truncate rounded-full border border-red-200 bg-red-50 px-3 py-1 text-[11px] font-bold text-red-700" title={meta.resume_name}>
                                    {meta.resume_name}
                                </p>
                            </div>

                            {history.length > 0 && (
                                <div className="space-y-2 border-t border-gray-100 pt-4">
                                    <div className="flex items-center justify-between">
                                        <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-gray-500">Scan History</p>
                                        <span className="text-[10px] font-semibold text-gray-400">{history.length} runs</span>
                                    </div>
                                    <select
                                        className="w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-xs font-semibold text-gray-700"
                                        value={selectedRunId ?? history[0]?.run_id ?? ""}
                                        onChange={(event) => handleRunChange(Number(event.target.value))}
                                    >
                                        {history.map((run) => (
                                            <option key={run.run_id} value={run.run_id}>
                                                {formatRunDate(run.analyzed_on)} · {clampScore(run.score)}/100
                                            </option>
                                        ))}
                                    </select>
                                    {meta.analyzed_on && (
                                        <p className="text-[10px] text-gray-500">Showing scan from {formatRunDate(meta.analyzed_on)}</p>
                                    )}
                                </div>
                            )}

                            <div className="space-y-2 border-t border-gray-100 pt-4">
                                {sidebarMetrics.map((metric) => (
                                    <MetricProgressRow key={metric.label} label={metric.label} value={metric.value} />
                                ))}
                            </div>

                            <div className="space-y-2 border-t border-gray-100 pt-4">
                                <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-gray-500">Report Breakdown</p>
                                <div className="space-y-1">
                                    {reportSections.map((item) => {
                                        const active = selectedSection === item.id;
                                        return (
                                            <button
                                                key={item.id}
                                                type="button"
                                                onClick={() => jumpToSection(item.id)}
                                                className={`w-full rounded-xl border px-3 py-2 text-left transition-colors ${
                                                    active
                                                        ? "border-emerald-300 bg-emerald-50"
                                                        : "border-gray-200 bg-white hover:border-emerald-200 hover:bg-emerald-50/40"
                                                }`}
                                            >
                                                <div className="flex items-center justify-between gap-2">
                                                    <div className="min-w-0 pr-2">
                                                        <p className="truncate text-xs font-bold text-gray-800">{item.label}</p>
                                                        <p className="text-[11px] text-gray-500">{item.issues > 0 ? `${item.issues} ${issueLabel(item.issues)}` : "No issues"}</p>
                                                    </div>
                                                    <ChevronRight size={12} className="text-gray-400" />
                                                </div>
                                                <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-gray-100">
                                                    <div className={`h-full rounded-full bg-linear-to-r ${toneFillClass(item.score)} transition-all duration-700`} style={{ width: `${clampScore(item.score)}%` }} />
                                                </div>
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>

                            <div className="space-y-2 border-t border-gray-100 pt-4">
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
                        </div>
                    </aside>

                    <div className="space-y-4 md:space-y-5">
                        <section id="resume-index" className={sectionCardClass(meta.score < 75 ? 1 : 0)}>
                            <h2 className="text-[30px] font-bold leading-tight text-gray-900">Resume Index</h2>
                            <div className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3">
                                <p className="text-sm font-bold text-emerald-800">Impressive result!</p>
                                <p className="mt-1 text-sm leading-relaxed text-emerald-700">{scoreSummary(meta.score)}</p>
                                <p className="mt-2 text-xs text-emerald-700">
                                    Keep it updated with new skills, achievements, and experiences as your career moves forward.
                                </p>
                            </div>

                            <div className="mt-4">
                                <div className="h-2 overflow-hidden rounded-full bg-gray-100">
                                    <div className={`h-full rounded-full bg-linear-to-r ${toneFillClass(meta.score)}`} style={{ width: `${meta.score}%` }} />
                                </div>
                            </div>

                            <div className="mt-4 rounded-xl border border-gray-200 bg-[#FAFAF8] px-4 py-3 text-center">
                                <p className="text-3xl font-black leading-none text-gray-900">Great news! 🐼</p>
                                <p className="mt-2 text-sm text-gray-600">
                                    Panda understood {meta.score}% of your resume using smart ATS magic. Just a few tweaks, and Panda will catch it all.
                                </p>
                            </div>

                            <div className="mt-4 space-y-2">
                                <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2.5">
                                    <CheckCircle2 size={14} className="mt-0.5 text-emerald-600" />
                                    <p className="text-xs font-medium text-emerald-800">
                                        Panda says: Keep it recent. Your work experience should be listed from newest to oldest.
                                    </p>
                                </div>
                                <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2.5">
                                    <CheckCircle2 size={14} className="mt-0.5 text-emerald-600" />
                                    <p className="text-xs font-medium text-emerald-800">Panda check: Keyword balance. {cleanText(best_practices.keyword_balance)}</p>
                                </div>
                            </div>
                        </section>

                        <section id="must-have-sections" className={sectionCardClass(mustHaveIssues)}>
                            <SectionHeader title="Must-Have Sections" score={scores.sectionStructure} issues={mustHaveIssues} />
                            <p className="mb-3 text-sm text-gray-600">These sections are mandatory for ATS parsing and recruiter readability.</p>

                            <p className="mb-2 text-xs font-bold uppercase tracking-wide text-gray-500">Present Sections</p>
                            <div className="space-y-2">
                                {mustHaveRows.map((item) => (
                                    <CheckRowCard
                                        key={item.key}
                                        title={item.title}
                                        description={item.description}
                                        ok={must_have_sections[item.key]}
                                    />
                                ))}
                            </div>

                            {missingSections.length > 0 && (
                                <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3">
                                    <p className="text-sm font-bold text-rose-800">Missing Fields</p>
                                    <p className="mt-1 text-xs text-rose-700">{missingSections.join(", ")} need to be added for a stronger ATS profile.</p>
                                    <FixButton label="Update Missing Fields" onClick={() => navigate(fixTarget)} />
                                </div>
                            )}
                        </section>

                        <section id="recruiter-check" className={sectionCardClass(recruiterIssues)}>
                            <SectionHeader title="Recruiter Check" score={recruiterScore} issues={recruiterIssues} />
                            <p className="mb-3 text-sm text-gray-600">Fast checks recruiters expect to see in the first scan.</p>
                            <div className="space-y-2">
                                {recruiterRows.map((row) => (
                                    <CheckRowCard key={row.title} title={row.title} description={row.description} ok={row.ok} />
                                ))}
                            </div>
                        </section>

                        <section id="ats-compatibility" className={sectionCardClass(formattingIssues)}>
                            <SectionHeader title="Formatting & ATS Compatibility" score={scores.atsCompatibility} issues={formattingIssues} />
                            <p className="mb-3 text-sm text-gray-600">Ensures your resume remains machine-readable with clean structure and hierarchy.</p>
                            <div className="rounded-xl border border-gray-200 bg-gray-50 px-4 py-3">
                                <p className="text-sm font-bold text-gray-900">ATS Readability</p>
                                <p className="mt-1 text-xs text-gray-600">{safeShortText(best_practices.ats_readability, "Your formatting is readable for most ATS scanners.")}</p>
                            </div>
                        </section>

                        <section id="content-quality" className={sectionCardClass(contentQualityIssues)}>
                            <SectionHeader title="Content Quality" score={scores.contentQuality} issues={contentQualityIssues} />
                            <AtsLimitLockedFeature atsLimitReached={atsLimitReached} onUpgrade={() => navigate("/pricing")}>
                                <p className="mb-3 text-sm text-gray-600">Checks clarity, professionalism, and first-impression quality for recruiters.</p>

                                <div className="rounded-xl border border-gray-200 bg-gray-50 px-4 py-3">
                                    <p className="text-sm font-bold text-gray-900">Headline & Summary Feedback</p>
                                    <p className="mt-2 text-xs leading-relaxed text-gray-700">{headlineFeedback}</p>
                                    <p className="mt-2 text-xs leading-relaxed text-gray-700">{summaryFeedback}</p>
                                </div>

                                {pronounIssues > 0 ? (
                                    <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3">
                                        <div className="flex items-center gap-2">
                                            <AlertTriangle size={14} className="text-rose-600" />
                                            <p className="text-sm font-bold text-rose-800">Avoid Personal Pronouns</p>
                                        </div>
                                        <p className="mt-1 text-xs text-rose-700">
                                            {safeShortText(personal_pronouns.explanation, "Pronouns like I, me, and my reduce professional tone. Use action-focused statements instead.")}
                                        </p>
                                        <div className="mt-2 flex flex-wrap gap-2">
                                            {pronounWords.map((word) => (
                                                <span key={word} className="rounded-full border border-rose-200 bg-white px-2.5 py-1 text-[11px] font-bold text-rose-700">
                                                    {word}
                                                </span>
                                            ))}
                                        </div>
                                        <FixButton label="Fix pronouns now" onClick={() => navigate(fixTarget)} />
                                    </div>
                                ) : (
                                    <div className="mt-3 flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3">
                                        <CheckCircle2 size={14} className="mt-0.5 text-emerald-600" />
                                        <p className="text-xs font-medium text-emerald-800">No personal-pronoun risk detected in your current report snapshot.</p>
                                    </div>
                                )}

                                <div className="mt-3 rounded-xl border border-gray-200 bg-gray-50 px-4 py-3">
                                    <p className="text-sm font-bold text-gray-900">Important Content Checks</p>
                                    <p className="mt-1 text-xs text-gray-600">Your resume's headline and summary are critical for making a strong first impression.</p>
                                    <div className="mt-2 space-y-2">
                                        <CheckRowCard
                                            title="Headline Strength"
                                            description="A role-specific, impact-focused headline improves skimmability and recruiter confidence."
                                            ok={scores.contentQuality >= 70}
                                        />
                                        <CheckRowCard
                                            title="Summary Focus"
                                            description="Your summary should balance role fit, skills, and measurable outcomes in 2-3 lines."
                                            ok={scores.contentQuality >= 70}
                                        />
                                    </div>
                                </div>
                            </AtsLimitLockedFeature>
                        </section>

                        {atsLimitReached && (
                            <section className="overflow-hidden rounded-2xl">
                                <button
                                    type="button"
                                    onClick={() => navigate("/pricing")}
                                    className="block w-full rounded-2xl focus:outline-none focus-visible:ring-2 focus-visible:ring-black/50"
                                >
                                    <img
                                        src={PREMIUM_MIDDLE_CARD_URL}
                                        alt="Premium ATS insights"
                                        className="block h-auto w-full object-cover"
                                        loading="lazy"
                                    />
                                </button>
                            </section>
                        )}

                        <section id="work-experience" className={sectionCardClass(workExperienceIssues)}>
                            <SectionHeader title="Work Experience Quality" score={scores.workExperience} issues={workExperienceIssues} />
                            <AtsLimitLockedFeature atsLimitReached={atsLimitReached} onUpgrade={() => navigate("/pricing")}>
                                <p className="mb-3 text-sm text-gray-600">Checks if your experience entries are chronological and impact-oriented.</p>

                                <div className={`rounded-xl border px-4 py-3 ${best_practices.experience_order_ok ? "border-emerald-200 bg-emerald-50" : "border-rose-200 bg-rose-50"}`}>
                                    <p className={`text-sm font-bold ${best_practices.experience_order_ok ? "text-emerald-800" : "text-rose-800"}`}>
                                        {best_practices.experience_order_ok ? "Panda Says: Keep It Recent!" : "Order needs attention"}
                                    </p>
                                    <p className={`mt-1 text-xs ${best_practices.experience_order_ok ? "text-emerald-700" : "text-rose-700"}`}>
                                        {best_practices.experience_order_ok
                                            ? "Your work experience is listed from newest to oldest, so recruiters can see your latest achievements first."
                                            : "List your most recent role first, then move backward to improve recruiter scan speed."}
                                    </p>
                                </div>

                                <div className="mt-3 rounded-xl border border-gray-200 bg-gray-50 px-4 py-3">
                                    <p className="text-sm font-bold text-gray-900">Experience Feedback</p>
                                    <p className="mt-1 text-xs text-gray-600">{experienceFeedback}</p>
                                </div>
                            </AtsLimitLockedFeature>
                        </section>

                        <section id="grammar" className={sectionCardClass(grammarIssuesCount)}>
                            <SectionHeader title="Grammar & Spelling" score={scores.grammar} issues={grammarIssuesCount} />
                            <p className="mb-3 text-sm text-gray-600">Grouped checks for spelling and grammar artifacts that reduce professional quality.</p>

                            <div className="space-y-2">
                                <CheckRowCard
                                    title="Spelling Check"
                                    description={spellingIssues.length === 0 ? "Great job! No spelling errors were found in your resume." : `${spellingIssues.length} spelling issue(s) detected.`}
                                    ok={spellingIssues.length === 0}
                                />
                                <CheckRowCard
                                    title="Grammar Rules"
                                    description={grammarIssues.length === 0 ? "Your grammar looks clear and recruiter-friendly." : `${grammarIssues.length} grammar issue(s) detected.`}
                                    ok={grammarIssues.length === 0}
                                />
                            </div>

                            {(spellingIssues.length > 0 || grammarIssues.length > 0) && (
                                <div className="mt-3 space-y-2">
                                    {[...spellingIssues, ...grammarIssues].map((issue, index) => (
                                        <IssueCard key={`${issue.label}-${index}`} issue={issue} tone="red" onFixClick={() => navigate(fixTarget)} />
                                    ))}
                                </div>
                            )}
                        </section>

                        <section id="readability" className={sectionCardClass(readabilityIssuesCount)}>
                            <SectionHeader title="Readability" score={scores.readability} issues={readabilityIssuesCount} />
                            <p className="mb-3 text-sm text-gray-600">Checks sentence simplicity, bullet quality, and active voice clarity.</p>

                            <div className="space-y-2">
                                <CheckRowCard
                                    title="Content Readability"
                                    description={readabilityIssues.length === 0 ? "Your sections are concise and easy to scan." : `${readabilityIssues.length} readability issue(s) detected.`}
                                    ok={readabilityIssues.length === 0}
                                />
                                <CheckRowCard
                                    title="Bullet Length"
                                    description={bulletLengthIssues.length === 0 ? "Bullet lengths are balanced and easy to skim." : `${bulletLengthIssues.length} bullet-length issue(s) detected.`}
                                    ok={bulletLengthIssues.length === 0}
                                />
                                <CheckRowCard
                                    title="Active Voice"
                                    description={passiveVoiceIssues.length === 0 ? "Your resume uses active voice consistently." : `${passiveVoiceIssues.length} passive-voice issue(s) detected.`}
                                    ok={passiveVoiceIssues.length === 0}
                                />
                            </div>

                            {(readabilityIssues.length > 0 || bulletLengthIssues.length > 0 || passiveVoiceIssues.length > 0) && (
                                <div className="mt-3 space-y-2">
                                    {[...readabilityIssues, ...bulletLengthIssues, ...passiveVoiceIssues].map((issue, index) => (
                                        <IssueCard key={`${issue.label}-${index}`} issue={issue} tone="amber" onFixClick={() => navigate(fixTarget)} />
                                    ))}
                                </div>
                            )}
                        </section>

                        <section id="achievements" className={sectionCardClass(achievementsIssues)}>
                            <SectionHeader title="Achievements & Metrics" score={scores.achievements} issues={achievementsIssues} />
                            <AtsLimitLockedFeature atsLimitReached={atsLimitReached} onUpgrade={() => navigate("/pricing")}>
                                <p className="mb-3 text-sm text-gray-600">Recruiters trust quantified impact. Add numbers, percentages, and outcomes where possible.</p>
                                <div className="rounded-xl border border-gray-200 bg-gray-50 px-4 py-3">
                                    <p className="text-sm font-bold text-gray-900">Impactful Results & Powerful Action Verbs</p>
                                    <p className="mt-1 text-xs text-gray-600">
                                        Add measurable outcomes like "increased efficiency by 22%" or "reduced response time by 35%" to show business impact.
                                    </p>
                                </div>
                            </AtsLimitLockedFeature>
                        </section>

                        <section id="skills" className={sectionCardClass(skillsIssues)}>
                            <SectionHeader title="Skills Section" score={scores.skills} issues={skillsIssues} />
                            <p className="mb-3 text-sm text-gray-600">Verifies whether your skills section is clear, balanced, and ATS keyword-aligned.</p>
                            <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3">
                                <p className="text-sm font-bold text-emerald-900">Panda Check: Keywords Balance</p>
                                <p className="mt-1 text-xs text-emerald-800">{safeShortText(best_practices.keyword_balance, "Your keyword usage is balanced for ATS and recruiter scans.")}</p>
                            </div>
                        </section>

                        <section id="action-verbs" className={sectionCardClass(actionVerbIssues)}>
                            <SectionHeader title="Action Verbs" score={scores.actionVerbs} issues={actionVerbIssues} />
                            <AtsLimitLockedFeature atsLimitReached={atsLimitReached} onUpgrade={() => navigate("/pricing")}>
                                <p className="mb-3 text-sm text-gray-600">Strong action verbs improve impact and readability in every work-experience bullet.</p>
                                <div className="rounded-xl border border-gray-200 bg-gray-50 px-4 py-3">
                                    <p className="text-sm font-bold text-gray-900">Why this matters</p>
                                    <p className="mt-1 text-xs text-gray-600">
                                        Start bullets with verbs like "led", "built", "designed", or "improved" instead of weak openers.
                                    </p>
                                </div>
                            </AtsLimitLockedFeature>
                        </section>

                        <section id="buzzwords" className={sectionCardClass(buzzwordIssues)}>
                            <SectionHeader title="Buzzword Detection" score={scores.buzzwords} issues={buzzwordIssues} />
                            <AtsLimitLockedFeature atsLimitReached={atsLimitReached} onUpgrade={() => navigate("/pricing")}>
                                <p className="mb-3 text-sm text-gray-600">Replace vague buzzwords with specific achievements and measurable results.</p>
                                {buzzwordTags.length > 0 ? (
                                    <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3">
                                        <p className="text-sm font-bold text-rose-900">Skip the buzzwords</p>
                                        <p className="mt-1 text-xs text-rose-700">{safeShortText(buzzwords.explanation, "Generic terms weaken impact. Use concrete outcomes instead.")}</p>
                                        <div className="mt-2 flex flex-wrap gap-2">
                                            {buzzwordTags.map((word) => (
                                                <span key={word} className="rounded-full border border-rose-200 bg-white px-2.5 py-1 text-[11px] font-bold text-rose-700">
                                                    {word}
                                                </span>
                                            ))}
                                        </div>
                                    </div>
                                ) : (
                                    <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3">
                                        <CheckCircle2 size={14} className="mt-0.5 text-emerald-600" />
                                        <p className="text-xs font-medium text-emerald-800">No major buzzwords detected. Your language is specific and clear.</p>
                                    </div>
                                )}
                            </AtsLimitLockedFeature>
                        </section>
                    </div>
                </div>
            </main>
        </div>
    );
};

export default AtsReportPage;
