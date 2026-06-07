import { useState, useEffect } from 'react';
import { useAuth } from '@clerk/clerk-react';
import axios from 'axios';
import { API_BASE_URL, API_ENDPOINTS } from '../../../../config/api';
import { X, Loader2, AlertCircle, CheckCircle2, Search } from 'lucide-react';

interface AgentOption {
    id: number;
    first_name: string;
    last_name: string;
    avatar: string | null;
    current_position: string | null;
    current_load: number;
    max_capacity: number;
    specialty: string | null;
}

interface Props {
    requestId: number;
    userName: string;
    userAvatar: string | null;
    userEmail: string | null;
    userJoinDate: string | null;
    elapsedMinutes: number;
    plan: string | null;
    currentAgentId?: number;
    onClose: () => void;
    onAssigned: () => void;
}

const DEFAULT_SCOPES = [
    'jobs.read', 'jobs.write', 'resume.read', 'resume.write',
    'coverletter.write', 'ats.read', 'profile.read',
    'applications.write', 'job-match.read',
];

function CapacityBar({ load, max }: { load: number; max: number }) {
    const pct = Math.min(100, Math.round((load / (max || 10)) * 100));
    const color = pct >= 100 ? 'bg-red-500' : pct >= 70 ? 'bg-amber-400' : 'bg-emerald-500';
    return (
        <div className="flex-1 h-1.5 rounded-full bg-slate-100 overflow-hidden">
            <div className={`h-full rounded-full ${color} transition-all`} style={{ width: `${pct}%` }} />
        </div>
    );
}

