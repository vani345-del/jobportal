import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@clerk/clerk-react';
import axios from 'axios';
import DashboardNavbar from '../../components/layout/DashboardNavbar';
import { API_BASE_URL, API_ENDPOINTS } from '../../config/api';
import { Loader2, Users2, Rocket, TrendingUp, ArrowRight } from 'lucide-react';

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

type AgentMyUsersResponse =
    | AssignedUser[]
    | { users?: AssignedUser[] }
    | { data?: AssignedUser[] | { users?: AssignedUser[] } };

export default function AgentDashboard() {
    const { getToken } = useAuth();
    const navigate = useNavigate();
    const [users, setUsers] = useState<AssignedUser[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        let mounted = true;
        const load = async () => {
            try {
                const token = await getToken();
                const res = await axios.get(
                    `${API_BASE_URL}${API_ENDPOINTS.selfMarketing.agentMyUsers}`,
                    { headers: { Authorization: `Bearer ${token}` }, withCredentials: true },
                );
                const payload = res.data as AgentMyUsersResponse;
                const data = 'data' in payload ? payload.data : payload;
                if (mounted) setUsers(Array.isArray(data) ? data : data?.users ?? []);
            } catch {
                if (mounted) setUsers([]);
            } finally {
                if (mounted) setLoading(false);
            }
        };
        load();
        return () => { mounted = false; };
    }, [getToken]);

    const totalApps = users.reduce((sum, u) => sum + (u.total_applications ?? 0), 0);

    const openUserDetails = (user: AssignedUser) => {
        navigate(`/agent/users/${user.user_id}`, {
            state: {
                assignmentId: user.assignment_id,
                scopes: user.scopes,
                userName: user.user_name,
                userAvatar: user.user_avatar,
            },
        });
    };

    return (
        <div className="min-h-screen bg-[#F3F1E4]">
            <DashboardNavbar />

            <main className="max-w-[1200px] mx-auto px-4 py-8 space-y-8">
                <div>
                    <h1 className="text-2xl font-extrabold text-slate-800">Agent Dashboard</h1>
                    <p className="text-slate-500 text-sm mt-0.5">Manage your assigned users and track application progress.</p>
                </div>

                {/* Stats */}
                <div className="grid sm:grid-cols-3 gap-5">
                    {[
                        { label: 'Active Users', value: users.length, icon: Users2, color: 'emerald' },
                        { label: 'Total Applications', value: totalApps, icon: Rocket, color: 'blue' },
                        { label: 'Avg. Apps/User', value: users.length ? Math.round(totalApps / users.length) : 0, icon: TrendingUp, color: 'amber' },
                    ].map((stat) => {
                        const Icon = stat.icon;
                        const colorMap: Record<string, string> = {
                            emerald: 'bg-emerald-50 text-emerald-600',
                            blue: 'bg-blue-50 text-blue-600',
                            amber: 'bg-amber-50 text-amber-600',
                        };
                        return (
                            <div key={stat.label} className="bg-white rounded-2xl border border-slate-100 p-6">
                                <div className={`w-10 h-10 rounded-xl flex items-center justify-center mb-3 ${colorMap[stat.color]}`}>
                                    <Icon size={20} />
                                </div>
                                <p className="text-2xl font-extrabold text-slate-800">{stat.value}</p>
                                <p className="text-sm text-slate-400 mt-0.5">{stat.label}</p>
                            </div>
                        );
                    })}
                </div>

                {/* User cards */}
                {loading ? (
                    <div className="flex justify-center py-16">
                        <Loader2 size={32} className="animate-spin text-emerald-500" />
                    </div>
                ) : users.length === 0 ? (
                    <div className="bg-white rounded-2xl border border-slate-100 p-12 text-center text-slate-400">
                        <Users2 size={40} className="mx-auto mb-3 opacity-40" />
                        <p className="font-medium">No users assigned yet</p>
                    </div>
                ) : (
                    <div>
                        <h2 className="font-bold text-slate-700 mb-4 text-lg">Your Assigned Users</h2>
                        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
                            {users.map((user) => (
                                <button
                                    type="button"
                                    key={user.user_id}
                                    onClick={() => openUserDetails(user)}
                                    className="text-left bg-white rounded-2xl border border-slate-100 p-5 hover:border-emerald-300 hover:shadow-md transition-all group flex flex-col gap-4"
                                >
                                    <div className="flex items-start gap-4">
                                        {user.user_avatar ? (
                                            <img src={user.user_avatar} alt="" className="w-12 h-12 rounded-full object-cover" />
                                        ) : (
                                            <div className="w-12 h-12 rounded-full bg-emerald-100 flex items-center justify-center text-emerald-600 font-bold text-lg">
                                                {(user.user_name ?? '?').charAt(0).toUpperCase()}
                                            </div>
                                        )}
                                        <div className="flex-1 min-w-0">
                                            <p className="font-bold text-slate-800 truncate">{user.user_name || 'Unknown'}</p>
                                        </div>
                                    </div>
                                    <div className="flex items-center justify-between">
                                        <div className="flex items-center gap-4">
                                            <div>
                                                <p className="text-xl font-extrabold text-emerald-700">{user.total_applications ?? 0}</p>
                                                <p className="text-[11px] text-slate-400">apps submitted</p>
                                            </div>
                                            {user.plan && (
                                                <span className="text-xs px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-600 border border-emerald-200 capitalize font-semibold">
                                                    {user.plan}
                                                </span>
                                            )}
                                        </div>
                                    </div>
                                    <div className="w-full flex items-center justify-end text-emerald-600 text-sm font-semibold">
                                        View Details
                                        <ArrowRight size={14} className="ml-1" />
                                    </div>
                                </button>
                            ))}
                        </div>
                    </div>
                )}
            </main>
        </div>
    );
}
