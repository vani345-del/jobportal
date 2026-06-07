import { useEffect, useState, useCallback } from 'react';
import { useAuth } from '@clerk/clerk-react';
import axios from 'axios';
import { API_BASE_URL, API_ENDPOINTS } from '../../../../config/api';
import AssignAgentModal from './AssignAgentModal';
import {
    Loader2, AlertCircle, Download, SlidersHorizontal, Search, CheckCircle2,
} from 'lucide-react';
import { useToast } from '../../../../context/ToastContext';
import AdminSelfMarketingAgentsPanel from './AdminSelfMarketingAgentsPanel';

// ─── Types ────────────────────────────────────────────────────────────────────

type QueueStatus = 'pending_assignment' | 'assigned' | 'completed' | 'cancelled';

interface QueueItem {
    id: number;
    request_status: QueueStatus;
    plan: string | null;
    created_at: string;
    assigned_at?: string | null;
    elapsed_minutes: number;
    admin_notes: string | null;
    user: {
        id: number;
        first_name: string;
        last_name: string;
        email: string;
        avatar: string | null;
        created_at?: string;
    } | null;
    agent?: {
        id: number;
        first_name: string;
        last_name: string;
    } | null;
}

interface AdminStats {
    global_workload_pct: number;
    active_agents: number;
    new_requests: number;
    total_requests: number;
    sla_adherence_pct: number;
}

type TabFilter = 'all' | 'pending' | 'assigned' | 'agents';

// ─── Helpers ──────────────────────────────────────────────────────────────────

