import { useEffect, useMemo, useState } from 'react';
import { useAuth } from '@clerk/clerk-react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { API_BASE_URL, API_ENDPOINTS } from '../../../../config/api';
import { AlertCircle, ArrowRight, Loader2, Users2 } from 'lucide-react';

interface AgentRow {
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

type AgentRowsResponse =
    | AgentRow[]
    | { agents?: AgentRow[] }
    | { data?: AgentRow[] | { agents?: AgentRow[] } };

function extractAgentRows(payload: AgentRowsResponse): AgentRow[] {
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

interface AdminSelfMarketingAgentsPanelProps {
    searchTerm: string;
}

export default function AdminSelfMarketingAgentsPanel({ searchTerm }: AdminSelfMarketingAgentsPanelProps) {
    const { getToken } = useAuth();
    const navigate = useNavigate();

    const [agents, setAgents] = useState<AgentRow[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        let mounted = true;

        const load = async () => {
            setLoading(true);
            setError(null);
            try {
                const token = await getToken();
                const res = await axios.get(
                    `${API_BASE_URL}${API_ENDPOINTS.selfMarketing.adminAgents}`,
                    { headers: { Authorization: `Bearer ${token}` }, withCredentials: true },
                );
                if (!mounted) return;
                setAgents(extractAgentRows(res.data as AgentRowsResponse));
            } catch {
                if (!mounted) return;
                setError('Failed to load agents. Please try again.');
                setAgents([]);
            } finally {
                if (mounted) setLoading(false);
            }
        };

        load();
        return () => {
            mounted = false;
        };
    }, [getToken]);

    const filteredAgents = useMemo(() => {
        const q = searchTerm.trim().toLowerCase();
        if (!q) return agents;

        return agents.filter((agent) => {
            const fullName = `${agent.first_name || ''} ${agent.last_name || ''}`.toLowerCase();
            const specialty = (agent.specialty || '').toLowerCase();
            return fullName.includes(q) || specialty.includes(q);
        });
    }, [agents, searchTerm]);

    if (loading) {
        return (
            <div className="flex justify-center py-16">
                <Loader2 size={28} className="animate-spin text-emerald-500" />
            </div>
        );
    }

    if (error) {
        return (
            <div className="text-center py-16 text-red-500">
                <AlertCircle size={28} className="mx-auto mb-3 opacity-70" />
                <p className="text-sm">{error}</p>
            </div>
        );
    }

    if (filteredAgents.length === 0) {
        return (
            <div className="text-center py-16 text-slate-400">
                <Users2 size={28} className="mx-auto mb-3 opacity-40" />
                <p className="text-sm">No agents match this filter.</p>
            </div>
        );
    }

    return (
        <div className="overflow-x-auto">
            <table className="w-full text-sm">
                <thead>
                    <tr className="border-b border-slate-100">
                        {['AGENT', 'SPECIALTY', 'CAPACITY', 'STATUS', 'ACTION'].map((h) => (
                            <th key={h} className="text-left px-5 py-3 text-[10px] font-bold text-slate-400 tracking-widest">{h}</th>
                        ))}
                    </tr>
                </thead>
                <tbody className="divide-y divide-slate-50">
                    {filteredAgents.map((agent) => {
                        const fullName = `${agent.first_name || ''} ${agent.last_name || ''}`.trim() || 'Unknown Agent';
                        const initials = `${agent.first_name?.charAt(0) || ''}${agent.last_name?.charAt(0) || ''}`.toUpperCase() || 'A';
                        const maxCapacity = Math.max(agent.max_capacity || 0, 1);
                        const loadPct = Math.min(100, Math.round(((agent.current_load || 0) / maxCapacity) * 100));
                        const loadClass = agent.is_full
                            ? 'bg-red-500'
                            : loadPct >= 70
                                ? 'bg-amber-400'
                                : 'bg-emerald-500';

                        return (
                            <tr key={agent.id} className="hover:bg-slate-50/60 transition-colors">
                                <td className="px-5 py-4">
                                    <div className="flex items-center gap-3">
                                        {agent.avatar ? (
                                            <img src={agent.avatar} alt={fullName} className="w-9 h-9 rounded-full object-cover flex-shrink-0" />
                                        ) : (
                                            <div className="w-9 h-9 rounded-full bg-slate-200 flex items-center justify-center text-slate-600 font-bold text-xs flex-shrink-0">
                                                {initials}
                                            </div>
                                        )}
                                        <div>
                                            <p className="font-semibold text-slate-800">{fullName}</p>
                                            <p className="text-[10px] text-slate-400">ID: #{String(agent.id).padStart(5, '0')}</p>
                                        </div>
                                    </div>
                                </td>
                                <td className="px-5 py-4">
                                    {agent.specialty ? (
                                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-md bg-emerald-50 text-emerald-700 text-[10px] font-bold tracking-wide uppercase">
                                            {agent.specialty}
                                        </span>
                                    ) : (
                                        <span className="text-slate-400 text-xs">Generalist</span>
                                    )}
                                </td>
                                <td className="px-5 py-4 min-w-[180px]">
                                    <div className="flex items-center gap-2">
                                        <div className="flex-1 h-1.5 rounded-full bg-slate-100 overflow-hidden">
                                            <div className={`h-full rounded-full ${loadClass}`} style={{ width: `${loadPct}%` }} />
                                        </div>
                                        <span className="text-[11px] font-semibold text-slate-500 whitespace-nowrap">
                                            {agent.current_load}/{maxCapacity}
                                        </span>
                                    </div>
                                </td>
                                <td className="px-5 py-4">
                                    {agent.is_full ? (
                                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-red-50 text-red-600 border border-red-200 text-xs font-semibold">
                                            Full
                                        </span>
                                    ) : agent.is_available ? (
                                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-600 border border-emerald-200 text-xs font-semibold">
                                            Available
                                        </span>
                                    ) : (
                                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-500 border border-slate-200 text-xs font-semibold">
                                            Unavailable
                                        </span>
                                    )}
                                </td>
                                <td className="px-5 py-4">
                                    <button
                                        onClick={() => navigate(`/admin/self-marketing/agents/${agent.id}`)}
                                        className="inline-flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold px-3 py-2 rounded-xl transition-colors whitespace-nowrap"
                                    >
                                        View Details
                                        <ArrowRight size={12} />
                                    </button>
                                </td>
                            </tr>
                        );
                    })}
                </tbody>
            </table>
        </div>
    );
}
