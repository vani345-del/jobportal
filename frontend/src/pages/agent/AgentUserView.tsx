import { useEffect, useState, useCallback } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '@clerk/clerk-react';
import { useDispatch } from 'react-redux';
import axios from 'axios';
import DashboardNavbar from '../../components/layout/DashboardNavbar';
import { API_BASE_URL, API_ENDPOINTS } from '../../config/api';
import { setDelegation } from '../../store/slices/delegationSlice';
import type { AppDispatch } from '../../store';
import {
    Loader2,
    ArrowLeft,
    UserCheck,
    Briefcase,
    ExternalLink,
    Clock,
    CheckCircle2,
    XCircle,
    AlertCircle,
    Rocket,
    CalendarDays,
    Target,
    FileText,
    Mail,
    TrendingUp,
} from 'lucide-react';
import { useToast } from '../../context/ToastContext';

interface UserProfile {
    id: number;
    first_name: string;
    last_name: string;
    avatar: string | null;
    current_position: string | null;
    current_company: string | null;
    location: string | null;
    linkedin_url: string | null;
    github_url: string | null;
}

interface Application {
    id: number;
    company: string;
    role_title: string;
    job_url: string | null;
    application_status: string;
    notes: string | null;
    created_at: string;
}

interface AgentUserMetrics {
    user_id: number;
    assignment_id: number;
    counts: {
        applications: number;
        interviews: number;
        offers: number;
        resumes_created_by_agent: number;
        cover_letters_created_by_agent: number;
    };
    daily_target: {
        target: number;
        actual: number;
        remaining: number;
        progress_percent: number;
    };
    velocity: Array<{
        month: string;
        applied: number;
        replied: number;
    }>;
    service: {
        days_remaining: number | null;
        service_momentum: number;
        subscription_end_date: string | null;
    };
    filters: {
        range: 'all' | 'yesterday' | 'last_7_days' | 'custom';
        start_date: string | null;
        end_date: string | null;
        is_filtered: boolean;
    };
}

interface AssignedUser {
    assignment_id: number;
    user_id: number;
    user_name: string;
    user_avatar: string | null;
    scopes: string[];
}

interface AgentUserSessionContext {
    assignmentId: number | null;
    scopes: string[];
    userName: string | null;
    userAvatar: string | null;
}

type AgentUserRouteState = {
    assignmentId?: number;
    scopes?: string[];
    userName?: string;
    userAvatar?: string | null;
};

type ProfileApiResponse = UserProfile | { data?: UserProfile };
type MetricsApiResponse = AgentUserMetrics | { data?: AgentUserMetrics };
type ApplicationsApiResponse =
    | Application[]
    | { items?: Application[]; applications?: Application[] }
    | { data?: Application[] | { items?: Application[]; applications?: Application[] } };
type AgentMyUsersResponse =
    | AssignedUser[]
    | { users?: AssignedUser[] }
    | { data?: AssignedUser[] | { users?: AssignedUser[] } };

const STATUS_COLOR: Record<string, string> = {
    applied: 'bg-blue-100 text-blue-700 border-blue-200',
    viewed: 'bg-amber-100 text-amber-700 border-amber-200',
    interview_scheduled: 'bg-emerald-100 text-emerald-700 border-emerald-200',
    offer: 'bg-green-100 text-green-700 border-green-200',
    rejected: 'bg-red-100 text-red-700 border-red-200',
    withdrawn: 'bg-slate-100 text-slate-500 border-slate-200',
};

function getTodayDateString(): string {
    const now = new Date();
    const year = String(now.getFullYear());
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}

function extractApplications(payload: ApplicationsApiResponse): Application[] {
    const root = typeof payload === 'object' && payload !== null && 'data' in payload
        ? payload.data
        : payload;

    if (Array.isArray(root)) {
        return root;
    }

    if (root && typeof root === 'object') {
        if ('items' in root && Array.isArray(root.items)) {
            return root.items;
        }
        if ('applications' in root && Array.isArray(root.applications)) {
            return root.applications;
        }
    }

    return [];
}

