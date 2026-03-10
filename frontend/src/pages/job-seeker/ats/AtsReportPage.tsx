import React, { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useAuth } from "@clerk/clerk-react";
import { ChevronDown, ChevronLeft, CheckCircle2, XCircle, RefreshCw, Sparkles } from "lucide-react";
import { atsApi, type AtsReport } from "../../../services/atsApi";

// ─── Score ring ───────────────────────────────────────────────────────────────
const ScoreRing: React.FC<{ score: number }> = ({ score }) => {
    const size = 150;
    const r = (size - 24) / 2;
    const c = 2 * Math.PI * r;
    const off = c - (score / 100) * c;
    const color = score >= 80 ? "#10B981" : score >= 60 ? "#F59E0B" : "#EF4444";
    return (
        <div className="relative flex items-center justify-center" style={{ width: size, height: size }}>
            <svg width={size} height={size} className="-rotate-90">
                <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#E5E7EB" strokeWidth={12} />
                <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={12}
                    strokeDasharray={c} strokeDashoffset={off} strokeLinecap="round"
                    className="transition-all duration-700 ease-out" />
            </svg>
            <div className="absolute flex flex-col items-center">
                <span className="text-4xl font-bold text-gray-900">{score}%</span>
                <span className="text-[10px] uppercase tracking-widest text-gray-500 font-semibold">SCORE</span>
            </div>
        </div>
    );
};

// ─── Progress bar ─────────────────────────────────────────────────────────────
const ProgBar: React.FC<{ value: number; color?: string }> = ({ value, color }) => {
    const c = color || (value >= 80 ? "#10B981" : value >= 60 ? "#F59E0B" : "#EF4444");
    return (
        <div className="w-full bg-gray-100 rounded-full h-1.5">
            <div className="h-1.5 rounded-full transition-all duration-700" style={{ width: `${value}%`, backgroundColor: c }} />
        </div>
    );
};

// ─── Section row (expandable) ─────────────────────────────────────────────────
const SectionRow: React.FC<{
    title: string;
    score: number;
    issues: number;
    children: React.ReactNode;
}> = ({ title, score, issues, children }) => {
    const [open, setOpen] = useState(false);
    const issueColor = issues === 0 ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700";
    const scoreColor = score >= 80 ? "bg-emerald-50 text-emerald-700 border-emerald-200" :
        score >= 60 ? "bg-amber-50 text-amber-700 border-amber-200" :
            "bg-red-50 text-red-700 border-red-200";
    return (
        <div className="border-b border-gray-100 last:border-0">
            <button
                onClick={() => setOpen(v => !v)}
                className="w-full flex flex-col py-2 px-1 hover:bg-gray-50 transition-colors group text-left gap-1"
            >
                <div className="flex items-center justify-between w-full">
                    <span className="text-xs font-semibold text-gray-800">{title}</span>
                    <div className="flex items-center gap-2 shrink-0">
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${issueColor}`}>
                            {issues === 0 ? "No Issues" : `${issues} Issue${issues !== 1 ? "s" : ""}`}
                        </span>
                        <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full border ${scoreColor}`}>{score}%</span>
                        <ChevronDown size={14} className={`text-gray-400 transition-transform ${open ? "rotate-180" : ""}`} />
                    </div>
                </div>
                <ProgBar value={score} />
            </button>
            {open && <div className="pb-4 px-1 space-y-2">{children}</div>}
        </div>
    );
};

// ─── Card item ────────────────────────────────────────────────────────────────
const CardItem: React.FC<{ label: string; desc?: string; ok?: boolean; warn?: boolean }> = ({ label, desc, ok = true, warn = false }) => (
    <div className={`flex items-start justify-between gap-3 rounded-xl border px-4 py-3 ${warn ? "bg-red-50 border-red-200" : "bg-white border-gray-200"}`}>
        <div>
            <p className="text-xs font-semibold text-gray-900">{label}</p>
            {desc && <p className="text-[11px] text-gray-500 mt-0.5">{desc}</p>}
        </div>
        {ok && !warn
            ? <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-full px-2 py-0.5 shrink-0"><CheckCircle2 size={10} /> Clear</span>
            : null}
    </div>
);

