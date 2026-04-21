import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '@clerk/clerk-react';
import axios from 'axios';
import DashboardNavbar from '../../../components/layout/DashboardNavbar';
import { API_BASE_URL, API_ENDPOINTS } from '../../../config/api';
import { AlertCircle, ArrowLeft, ArrowRight, Briefcase, Loader2, Rocket, Search, Users2 } from 'lucide-react';

interface AgentSummary {
    id: number;
    first_name: string;
    last_name: string;
    avatar: string | null;
    specialty: string | null;
    is_available: boolean;
    current_load: number;
    max_capacity: number;
    is_full: boolean;
}

interface AssignedUser {
    assignment_id: number;
    request_id: number;
    user_id: number;
    user_name: string;
    user_avatar: string | null;
    plan: string | null;
    total_applications: number;
    apps_today: number;
    assigned_at: string;
    scopes: string[];
}

type AgentRowsResponse =
    | AgentSummary[]
    | { agents?: AgentSummary[] }
    | { data?: AgentSummary[] | { agents?: AgentSummary[] } };

type AgentUsersResponse =
    | AssignedUser[]
    | { users?: AssignedUser[] }
    | { data?: AssignedUser[] | { users?: AssignedUser[] } };

function extractAgentRows(payload: AgentRowsResponse): AgentSummary[] {
    const root = typeof payload === 'object' && payload !== null && 'data' in payload
        ? payload.data
        : payload;

    if (Array.isArray(root)) {
        return root;
    }

    if (root && typeof root === 'object' && 'agents' in root && Array.isArray(root.agents)) {
        return root.agents;
    }

    return [];
}

function extractAssignedUsers(payload: AgentUsersResponse): AssignedUser[] {
    const root = typeof payload === 'object' && payload !== null && 'data' in payload
        ? payload.data
        : payload;

    if (Array.isArray(root)) {
        return root;
    }

    if (root && typeof root === 'object' && 'users' in root && Array.isArray(root.users)) {
        return root.users;
    }

    return [];
}