function extractAssignedUsers(payload: AgentMyUsersResponse): AssignedUser[] {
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

export default function AgentUserView() {
    const { userId } = useParams<{ userId: string }>();
    const { getToken } = useAuth();
    const navigate = useNavigate();
    const location = useLocation();
    const dispatch = useDispatch<AppDispatch>();
    const { showToast } = useToast();

    const numericUserId = Number(userId);
    const routeState = (location.state as AgentUserRouteState | null) ?? null;

    const [profile, setProfile] = useState<UserProfile | null>(null);
    const [metrics, setMetrics] = useState<AgentUserMetrics | null>(null);
    const [apps, setApps] = useState<Application[]>([]);
    const [loading, setLoading] = useState(true);
    const [sessionLoading, setSessionLoading] = useState(false);
    const [selectedDate, setSelectedDate] = useState(() => getTodayDateString());
    const [sessionContext, setSessionContext] = useState<AgentUserSessionContext>({
        assignmentId: routeState?.assignmentId ?? null,
        scopes: routeState?.scopes ?? [],
        userName: routeState?.userName ?? null,
        userAvatar: routeState?.userAvatar ?? null,
    });

    const buildDateParams = useCallback(() => {
        const params = new URLSearchParams();
        if (selectedDate) {
            params.set('range', 'custom');
            params.set('startDate', selectedDate);
            params.set('endDate', selectedDate);
        } else {
            params.set('range', 'all');
        }
        return params;
    }, [selectedDate]);

    const fetchAssignmentContext = useCallback(async (): Promise<AgentUserSessionContext | null> => {
        if (!userId || userId === 'undefined' || Number.isNaN(numericUserId)) {
            return null;
        }

        const token = await getToken();
        const res = await axios.get(`${API_BASE_URL}${API_ENDPOINTS.selfMarketing.agentMyUsers}`, {
            headers: { Authorization: `Bearer ${token}` },
            withCredentials: true,
        });

        const users = extractAssignedUsers(res.data as AgentMyUsersResponse);
        const matched = users.find((item) => item.user_id === numericUserId);

        if (!matched) {
            return null;
        }

        return {
            assignmentId: matched.assignment_id,
            scopes: matched.scopes,
            userName: matched.user_name,
            userAvatar: matched.user_avatar,
        };
    }, [getToken, numericUserId, userId]);

    useEffect(() => {
        if (routeState?.assignmentId && Array.isArray(routeState.scopes) && routeState.scopes.length > 0) {
            return;
        }
        if (!userId || userId === 'undefined' || Number.isNaN(numericUserId)) {
            return;
        }

        let mounted = true;
        const load = async () => {
            try {
                const context = await fetchAssignmentContext();
                if (mounted && context) {
                    setSessionContext(context);
                }
            } catch {
                // Non-blocking fallback; Enter Session will re-check if needed.
            }
        };

        load();
        return () => {
            mounted = false;
        };
    }, [fetchAssignmentContext, numericUserId, routeState?.assignmentId, routeState?.scopes, userId]);

    const fetchData = useCallback(async () => {
        if (!userId || userId === 'undefined' || Number.isNaN(numericUserId)) {
            return;
        }

        setLoading(true);

        try {
            const token = await getToken();
            const delegatedHeaders = {
                Authorization: `Bearer ${token}`,
                'X-Acting-As-User-Id': String(numericUserId),
            };

            const dateParams = buildDateParams();
            const appsParams = new URLSearchParams(dateParams);
            appsParams.set('page', '1');
            appsParams.set('limit', '100');

            const [profileRes, metricsRes, appsRes] = await Promise.all([
                axios.get(
                    `${API_BASE_URL}${API_ENDPOINTS.selfMarketing.agentUserProfile.replace(':userId', userId)}`,
                    { headers: delegatedHeaders, withCredentials: true },
                ),
                axios.get(
                    `${API_BASE_URL}${API_ENDPOINTS.selfMarketing.agentUserMetrics.replace(':userId', userId)}?${dateParams.toString()}`,
                    { headers: delegatedHeaders, withCredentials: true },
                ),
                axios.get(
                    `${API_BASE_URL}${API_ENDPOINTS.selfMarketing.agentUserApplications.replace(':userId', userId)}?${appsParams.toString()}`,
                    { headers: delegatedHeaders, withCredentials: true },
                ),
            ]);

            const profilePayload = profileRes.data as ProfileApiResponse;
            const metricsPayload = metricsRes.data as MetricsApiResponse;
            const appsPayload = appsRes.data as ApplicationsApiResponse;

            const profileData = ('data' in profilePayload ? profilePayload.data : profilePayload) ?? null;
            const metricsData = ('data' in metricsPayload ? metricsPayload.data : metricsPayload) ?? null;

            if (!profileData || !metricsData) {
                setProfile(null);
                setMetrics(null);
                setApps([]);
                return;
            }

            setProfile(profileData);
            setMetrics(metricsData);
            setApps(extractApplications(appsPayload));
        } catch (err: unknown) {
            if (axios.isAxiosError(err) && err.response?.status === 403) {
                showToast('Access denied. You may not be assigned to this user.', 'error');
                navigate('/agent/dashboard');
                return;
            }

            showToast('Failed to load user details. Please try again.', 'error');
            setProfile(null);
            setMetrics(null);
            setApps([]);
        } finally {
            setLoading(false);
        }
    }, [buildDateParams, getToken, navigate, numericUserId, showToast, userId]);

    useEffect(() => {
        fetchData();
    }, [fetchData]);

    const enterSession = async () => {
        if (Number.isNaN(numericUserId)) {
            return;
        }

        setSessionLoading(true);

        try {
            let context = sessionContext;

            if (!context.assignmentId || context.scopes.length === 0) {
                const resolved = await fetchAssignmentContext();
                if (!resolved) {
                    showToast('Unable to resolve assignment scopes for this user.', 'error');
                    return;
                }
                context = resolved;
                setSessionContext(resolved);
            }

            const resolvedName = profile
                ? `${profile.first_name} ${profile.last_name}`.trim()
                : context.userName || routeState?.userName || 'Assigned User';

            dispatch(setDelegation({
                userId: numericUserId,
                userName: resolvedName,
                userAvatar: profile?.avatar ?? context.userAvatar ?? routeState?.userAvatar ?? null,
                scopes: context.scopes,
                assignmentId: context.assignmentId,
            }));

            navigate('/jobs');
        } catch {
            showToast('Unable to start delegation session right now.', 'error');
        } finally {
            setSessionLoading(false);
        }
    };

    const activeFilterLabel = selectedDate || 'All time';

    return (
        <div className="min-h-screen bg-[#F3F1E4]">
            <DashboardNavbar />

            <main className="max-w-[1200px] mx-auto px-4 py-8 space-y-6">
                <button
                    onClick={() => navigate('/agent/dashboard')}
                    className="flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-700 font-medium"
                >
                    <ArrowLeft size={15} />
                    Back to Dashboard
                </button>

                {loading ? (
                    <div className="flex justify-center py-20">
                        <Loader2 size={36} className="animate-spin text-emerald-500" />
                    </div>
                ) : !profile || !metrics ? (
                    <div className="bg-white rounded-2xl border border-red-200 p-8 text-center text-red-500">
                        <AlertCircle size={32} className="mx-auto mb-3" />
                        Could not load user details.
                    </div>
                ) : (
                    <>
                        <div className="bg-white rounded-2xl border border-emerald-200 p-6">
                            <div className="flex flex-col lg:flex-row items-start lg:items-center gap-6 justify-between">
                                <div className="flex items-start gap-4">
                                    {profile.avatar ? (
                                        <img src={profile.avatar} alt="" className="w-16 h-16 rounded-full object-cover border-4 border-emerald-200" />
                                    ) : (
                                        <div className="w-16 h-16 rounded-full bg-emerald-100 flex items-center justify-center text-emerald-600 font-bold text-2xl">
                                            {profile.first_name.charAt(0)}
                                        </div>
                                    )}

                                    <div>
                                        <div className="flex items-center gap-2 mb-0.5">
                                            <h2 className="text-xl font-extrabold text-slate-800">
                                                {profile.first_name} {profile.last_name}
                                            </h2>
                                            <span className="text-xs bg-emerald-100 text-emerald-700 px-2 py-0.5 rounded-full font-semibold border border-emerald-200 flex items-center gap-1">
                                                <UserCheck size={10} /> Assigned User
                                            </span>
                                        </div>

                                        {profile.current_position && (
                                            <p className="text-sm text-slate-500">
                                                {profile.current_position}
                                                {profile.current_company && ` · ${profile.current_company}`}
                                            </p>
                                        )}

                                        <div className="flex flex-wrap gap-3 mt-2">
                                            {profile.linkedin_url && (
                                                <a
                                                    href={profile.linkedin_url}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    className="text-xs text-blue-500 hover:underline flex items-center gap-1"
                                                >
                                                    LinkedIn <ExternalLink size={11} />
                                                </a>
                                            )}
                                            {profile.github_url && (
                                                <a
                                                    href={profile.github_url}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    className="text-xs text-slate-600 hover:underline flex items-center gap-1"
                                                >
                                                    GitHub <ExternalLink size={11} />
                                                </a>
                                            )}
                                            {profile.location && (
                                                <span className="text-xs text-slate-400">{profile.location}</span>
                                            )}
                                        </div>
                                    </div>
                                </div>

                                <div className="w-full lg:w-auto flex flex-col sm:flex-row lg:flex-col gap-3 lg:items-end">
                                    <div className="flex items-center gap-2">
                                        <label className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Date</label>
                                        <div className="relative">
                                            <CalendarDays size={15} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                                            <input
                                                type="date"
                                                value={selectedDate}
                                                onChange={(e) => setSelectedDate(e.target.value)}
                                                className="pl-8 pr-2 py-2 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-emerald-200 focus:outline-none"
                                            />
                                        </div>
                                        <button
                                            onClick={() => setSelectedDate(getTodayDateString())}
                                            className="px-2.5 py-2 rounded-lg text-xs font-semibold border border-emerald-200 text-emerald-700 bg-emerald-50 hover:bg-emerald-100"
                                        >
                                            Today
                                        </button>
                                        <button
                                            onClick={() => setSelectedDate('')}
                                            className="px-2.5 py-2 rounded-lg text-xs font-semibold border border-slate-200 text-slate-600 bg-white hover:bg-slate-50"
                                        >
                                            Clear
                                        </button>
                                    </div>

                                    <p className="text-xs text-slate-400">Showing: {activeFilterLabel}</p>

                                    <button
                                        onClick={enterSession}
                                        disabled={sessionLoading}
                                        className="flex-shrink-0 inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-sm font-semibold transition-colors"
                                    >
                                        {sessionLoading ? <Loader2 size={15} className="animate-spin" /> : <Rocket size={15} />}
                                        Enter Session
                                    </button>
                                </div>
                            </div>
                        </div>

                        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
                            <div className="bg-white border border-slate-100 rounded-2xl p-5">
                                <div className="w-9 h-9 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center mb-3">
                                    <Target size={18} />
                                </div>
                                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Daily Target</p>
                                <p className="text-2xl font-extrabold text-slate-800 mt-1">
                                    {metrics.daily_target.actual}
                                    <span className="text-sm text-slate-400 font-semibold"> / {metrics.daily_target.target}</span>
                                </p>
                                <p className="text-xs text-slate-400 mt-1">{metrics.daily_target.remaining} remaining</p>
                                <div className="h-2 w-full rounded-full bg-slate-100 mt-3 overflow-hidden">
                                    <div
                                        className="h-full bg-emerald-500"
                                        style={{ width: `${metrics.daily_target.progress_percent}%` }}
                                    />
                                </div>
                            </div>

                            <div className="bg-white border border-slate-100 rounded-2xl p-5">
                                <div className="w-9 h-9 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center mb-3">
                                    <Briefcase size={18} />
                                </div>
                                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Applications</p>
                                <p className="text-2xl font-extrabold text-slate-800 mt-1">{metrics.counts.applications}</p>
                                <p className="text-xs text-slate-400 mt-1">Filtered period total</p>
                            </div>

                            <div className="bg-white border border-slate-100 rounded-2xl p-5">
                                <div className="w-9 h-9 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center mb-3">
                                    <FileText size={18} />
                                </div>
                                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Resumes</p>
                                <p className="text-2xl font-extrabold text-slate-800 mt-1">{metrics.counts.resumes_created_by_agent}</p>
                                <p className="text-xs text-slate-400 mt-1">Created by agent</p>
                            </div>

                            <div className="bg-white border border-slate-100 rounded-2xl p-5">
                                <div className="w-9 h-9 rounded-lg bg-violet-50 text-violet-600 flex items-center justify-center mb-3">
                                    <Mail size={18} />
                                </div>
                                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Cover Letters</p>
                                <p className="text-2xl font-extrabold text-slate-800 mt-1">{metrics.counts.cover_letters_created_by_agent}</p>
                                <p className="text-xs text-slate-400 mt-1">Created by agent</p>
                            </div>
                        </div>

                        <div className="grid lg:grid-cols-3 gap-4">
                            <div className="bg-white border border-slate-100 rounded-2xl p-5 lg:col-span-2">
                                <h3 className="font-bold text-slate-800 flex items-center gap-2 mb-4">
                                    <TrendingUp size={16} className="text-emerald-500" />
                                    Response Signals
                                </h3>
                                <div className="grid sm:grid-cols-2 gap-3">
                                    <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4">
                                        <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700">Interviews</p>
                                        <p className="text-2xl font-extrabold text-emerald-800 mt-1">{metrics.counts.interviews}</p>
                                    </div>
                                    <div className="rounded-xl border border-purple-200 bg-purple-50 p-4">
                                        <p className="text-xs font-semibold uppercase tracking-wide text-purple-700">Offers</p>
                                        <p className="text-2xl font-extrabold text-purple-800 mt-1">{metrics.counts.offers}</p>
                                    </div>
                                </div>
                            </div>

                            <div className="bg-white border border-slate-100 rounded-2xl p-5">
                                <h3 className="font-bold text-slate-800 flex items-center gap-2 mb-4">
                                    <Clock size={16} className="text-amber-500" />
                                    Service Countdown
                                </h3>
                                <p className="text-3xl font-extrabold text-slate-800">
                                    {metrics.service.days_remaining ?? 0}
                                    <span className="text-sm text-slate-400 font-semibold"> days left</span>
                                </p>
                                <p className="text-xs text-slate-400 mt-1">Current self-marketing package window</p>
                                <div className="h-2 w-full rounded-full bg-slate-100 mt-3 overflow-hidden">
                                    <div
                                        className="h-full bg-amber-500"
                                        style={{ width: `${metrics.service.service_momentum}%` }}
                                    />
                                </div>
                            </div>
                        </div>

                        <div className="bg-white rounded-2xl border border-slate-100 overflow-hidden">
                            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
                                <h3 className="font-bold text-slate-800 flex items-center gap-2">
                                    <Rocket size={16} className="text-emerald-500" />
                                    Applications ({apps.length})
                                </h3>
                                <span className="text-xs font-semibold text-slate-400">Date: {activeFilterLabel}</span>
                            </div>

                            {apps.length === 0 ? (
                                <div className="text-center py-12 text-slate-400">
                                    <Briefcase size={32} className="mx-auto mb-3 opacity-40" />
                                    No applications found for this filter.
                                </div>
                            ) : (
                                <div className="overflow-x-auto">
                                    <table className="w-full text-sm">
                                        <thead className="bg-slate-50 border-b border-slate-100">
                                            <tr>
                                                <th className="text-left px-5 py-3 font-semibold text-slate-500">Company</th>
                                                <th className="text-left px-5 py-3 font-semibold text-slate-500">Role</th>
                                                <th className="text-left px-5 py-3 font-semibold text-slate-500">Status</th>
                                                <th className="text-left px-5 py-3 font-semibold text-slate-500">Date</th>
                                                <th className="px-5 py-3" />
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-50">
                                            {apps.map((app) => (
                                                <tr key={app.id} className="hover:bg-slate-50 group">
                                                    <td className="px-5 py-4 font-semibold text-slate-800">{app.company}</td>
                                                    <td className="px-5 py-4 text-slate-600">{app.role_title}</td>
                                                    <td className="px-5 py-4">
                                                        <span
                                                            className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${STATUS_COLOR[app.application_status] ?? 'bg-slate-100 text-slate-500 border-slate-200'}`}
                                                        >
                                                            {app.application_status === 'interview_scheduled' ? (
                                                                <CheckCircle2 size={10} />
                                                            ) : app.application_status === 'rejected' ? (
                                                                <XCircle size={10} />
                                                            ) : (
                                                                <Clock size={10} />
                                                            )}
                                                            {app.application_status.replace('_', ' ')}
                                                        </span>
                                                    </td>
                                                    <td className="px-5 py-4 text-xs text-slate-400">
                                                        {new Date(app.created_at).toLocaleDateString('en-US', {
                                                            month: 'short',
                                                            day: 'numeric',
                                                            year: 'numeric',
                                                        })}
                                                    </td>
                                                    <td className="px-5 py-4">
                                                        {app.job_url && (
                                                            <a
                                                                href={app.job_url}
                                                                target="_blank"
                                                                rel="noopener noreferrer"
                                                                className="text-emerald-500 hover:text-emerald-700 opacity-0 group-hover:opacity-100 transition-opacity"
                                                            >
                                                                <ExternalLink size={14} />
                                                            </a>
                                                        )}
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            )}
                        </div>
                    </>
                )}
            </main>
        </div>
    );
}
