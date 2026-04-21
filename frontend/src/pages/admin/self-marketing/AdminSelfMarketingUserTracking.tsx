import { useCallback, useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '@clerk/clerk-react';
import axios from 'axios';
import DashboardNavbar from '../../../components/layout/DashboardNavbar';
import { API_BASE_URL, API_ENDPOINTS } from '../../../config/api';
import {
    AlertCircle,
    ArrowLeft,
    Briefcase,
    CalendarDays,
    CheckCircle2,
    Clock,
    ExternalLink,
    FileText,
    Loader2,
    Mail,
    Target,
    TrendingUp,
    UserCheck,
    XCircle,
} from 'lucide-react';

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

type ProfileApiResponse = UserProfile | { data?: UserProfile };
type MetricsApiResponse = AgentUserMetrics | { data?: AgentUserMetrics };
type ApplicationsApiResponse =
    | Application[]
    | { items?: Application[]; applications?: Application[] }
    | { data?: Application[] | { items?: Application[]; applications?: Application[] } };

type AdminTrackingRouteState = {
    userName?: string;
    userAvatar?: string | null;
};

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

export default function AdminSelfMarketingUserTracking() {
    const { agentId, userId } = useParams<{ agentId: string; userId: string }>();
    const { getToken } = useAuth();
    const navigate = useNavigate();
    const location = useLocation();

    const routeState = (location.state as AdminTrackingRouteState | null) ?? null;

    const numericAgentId = Number(agentId);
    const numericUserId = Number(userId);

    const [profile, setProfile] = useState<UserProfile | null>(null);
    const [metrics, setMetrics] = useState<AgentUserMetrics | null>(null);
    const [apps, setApps] = useState<Application[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [selectedDate, setSelectedDate] = useState(() => getTodayDateString());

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

    const buildEndpoint = useCallback((template: string) => {
        return template
            .replace(':agentId', String(numericAgentId))
            .replace(':userId', String(numericUserId));
    }, [numericAgentId, numericUserId]);

    const fetchData = useCallback(async () => {
        if (!Number.isFinite(numericAgentId) || numericAgentId <= 0 || !Number.isFinite(numericUserId) || numericUserId <= 0) {
            setError('Invalid route parameters.');
            setLoading(false);
            return;
        }

        setLoading(true);
        setError(null);

        try {
            const token = await getToken();
            const dateParams = buildDateParams();
            const appsParams = new URLSearchParams(dateParams);
            appsParams.set('page', '1');
            appsParams.set('limit', '100');

            const [profileRes, metricsRes, appsRes] = await Promise.all([
                axios.get(`${API_BASE_URL}${buildEndpoint(API_ENDPOINTS.selfMarketing.adminAgentUserProfile)}`, {
                    headers: { Authorization: `Bearer ${token}` },
                    withCredentials: true,
                }),
                axios.get(`${API_BASE_URL}${buildEndpoint(API_ENDPOINTS.selfMarketing.adminAgentUserMetrics)}?${dateParams.toString()}`, {
                    headers: { Authorization: `Bearer ${token}` },
                    withCredentials: true,
                }),
                axios.get(`${API_BASE_URL}${buildEndpoint(API_ENDPOINTS.selfMarketing.adminAgentUserApplications)}?${appsParams.toString()}`, {
                    headers: { Authorization: `Bearer ${token}` },
                    withCredentials: true,
                }),
            ]);

            const profilePayload = profileRes.data as ProfileApiResponse;
            const metricsPayload = metricsRes.data as MetricsApiResponse;
            const appsPayload = appsRes.data as ApplicationsApiResponse;

            const nextProfile = ('data' in profilePayload ? profilePayload.data : profilePayload) ?? null;
            const nextMetrics = ('data' in metricsPayload ? metricsPayload.data : metricsPayload) ?? null;

            if (!nextProfile || !nextMetrics) {
                setError('Unable to load tracking details for this user.');
                setProfile(null);
                setMetrics(null);
                setApps([]);
                return;
            }

            setProfile(nextProfile);
            setMetrics(nextMetrics);
            setApps(extractApplications(appsPayload));
        } catch (err: any) {
            const msg = err?.response?.data?.message;
            setError(Array.isArray(msg) ? msg.join('. ') : msg || 'Failed to load tracking details.');
            setProfile(null);
            setMetrics(null);
            setApps([]);
        } finally {
            setLoading(false);
        }
    }, [buildDateParams, buildEndpoint, getToken, numericAgentId, numericUserId]);

    useEffect(() => {
        fetchData();
    }, [fetchData]);

    const displayName = profile
        ? `${profile.first_name} ${profile.last_name}`.trim()
        : routeState.userName || 'Assigned User';

    const activeFilterLabel = selectedDate || 'All time';

    const maxVelocity = useMemo(() => {
        if (!metrics?.velocity?.length) return 1;
        return Math.max(...metrics.velocity.map((item) => item.applied), 1);
    }, [metrics?.velocity]);

    return (
        <div className="min-h-screen bg-[#F3F1E4]">
            <DashboardNavbar />

            <main className="max-w-[1200px] mx-auto px-4 py-8 space-y-6">
                <button
                    onClick={() => navigate(`/admin/self-marketing/agents/${numericAgentId}`)}
                    className="flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-700 font-medium"
                >
                    <ArrowLeft size={15} />
                    Back to Agent Details
                </button>

                {loading ? (
                    <div className="flex justify-center py-20">
                        <Loader2 size={36} className="animate-spin text-emerald-500" />
                    </div>
                ) : error || !profile || !metrics ? (
                    <div className="bg-white rounded-2xl border border-red-200 p-8 text-center text-red-500">
                        <AlertCircle size={32} className="mx-auto mb-3" />
                        {error || 'Could not load user tracking details.'}
                    </div>
                ) : (
                    <>
                        <div className="bg-white rounded-2xl border border-emerald-200 p-6">
                            <div className="flex flex-col lg:flex-row items-start lg:items-center gap-6 justify-between">
                                <div className="flex items-start gap-4">
                                    {profile.avatar || routeState.userAvatar ? (
                                        <img
                                            src={profile.avatar || routeState.userAvatar || ''}
                                            alt={displayName}
                                            className="w-16 h-16 rounded-full object-cover border-4 border-emerald-200"
                                        />
                                    ) : (
                                        <div className="w-16 h-16 rounded-full bg-emerald-100 flex items-center justify-center text-emerald-600 font-bold text-2xl">
                                            {displayName.charAt(0)}
                                        </div>
                                    )}

                                    <div>
                                        <div className="flex items-center gap-2 mb-0.5">
                                            <h2 className="text-xl font-extrabold text-slate-800">{displayName}</h2>
                                            <span className="text-xs bg-emerald-100 text-emerald-700 px-2 py-0.5 rounded-full font-semibold border border-emerald-200 flex items-center gap-1">
                                                <UserCheck size={10} /> Tracked by Agent
                                            </span>
                                        </div>

                                        {profile.current_position && (
                                            <p className="text-sm text-slate-500">
                                                {profile.current_position}
                                                {profile.current_company && ` · ${profile.current_company}`}
                                            </p>
                                        )}

                                        {profile.location && (
                                            <p className="text-xs text-slate-400 mt-1">{profile.location}</p>
                                        )}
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
                                    <Briefcase size={16} className="text-emerald-500" />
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

                        <div className="bg-white rounded-2xl border border-slate-100 p-6">
                            <h3 className="font-bold text-slate-800 mb-4">Application Velocity</h3>
                            {!metrics.velocity?.length ? (
                                <p className="text-slate-400 text-sm text-center py-6">No velocity data available for this filter.</p>
                            ) : (
                                <div className="flex items-end gap-3 h-28">
                                    {metrics.velocity.map((item, idx) => {
                                        const pct = (item.applied / maxVelocity) * 100;
                                        return (
                                            <div key={`${item.month}-${idx}`} className="flex-1 flex flex-col items-center gap-1.5">
                                                <span className="text-[9px] font-semibold text-slate-500">{item.applied || ''}</span>
                                                <div className="w-full flex items-end" style={{ height: '80px' }}>
                                                    <div
                                                        className="w-full rounded-t-md bg-emerald-500 min-h-[4px]"
                                                        style={{ height: `${Math.max(pct, 4)}%` }}
                                                        title={`${item.applied} applied in ${item.month}`}
                                                    />
                                                </div>
                                                <span className="text-[9px] text-slate-400 font-medium">{item.month}</span>
                                            </div>
                                        );
                                    })}
                                </div>
                            )}
                        </div>
                    </>
                )}
            </main>
        </div>
    );
}
