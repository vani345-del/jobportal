import { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@clerk/clerk-react';
import axios from 'axios';
import DashboardNavbar from '../../components/layout/DashboardNavbar';
import { API_BASE_URL, API_ENDPOINTS } from '../../config/api';
import {
    Loader2, Search, ChevronLeft, ChevronRight,
    ExternalLink, Clock, CheckCircle2, XCircle, AlertCircle
} from 'lucide-react';

type ApplicationStatus =
    | 'applied'
    | 'viewed'
    | 'interview_scheduled'
    | 'offer'
    | 'rejected'
    | 'withdrawn';

interface Application {
    id: number;
    company: string;
    role_title: string;
    job_url: string | null;
    application_status: ApplicationStatus;
    notes: string | null;
    acted_by_agent_id: number | null;
    applied_at: string;
}

const STATUS_LABELS: Record<ApplicationStatus, { label: string; color: string }> = {
    applied: { label: 'Applied', color: 'bg-blue-100 text-blue-700 border-blue-200' },
    viewed: { label: 'Viewed', color: 'bg-amber-100 text-amber-700 border-amber-200' },
    interview_scheduled: { label: 'Interview', color: 'bg-emerald-100 text-emerald-700 border-emerald-200' },
    offer: { label: 'Offer!', color: 'bg-green-100 text-green-700 border-green-300' },
    rejected: { label: 'Rejected', color: 'bg-red-100 text-red-700 border-red-200' },
    withdrawn: { label: 'Withdrawn', color: 'bg-slate-100 text-slate-500 border-slate-200' },
};

const STATUS_FILTER_OPTIONS: { value: string; label: string }[] = [
    { value: '', label: 'All Statuses' },
    { value: 'applied', label: 'Applied' },
    { value: 'viewed', label: 'Viewed' },
    { value: 'interview_scheduled', label: 'Interview' },
    { value: 'offer', label: 'Offer' },
    { value: 'rejected', label: 'Rejected' },
];

export default function SelfMarketingManagement() {
    const { getToken } = useAuth();
    const navigate = useNavigate();

    const [apps, setApps] = useState<Application[]>([]);
    const [loading, setLoading] = useState(true);
    const [statusFilter, setStatusFilter] = useState('');
    const [search, setSearch] = useState('');
    const [page, setPage] = useState(1);
    const [total, setTotal] = useState(0);
    const LIMIT = 20;

    const fetchApps = useCallback(async () => {
        setLoading(true);
        try {
            const token = await getToken();
            const params = new URLSearchParams({ page: String(page), limit: String(LIMIT) });
            if (statusFilter) params.set('status', statusFilter);
            const res = await axios.get(
                `${API_BASE_URL}${API_ENDPOINTS.selfMarketing.applications}?${params}`,
                { headers: { Authorization: `Bearer ${token}` }, withCredentials: true },
            );
            const data = (res.data as any)?.data ?? res.data;
            setApps(Array.isArray(data?.items) ? data.items : []);
            setTotal(data?.total ?? 0);
        } catch {
            setApps([]);
        } finally {
            setLoading(false);
        }
    }, [page, statusFilter]);

    useEffect(() => { fetchApps(); }, [fetchApps]);

    const filtered = search.trim()
        ? apps.filter((a) =>
            a.company.toLowerCase().includes(search.toLowerCase()) ||
            a.role_title.toLowerCase().includes(search.toLowerCase())
        )
        : apps;

    const totalPages = Math.ceil(total / LIMIT);

    return (
        <div className="min-h-screen bg-[#F3F1E4]">
            <DashboardNavbar />

            <main className="max-w-[1200px] mx-auto px-4 py-8 space-y-6">
                <div className="flex items-center justify-between flex-wrap gap-3">
                    <div>
                        <h1 className="text-2xl font-extrabold text-slate-800">Application Ledger</h1>
                        <p className="text-slate-500 text-sm mt-0.5">Every job your agent applied to on your behalf.</p>
                    </div>
                    <button
                        onClick={() => navigate('/self-marketing/dashboard')}
                        className="text-sm text-slate-500 hover:text-slate-700 font-medium"
                    >
                        ← Back to Dashboard
                    </button>
                </div>

                {/* Filters */}
                <div className="flex flex-wrap gap-3 items-center">
                    <div className="relative flex-1 min-w-[220px]">
                        <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                        <input
                            type="text"
                            placeholder="Search company or role…"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            className="pl-9 pr-4 py-2.5 rounded-xl border border-slate-200 text-sm w-full focus:outline-none focus:ring-2 focus:ring-emerald-400 bg-white"
                        />
                    </div>
                    <select
                        value={statusFilter}
                        onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}
                        className="px-4 py-2.5 rounded-xl border border-slate-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-emerald-400"
                    >
                        {STATUS_FILTER_OPTIONS.map((o) => (
                            <option key={o.value} value={o.value}>{o.label}</option>
                        ))}
                    </select>
                </div>

                {/* Table */}
                <div className="bg-white rounded-2xl border border-slate-100 overflow-hidden">
                    {loading ? (
                        <div className="flex items-center justify-center py-20">
                            <Loader2 size={32} className="animate-spin text-emerald-500" />
                        </div>
                    ) : filtered.length === 0 ? (
                        <div className="text-center py-20 text-slate-400">
                            <AlertCircle size={36} className="mx-auto mb-3 opacity-50" />
                            No applications found.
                        </div>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full text-sm">
                                <thead className="bg-slate-50 border-b border-slate-100">
                                    <tr>
                                        <th className="text-left px-5 py-3 font-semibold text-slate-500">Company</th>
                                        <th className="text-left px-5 py-3 font-semibold text-slate-500">Role</th>
                                        <th className="text-left px-5 py-3 font-semibold text-slate-500">Status</th>
                                        <th className="text-left px-5 py-3 font-semibold text-slate-500">Applied On</th>
                                        <th className="text-left px-5 py-3 font-semibold text-slate-500">Applied By</th>
                                        <th className="px-5 py-3"></th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-50">
                                    {filtered.map((app) => {
                                        const statusMeta = STATUS_LABELS[app.application_status] ?? {
                                            label: app.application_status,
                                            color: 'bg-slate-100 text-slate-600 border-slate-200',
                                        };
                                        return (
                                            <tr key={app.id} className="hover:bg-slate-50 transition-colors group">
                                                <td className="px-5 py-4 font-semibold text-slate-800">{app.company}</td>
                                                <td className="px-5 py-4 text-slate-600">{app.role_title}</td>
                                                <td className="px-5 py-4">
                                                    <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${statusMeta.color}`}>
                                                        {app.application_status === 'interview_scheduled' ? (
                                                            <CheckCircle2 size={11} />
                                                        ) : app.application_status === 'rejected' ? (
                                                            <XCircle size={11} />
                                                        ) : (
                                                            <Clock size={11} />
                                                        )}
                                                        {statusMeta.label}
                                                    </span>
                                                </td>
                                                <td className="px-5 py-4 text-slate-400 text-xs">
                                                    {new Date(app.applied_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                                                </td>
                                                <td className="px-5 py-4 text-slate-400 text-xs">
                                                    {app.acted_by_agent_id ? 'Agent' : 'You'}
                                                </td>
                                                <td className="px-5 py-4">
                                                    {app.job_url && (
                                                        <a
                                                            href={app.job_url}
                                                            target="_blank"
                                                            rel="noopener noreferrer"
                                                            className="text-emerald-500 hover:text-emerald-700 opacity-0 group-hover:opacity-100 transition-opacity"
                                                        >
                                                            <ExternalLink size={15} />
                                                        </a>
                                                    )}
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>

                {/* Pagination */}
                {totalPages > 1 && (
                    <div className="flex items-center justify-between text-sm">
                        <span className="text-slate-400">
                            Showing {(page - 1) * LIMIT + 1}–{Math.min(page * LIMIT, total)} of {total}
                        </span>
                        <div className="flex gap-2">
                            <button
                                disabled={page <= 1}
                                onClick={() => setPage((p) => p - 1)}
                                className="px-3 py-1.5 rounded-lg border border-slate-200 disabled:opacity-40 hover:bg-slate-50"
                            >
                                <ChevronLeft size={15} />
                            </button>
                            <button
                                disabled={page >= totalPages}
                                onClick={() => setPage((p) => p + 1)}
                                className="px-3 py-1.5 rounded-lg border border-slate-200 disabled:opacity-40 hover:bg-slate-50"
                            >
                                <ChevronRight size={15} />
                            </button>
                        </div>
                    </div>
                )}
            </main>
        </div>
    );
}