// ─── Fix button ───────────────────────────────────────────────────────────────
const FixBtn: React.FC<{ label: string }> = ({ label }) => (
    <button className="mt-2 inline-flex items-center gap-1.5 text-[11px] font-semibold text-purple-700 border border-purple-300 rounded-lg px-3 py-1.5 bg-purple-50 hover:bg-purple-100">
        🐼 {label}
    </button>
);

// ─── Premium blur ─────────────────────────────────────────────────────────────


// ─── Helpers ──────────────────────────────────────────────────────────────────
const scoreLabel = (s: number) => {
    if (s >= 85) return "You're an ATS Boss! 🐼";
    if (s >= 70) return "little bit more Boss! 🐼";
    if (s >= 55) return "Getting There Panda! 🐼";
    return "Needs Some Panda Magic 🐼";
};

const scoreMsg = (s: number) => {
    if (s >= 85) return "Impressive result! Your resume is performing at a high level and clearly highlights your strengths.";
    if (s >= 70) return "Your resume got a panda review! A few tweaks can make it shine. 🐾";
    if (s >= 55) return "A few improvements and Panda will be very proud. Keep going!";
    return "Let Panda help you polish this resume to ATS glory!";
};

// ─── Main component ───────────────────────────────────────────────────────────
export const AtsReportPage: React.FC = () => {
    const { resumeId } = useParams<{ resumeId: string }>();
    const { getToken } = useAuth();
    const navigate = useNavigate();
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [report, setReport] = useState<AtsReport | null>(null);
    const [meta, setMeta] = useState<{ resume_name: string; score: number; issues_count: number; analyzed_on?: string } | null>(null);

    useEffect(() => {
        const load = async () => {
            if (!resumeId) return;
            try {
                setLoading(true);
                const token = await getToken();
                if (!token) return;
                const res = await atsApi.fetchReport(Number(resumeId), token);
                const d = res.data.data;
                setMeta({ resume_name: d.resume_name, score: d.score, issues_count: d.issues_count, analyzed_on: d.analyzed_on });
                setReport(d.report);
            } catch (e: any) {
                setError(e.response?.data?.message || e.message || "Failed to load report");
            } finally {
                setLoading(false);
            }
        };
        void load();
    }, [getToken, resumeId]);

    if (loading) return (
        <div className="min-h-screen bg-[#F3F1E4] flex flex-col">
            <div className="flex-1 flex items-center justify-center">
                <div className="flex flex-col items-center gap-3 text-gray-500">
                    <div className="w-12 h-12 border-4 border-emerald-200 border-t-emerald-600 rounded-full animate-spin" />
                    <p className="text-sm">Panda is reviewing your resume…</p>
                </div>
            </div>
        </div>
    );

    if (error || !report || !meta) return (
        <div className="min-h-screen bg-[#F3F1E4] flex flex-col">
            <div className="flex-1 flex flex-col items-center justify-center gap-4 px-4 text-center">
                <p className="text-sm text-red-600">{error || "Report not available"}</p>
                <button onClick={() => navigate("/ats-check")} className="rounded-xl bg-emerald-600 px-5 py-2 text-sm font-semibold text-white hover:bg-emerald-700">
                    Back to ATS Scanner
                </button>
            </div>
        </div>
    );

    const { category_scores, must_have_sections, grammar_readability, recruiter_check,
        important_content, buzzwords, personal_pronouns, best_practices } = report;

    const recruiterIssues = [
        !recruiter_check.phone_present,
        !recruiter_check.email_present,
        !recruiter_check.linkedin_valid,
        !recruiter_check.address_present,
        !recruiter_check.headline_present,
    ].filter(Boolean).length;
    const recruiterScore = Math.round(((5 - recruiterIssues) / 5) * 100);

    const grammarIssueCount = [
        ...(grammar_readability.spelling_issues || []),
        ...(grammar_readability.grammar_issues || []),
        ...(grammar_readability.passive_voice || []),
        ...(grammar_readability.bullet_point_issues || []),
        ...(grammar_readability.readability_issues || []),
    ].length;
    const grammarScore = Math.max(0, Math.round(100 - grammarIssueCount * 8));

    const mustHaveCount = Object.values(must_have_sections).filter(Boolean).length;
    const mustHaveTotal = Object.keys(must_have_sections).length;
    const mustHaveScore = Math.round((mustHaveCount / mustHaveTotal) * 100);

    return (
        <div className="min-h-screen bg-[#F3F1E4]">
            <main className="max-w-[1440px] xl:max-w-[1600px] 2xl:max-w-[1920px] mx-auto px-4 sm:px-6 lg:px-8 py-6">
                {/* Dashboard Navigation */}
                <div className="flex items-center justify-between mb-6">
                    <button
                        onClick={() => navigate('/dashboard')}
                        className="flex items-center text-sm font-bold text-[#10B981] hover:text-[#059669] transition-colors"
                    >
                        <ChevronLeft size={18} />
                        Back to Dashboard
                    </button>
                    <div className="flex items-center gap-2">
                        <span className="text-xs font-medium text-gray-500">ATS Tracker / Report</span>
                    </div>
                </div>


                <div className="flex flex-col lg:flex-row gap-6">
                    {/* ── Left sidebar ──────────────────────── */}
                    <aside className="lg:w-64 xl:w-72 flex-shrink-0">
                        <div className="bg-white rounded-3xl border border-gray-100 shadow-sm p-4 sticky top-6 space-y-4">
                            {/* Score ring */}
                            <div className="flex flex-col items-center gap-2">
                                <ScoreRing score={meta.score} />
                                {meta.issues_count > 0 && (
                                    <span className="text-xs font-semibold text-amber-700 bg-amber-50 border border-amber-200 rounded-full px-3 py-0.5">
                                        {meta.issues_count} Issues
                                    </span>
                                )}
                                <p className="text-sm font-bold text-emerald-700 text-center">{scoreLabel(meta.score)}</p>
                                <p className="text-[11px] text-gray-500 text-center">{scoreMsg(meta.score)}</p>
                                <span className="inline-flex items-center gap-1.5 text-[10px] font-bold bg-red-50 text-red-700 border border-red-200 rounded-full px-2.5 py-1">
                                    📄 {meta.resume_name}
                                </span>
                            </div>

                            {/* Category scores */}
                            <div className="border-t border-gray-100 pt-4 space-y-3">
                                {[
                                    { label: "Resume Structure", value: category_scores.resume_structure * 5, color: "#3B82F6" },
                                    { label: "ATS Formatting", value: Math.round(category_scores.formatting_compatibility * 6.66), color: "#F59E0B" },
                                    { label: "Content Quality", value: Math.round(category_scores.content_quality * 6.66), color: "#10B981" },
                                    { label: "Grammar & Spelling", value: category_scores.grammar_spelling * 10, color: "#8B5CF6" },
                                    { label: "Work Experience", value: Math.round(category_scores.work_experience * 6.66), color: "#EC4899" },
                                    { label: "Achievements", value: category_scores.achievements_metrics * 10, color: "#14B8A6" },
                                    { label: "Skills Section", value: category_scores.skills_section * 20, color: "#6366F1" },
                                    { label: "Readability", value: category_scores.readability * 20, color: "#F43F5E" },
                                    { label: "Action Verbs", value: Math.round(category_scores.action_verbs * 33.33), color: "#8B5CF6" },
                                    { label: "Buzzwords", value: category_scores.buzzwords * 50, color: "#F97316" },
                                ].map(cat => (
                                    <div key={cat.label}>
                                        <div className="flex justify-between mb-1">
                                            <span className="text-xs text-gray-700">{cat.label}</span>
                                            <span className="text-xs font-bold" style={{ color: cat.color }}>{cat.value}%</span>
                                        </div>
                                        <ProgBar value={cat.value} color={cat.color} />
                                    </div>
                                ))}
                            </div>

                            {/* Actions */}
                            <div className="border-t border-gray-100 pt-4 space-y-2">
                                <button onClick={() => navigate("/resume-builder")}
                                    className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 py-2.5 text-xs font-bold text-white hover:bg-emerald-700 shadow-sm">
                                    <Sparkles size={14} /> Optimize My Resume
                                </button>
                                <button onClick={() => navigate("/ats-check/analyze")}
                                    className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-gray-300 py-2.5 text-xs font-semibold text-gray-700 hover:bg-gray-50">
                                    <RefreshCw size={13} /> Re-Analysis
                                </button>
                            </div>
                        </div>
                    </aside>

                    {/* ── Right content ─────────────────────── */}
                    <div className="flex-1 space-y-5">

                        {/* Resume Index */}
                        <section className="bg-white rounded-3xl border border-gray-100 shadow-sm p-4">
                            <h2 className="text-base font-bold text-gray-900 mb-3">Resume Index</h2>
                            <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 mb-4">
                                <p className="text-sm font-bold text-emerald-800 mb-1">{meta.score >= 70 ? "Impressive result!" : "Keep improving!"}</p>
                                <p className="text-xs text-emerald-700">{scoreMsg(meta.score)}</p>
                                {meta.score >= 70 && <p className="text-xs text-emerald-700 mt-1">Keep it updated with new skills, achievements, and experiences as your career moves forward to ensure it always reflects your best professional self.</p>}
                            </div>
                            <ProgBar value={meta.score} />
                            <div className="mt-4 bg-gray-50 rounded-2xl p-4 border border-gray-100">
                                <p className="text-sm font-bold text-gray-900 mb-1">Great news! 🐼</p>
                                <p className="text-xs text-gray-600">Panda understood {meta.score}% of your resume using smart ATS magic. Just a few tweaks, and Panda will catch it all!</p>
                            </div>
                        </section>

                        {/* 1. Resume Structure */}
                        <section className="bg-white rounded-3xl border border-gray-100 shadow-sm p-4">
                            <div className="flex justify-between items-center mb-2">
                                <h2 className="text-base font-bold text-gray-900">1. Resume Structure</h2>
                                <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full border ${category_scores.resume_structure * 5 >= 75 ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-red-50 text-red-700 border-red-200"}`}>
                                    {category_scores.resume_structure * 5} / 100 Points
                                </span>
                            </div>
                            <p className="text-xs text-gray-500 mb-4">Checks if the resume has all the required standard sections (Contact, Summary, Experience, Education, Skills). Missing a section loses points.</p>

                            <div className="space-y-2">
                                {[
                                    { key: "contact_details", label: "Contact Details", desc: "This section shares your essential contact info so recruiters can easily reach you." },
                                    { key: "professional_summary", label: "Professional Summary", desc: "A concise overview of your experience." },
                                    { key: "education", label: "Academic Background", desc: "Showcases your education and key academic achievements." },
                                    { key: "skills", label: "Core Skills", desc: "Highlights your technical expertise." },
                                    { key: "work_experience", label: "Work Experience", desc: "Your employment history." },
                                ].map(item => {
                                    const present = (must_have_sections as any)[item.key];
                                    return <CardItem key={item.key} label={item.label} desc={item.desc} ok={present} warn={!present} />;
                                })}
                            </div>

                            <p className="text-xs font-semibold text-gray-700 mt-4 mb-2">Recruiter Fast-Checks:</p>
                            <div className="space-y-2">
                                {[
                                    { label: "Phone Number", desc: recruiter_check.phone_present ? "Phone number detected." : "Phone number is missing.", ok: recruiter_check.phone_present },
                                    { label: "Email Address", desc: recruiter_check.email_present ? "Email is valid." : "Email is missing.", ok: recruiter_check.email_present },
                                    { label: "LinkedIn URL", desc: recruiter_check.linkedin_valid ? "LinkedIn correctly formatted." : "Missing or improperly formatted LinkedIn URL.", ok: recruiter_check.linkedin_valid },
                                ].map((item, i) => <CardItem key={i} label={item.label} desc={item.desc} ok={item.ok} warn={!item.ok} />)}
                            </div>
                        </section>

                        {/* 2. Formatting & ATS Compatibility */}
                        <section className="bg-white rounded-3xl border border-gray-100 shadow-sm p-4">
                            <div className="flex justify-between items-center mb-2">
                                <h2 className="text-base font-bold text-gray-900">2. Formatting & ATS Compatibility</h2>
                                <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full border ${Math.round(category_scores.formatting_compatibility * 6.66) >= 75 ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-red-50 text-red-700 border-red-200"}`}>
                                    {Math.round(category_scores.formatting_compatibility * 6.66)} / 100 Points
                                </span>
                            </div>
                            <p className="text-xs text-gray-500 mb-4">Ensures the text is machine-readable. Standard headings score high, while complex tables or missing hierarchies lose points.</p>
                            <div className="rounded-xl border border-gray-200 bg-gray-50 px-4 py-3">
                                <p className="text-xs font-semibold text-gray-900 mb-0.5">ATS Readability</p>
                                <p className="text-[11px] text-gray-600">{best_practices.ats_readability}</p>
                            </div>
                        </section>

                        {/* 3. Content Quality */}
                        <section className="bg-white rounded-3xl border border-gray-100 shadow-sm p-4">
                            <div className="flex justify-between items-center mb-2">
                                <h2 className="text-base font-bold text-gray-900">3. Content Quality</h2>
                                <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full border ${Math.round(category_scores.content_quality * 6.66) >= 75 ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-red-50 text-red-700 border-red-200"}`}>
                                    {Math.round(category_scores.content_quality * 6.66)} / 100 Points
                                </span>
                            </div>
                            <p className="text-xs text-gray-500 mb-4">Evaluates if the tone is professional and concise. Huge, blocky unreadable paragraphs lose points.</p>
                            <div className="space-y-3">
                                <div className="rounded-xl border border-gray-200 bg-gray-50 px-4 py-3">
                                    <p className="text-xs font-semibold text-gray-900 mb-0.5">Headline & Summary Feedback</p>
                                    <p className="text-[11px] text-gray-600 mb-2">{important_content.headline_feedback}</p>
                                    <p className="text-[11px] text-gray-600">{important_content.summary_feedback}</p>
                                </div>
                                {personal_pronouns.detected && personal_pronouns.detected.length > 0 && (
                                    <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3">
                                        <p className="text-xs font-semibold text-red-900 mb-0.5">Avoid Personal Pronouns</p>
                                        <p className="text-[11px] text-red-700 mb-2">{personal_pronouns.explanation}</p>
                                        <div className="flex gap-2 flex-wrap mb-2">
                                            {personal_pronouns.detected.map((w, i) => <span key={i} className="bg-white text-red-700 border border-red-200 text-[10px] font-bold px-2 py-0.5 rounded-full">{w}</span>)}
                                        </div>
                                        <FixBtn label="Fix personal pronouns panda!" />
                                    </div>
                                )}
                            </div>
                        </section>

                        {/* 4. Work Experience Quality */}
                        <section className="bg-white rounded-3xl border border-gray-100 shadow-sm p-4">
                            <div className="flex justify-between items-center mb-2">
                                <h2 className="text-base font-bold text-gray-900">4. Work Experience Quality</h2>
                                <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full border ${Math.round(category_scores.work_experience * 6.66) >= 75 ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-red-50 text-red-700 border-red-200"}`}>
                                    {Math.round(category_scores.work_experience * 6.66)} / 100 Points
                                </span>
                            </div>
                            <p className="text-xs text-gray-500 mb-4">Checks that each job entry has the standard format: Job Title, Company Name, Dates of Employment, and bullet points for the description.</p>

                            <div className={`flex items-start gap-3 rounded-xl border px-4 py-3 mb-3 ${best_practices.experience_order_ok ? "bg-emerald-50 border-emerald-200" : "bg-red-50 border-red-200"}`}>
                                <span className="mt-0.5 shrink-0">{best_practices.experience_order_ok ? <CheckCircle2 size={16} className="text-emerald-600" /> : <XCircle size={16} className="text-red-600" />}</span>
                                <div>
                                    <p className={`text-xs font-bold ${best_practices.experience_order_ok ? 'text-emerald-800' : 'text-red-800'}`}>Chronological Order</p>
                                    <p className={`text-[11px] mt-0.5 ${best_practices.experience_order_ok ? 'text-emerald-700' : 'text-red-700'}`}>
                                        {best_practices.experience_order_ok ? "Experiences are correctly ordered from newest to oldest." : "Consider reordering so the most recent roles appear first."}
                                    </p>
                                </div>
                            </div>

                            <div className="rounded-xl border border-gray-200 bg-gray-50 px-4 py-3">
                                <p className="text-xs font-semibold text-gray-900 mb-0.5">Experience Feedback</p>
                                <p className="text-[11px] text-gray-600">{important_content.experience_feedback}</p>
                            </div>
                        </section>

                        {/* 5. Grammar & Spelling */}
                        <section className="bg-white rounded-3xl border border-gray-100 shadow-sm p-4">
                            <div className="flex justify-between items-center mb-2">
                                <h2 className="text-base font-bold text-gray-900">5. Grammar & Spelling</h2>
                                <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full border ${category_scores.grammar_spelling * 10 >= 75 ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-red-50 text-red-700 border-red-200"}`}>
                                    {category_scores.grammar_spelling * 10} / 100 Points
                                </span>
                            </div>
                            <p className="text-xs text-gray-500 mb-4">Standard check for typos, poor sentence structure, or confusing punctuation.</p>

                            {[
                                { title: "Spelling Check", issues: grammar_readability.spelling_issues },
                                { title: "Grammar Rules", issues: grammar_readability.grammar_issues }
                            ].map((cat, i) => {
                                const ok = !cat.issues || cat.issues.length === 0;
                                return (
                                    <div key={i} className="mb-3 last:mb-0">
                                        <CardItem label={cat.title} desc={ok ? `Great job! No ${cat.title.toLowerCase()} found.` : `${cat.issues.length} issue(s) detected.`} ok={ok} warn={!ok} />
                                        {!ok && cat.issues && cat.issues.map((issue, j) => (
                                            <div key={j} className="ml-4 mt-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3">
                                                <p className="text-[10px] uppercase text-red-600 font-semibold mb-0.5">⊘ {issue.label}</p>
                                                <p className="text-xs text-gray-700 mb-2">{issue.explanation}</p>
                                                <FixBtn label="Fix this grammar issue details!" />
                                            </div>
                                        ))}
                                    </div>
                                );
                            })}
                        </section>

                        {/* 6. Achievements & Metrics */}
                        <section className="bg-white rounded-3xl border border-gray-100 shadow-sm p-4">
                            <div className="flex justify-between items-center mb-2">
                                <h2 className="text-base font-bold text-gray-900">6. Achievements & Metrics</h2>
                                <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full border ${category_scores.achievements_metrics * 10 >= 75 ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-red-50 text-red-700 border-red-200"}`}>
                                    {category_scores.achievements_metrics * 10} / 100 Points
                                </span>
                            </div>
                            <p className="text-xs text-gray-500 mb-4">The AI scans specifically for numbers, percentages, and quantifiable impact (e.g., "Increased sales by 20%" rather than just "Responsible for sales").</p>
                            <div className="rounded-xl border border-gray-200 bg-gray-50 px-4 py-3">
                                <p className="text-xs font-semibold text-gray-900 mb-0.5">Impactful Metrics</p>
                                <p className="text-[11px] text-gray-600">Ensure your bullet points contain clear data and metrics to validate your achievements. A resume without numbers lacks measurable impact.</p>
                            </div>
                        </section>

                        {/* 7. Skills Section */}
                        <section className="bg-white rounded-3xl border border-gray-100 shadow-sm p-4">
                            <div className="flex justify-between items-center mb-2">
                                <h2 className="text-base font-bold text-gray-900">7. Skills Section</h2>
                                <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full border ${category_scores.skills_section * 20 >= 75 ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-red-50 text-red-700 border-red-200"}`}>
                                    {category_scores.skills_section * 20} / 100 Points
                                </span>
                            </div>
                            <p className="text-xs text-gray-500 mb-4">Verifies the existence of a dedicated skills list (both technical tools and soft skills).</p>
                            <div className="rounded-xl bg-indigo-50 border border-indigo-200 px-4 py-3">
                                <p className="text-xs font-semibold text-indigo-900 mb-0.5">Keyword Balance</p>
                                <p className="text-[11px] text-indigo-700">{best_practices.keyword_balance}</p>
                            </div>
                        </section>

                        {/* 8. Readability */}
                        <section className="bg-white rounded-3xl border border-gray-100 shadow-sm p-4">
                            <div className="flex justify-between items-center mb-2">
                                <h2 className="text-base font-bold text-gray-900">8. Readability</h2>
                                <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full border ${category_scores.readability * 20 >= 75 ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-red-50 text-red-700 border-red-200"}`}>
                                    {category_scores.readability * 20} / 100 Points
                                </span>
                            </div>
                            <p className="text-xs text-gray-500 mb-4">Evaluates sentence length and complexity. A recruiter should be able to scan the document in 6-8 seconds.</p>
                            {[
                                { title: "Content Readability", issues: grammar_readability.readability_issues },
                                { title: "Active Voice", issues: grammar_readability.passive_voice },
                                { title: "Bullet Point Length", issues: grammar_readability.bullet_point_issues },
                            ].map((cat, i) => {
                                const ok = !cat.issues || cat.issues.length === 0;
                                return (
                                    <div key={i} className="mb-3 last:mb-0">
                                        <CardItem label={cat.title} desc={ok ? `Good job! No issues found.` : `${cat.issues.length} readability issue(s) detected.`} ok={ok} warn={!ok} />
                                        {!ok && cat.issues && cat.issues.map((issue, j) => (
                                            <div key={j} className="ml-4 mt-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3">
                                                <p className="text-[10px] uppercase text-amber-600 font-semibold mb-0.5">⊘ {issue.label}</p>
                                                <p className="text-xs text-gray-700 mb-2">{issue.explanation}</p>
                                                <FixBtn label="Fix it Now readability panda!" />
                                            </div>
                                        ))}
                                    </div>
                                );
                            })}
                        </section>

                        {/* 9. Action Verbs */}
                        <section className="bg-white rounded-3xl border border-gray-100 shadow-sm p-4">
                            <div className="flex justify-between items-center mb-2">
                                <h2 className="text-base font-bold text-gray-900">9. Action Verbs</h2>
                                <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full border ${Math.round(category_scores.action_verbs * 33.33) >= 75 ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-red-50 text-red-700 border-red-200"}`}>
                                    {Math.round(category_scores.action_verbs * 33.33)} / 100 Points
                                </span>
                            </div>
                            <p className="text-xs text-gray-500 mb-4">Checks if bullet points start with strong verbs (e.g., "Designed", "Managed", "Implemented") rather than weak phrases like "Helped with" or "Responsible for".</p>
                            <div className="rounded-xl border border-gray-200 bg-gray-50 px-4 py-3">
                                <p className="text-[11px] text-gray-600">Action verbs grab recruiters' attention instantly. Ensure every experience bullet starts with an impactful verb.</p>
                            </div>
                        </section>

                        {/* 10. Buzzword Detection */}
                        <section className="bg-white rounded-3xl border border-gray-100 shadow-sm p-4">
                            <div className="flex justify-between items-center mb-2">
                                <h2 className="text-base font-bold text-gray-900">10. Buzzword Detection</h2>
                                <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full border ${category_scores.buzzwords * 50 >= 75 ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-red-50 text-red-700 border-red-200"}`}>
                                    {category_scores.buzzwords * 50} / 100 Points
                                </span>
                            </div>
                            <p className="text-xs text-gray-500 mb-4">Penalizes the use of empty clichés like "Team player", "Hard worker", or "Detail-oriented".</p>

                            {buzzwords.detected && buzzwords.detected.length > 0 ? (
                                <div className="space-y-4">
                                    <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3">
                                        <p className="text-xs text-red-700 font-medium mb-3">{buzzwords.explanation}</p>
                                        <div className="flex gap-2 flex-wrap mb-2">
                                            {buzzwords.detected.map((word, i) => (
                                                <span key={i} className="inline-block bg-white text-red-700 border border-red-200 text-[10px] font-semibold px-2 py-0.5 rounded-full">{word}</span>
                                            ))}
                                        </div>
                                        <FixBtn label="Fix these buzzwords panda!" />
                                    </div>
                                </div>
                            ) : (
                                <div className="flex items-center gap-2 text-xs text-emerald-700 bg-emerald-50 rounded-xl px-4 py-3 border border-emerald-200">
                                    <CheckCircle2 size={14} /> No major buzzwords detected. Great job!
                                </div>
                            )}
                        </section>

                    </div>
                </div>
            </main>
        </div>
    );
};

export default AtsReportPage;
