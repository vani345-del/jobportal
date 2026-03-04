import React, { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useAuth } from "@clerk/clerk-react";
import { ChevronDown, ChevronLeft, CheckCircle2, XCircle, Lock, RefreshCw, Sparkles } from "lucide-react";
import DashboardNavbar from "../../../components/layout/DashboardNavbar";
import { atsApi, type AtsIssue, type AtsReport } from "../../../services/atsApi";

// ─── Score ring ───────────────────────────────────────────────────────────────
const ScoreRing: React.FC<{ score: number }> = ({ score }) => {
    const size = 180;
    const r = (size - 24) / 2;
    const c = 2 * Math.PI * r;
    const off = c - (score / 100) * c;
    const color = score >= 80 ? "#10B981" : score >= 60 ? "#F59E0B" : "#EF4444";
    return (
        <div className="relative flex items-center justify-center" style={{ width: size, height: size }}>
            <svg width={size} height={size} className="-rotate-90">
                <circle cx={size/2} cy={size/2} r={r} fill="none" stroke="#E5E7EB" strokeWidth={12} />
                <circle cx={size/2} cy={size/2} r={r} fill="none" stroke={color} strokeWidth={12}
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
                className="w-full flex flex-col py-3 px-1 hover:bg-gray-50 transition-colors group text-left gap-1.5"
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
const PremiumBlur: React.FC<{ children: React.ReactNode }> = ({ children }) => (
    <div className="relative">
        <div className="blur-sm pointer-events-none select-none">{children}</div>
        <div className="absolute inset-0 flex items-center justify-center">
            <div className="bg-white/90 rounded-xl border border-amber-200 px-4 py-2 flex items-center gap-2 shadow-md">
                <Lock size={14} className="text-amber-600" />
                <span className="text-xs font-bold text-amber-700">Upgrade to Premium</span>
            </div>
        </div>
    </div>
);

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
            <DashboardNavbar />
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
            <DashboardNavbar />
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
        ...( grammar_readability.spelling_issues || []),
        ...( grammar_readability.grammar_issues || []),
        ...( grammar_readability.passive_voice || []),
        ...( grammar_readability.bullet_point_issues || []),
        ...( grammar_readability.readability_issues || []),
    ].length;
    const grammarScore = Math.max(0, Math.round(100 - grammarIssueCount * 8));

    const mustHaveCount = Object.values(must_have_sections).filter(Boolean).length;
    const mustHaveTotal = Object.keys(must_have_sections).length;
    const mustHaveScore = Math.round((mustHaveCount / mustHaveTotal) * 100);

    return (
        <div className="min-h-screen bg-[#F3F1E4]">
            <DashboardNavbar />
            <main className="max-w-[1440px] xl:max-w-[1600px] 2xl:max-w-[1920px] mx-auto px-4 sm:px-6 lg:px-8 py-6">
                {/* Back link */}
                <button onClick={() => navigate("/ats-check")}
                    className="inline-flex items-center gap-1.5 text-xs text-gray-500 hover:text-gray-900 mb-5 font-medium">
                    <ChevronLeft size={15} /> Back to Dashboard
                </button>

                <div className="flex flex-col lg:flex-row gap-6">
                    {/* ── Left sidebar ──────────────────────── */}
                    <aside className="lg:w-72 xl:w-80 flex-shrink-0">
                        <div className="bg-white rounded-3xl border border-gray-100 shadow-sm p-6 sticky top-6 space-y-4">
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
                                    { label: "Content Quality", value: category_scores.content_quality, color: "#10B981" },
                                    { label: "Section Structure", value: category_scores.section_structure, color: "#3B82F6" },
                                    { label: "ATS Compatibility", value: category_scores.ats_compatibility, color: "#F59E0B" },
                                    { label: "Job Alignment", value: category_scores.job_alignment, color: "#8B5CF6" },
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
                        <section className="bg-white rounded-3xl border border-gray-100 shadow-sm p-6">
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

                        {/* Must-Have Sections */}
                        <section className="bg-white rounded-3xl border border-gray-100 shadow-sm p-6">
                            <SectionRow title="Must-Have Sections" score={mustHaveScore} issues={mustHaveTotal - mustHaveCount}>
                                <p className="text-xs text-gray-500 mb-2">These sections are essential for ATS and recruiters to process your resume.</p>
                                <div className="space-y-2">
                                    {[
                                        { key: "contact_details", label: "Contact Details", desc: "This section shares your essential contact info so recruiters can easily reach you." },
                                        { key: "professional_summary", label: "Professional Summary", desc: "A concise overview of your experience and strengths that gives recruiters a clear snapshot of your profile." },
                                        { key: "education", label: "Academic Background", desc: "Showcases your education, degrees, and key academic achievements." },
                                        { key: "skills", label: "Core Skills", desc: "Highlights your technical expertise and professional abilities in a clear, compelling way." },
                                        { key: "work_experience", label: "Work Experience", desc: "Highlights your technical expertise and professional abilities in a clear, compelling way." },
                                    ].map(item => {
                                        const present = (must_have_sections as any)[item.key];
                                        return <CardItem key={item.key} label={item.label} desc={item.desc} ok={present} warn={!present} />;
                                    })}
                                </div>
                            </SectionRow>

                            {/* Contact Information */}
                            <SectionRow title="Contact Information" score={recruiterScore} issues={recruiterIssues}>
                                <div className="space-y-2">
                                    {[
                                        { label: "Phone Number", desc: "Your Phone Number is Available Now!", ok: recruiter_check.phone_present },
                                        { label: "Email Address", desc: "Email is present, valid, and looks professional.", ok: recruiter_check.email_present },
                                        { label: "LinkedIn URL", desc: recruiter_check.linkedin_valid ? "LinkedIn URL is correctly formatted." : "LinkedIn URL should match 'linkedin.com/in/<user-name>' format.", ok: recruiter_check.linkedin_valid },
                                        { label: "Address", desc: "Address is present.", ok: recruiter_check.address_present },
                                        { label: "Headline", desc: "Headline is present.", ok: recruiter_check.headline_present },
                                    ].map((item, i) => <CardItem key={i} label={item.label} desc={item.desc} ok={item.ok} warn={!item.ok} />)}
                                </div>
                                <FixBtn label="Fix it Now Contact Information!" />
                            </SectionRow>

                            {/* Grammar & Readability */}
                            <SectionRow title="Spelling, Grammar & Readability" score={grammarScore} issues={grammarIssueCount}>
                                <p className="text-xs text-gray-500 mb-2">Clarity and correctness help both ATS and human reviewers.</p>
                                {[
                                    { title: "Spelling Check", issues: grammar_readability.spelling_issues, desc: "No spelling errors were found in your resume." },
                                    { title: "Active Voice", issues: grammar_readability.passive_voice, desc: "Your resume uses active voice throughout, keeping your statements clear and direct." },
                                    { title: "Bullet Point Count", issues: grammar_readability.bullet_point_issues, desc: "Each section has a well-balanced number of bullet points or sentences, making it easy to read." },
                                    { title: "Content Readability", issues: grammar_readability.readability_issues, desc: "Each section stays concise and easy to read for recruiters and ATS systems." },
                                ].map((cat, i) => {
                                    const ok = !cat.issues || cat.issues.length === 0;
                                    return (
                                        <div key={i} className="space-y-1.5">
                                            <CardItem label={cat.title} desc={ok ? cat.desc : ""} ok={ok} />
                                            {!ok && cat.issues.map((issue, j) => (
                                                <div key={j}>
                                                    <div className="ml-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3">
                                                        <p className="text-[10px] uppercase text-red-600 font-semibold mb-0.5">⊘ {issue.label}</p>
                                                        <p className="text-xs text-gray-700">{issue.explanation}</p>
                                                    </div>
                                                    <div className="ml-4 mt-1">
                                                        <FixBtn label="Fix it Now panda!" />
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    );
                                })}
                            </SectionRow>
                        </section>

                        {/* Recruiter Check */}
                        <section className="bg-white rounded-3xl border border-gray-100 shadow-sm p-6">
                            <div className="flex items-center justify-between mb-4">
                                <h2 className="text-base font-bold text-gray-900">Recruiter Check</h2>
                                <div className="flex items-center gap-2">
                                    {recruiterIssues > 0 && (
                                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-red-50 text-red-700 border border-red-200">{recruiterIssues} Issues</span>
                                    )}
                                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${recruiterScore >= 80 ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-amber-50 text-amber-700 border-amber-200"}`}>{recruiterScore}%</span>
                                </div>
                            </div>
                            <p className="text-xs text-gray-500 mb-3">Quick validation of what recruiters expect to see immediately.</p>
                            <div className="space-y-2">
                                <p className="text-xs font-semibold text-gray-700 mb-2">Present Sections</p>
                                {[
                                    { label: "Phone Number", desc: recruiter_check.phone_present ? "Your Phone Number is Available Now!" : "Phone number is missing.", ok: recruiter_check.phone_present },
                                    { label: "Email Address", desc: recruiter_check.email_present ? "Email is present, valid, and looks professional." : "Email address is missing.", ok: recruiter_check.email_present },
                                    { label: "LinkedIn URL", desc: recruiter_check.linkedin_valid ? "LinkedIn URL is correctly formatted." : "LinkedIn URL should match 'linkedin.com/in/<user-name>' or 'https://www.linkedin.com/in/<user-name>'", ok: recruiter_check.linkedin_valid },
                                    { label: "Address", desc: recruiter_check.address_present ? "Address is present." : "Address is missing.", ok: recruiter_check.address_present },
                                    { label: "Headline", desc: recruiter_check.headline_present ? "Headline is present." : "Headline is missing.", ok: recruiter_check.headline_present },
                                ].map((item, i) => (
                                    <div key={i} className={`flex items-start gap-3 rounded-xl border px-4 py-3 ${item.ok ? "bg-white border-gray-200" : "bg-red-50 border-red-200"}`}>
                                        <span className="mt-0.5 shrink-0">{item.ok ? <CheckCircle2 size={14} className="text-emerald-500" /> : <XCircle size={14} className="text-red-500" />}</span>
                                        <div>
                                            <p className="text-xs font-semibold text-gray-900">{item.label}</p>
                                            <p className="text-[11px] text-gray-500 mt-0.5">{item.desc}</p>
                                        </div>
                                    </div>
                                ))}
                            </div>
                            <FixBtn label="Fix it Now Contact Information!" />
                        </section>

                        {/* Important Content Checks */}
                        <section className="bg-white rounded-3xl border border-gray-100 shadow-sm p-6">
                            <h2 className="text-base font-bold text-gray-900 mb-1">Important Content Checks</h2>
                            <p className="text-xs text-gray-500 mb-4">Your resume's headline and summary are critical for making a strong first impression.</p>
                            <div className="space-y-3">
                                {[
                                    { label: "Headline", feedback: important_content.headline_feedback },
                                    { label: "Summary", feedback: important_content.summary_feedback },
                                    { label: "Experience", feedback: important_content.experience_feedback },
                                ].map((item, i) => (
                                    <div key={i} className="rounded-xl border border-gray-200 bg-gray-50 px-4 py-3">
                                        <p className="text-xs font-semibold text-gray-900 mb-0.5">{item.label}</p>
                                        <p className="text-[11px] text-gray-600">{item.feedback}</p>
                                    </div>
                                ))}
                            </div>
                        </section>

                        {/* Buzzwords */}
                        <section className="bg-white rounded-3xl border border-gray-100 shadow-sm p-6">
                            <h2 className="text-base font-bold text-gray-900 mb-1">Skip the Buzzwords</h2>
                            <p className="text-xs text-gray-500 mb-4">Generic buzzwords don't show employers your true value and make your resume blend in with others. Highlight real accomplishments instead to showcase your unique strengths.</p>
                            {buzzwords.detected && buzzwords.detected.length > 0 ? (
                                <div className="space-y-4">
                                    {buzzwords.detected.map((word, i) => (
                                        <div key={i} className="border-t border-gray-100 pt-3 first:border-0 first:pt-0">
                                            <span className="inline-block bg-red-50 text-red-700 border border-red-200 text-xs font-semibold px-3 py-1 rounded-full mb-2">{word}</span>
                                            <p className="text-[11px] font-semibold text-gray-600 mb-0.5">Explanation</p>
                                            <p className="text-xs text-gray-700 mb-1">{buzzwords.explanation}</p>
                                            <FixBtn label="Fix it Now panda!" />
                                        </div>
                                    ))}
                                </div>
                            ) : (
                                <div className="flex items-center gap-2 text-xs text-emerald-700 bg-emerald-50 rounded-xl px-4 py-3 border border-emerald-200">
                                    <CheckCircle2 size={14} /> No major buzzwords detected. Great job!
                                </div>
                            )}
                        </section>

                        {/* Personal Pronouns */}
                        <section className="bg-white rounded-3xl border border-gray-100 shadow-sm p-6">
                            <h2 className="text-base font-bold text-gray-900 mb-1">Avoid Personal Pronouns</h2>
                            <p className="text-xs text-gray-500 mb-4">Skip words like "I" or "my" to keep your resume professional and concise. Highlight your skills and results, letting your achievements speak for themselves.</p>
                            {personal_pronouns.detected && personal_pronouns.detected.length > 0 ? (
                                <div className="space-y-3">
                                    <div className="flex gap-2 flex-wrap">
                                        {personal_pronouns.detected.map((w, i) => (
                                            <span key={i} className="bg-red-50 text-red-700 border border-red-200 text-xs font-bold px-3 py-1 rounded-full">{w}</span>
                                        ))}
                                    </div>
                                    <p className="text-[11px] text-gray-500 font-semibold">Summary</p>
                                    <p className="text-xs text-gray-700">{personal_pronouns.explanation}</p>
                                    <FixBtn label="Fix it Now panda!" />
                                </div>
                            ) : (
                                <div className="flex items-center gap-2 text-xs text-emerald-700 bg-emerald-50 rounded-xl px-4 py-3 border border-emerald-200">
                                    <CheckCircle2 size={14} /> No personal pronouns found. Well done!
                                </div>
                            )}
                        </section>

                        {/* Best Practices */}
                        <section className="bg-white rounded-3xl border border-gray-100 shadow-sm p-6">
                            <div className="flex items-center gap-3 rounded-xl bg-emerald-50 border border-emerald-200 p-4 mb-3">
                                <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
                                <div>
                                    <p className="text-sm font-bold text-emerald-800">Panda Says: Keep It Recent!</p>
                                    <p className="text-xs text-emerald-700 mt-0.5">
                                        {best_practices.experience_order_ok
                                            ? "Your work experience is listed from newest to oldest, so recruiters can see your latest achievements first. Panda-approved for easy reading!"
                                            : "Consider reordering your work experience so the most recent roles appear first."}
                                    </p>
                                </div>
                            </div>
                            <div className="flex items-center gap-3 rounded-xl bg-emerald-50 border border-emerald-200 p-4">
                                <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
                                <div>
                                    <p className="text-sm font-bold text-emerald-800">Panda Check: Keywords Balance</p>
                                    <p className="text-xs text-emerald-700 mt-0.5">{best_practices.keyword_balance}</p>
                                </div>
                            </div>
                        </section>

                    </div>
                </div>
            </main>
        </div>
    );
};

export default AtsReportPage;