function PlanBadge({ plan }: { plan: string | null }) {
    if (!plan) return <span className="text-slate-400 text-xs">—</span>;
    const key = plan.toLowerCase().replace(/\s+/g, '_');
    if (key === 'premium_elite' || key === 'premium elite') {
        return (
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-md bg-[#1C1C1E] text-white text-[10px] font-bold tracking-wide uppercase">
                {plan.toUpperCase()}
            </span>
        );
    }
    if (key === 'accelerator') {
        return (
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-md bg-emerald-100 text-emerald-700 text-[10px] font-bold tracking-wide uppercase">
                {plan.toUpperCase()}
            </span>
        );
    }
    return <span className="text-slate-500 text-xs font-semibold uppercase tracking-wide">{plan.toUpperCase()}</span>;
}

function ElapsedTimer({ createdAt, now }: { createdAt: string; now: number }) {
    const ms = now - new Date(createdAt).getTime();
    const totalSecs = Math.max(0, Math.floor(ms / 1000));
    const mins = Math.floor(totalSecs / 60);
    const secs = totalSecs % 60;
    const urgent = totalSecs > 3600;
    const warn = totalSecs > 600;
    const color = urgent ? 'text-red-500' : warn ? 'text-amber-500' : 'text-emerald-500';
    const dot = urgent ? 'bg-red-500' : warn ? 'bg-amber-400' : 'bg-emerald-400';
    return (
        <span className={`flex items-center gap-1.5 font-semibold text-sm ${color}`}>
            <span className={`w-2 h-2 rounded-full ${dot} animate-pulse`} />
            {mins}m {String(secs).padStart(2, '0')}s
        </span>
    );
}

const DAY_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

function RequestDistributionChart({ items }: { items: QueueItem[] }) {
    // Group pending vs assigned by day of week
    const pending = new Array(7).fill(0);
    const assigned = new Array(7).fill(0);
    items.forEach((item) => {
        const d = new Date(item.created_at).getDay(); // 0=Sun..6=Sat
        const idx = d === 0 ? 6 : d - 1; // Mon=0..Sun=6
        if (item.request_status === 'pending_assignment') pending[idx]++;
        else assigned[idx]++;
    });
    const maxVal = Math.max(...pending, ...assigned, 1);
    return (
        <div className="bg-white rounded-2xl border border-slate-100 p-6">
            <div className="flex items-center justify-between mb-5">
                <h3 className="font-bold text-slate-800">Recent Request Distribution</h3>
                <div className="flex items-center gap-4">
                    <div className="flex items-center gap-1.5">
                        <span className="w-2.5 h-2.5 rounded-full bg-[#1A5C45]" />
                        <span className="text-xs text-slate-500">Direct</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                        <span className="w-2.5 h-2.5 rounded-full bg-[#A8D5BF]" />
                        <span className="text-xs text-slate-500">Referred</span>
                    </div>
                </div>
            </div>
            <div className="flex items-end gap-3" style={{ height: 140 }}>
                {DAY_LABELS.map((day, i) => {
                    const p = pending[i];
                    const a = assigned[i];
                    const pH = Math.max((p / maxVal) * 112, p > 0 ? 8 : 0);
                    const aH = Math.max((a / maxVal) * 112, a > 0 ? 8 : 0);
                    return (
                        <div key={day} className="flex-1 flex flex-col items-center gap-1">
                            <div className="w-full flex items-end justify-center gap-0.5" style={{ height: 120 }}>
                                <div
                                    className="flex-1 rounded-t-sm bg-[#1A5C45] min-h-0 transition-all"
                                    style={{ height: pH }}
                                    title={`${p} pending`}
                                />
                                <div
                                    className="flex-1 rounded-t-sm bg-[#A8D5BF] min-h-0 transition-all"
                                    style={{ height: aH }}
                                    title={`${a} assigned`}
                                />
                            </div>
                            <span className="text-[9px] text-slate-400 font-medium">{day}</span>
                        </div>
                    );
                })}
            </div>
        </div>
    );
}

// ─── Main Component ───────────────────────────────────────────────────────────

export default function SelfMarketingQueueTab() {
    const { getToken } = useAuth();
    const { showToast } = useToast();

    const [stats, setStats] = useState<AdminStats | null>(null);
    const [items, setItems] = useState<QueueItem[]>([]);
    const [loading, setLoading] = useState(true);
    const [tab, setTab] = useState<TabFilter>('all');
    const [search, setSearch] = useState('');
    const [page, setPage] = useState(1);
    const [total, setTotal] = useState(0);
    const [now, setNow] = useState(() => Date.now());
    const LIMIT = 15;

    const [assignModal, setAssignModal] = useState<QueueItem | null>(null);
    const [completeConfirmId, setCompleteConfirmId] = useState<number | null>(null);
    const [isCompleting, setIsCompleting] = useState(false);

    // Live ticker
    useEffect(() => {
        const id = setInterval(() => setNow(Date.now()), 1000);
        return () => clearInterval(id);
    }, []);

    const fetchStats = useCallback(async () => {
        try {
            const token = await getToken();
            const res = await axios.get(
                `${API_BASE_URL}${API_ENDPOINTS.selfMarketing.adminStats}`,
                { headers: { Authorization: `Bearer ${token}` }, withCredentials: true },
            );
            setStats((res.data as any)?.data ?? res.data);
        } catch { /* stats are decorative */ }
    }, []);

    const fetchQueue = useCallback(async () => {
        setLoading(true);
        try {
            const token = await getToken();
            const params = new URLSearchParams({ page: String(page), limit: String(LIMIT) });
            const statusParam = tab === 'pending' ? 'pending_assignment' : tab === 'assigned' ? 'assigned' : '';
            if (statusParam) params.set('status', statusParam);
            const res = await axios.get(
                `${API_BASE_URL}${API_ENDPOINTS.selfMarketing.adminQueue}?${params}`,
                { headers: { Authorization: `Bearer ${token}` }, withCredentials: true },
            );
            const data = (res.data as any)?.data ?? res.data;
            setItems(data?.items ?? data?.requests ?? []);
            setTotal(data?.total ?? 0);
        } catch {
            setItems([]);
        } finally {
            setLoading(false);
        }
    }, [page, tab]);

    const handleCompleteRequest = async () => {
        if (!completeConfirmId || isCompleting) return;
        
        try {
            setIsCompleting(true);
            const token = await getToken();
            await axios.patch(
                `${API_BASE_URL}/api/admin/self-marketing/requests/${completeConfirmId}/complete`,
                {},
                { headers: { Authorization: `Bearer ${token}` }, withCredentials: true }
            );
            showToast('Request marked as completed', 'success');
            setCompleteConfirmId(null);
            fetchQueue();
        } catch (error: any) {
            showToast(error.response?.data?.message || 'Failed to complete request', 'error');
            setCompleteConfirmId(null);
        } finally {
            setIsCompleting(false);
        }
    };

    useEffect(() => { fetchStats(); }, [fetchStats]);
    useEffect(() => {
        if (tab !== 'agents') {
            fetchQueue();
        }
    }, [fetchQueue, tab]);

    const filtered = search.trim()
        ? items.filter((item) => {
            const name = `${item.user?.first_name ?? ''} ${item.user?.last_name ?? ''}`.toLowerCase();
            return name.includes(search.toLowerCase()) || item.user?.email?.toLowerCase().includes(search.toLowerCase());
        })
        : items;

    const totalPages = Math.ceil(total / LIMIT);

    return (
        <div className="space-y-6">
            {/* ── Header ── */}
            <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                    <h2 className="text-2xl font-extrabold text-slate-800">Self-Marketing Request Queue</h2>
                    <p className="text-slate-400 text-sm mt-0.5">Operational view for high-efficiency request processing and agent assignment.</p>
                </div>
            </div>

            {/* ── Stats row ── */}
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {[
                    {
                        label: 'Global Workload',
                        value: stats ? `${stats.global_workload_pct}%` : '—',
                        sub: stats?.global_workload_pct != null && stats.global_workload_pct > 70
                            ? '⬆ High capacity' : '↗ Normal range',
                        subColor: stats?.global_workload_pct != null && stats.global_workload_pct > 70
                            ? 'text-red-500' : 'text-emerald-500',
                    },
                    {
                        label: 'Active Agents',
                        value: stats?.active_agents ?? '—',
                        sub: '94% current availability',
                        subColor: 'text-slate-400',
                    },
                    {
                        label: 'New Requests',
                        value: stats?.new_requests ?? '—',
                        sub: 'Awaiting initial review',
                        subColor: 'text-slate-400',
                    },
                    {
                        label: 'SLA Adherence',
                        value: stats ? `${stats.sla_adherence_pct}%` : '—',
                        sub: '✓ Target met',
                        subColor: 'text-emerald-500',
                    },
                ].map((s) => (
                    <div key={s.label} className="bg-white rounded-2xl border border-slate-100 p-5">
                        <p className="text-xs text-slate-400 font-medium mb-1">{s.label}</p>
                        <p className="text-3xl font-extrabold text-slate-800">{s.value}</p>
                        <p className={`text-xs mt-1 font-semibold ${s.subColor}`}>{s.sub}</p>
                    </div>
                ))}
            </div>

            {/* ── Table card ── */}
            <div className="bg-white rounded-2xl border border-slate-100 overflow-hidden">
                {/* Toolbar */}
                <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 border-b border-slate-100">
                    <div className="relative">
                        <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                        <input
                            type="text"
                            placeholder={tab === 'agents' ? 'Search Agents' : 'Search Student'}
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            className="pl-8 pr-3 py-2 rounded-xl border border-slate-200 text-xs bg-white w-52 focus:outline-none focus:ring-2 focus:ring-emerald-400"
                        />
                    </div>
                    <div className="flex items-center gap-2 w-full sm:w-auto">
                        {/* Tab pills */}
                        <div className="flex overflow-x-auto hide-scrollbar items-center rounded-xl border border-slate-200 w-full sm:w-auto">
                            {([
                                { key: 'all', label: 'All Requests' },
                                { key: 'pending', label: 'Pending' },
                                { key: 'assigned', label: 'Assigned' },
                                { key: 'agents', label: 'Agents' },
                            ] as { key: TabFilter; label: string }[]).map((t) => (
                                <button
                                    key={t.key}
                                    onClick={() => { setTab(t.key); setPage(1); }}
                                    className={`px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0
                                        ${tab === t.key ? 'bg-slate-800 text-white' : 'text-slate-500 hover:bg-slate-50'}`}
                                >
                                    {t.label}
                                </button>
                            ))}
                        </div>
                    </div>
                </div>

                {/* Table */}
                {tab === 'agents' ? (
                    <AdminSelfMarketingAgentsPanel searchTerm={search} />
                ) : loading ? (
                    <div className="flex justify-center py-16">
                        <Loader2 size={28} className="animate-spin text-emerald-500" />
                    </div>
                ) : filtered.length === 0 ? (
                    <div className="text-center py-16 text-slate-400">
                        <AlertCircle size={28} className="mx-auto mb-3 opacity-40" />
                        <p className="text-sm">No requests match this filter.</p>
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                            <thead>
                                <tr className="border-b border-slate-100">
                                    {['STUDENT', 'PLAN', 'PAYMENT TIME', 'TIME ELAPSED', 'ACTION'].map((h) => (
                                        <th key={h} className="text-left px-5 py-3 text-[10px] font-bold text-slate-400 tracking-widest">{h}</th>
                                    ))}
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-50">
                                {filtered.map((item) => {
                                    const firstName = item.user?.first_name ?? '';
                                    const lastName = item.user?.last_name ?? '';
                                    const fullName = `${firstName} ${lastName}`.trim() || 'Unknown';
                                    const initials = `${firstName.charAt(0)}${lastName.charAt(0)}`.toUpperCase();
                                    const payDate = new Date(item.created_at);
                                    const assignedDate = item.assigned_at ? new Date(item.assigned_at) : null;
                                    return (
                                        <tr key={item.id} className="hover:bg-slate-50/60 transition-colors">
                                            {/* Student */}
                                            <td className="px-5 py-4">
                                                <div className="flex items-center gap-3">
                                                    {item.user?.avatar ? (
                                                        <img src={item.user.avatar} alt="" className="w-9 h-9 rounded-full object-cover flex-shrink-0" />
                                                    ) : (
                                                        <div className="w-9 h-9 rounded-full bg-slate-200 flex items-center justify-center text-slate-600 font-bold text-xs flex-shrink-0">
                                                            {initials || '?'}
                                                        </div>
                                                    )}
                                                    <div>
                                                        <p className="font-semibold text-slate-800">{fullName}</p>
                                                        <p className="text-[10px] text-slate-400">ID: #{String(item.user?.id ?? item.id).padStart(5, '0')}</p>
                                                    </div>
                                                </div>
                                            </td>
                                            {/* Plan */}
                                            <td className="px-5 py-4">
                                                <PlanBadge plan={item.plan} />
                                            </td>
                                            {/* Payment time */}
                                            <td className="px-5 py-4 whitespace-nowrap">
                                                <p className="font-medium text-slate-700 text-sm">
                                                    {payDate.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}
                                                </p>
                                                <p className="text-[10px] text-slate-400 mt-0.5">
                                                    {payDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                                                </p>
                                            </td>
                                            {/* Time elapsed */}
                                            <td className="px-5 py-4">
                                                {item.request_status === 'assigned' ? (
                                                    <span className="text-sm font-semibold text-slate-600">
                                                        {(assignedDate ?? payDate).toLocaleDateString('en-US', {
                                                            month: 'short',
                                                            day: 'numeric',
                                                            year: 'numeric',
                                                        })}
                                                    </span>
                                                ) : (
                                                    <ElapsedTimer createdAt={item.created_at} now={now} />
                                                )}
                                            </td>
                                            {/* Action */}
                                            <td className="px-5 py-4">
                                                {item.request_status === 'pending_assignment' && (
                                                    <button
                                                        onClick={() => setAssignModal(item)}
                                                        className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold px-4 py-2 rounded-xl transition-colors whitespace-nowrap"
                                                    >
                                                        Assign Agent
                                                    </button>
                                                )}
                                                {item.request_status === 'assigned' && (
                                                    <div className="flex items-center gap-2">
                                                        <button
                                                            onClick={() => setAssignModal(item)}
                                                            className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 bg-emerald-50 hover:bg-emerald-100 px-3 py-1.5 rounded-xl border border-emerald-200 transition-colors"
                                                            title="Click to reassign agent"
                                                        >
                                                            Assigned <span className="opacity-60 ml-0.5" style={{ fontSize: '10px' }}>✎</span>
                                                        </button>
                                                        <button
                                                            onClick={() => setCompleteConfirmId(item.id)}
                                                            className="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-slate-50 hover:bg-emerald-50 border border-slate-200 hover:border-emerald-200 text-slate-400 hover:text-emerald-600 transition-colors"
                                                            title="Mark as Completed"
                                                        >
                                                            <CheckCircle2 size={14} />
                                                        </button>
                                                    </div>
                                                )}
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                )}

                {/* Pagination */}
                {tab !== 'agents' && (
                    <div className="flex items-center justify-between px-5 py-3 border-t border-slate-100">
                        <p className="text-xs text-slate-400">
                            Showing 1–{Math.min(page * LIMIT, total)} of {total} requests
                        </p>
                        <div className="flex items-center gap-1">
                            <button
                                onClick={() => setPage((p) => Math.max(1, p - 1))}
                                disabled={page === 1}
                                className="w-7 h-7 rounded flex items-center justify-center border border-slate-200 text-slate-500 hover:bg-slate-50 disabled:opacity-30 text-sm"
                            >‹</button>
                            {Array.from({ length: Math.min(totalPages || 1, 5) }, (_, i) => {
                                const p = totalPages <= 5 ? i + 1 : Math.max(1, page - 2) + i;
                                if (p > totalPages) return null;
                                return (
                                    <button key={p} onClick={() => setPage(p)}
                                        className={`w-7 h-7 rounded text-xs font-semibold border transition-colors
                                            ${page === p ? 'bg-slate-800 text-white border-slate-800' : 'border-slate-200 text-slate-500 hover:bg-slate-50'}`}>
                                        {p}
                                    </button>
                                );
                            })}
                            {totalPages > 5 && (
                                <button onClick={() => setPage(totalPages)}
                                    className="w-7 h-7 rounded text-xs font-semibold border border-slate-200 text-slate-500 hover:bg-slate-50">
                                    {totalPages}
                                </button>
                            )}
                            <button
                                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                                disabled={page >= totalPages}
                                className="w-7 h-7 rounded flex items-center justify-center border border-slate-200 text-slate-500 hover:bg-slate-50 disabled:opacity-30 text-sm"
                            >›</button>
                        </div>
                    </div>
                )}
            </div>

            {/* ── Bottom row: Chart + Queue Insights ── */}
            {tab !== 'agents' && (
                <div className="grid lg:grid-cols-[1fr_320px] gap-6">
                    <RequestDistributionChart items={items} />

                    {/* Queue Insights */}
                    <div className="bg-[#1A5C45] rounded-2xl p-6 text-white flex flex-col justify-between">
                        <div>
                            <p className="font-bold text-white text-base mb-0.5">Queue Insights</p>
                            <p className="text-emerald-200 text-xs">Predicted peak for today</p>
                        </div>
                        <div className="my-4">
                            <p className="text-5xl font-extrabold text-white">2:00 PM</p>
                            <div className="mt-3 w-full h-1.5 bg-white/20 rounded-full overflow-hidden">
                                <div className="h-full bg-white/70 rounded-full" style={{ width: '65%' }} />
                            </div>
                        </div>
                        <p className="text-emerald-200 text-xs flex items-center gap-1.5">
                            <span className="w-4 h-4 rounded-full border border-emerald-300 inline-flex items-center justify-center text-[9px] font-bold">i</span>
                            Add {Math.max(0, (stats?.new_requests ?? 0) > 10 ? 2 : 1)} agents to maintain SLA
                        </p>
                    </div>
                </div>
            )}

            {/* Assign Modal */}
            {assignModal && (
                <AssignAgentModal
                    requestId={assignModal.id}
                    userName={`${assignModal.user?.first_name ?? ''} ${assignModal.user?.last_name ?? ''}`.trim()}
                    userAvatar={assignModal.user?.avatar ?? null}
                    userEmail={assignModal.user?.email ?? null}
                    userJoinDate={assignModal.user?.created_at ?? null}
                    elapsedMinutes={assignModal.elapsed_minutes}
                    plan={assignModal.plan}
                    currentAgentId={assignModal.agent?.id}
                    onClose={() => setAssignModal(null)}
                    onAssigned={() => { fetchQueue(); showToast('Agent assigned successfully', 'success'); }}
                />
            )}

            {/* Custom Complete Confirmation Modal */}
            {completeConfirmId && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
                    <div className="bg-white rounded-2xl w-full max-w-[400px] shadow-2xl p-6">
                        <div className="flex flex-col items-center text-center">
                            <div className="w-12 h-12 rounded-full bg-emerald-100 flex items-center justify-center text-emerald-600 mb-4">
                                <CheckCircle2 size={24} />
                            </div>
                            <h3 className="text-lg font-bold text-slate-800 mb-2">Mark as Completed?</h3>
                            <p className="text-sm text-slate-500 mb-6">
                                Are you sure you want to mark this request as completed? This will instantly revoke the agent's access and restore all action buttons for the user.
                            </p>
                            <div className="flex items-center gap-3 w-full">
                                <button
                                    onClick={() => setCompleteConfirmId(null)}
                                    disabled={isCompleting}
                                    className="flex-1 py-2.5 rounded-xl border border-slate-200 text-slate-600 font-semibold hover:bg-slate-50 transition-colors text-sm disabled:opacity-50 disabled:cursor-not-allowed"
                                >
                                    Cancel
                                </button>
                                <button
                                    onClick={handleCompleteRequest}
                                    disabled={isCompleting}
                                    className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold transition-colors text-sm disabled:opacity-75 disabled:cursor-not-allowed"
                                >
                                    {isCompleting ? (
                                        <>
                                            <Loader2 size={16} className="animate-spin" />
                                            <span>Completing...</span>
                                        </>
                                    ) : (
                                        'Confirm'
                                    )}
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