export default function AssignAgentModal({
    requestId, userName, userAvatar, userEmail, userJoinDate, elapsedMinutes, plan, currentAgentId, onClose, onAssigned,
}: Props) {
    const { getToken } = useAuth();
    const [agents, setAgents] = useState<AgentOption[]>([]);
    const [loadingAgents, setLoadingAgents] = useState(true);
    const [selectedAgentId, setSelectedAgentId] = useState<number | null>(null);
    const [specialtyFilter, setSpecialtyFilter] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [success, setSuccess] = useState(false);
    const [showAll, setShowAll] = useState(false);

    useEffect(() => {
        const fetchAgents = async () => {
            try {
                const token = await getToken();
                const res = await axios.get(
                    `${API_BASE_URL}${API_ENDPOINTS.selfMarketing.adminAgents}`,
                    { headers: { Authorization: `Bearer ${token}` }, withCredentials: true },
                );
                const data = (res.data as any)?.data ?? res.data;
                setAgents(Array.isArray(data) ? data : data?.agents ?? []);
            } catch {
                setError('Failed to load agents.');
            } finally {
                setLoadingAgents(false);
            }
        };
        fetchAgents();
    }, []);

    const handleAssign = async () => {
        if (!selectedAgentId) { setError('Please select an agent.'); return; }
        setError(null);
        setSubmitting(true);
        try {
            const token = await getToken();
            await axios.post(
                `${API_BASE_URL}${API_ENDPOINTS.selfMarketing.adminAssignAgent}`,
                { request_id: requestId, agent_id: selectedAgentId, allowed_scopes: DEFAULT_SCOPES },
                { headers: { Authorization: `Bearer ${token}` }, withCredentials: true },
            );
            setSuccess(true);
            setTimeout(() => { onAssigned(); onClose(); }, 1200);
        } catch (err: any) {
            const msg = err?.response?.data?.message ?? 'Assignment failed.';
            setError(Array.isArray(msg) ? msg.join('. ') : msg);
        } finally {
            setSubmitting(false);
        }
    };

    const waitLabel = elapsedMinutes >= 60
        ? `${Math.floor(elapsedMinutes / 60)}h ${elapsedMinutes % 60}m`
        : `${elapsedMinutes}m`;

    const joinYear = userJoinDate ? new Date(userJoinDate).toLocaleDateString('en-US', { month: 'short', year: 'numeric' }) : null;

    const shortName = userName.split(' ').map((n) => n.charAt(0).toUpperCase() + n.slice(1, 2) + '.').join(' ');

    const filteredAgents = agents.filter((a) =>
        !specialtyFilter.trim() ||
        (a.specialty ?? '').toLowerCase().includes(specialtyFilter.toLowerCase()) ||
        `${a.first_name} ${a.last_name}`.toLowerCase().includes(specialtyFilter.toLowerCase())
    );
    const displayAgents = showAll ? filteredAgents : filteredAgents.slice(0, 4);

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
            <div className="bg-white rounded-2xl w-full max-w-[480px] max-h-[90vh] overflow-y-auto shadow-2xl">

                {/* ── Header ── */}
                <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
                    <div>
                        <h2 className="font-bold text-slate-800 text-lg">Available Strategic Agents</h2>
                        <p className="text-xs text-slate-400 mt-0.5">
                            Select the best match for <span className="font-semibold text-slate-600">{shortName}</span>, based on specialty and capacity.
                        </p>
                    </div>
                    <button onClick={onClose} className="text-slate-400 hover:text-slate-600 transition-colors ml-3 flex-shrink-0">
                        <X size={20} />
                    </button>
                </div>

                <div className="p-5 space-y-4">
                    {/* Success / Error */}
                    {success && (
                        <div className="flex items-center gap-2 bg-emerald-50 border border-emerald-200 rounded-xl p-3 text-emerald-700 text-sm">
                            <CheckCircle2 size={16} />
                            <span className="font-semibold">Agent assigned successfully!</span>
                        </div>
                    )}
                    {error && (
                        <div className="flex items-start gap-2 bg-red-50 border border-red-200 rounded-xl p-3 text-red-700 text-sm">
                            <AlertCircle size={15} className="flex-shrink-0 mt-0.5" />
                            {error}
                        </div>
                    )}

                    {/* ── User context card ── */}
                    <div className="flex items-stretch gap-3">
                        {/* User info */}
                        <div className="flex-1 flex items-center gap-3 bg-slate-50 rounded-2xl p-4 border border-slate-100">
                            <div className="relative flex-shrink-0">
                                {userAvatar ? (
                                    <img src={userAvatar} alt={userName} className="w-12 h-12 rounded-full object-cover border-2 border-white shadow" />
                                ) : (
                                    <div className="w-12 h-12 rounded-full bg-emerald-100 flex items-center justify-center text-emerald-600 font-bold text-lg border-2 border-white shadow">
                                        {userName.charAt(0)}
                                    </div>
                                )}
                                <span className="absolute -bottom-1 -right-1 w-5 h-5 bg-emerald-500 rounded-full border-2 border-white flex items-center justify-center">
                                    <span className="text-[7px] text-white font-black">+</span>
                                </span>
                            </div>
                            <div className="min-w-0">
                                <div className="flex items-center gap-2 flex-wrap">
                                    <p className="font-bold text-slate-800 text-sm">{shortName}</p>
                                    {plan && (
                                        <span className="text-[9px] font-bold bg-amber-100 text-amber-700 px-1.5 py-0.5 rounded uppercase tracking-wide">
                                            Priority Assignment
                                        </span>
                                    )}
                                </div>
                                <p className="text-[11px] text-slate-500 mt-0.5 flex items-center gap-1">
                                    <span className="text-emerald-500">⊙</span>
                                    Target: {plan ? `${plan} Plan` : 'Standard'}
                                </p>
                                {joinYear && (
                                    <p className="text-[10px] text-slate-400 mt-0.5">Joined: {joinYear}</p>
                                )}
                                {userEmail && (
                                    <p className="text-[10px] text-slate-400 truncate">{userEmail}</p>
                                )}
                            </div>
                        </div>
                        {/* Wait time */}
                        <div className="bg-emerald-50 border border-emerald-100 rounded-2xl p-4 flex flex-col items-center justify-center min-w-[88px]">
                            <p className="text-[9px] font-bold text-slate-400 tracking-widest uppercase mb-1">Wait Time</p>
                            <p className="text-2xl font-extrabold text-slate-800">{waitLabel}</p>
                            <p className="text-[9px] text-emerald-600 font-semibold mt-0.5 text-center">Top of Queue</p>
                        </div>
                    </div>

                    {/* ── Specialty filter ── */}
                    <div className="relative">
                        <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                        <input
                            type="text"
                            placeholder="Filter by specialty (e.g. SaaS, B2B)..."
                            value={specialtyFilter}
                            onChange={(e) => setSpecialtyFilter(e.target.value)}
                            className="w-full pl-8 pr-3 py-2.5 rounded-xl border border-slate-200 text-xs bg-slate-50 focus:outline-none focus:ring-2 focus:ring-emerald-400"
                        />
                    </div>

                    {/* ── Agent list ── */}
                    {loadingAgents ? (
                        <div className="flex justify-center py-8">
                            <Loader2 size={24} className="animate-spin text-emerald-500" />
                        </div>
                    ) : filteredAgents.length === 0 ? (
                        <p className="text-slate-400 text-sm text-center py-6">No agents found.</p>
                    ) : (
                        <div className="space-y-2">
                            {displayAgents.map((agent) => {
                                const isCurrent = agent.id === currentAgentId;
                                const overloaded = agent.current_load >= agent.max_capacity;
                                const isSelected = selectedAgentId === agent.id;
                                return (
                                    <div
                                        key={agent.id}
                                        onClick={() => !overloaded && !isCurrent && setSelectedAgentId(agent.id)}
                                        className={`flex items-center gap-3 p-3.5 rounded-2xl border-2 cursor-pointer transition-all
                                            ${isCurrent ? 'border-slate-200 bg-slate-50/50'
                                            : isSelected ? 'border-emerald-500 bg-emerald-50/60'
                                            : overloaded ? 'border-slate-100 bg-slate-50 opacity-50 cursor-not-allowed'
                                            : 'border-slate-100 hover:border-emerald-200 bg-white'}`}
                                    >
                                        {/* Avatar */}
                                        {agent.avatar ? (
                                            <img src={agent.avatar} alt="" className="w-10 h-10 rounded-full object-cover flex-shrink-0" />
                                        ) : (
                                            <div className="w-10 h-10 rounded-full bg-slate-200 flex items-center justify-center text-slate-600 font-bold flex-shrink-0">
                                                {agent.first_name.charAt(0)}
                                            </div>
                                        )}
                                        {/* Name + specialty + bar */}
                                        <div className="flex-1 min-w-0">
                                            <div className="flex items-center gap-2">
                                                <p className="font-semibold text-slate-800 text-sm">{agent.first_name} {agent.last_name}</p>
                                                {isCurrent && (
                                                    <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[9px] font-bold bg-slate-100 text-slate-600 uppercase tracking-wide">
                                                        Currently Assigned
                                                    </span>
                                                )}
                                            </div>
                                            {agent.specialty && (
                                                <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[9px] font-bold bg-emerald-100 text-emerald-700 uppercase tracking-wide mt-0.5">
                                                    {agent.specialty}
                                                </span>
                                            )}
                                            <div className="flex items-center gap-2 mt-1.5">
                                                <span className="text-[10px] text-slate-400 whitespace-nowrap">CAPACITY</span>
                                                <CapacityBar load={agent.current_load} max={agent.max_capacity} />
                                                <span className={`text-[10px] font-semibold whitespace-nowrap ${agent.current_load >= agent.max_capacity ? 'text-red-500' : 'text-slate-500'}`}>
                                                    {agent.current_load}/{agent.max_capacity} clients
                                                </span>
                                            </div>
                                        </div>
                                        {/* Select button */}
                                        <button
                                            onClick={(e) => { e.stopPropagation(); if (!overloaded && !isCurrent) setSelectedAgentId(agent.id); }}
                                            disabled={overloaded || isCurrent}
                                            className={`text-xs font-bold px-3 py-1.5 rounded-xl border transition-colors flex-shrink-0
                                                ${isCurrent
                                                    ? 'bg-slate-100 text-slate-500 border-slate-200 cursor-default'
                                                    : isSelected
                                                    ? 'bg-emerald-600 text-white border-emerald-600'
                                                    : overloaded
                                                    ? 'border-slate-200 text-slate-300 cursor-not-allowed'
                                                    : 'border-emerald-600 text-emerald-700 hover:bg-emerald-600 hover:text-white'}`}
                                        >
                                            {isCurrent ? 'Current Agent' : isSelected ? 'Selected' : 'Select Agent'}
                                        </button>
                                    </div>
                                );
                            })}
                        </div>
                    )}

                    {/* Load More */}
                    {!showAll && filteredAgents.length > 4 && (
                        <button
                            onClick={() => setShowAll(true)}
                            className="w-full py-2.5 rounded-xl border border-slate-200 text-slate-500 text-xs font-semibold hover:bg-slate-50 transition-colors flex items-center justify-center gap-1"
                        >
                            Load More Agents ∨
                        </button>
                    )}

                    {/* ── Confirm ── */}
                    <div className="pt-1">
                        <button
                            onClick={handleAssign}
                            disabled={!selectedAgentId || submitting || success}
                            className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-bold transition-colors text-sm"
                        >
                            {submitting ? <Loader2 size={16} className="animate-spin" /> : null}
                            {submitting ? 'Assigning…' : success ? 'Assigned!' : 'Confirm Assignment'}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}
