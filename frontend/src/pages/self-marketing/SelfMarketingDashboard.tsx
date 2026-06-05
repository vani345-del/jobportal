import { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@clerk/clerk-react';
import axios from 'axios';
import DashboardNavbar from '../../components/layout/DashboardNavbar';
import { API_BASE_URL, API_ENDPOINTS } from '../../config/api';
import {
    Rocket, UserCheck, AlertCircle, Loader2, ArrowRight, Clock,
    Search, ExternalLink, CalendarDays,
} from 'lucide-react';

// ─── Types ────────────────────────────────────────────────────────────────────

interface Agent {
    id?: number;
    name?: string;
    avatar: string | null;
    specialty?: string | null;
    linkedin_url?: string | null;
}

interface TopMatch {
    company_name: string;
    company_logo_url: string | null;
    match_score: number;
}

interface Analytics {
    total_applied: number;
    sent_today: number;
    interviews: number;
    offers: number;
    total_views: number;
    resumes_created_by_agent: number;
    cover_letters_created_by_agent: number;
    velocity: { month: string; applied: number; replied: number }[];
    top_matches: TopMatch[];
    agent: Agent | null;
    service_momentum?: number;
    days_remaining?: number | null;
    filters?: {
        range: 'all' | 'yesterday' | 'last_7_days' | 'custom';
        start_date: string | null;
        end_date: string | null;
        is_filtered: boolean;
    };
}

type AppStatus = 'applied' | 'interview_scheduled' | 'offer' | 'rejected';

interface Application {
    id: number;
    company: string;
    company_logo_url: string | null;
    role_title: string;
    seniority: string | null;
    city: string | null;
    country: string | null;
    job_url: string | null;
    application_status: AppStatus;
    acted_by_agent_id: number | null;
    applied_at: string;
    match_score: number | null;
    match_label: string | null;
}

type Stage = 'loading' | 'no_request' | 'pending' | 'active' | 'expired' | 'error';
type TabFilter = 'all' | 'applied' | 'interview';
type AnalyticsRange = 'all' | 'yesterday' | 'last_7_days' | 'custom';

// ─── Helpers ──────────────────────────────────────────────────────────────────

function MatchCircle({ score }: { score: number | null }) {
    if (score === null) return <span className="text-xs text-slate-300">—</span>;
    const r = 16;
    const circ = 2 * Math.PI * r;
    const dash = (score / 100) * circ;
    const color =
        score >= 80 ? '#10B981' :
        score >= 65 ? '#34D399' :
        score >= 50 ? '#F59E0B' : '#EF4444';
    const label =
        score >= 80 ? 'Excellent' :
        score >= 65 ? 'Good' :
        score >= 50 ? 'Average' : 'Weak';
    return (
        <div className="flex items-center gap-2">
            <svg width="40" height="40" viewBox="0 0 40 40" className="shrink-0">
                <circle cx="20" cy="20" r={r} fill="none" stroke="#E5E7EB" strokeWidth="4" />
                <circle
                    cx="20" cy="20" r={r} fill="none"
                    stroke={color} strokeWidth="4"
                    strokeDasharray={`${dash} ${circ - dash}`}
                    strokeLinecap="round"
                    transform="rotate(-90 20 20)"
                />
                <text x="20" y="24" textAnchor="middle" fontSize="9" fontWeight="700" fill={color}>{score}%</text>
            </svg>
            <span className="text-xs font-semibold" style={{ color }}>{label}</span>
        </div>
    );
}

const STATUS_META: Record<AppStatus, { label: string; bg: string; text: string; border: string }> = {
    applied:              { label: 'APPLIED',   bg: 'bg-emerald-100', text: 'text-emerald-700', border: 'border-emerald-200' },
    interview_scheduled:  { label: 'INTERVIEW', bg: 'bg-cyan-100',    text: 'text-cyan-700',    border: 'border-cyan-200'    },
    offer:                { label: 'OFFER',     bg: 'bg-violet-100',  text: 'text-violet-700',  border: 'border-violet-200'  },
    rejected:             { label: 'REJECTED',  bg: 'bg-red-100',     text: 'text-red-600',     border: 'border-red-200'     },
};

function StatusBadge({ status }: { status: AppStatus }) {
    const m = STATUS_META[status] ?? STATUS_META['applied'];
    return (
        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${m.bg} ${m.text} ${m.border}`}>
            {m.label}
        </span>
    );
}

const LIMIT = 4;

function getTodayDateString(): string {
    const now = new Date();
    const year = String(now.getFullYear());
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}

export default function SelfMarketingDashboard() {
    const { getToken } = useAuth();
    const navigate = useNavigate();

    const [analytics, setAnalytics] = useState<Analytics | null>(null);
    const [stage, setStage] = useState<Stage>('loading');
    const [requestPlan, setRequestPlan] = useState<string | null>(null);

    // Application ledger state
    const [apps, setApps] = useState<Application[]>([]);
    const [appsLoading, setAppsLoading] = useState(false);
    const [appsTotal, setAppsTotal] = useState(0);
    const [appsPage, setAppsPage] = useState(1);
    const [tabFilter, setTabFilter] = useState<TabFilter>('all');
    const [search, setSearch] = useState('');
    const [analyticsLoading, setAnalyticsLoading] = useState(false);
    const [analyticsRange, setAnalyticsRange] = useState<AnalyticsRange>('custom');
    const [customStartDate, setCustomStartDate] = useState(() => getTodayDateString());
    const [customEndDate, setCustomEndDate] = useState(() => getTodayDateString());

    const selectedLedgerDate =
        analyticsRange === 'custom' && customStartDate === customEndDate
            ? customStartDate
            : '';
    const todayDate = getTodayDateString();
    const isTodaySelected = selectedLedgerDate === todayDate;

    const handleLedgerDateChange = (value: string) => {
        if (!value) {
            setAnalyticsRange('all');
            setCustomStartDate('');
            setCustomEndDate('');
            return;
        }

        setAnalyticsRange('custom');
        setCustomStartDate(value);
        setCustomEndDate(value);
    };

    // ── Load analytics once ───────────────────────────────────────────────────
    useEffect(() => {
        let mounted = true;
        const load = async () => {
            try {
                const token = await getToken();
                const reqRes = await axios.get(
                    `${API_BASE_URL}${API_ENDPOINTS.selfMarketing.myRequest}`,
                    { headers: { Authorization: `Bearer ${token}` }, withCredentials: true },
                );
                const reqData = (reqRes.data as any)?.data ?? reqRes.data;
                if (!mounted) return;
                if (!reqData) { setStage('no_request'); return; }
                setRequestPlan(reqData.plan ?? null);

                const startSource = reqData.subscription_start_date || reqData.payment_date || reqData.created_at;
                let isExpired = false;
                if (startSource) {
                    const start = new Date(startSource).getTime();
                    const end = reqData.subscription_end_date 
                        ? new Date(reqData.subscription_end_date).getTime() 
                        : start + 30 * 24 * 60 * 60 * 1000;
                    if (Date.now() >= end) {
                        isExpired = true;
                    }
                }

                if (isExpired || reqData.request_status === 'completed') {
                    setStage('expired');
                    return;
                }

                if (reqData.request_status === 'pending_assignment') { setStage('pending'); return; }
                setStage('active');
            } catch (err: any) {
                if (!mounted) return;
                setStage(err?.response?.status === 404 ? 'no_request' : 'error');
            }
        };
        load();
        return () => { mounted = false; };
    }, []);

    const hasValidCustomRange =
        analyticsRange !== 'custom'
        || (Boolean(customStartDate) && Boolean(customEndDate) && customStartDate <= customEndDate);

    const activeFilterLabel = (() => {
        if (analyticsRange === 'custom' && customStartDate && customEndDate) {
            return customStartDate === customEndDate
                ? customStartDate
                : `${customStartDate} to ${customEndDate}`;
        }
        return 'All time';
    })();

    const fetchAnalytics = useCallback(async () => {
        if (stage !== 'active' || !hasValidCustomRange) return;
        setAnalyticsLoading(true);
        try {
            const token = await getToken();
            const params = new URLSearchParams({ range: analyticsRange });
            if (analyticsRange === 'custom' && customStartDate && customEndDate) {
                params.set('startDate', customStartDate);
                params.set('endDate', customEndDate);
            }

            const anRes = await axios.get(
                `${API_BASE_URL}${API_ENDPOINTS.selfMarketing.analytics}?${params.toString()}`,
                { headers: { Authorization: `Bearer ${token}` }, withCredentials: true },
            );
            const anData = (anRes.data as any)?.data ?? anRes.data;
            setAnalytics(anData);
        } catch {
            // Preserve the existing dashboard state on filter fetch failures.
        } finally {
            setAnalyticsLoading(false);
        }
    }, [
        stage,
        hasValidCustomRange,
        getToken,
        analyticsRange,
        customStartDate,
        customEndDate,
    ]);

    useEffect(() => {
        fetchAnalytics();
    }, [fetchAnalytics]);

    useEffect(() => {
        setAppsPage(1);
    }, [analyticsRange, customStartDate, customEndDate]);

    // ── Load applications (paginated + filtered) ──────────────────────────────
    const fetchApps = useCallback(async () => {
        if (stage !== 'active' || !hasValidCustomRange) return;
        setAppsLoading(true);
        try {
            const token = await getToken();
            const params = new URLSearchParams({ page: String(appsPage), limit: String(LIMIT) });
            const apiStatus = tabFilter === 'interview' ? 'interview_scheduled' : tabFilter === 'applied' ? 'applied' : '';
            if (apiStatus) params.set('status', apiStatus);
            params.set('range', analyticsRange);
            if (analyticsRange === 'custom' && customStartDate && customEndDate) {
                params.set('startDate', customStartDate);
                params.set('endDate', customEndDate);
            }
            const res = await axios.get(
                `${API_BASE_URL}${API_ENDPOINTS.selfMarketing.applications}?${params}`,
                { headers: { Authorization: `Bearer ${token}` }, withCredentials: true },
            );
            const data = (res.data as any)?.data ?? res.data;
            setApps(Array.isArray(data?.items) ? data.items : []);
            setAppsTotal(data?.total ?? 0);
        } catch {
            setApps([]);
        } finally {
            setAppsLoading(false);
        }
    }, [
        stage,
        appsPage,
        tabFilter,
        getToken,
        hasValidCustomRange,
        analyticsRange,
        customStartDate,
        customEndDate,
    ]);

    useEffect(() => { fetchApps(); }, [fetchApps]);

    const filtered = search.trim()
        ? apps.filter((a) =>
            a.company.toLowerCase().includes(search.toLowerCase()) ||
            a.role_title.toLowerCase().includes(search.toLowerCase())
        )
        : apps;

    const totalPages = Math.ceil(appsTotal / LIMIT);

    const maxVelocity = analytics?.velocity?.length
        ? Math.max(...analytics.velocity.map((d) => d.applied), 1)
        : 1;

    // ── Render states ─────────────────────────────────────────────────────────
    if (stage === 'loading') {
        return (
            <div className="min-h-screen bg-[#F3F1E4]">
                <DashboardNavbar />
                <div className="flex items-center justify-center py-32">
                    <Loader2 size={36} className="animate-spin text-emerald-500" />
                </div>
            </div>
        );
    }

    if (stage === 'no_request') {
        return (
            <div className="min-h-screen bg-[#F3F1E4]">
                <DashboardNavbar />
                <main className="max-w-[900px] mx-auto px-4 py-16 text-center">
                    <Rocket size={52} className="mx-auto text-slate-300 mb-4" />
                    <h2 className="text-2xl font-bold text-slate-700 mb-2">No Active Plan</h2>
                    <p className="text-slate-400 mb-6">Subscribe to a self-marketing plan to have an agent work for you.</p>
                    <button onClick={() => navigate('/self-marketing')}
                        className="inline-flex items-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-6 py-3 rounded-xl transition-colors">
                        Get Started <ArrowRight size={16} />
                    </button>
                </main>
            </div>
        );
    }

    if (stage === 'pending') {
        return (
            <div className="min-h-screen bg-[#F3F1E4]">
                <DashboardNavbar />
                <main className="max-w-[700px] mx-auto px-4 py-16">
                    <div className="bg-[#FFF8E1] border border-amber-200 rounded-2xl p-10 flex flex-col items-center text-center gap-4">
                        <div className="w-16 h-16 bg-amber-100 rounded-full flex items-center justify-center">
                            <Clock size={28} className="text-amber-500" />
                        </div>
                        <h2 className="text-xl font-bold text-slate-800">Agent Assignment in Progress</h2>
                        <p className="text-slate-500 text-sm max-w-md">
                            Our team is reviewing your profile and selecting the best-matched agent.
                            This typically takes less than 24 hours.
                        </p>
                        {requestPlan && (
                            <span className="inline-flex items-center px-3 py-1 rounded-full bg-amber-100 text-amber-700 text-xs font-bold border border-amber-300">
                                {requestPlan.charAt(0).toUpperCase() + requestPlan.slice(1)} Plan Active
                            </span>
                        )}
                    </div>
                </main>
            </div>
        );
    }

    if (stage === 'error') {
        return (
            <div className="min-h-screen bg-[#F3F1E4]">
                <DashboardNavbar />
                <main className="max-w-[700px] mx-auto px-4 py-16 text-center">
                    <AlertCircle size={40} className="mx-auto text-red-400 mb-3" />
                    <h2 className="text-lg font-bold text-slate-700 mb-1">Failed to load dashboard</h2>
                    <p className="text-slate-400 text-sm">Please refresh the page or try again later.</p>
                </main>
            </div>
        );
    }

    if (stage === 'expired') {
        return (
            <div className="min-h-screen bg-[#F3F1E4]">
                <DashboardNavbar />
                <main className="max-w-[700px] mx-auto px-4 py-16">
                    <div className="bg-white border border-slate-200 rounded-2xl p-10 flex flex-col items-center text-center gap-4 shadow-sm">
                        <div className="w-16 h-16 bg-red-50 rounded-full flex items-center justify-center">
                            <Clock size={28} className="text-red-500" />
                        </div>
                        <h2 className="text-xl font-bold text-slate-800">Plan Expired</h2>
                        <p className="text-slate-500 text-sm max-w-md">
                            Your 30-day Self-Marketing plan has expired. To regain access to your dashboard and have an agent continue applying on your behalf, please upgrade your plan.
                        </p>
                        <button onClick={() => navigate('/self-marketing')}
                            className="mt-4 inline-flex items-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-6 py-3 rounded-xl transition-colors">
                            Upgrade Plan <ArrowRight size={16} />
                        </button>
                    </div>
                </main>
            </div>
        );
    }

    // ── Active dashboard ──────────────────────────────────────────────────────
    return (
        <div className="min-h-screen bg-[#F3F1E4]">
            <DashboardNavbar />

            <main className="max-w-[1200px] mx-auto px-4 py-8 space-y-6">
                {/* ── Page header ── */}
                <h1 className="text-2xl font-extrabold text-slate-800">Self-marketing Management</h1>

                {/* ── Application Ledger ── */}
                <div className="bg-white rounded-2xl border border-slate-100 overflow-hidden">

                    {/* Ledger header row */}
                    <div className="flex flex-wrap items-start justify-between gap-4 px-6 pt-5 pb-4 border-b border-slate-100">
                        <div>
                            <h2 className="font-bold text-slate-800 text-base">Application Ledger</h2>
                            <p className="text-slate-400 text-xs mt-0.5">
                                Tracking {appsTotal} active high-intent {appsTotal === 1 ? 'opportunity' : 'opportunities'}
                                <span className="ml-1">| Filter: {activeFilterLabel}</span>
                            </p>
                        </div>
                        <div className="flex items-center gap-3 flex-wrap">
                            {/* Search */}
                            <div className="relative">
                                <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                                <input
                                    type="text"
                                    placeholder="Search roles or companies..."
                                    value={search}
                                    onChange={(e) => setSearch(e.target.value)}
                                    className="pl-8 pr-3 py-2 rounded-xl border border-slate-200 text-xs bg-slate-50 w-52 focus:outline-none focus:ring-2 focus:ring-emerald-400"
                                />
                            </div>
                            <div className="relative">
                                <CalendarDays size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                                <input
                                    type="date"
                                    value={selectedLedgerDate}
                                    onChange={(e) => handleLedgerDateChange(e.target.value)}
                                    className="pl-7 pr-3 py-2 rounded-xl border border-slate-200 text-xs bg-slate-50 focus:outline-none focus:ring-2 focus:ring-emerald-400"
                                />
                            </div>
                            <button
                                onClick={() => handleLedgerDateChange(todayDate)}
                                disabled={isTodaySelected}
                                className="px-3 py-1.5 rounded-lg text-xs font-bold text-slate-500 hover:bg-slate-100 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                            >
                                Today
                            </button>
                            {analyticsRange === 'custom' && (
                                <button
                                    onClick={() => handleLedgerDateChange('')}
                                    className="px-3 py-1.5 rounded-lg text-xs font-bold text-slate-500 hover:bg-slate-100 transition-colors"
                                >
                                    Clear
                                </button>
                            )}
                            {/* Tab filters */}
                            {(['all', 'applied', 'interview'] as TabFilter[]).map((t) => (
                                <button
                                    key={t}
                                    onClick={() => { setTabFilter(t); setAppsPage(1); }}
                                    className={`px-3 py-1.5 rounded-lg text-xs font-bold uppercase tracking-wide transition-colors
                                        ${tabFilter === t
                                            ? 'bg-slate-800 text-white'
                                            : 'text-slate-500 hover:bg-slate-100'
                                        }`}
                                >
                                    {t === 'interview' ? 'Interview' : t === 'applied' ? 'Applied' : 'All'}
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* Stats row */}
                    <div className="grid grid-cols-2 md:grid-cols-5 border-b border-slate-100">
                        {[
                            { label: 'TOTAL APPLIED', value: analytics?.total_applied ?? 0, accent: 'text-emerald-600' },
                            { label: 'INTERVIEWS', value: analytics?.interviews ?? 0, accent: 'text-cyan-600' },
                            { label: 'OFFERS', value: analytics?.offers ?? 0, accent: 'text-violet-600' },
                            { label: 'AGENT RESUMES', value: analytics?.resumes_created_by_agent ?? 0, accent: 'text-indigo-600' },
                            { label: 'AGENT COVER LETTERS', value: analytics?.cover_letters_created_by_agent ?? 0, accent: 'text-amber-600' },
                        ].map((s, i, arr) => (
                            <div key={s.label} className={`px-6 py-4 ${i < arr.length - 1 ? 'border-r border-slate-100' : ''}`}>
                                <p className="text-[10px] font-bold text-slate-400 tracking-widest">{s.label}</p>
                                <p className={`text-3xl font-extrabold mt-0.5 ${s.accent}`}>{s.value}</p>
                            </div>
                        ))}
                    </div>

                    {/* Table */}
                    {appsLoading ? (
                        <div className="flex items-center justify-center py-16">
                            <Loader2 size={28} className="animate-spin text-emerald-500" />
                        </div>
                    ) : filtered.length === 0 ? (
                        <div className="text-center py-16 text-slate-400">
                            <AlertCircle size={32} className="mx-auto mb-3 opacity-40" />
                            <p className="text-sm">No applications found.</p>
                        </div>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full text-sm">
                                <thead className="bg-slate-50">
                                    <tr>
                                        {['TIMESTAMP', 'COMPANY', 'ROLE & SENIORITY', 'STATUS', 'MATCH', 'ACTIONS'].map((h) => (
                                            <th key={h} className="text-left px-5 py-3 text-[10px] font-bold text-slate-400 tracking-widest whitespace-nowrap">
                                                {h}
                                            </th>
                                        ))}
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-50">
                                    {filtered.map((app) => (
                                        <tr key={app.id} className="hover:bg-slate-50/60 transition-colors group">
                                            {/* Timestamp */}
                                            <td className="px-5 py-4 whitespace-nowrap">
                                                <p className="text-xs font-semibold text-slate-700">
                                                    {new Date(app.applied_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                                                </p>
                                                <p className="text-[10px] text-slate-400 mt-0.5">
                                                    {new Date(app.applied_at).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}
                                                </p>
                                            </td>
                                            {/* Company */}
                                            <td className="px-5 py-4">
                                                <div className="flex items-center gap-2.5">
                                                    {app.company_logo_url ? (
                                                        <img src={app.company_logo_url} alt={app.company} className="w-8 h-8 rounded-lg object-contain border border-slate-100 bg-white shrink-0" />
                                                    ) : (
                                                        <div className="w-8 h-8 rounded-lg bg-slate-100 flex items-center justify-center shrink-0">
                                                            <span className="text-[10px] font-bold text-slate-400">{app.company.slice(0, 2).toUpperCase()}</span>
                                                        </div>
                                                    )}
                                                    <div>
                                                        <p className="font-semibold text-slate-800 text-sm whitespace-nowrap">{app.company}</p>
                                                        {(app.city || app.country) && (
                                                            <p className="text-[10px] text-slate-400">{[app.city, app.country].filter(Boolean).join(', ')}</p>
                                                        )}
                                                    </div>
                                                </div>
                                            </td>
                                            {/* Role & Seniority */}
                                            <td className="px-5 py-4">
                                                <p className="font-medium text-slate-700 text-sm">{app.role_title}</p>
                                                {app.seniority && (
                                                    <p className="text-[10px] text-slate-400 italic mt-0.5">{app.seniority}</p>
                                                )}
                                            </td>
                                            {/* Status */}
                                            <td className="px-5 py-4">
                                                <StatusBadge status={app.application_status} />
                                            </td>
                                            {/* Match */}
                                            <td className="px-5 py-4">
                                                <MatchCircle score={app.match_score} />
                                            </td>
                                            {/* Actions */}
                                            <td className="px-5 py-4">
                                                <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                                    {app.job_url && (
                                                        <a href={app.job_url} target="_blank" rel="noopener noreferrer"
                                                            className="p-1.5 rounded-lg text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 transition-colors">
                                                            <ExternalLink size={14} />
                                                        </a>
                                                    )}
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}

                    {/* Pagination */}
                    <div className="flex items-center justify-between px-5 py-3 border-t border-slate-100">
                        <p className="text-xs text-slate-400">
                            Showing {appsTotal === 0 ? 0 : (appsPage - 1) * LIMIT + 1}–{Math.min(appsPage * LIMIT, appsTotal)} of {appsTotal} applications
                        </p>
                        <div className="flex items-center gap-1">
                            <button
                                onClick={() => setAppsPage((p) => Math.max(1, p - 1))}
                                disabled={appsPage === 1}
                                className="w-7 h-7 rounded-lg flex items-center justify-center text-slate-400 hover:bg-slate-100 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                            >‹</button>
                            {Array.from({ length: Math.min(totalPages, 5) }, (_, i) => {
                                const p = totalPages <= 5 ? i + 1 : Math.max(1, appsPage - 2) + i;
                                if (p > totalPages) return null;
                                return (
                                    <button key={p} onClick={() => setAppsPage(p)}
                                        className={`w-7 h-7 rounded-lg text-xs font-semibold transition-colors
                                            ${appsPage === p ? 'bg-slate-800 text-white' : 'text-slate-500 hover:bg-slate-100'}`}>
                                        {p}
                                    </button>
                                );
                            })}
                            <button
                                onClick={() => setAppsPage((p) => Math.min(totalPages, p + 1))}
                                disabled={appsPage >= totalPages}
                                className="w-7 h-7 rounded-lg flex items-center justify-center text-slate-400 hover:bg-slate-100 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                            >›</button>
                        </div>
                    </div>
                </div>

                {/* ── Bottom row: Velocity chart + Top Matches ── */}
                <div className="grid lg:grid-cols-[1fr_280px] gap-6">
                    {/* Velocity chart */}
                    <div className="bg-white rounded-2xl border border-slate-100 p-6">
                        <div className="flex items-center justify-between gap-3 mb-3 flex-wrap">
                            <div>
                                <h3 className="font-bold text-slate-800">Application Velocity</h3>
                                <p className="text-[10px] font-bold text-slate-400 tracking-widest uppercase mt-1">
                                    {analytics?.filters?.is_filtered ? 'Filtered Applied Trend' : 'Monthly Applied'}
                                </p>
                            </div>
                        </div>

                        <p className="text-[11px] text-slate-500 mb-4">Active filter: {activeFilterLabel}</p>

                        {!hasValidCustomRange ? (
                            <div className="text-center py-8 text-amber-600 text-sm font-semibold">
                                Select a valid custom date range.
                            </div>
                        ) : analyticsLoading ? (
                            <div className="flex items-center justify-center py-12">
                                <Loader2 size={24} className="animate-spin text-emerald-500" />
                            </div>
                        ) : analytics?.velocity?.length ? (
                            <div className="flex items-end gap-3 h-32">
                                {analytics.velocity.map((m, idx) => {
                                    const pct = (m.applied / maxVelocity) * 100;
                                    return (
                                        <div key={`${m.month}-${idx}`} className="flex-1 flex flex-col items-center gap-1.5">
                                            <span className="text-[9px] font-semibold text-slate-500">{m.applied || ''}</span>
                                            <div className="w-full flex items-end" style={{ height: '96px' }}>
                                                <div
                                                    title={`${m.applied} applied in ${m.month}`}
                                                    className="w-full rounded-t-md bg-emerald-500 hover:bg-emerald-600 transition-colors min-h-[4px]"
                                                    style={{ height: `${Math.max(pct, 4)}%` }}
                                                />
                                            </div>
                                            <span className="text-[9px] text-slate-400 font-medium">{m.month}</span>
                                        </div>
                                    );
                                })}
                            </div>
                        ) : (
                            <p className="text-slate-400 text-sm py-8 text-center">No application data yet.</p>
                        )}

                        {/* Mini stats */}
                        <div className="grid grid-cols-2 md:grid-cols-5 gap-3 mt-5 pt-5 border-t border-slate-100">
                            {[
                                { label: 'APPLIED', value: analytics?.total_applied ?? 0 },
                                { label: 'INTERVIEWS', value: analytics?.interviews ?? 0 },
                                { label: 'OFFERS', value: analytics?.offers ?? 0 },
                                { label: 'AGENT RESUMES', value: analytics?.resumes_created_by_agent ?? 0 },
                                { label: 'AGENT COVER LETTERS', value: analytics?.cover_letters_created_by_agent ?? 0 },
                            ].map(({ label, value }) => (
                                <div key={label} className="bg-slate-50 rounded-xl p-3">
                                    <span className="text-[9px] font-bold text-slate-400 tracking-wider">{label}</span>
                                    <p className="text-xl font-extrabold text-slate-800">{value}</p>
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* Top Matches */}
                    <div className="bg-white rounded-2xl border border-slate-100 p-6">
                        <div className="flex items-center justify-between mb-4">
                            <h3 className="font-bold text-slate-800">Top Matches</h3>
                            <button
                                onClick={() => navigate('/job-match')}
                                className="text-xs text-emerald-600 hover:text-emerald-700 font-semibold"
                            >VIEW ALL</button>
                        </div>
                        {analytics?.top_matches?.length ? (
                            <div className="space-y-2">
                                {analytics.top_matches.map((m, i) => (
                                    <div key={i} className="flex items-center justify-between py-2 border-b border-slate-50 last:border-0">
                                        <span className="text-sm font-medium text-slate-700 truncate max-w-[140px]">{m.company_name}</span>
                                        <span className="text-xs font-bold text-emerald-600 shrink-0">{m.match_score}% Match</span>
                                    </div>
                                ))}
                            </div>
                        ) : (
                            <p className="text-slate-400 text-sm py-8 text-center">No match data yet.</p>
                        )}
                    </div>
                </div>

                {/* ── Agent card + Service Phase ── */}
                <div className="grid lg:grid-cols-2 gap-6">
                    {/* Agent card */}
                    {analytics?.agent && (
                        <div className="bg-[#1C1C1E] rounded-2xl p-6 text-white relative overflow-hidden">
                            <div className="absolute right-0 top-0 w-48 h-48 rounded-full bg-white/5 translate-x-16 -translate-y-16 pointer-events-none" />
                            <p className="text-[10px] font-bold tracking-widest text-slate-400 uppercase mb-3">Primary Agent</p>
                            <div className="flex items-center gap-4 mb-4">
                                {analytics.agent.avatar ? (
                                    <div className="relative">
                                        <img src={analytics.agent.avatar} alt="Agent" className="w-14 h-14 rounded-full object-cover border-2 border-white/20" />
                                        <span className="absolute bottom-0 right-0 w-3.5 h-3.5 rounded-full bg-emerald-500 border-2 border-[#1C1C1E]" />
                                    </div>
                                ) : (
                                    <div className="relative">
                                        <div className="w-14 h-14 rounded-full bg-emerald-600/30 flex items-center justify-center border-2 border-white/20">
                                            <UserCheck size={24} className="text-emerald-400" />
                                        </div>
                                        <span className="absolute bottom-0 right-0 w-3.5 h-3.5 rounded-full bg-emerald-500 border-2 border-[#1C1C1E]" />
                                    </div>
                                )}
                                <div>
                                    <h3 className="font-bold text-lg text-white">{analytics.agent.name}</h3>
                                    {analytics.agent.specialty && (
                                        <p className="text-sm text-slate-400 mt-0.5">{analytics.agent.specialty}</p>
                                    )}
                                </div>
                            </div>
                        </div>
                    )}

                    {/* Service Phase card */}
                    <div className="bg-[#0F172A] rounded-2xl p-6 text-white flex flex-col justify-between">
                        <div className="flex items-center justify-between mb-3">
                            <p className="text-[10px] font-bold tracking-widest text-slate-400 uppercase">Service Phase Ends</p>
                            <Clock size={16} className="text-slate-500" />
                        </div>
                        <div>
                            <p className="text-5xl font-extrabold text-white">
                                {analytics?.days_remaining ?? '—'}
                                <span className="text-xl font-semibold text-slate-400 ml-2">Days</span>
                            </p>
                            <p className="text-xs text-slate-500 italic mt-1">"The window of peak application response."</p>
                        </div>
                        <div className="mt-5">
                            <div className="flex items-center justify-between mb-1.5">
                                <span className="text-xs text-slate-400">Service Momentum</span>
                                <span className="text-xs font-bold text-emerald-400">{analytics?.service_momentum ?? 0}%</span>
                            </div>
                            <div className="w-full h-1.5 bg-white/10 rounded-full overflow-hidden">
                                <div
                                    className="h-full bg-emerald-500 rounded-full transition-all"
                                    style={{ width: `${analytics?.service_momentum ?? 0}%` }}
                                />
                            </div>
                        </div>
                    </div>
                </div>
            </main>
        </div>
    );
}