export default function AdminSelfMarketingAgentDetails() {
    const { agentId } = useParams<{ agentId: string }>();
    const { getToken } = useAuth();
    const navigate = useNavigate();

    const numericAgentId = Number(agentId);

    const [agent, setAgent] = useState<AgentSummary | null>(null);
    const [users, setUsers] = useState<AssignedUser[]>([]);
    const [search, setSearch] = useState('');
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const load = useCallback(async () => {
        if (!Number.isFinite(numericAgentId) || numericAgentId <= 0) {
            setError('Invalid agent id.');
            setLoading(false);
            return;
        }

        setLoading(true);
        setError(null);
        try {
            const token = await getToken();

            const usersEndpoint = API_ENDPOINTS.selfMarketing.adminAgentUsers.replace(':agentId', String(numericAgentId));

            const [agentsRes, usersRes] = await Promise.all([
                axios.get(`${API_BASE_URL}${API_ENDPOINTS.selfMarketing.adminAgents}`, {
                    headers: { Authorization: `Bearer ${token}` },
                    withCredentials: true,
                }),
                axios.get(`${API_BASE_URL}${usersEndpoint}`, {
                    headers: { Authorization: `Bearer ${token}` },
                    withCredentials: true,
                }),
            ]);

            const allAgents = extractAgentRows(agentsRes.data as AgentRowsResponse);
            setAgent(allAgents.find((row) => row.id === numericAgentId) ?? null);
            setUsers(extractAssignedUsers(usersRes.data as AgentUsersResponse));
        } catch (err: any) {
            const msg = err?.response?.data?.message;
            setError(Array.isArray(msg) ? msg.join('. ') : msg || 'Failed to load agent details.');
            setUsers([]);
        } finally {
            setLoading(false);
        }
    }, [getToken, numericAgentId]);

    useEffect(() => {
        load();
    }, [load]);

    const filteredUsers = useMemo(() => {
        const q = search.trim().toLowerCase();
        if (!q) return users;
        return users.filter((user) => {
            const name = (user.user_name || '').toLowerCase();
            const plan = (user.plan || '').toLowerCase();
            return name.includes(q) || plan.includes(q);
        });
    }, [users, search]);

    const totalApplications = useMemo(
        () => users.reduce((sum, user) => sum + (user.total_applications || 0), 0),
        [users],
    );

    const totalAppsToday = useMemo(
        () => users.reduce((sum, user) => sum + (user.apps_today || 0), 0),
        [users],
    );

    const activePlanCount = useMemo(
        () => new Set(users.map((user) => (user.plan || '').trim()).filter(Boolean)).size,
        [users],
    );

    const agentName = `${agent?.first_name || ''} ${agent?.last_name || ''}`.trim() || `Agent #${numericAgentId}`;

    return (
        <div className="min-h-screen bg-[#F3F1E4]">
            <DashboardNavbar />

            <main className="max-w-[1200px] mx-auto px-4 py-8 space-y-6">
                <button
                    onClick={() => navigate('/admin/self-marketing')}
                    className="flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-700 font-medium"
                >
                    <ArrowLeft size={15} />
                    Back to Self-Marketing Queue
                </button>

                <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="flex items-center gap-3">
                        {agent?.avatar ? (
                            <img src={agent.avatar} alt={agentName} className="w-12 h-12 rounded-full object-cover border border-slate-200" />
                        ) : (
                            <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center font-bold text-lg border border-emerald-200">
                                {agentName.charAt(0).toUpperCase()}
                            </div>
                        )}
                        <div>
                            <h1 className="text-2xl font-extrabold text-slate-800">{agentName}</h1>
                            <p className="text-slate-500 text-sm mt-0.5">
                                {agent?.specialty ? `${agent.specialty} specialist` : 'Generalist agent'} · Track assigned user performance
                            </p>
                        </div>
                    </div>
                </div>

                <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    <div className="bg-white rounded-2xl border border-slate-100 p-5">
                        <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center mb-3">
                            <Users2 size={18} />
                        </div>
                        <p className="text-2xl font-extrabold text-slate-800">{users.length}</p>
                        <p className="text-xs text-slate-400 mt-1">Assigned Users</p>
                    </div>
                    <div className="bg-white rounded-2xl border border-slate-100 p-5">
                        <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center mb-3">
                            <Briefcase size={18} />
                        </div>
                        <p className="text-2xl font-extrabold text-slate-800">{totalApplications}</p>
                        <p className="text-xs text-slate-400 mt-1">Total Applications</p>
                    </div>
                    <div className="bg-white rounded-2xl border border-slate-100 p-5">
                        <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center mb-3">
                            <Rocket size={18} />
                        </div>
                        <p className="text-2xl font-extrabold text-slate-800">{totalAppsToday}</p>
                        <p className="text-xs text-slate-400 mt-1">Submitted Today</p>
                    </div>
                    <div className="bg-white rounded-2xl border border-slate-100 p-5">
                        <div className="w-10 h-10 rounded-xl bg-violet-50 text-violet-600 flex items-center justify-center mb-3">
                            <Users2 size={18} />
                        </div>
                        <p className="text-2xl font-extrabold text-slate-800">{activePlanCount}</p>
                        <p className="text-xs text-slate-400 mt-1">Plan Types</p>
                    </div>
                </div>

                <div className="bg-white rounded-2xl border border-slate-100 overflow-hidden">
                    <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 border-b border-slate-100">
                        <h2 className="font-bold text-slate-800">Assigned Users</h2>
                        <div className="relative">
                            <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                            <input
                                type="text"
                                placeholder="Search users"
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                className="pl-8 pr-3 py-2 rounded-xl border border-slate-200 text-xs bg-white w-52 focus:outline-none focus:ring-2 focus:ring-emerald-400"
                            />
                        </div>
                    </div>

                    {loading ? (
                        <div className="flex justify-center py-16">
                            <Loader2 size={28} className="animate-spin text-emerald-500" />
                        </div>
                    ) : error ? (
                        <div className="text-center py-16 text-red-500">
                            <AlertCircle size={28} className="mx-auto mb-3 opacity-70" />
                            <p className="text-sm">{error}</p>
                        </div>
                    ) : filteredUsers.length === 0 ? (
                        <div className="text-center py-16 text-slate-400">
                            <Users2 size={28} className="mx-auto mb-3 opacity-40" />
                            <p className="text-sm">No assigned users found.</p>
                        </div>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full text-sm">
                                <thead>
                                    <tr className="border-b border-slate-100">
                                        {['USER', 'PLAN', 'TOTAL APPS', 'TODAY', 'ASSIGNED ON', 'ACTION'].map((h) => (
                                            <th key={h} className="text-left px-5 py-3 text-[10px] font-bold text-slate-400 tracking-widest">{h}</th>
                                        ))}
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-50">
                                    {filteredUsers.map((user) => {
                                        const initials = (user.user_name || '?')
                                            .split(' ')
                                            .map((part) => part.charAt(0))
                                            .join('')
                                            .slice(0, 2)
                                            .toUpperCase();

                                        return (
                                            <tr key={user.assignment_id} className="hover:bg-slate-50/60 transition-colors">
                                                <td className="px-5 py-4">
                                                    <div className="flex items-center gap-3">
                                                        {user.user_avatar ? (
                                                            <img src={user.user_avatar} alt={user.user_name} className="w-9 h-9 rounded-full object-cover" />
                                                        ) : (
                                                            <div className="w-9 h-9 rounded-full bg-slate-200 text-slate-600 flex items-center justify-center text-xs font-bold">
                                                                {initials || 'U'}
                                                            </div>
                                                        )}
                                                        <div>
                                                            <p className="font-semibold text-slate-800">{user.user_name || 'Unknown User'}</p>
                                                            <p className="text-[10px] text-slate-400">Assignment #{user.assignment_id}</p>
                                                        </div>
                                                    </div>
                                                </td>
                                                <td className="px-5 py-4">
                                                    {user.plan ? (
                                                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-md bg-emerald-50 text-emerald-700 text-[10px] font-bold tracking-wide uppercase">
                                                            {user.plan}
                                                        </span>
                                                    ) : (
                                                        <span className="text-slate-400 text-xs">—</span>
                                                    )}
                                                </td>
                                                <td className="px-5 py-4 font-semibold text-slate-700">{user.total_applications ?? 0}</td>
                                                <td className="px-5 py-4 font-semibold text-emerald-600">{user.apps_today ?? 0}</td>
                                                <td className="px-5 py-4 text-xs text-slate-500 whitespace-nowrap">
                                                    {user.assigned_at
                                                        ? new Date(user.assigned_at).toLocaleDateString('en-US', {
                                                            month: 'short',
                                                            day: 'numeric',
                                                            year: 'numeric',
                                                        })
                                                        : '—'}
                                                </td>
                                                <td className="px-5 py-4">
                                                    <button
                                                        onClick={() => navigate(
                                                            `/admin/self-marketing/agents/${numericAgentId}/users/${user.user_id}`,
                                                            {
                                                                state: {
                                                                    userName: user.user_name,
                                                                    userAvatar: user.user_avatar,
                                                                },
                                                            },
                                                        )}
                                                        className="inline-flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold px-3 py-2 rounded-xl transition-colors whitespace-nowrap"
                                                    >
                                                        View Tracking
                                                        <ArrowRight size={12} />
                                                    </button>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>
            </main>
        </div>
    );
}
