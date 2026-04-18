import { useEffect, useState, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAuth } from '@clerk/clerk-react';
import { useDispatch } from 'react-redux';
import axios from 'axios';
import DashboardNavbar from '../../components/layout/DashboardNavbar';
import { API_BASE_URL, API_ENDPOINTS } from '../../config/api';
import { setDelegation } from '../../store/slices/delegationSlice';
import type { AppDispatch } from '../../store';
import {
    Loader2, ArrowLeft, UserCheck, Briefcase,
    ExternalLink, Clock, CheckCircle2, XCircle, AlertCircle, Rocket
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

const STATUS_COLOR: Record<string, string> = {
    applied: 'bg-blue-100 text-blue-700 border-blue-200',
    viewed: 'bg-amber-100 text-amber-700 border-amber-200',
    interview_scheduled: 'bg-emerald-100 text-emerald-700 border-emerald-200',
    offer: 'bg-green-100 text-green-700 border-green-200',
    rejected: 'bg-red-100 text-red-700 border-red-200',
    withdrawn: 'bg-slate-100 text-slate-500 border-slate-200',
};

export default function AgentUserView() {
    const { userId } = useParams<{ userId: string }>();
    const { getToken } = useAuth();
    const navigate = useNavigate();
    const dispatch = useDispatch<AppDispatch>();
    const { showToast } = useToast();

    const [profile, setProfile] = useState<UserProfile | null>(null);
    const [apps, setApps] = useState<Application[]>([]);
    const [loading, setLoading] = useState(true);

    const numericUserId = Number(userId);

    const fetchData = useCallback(async () => {
        if (!userId || userId === 'undefined' || isNaN(Number(userId))) return;
        setLoading(true);
        try {
            const token = await getToken();
            const headers = { Authorization: `Bearer ${token}` };

            const [profileRes, appsRes] = await Promise.all([
                axios.get(
                    `${API_BASE_URL}${API_ENDPOINTS.selfMarketing.agentUserProfile.replace(':userId', userId)}`,
                    { headers, withCredentials: true },
                ),
                axios.get(
                    `${API_BASE_URL}${API_ENDPOINTS.selfMarketing.agentUserApplications.replace(':userId', userId)}`,
                    { headers, withCredentials: true },
                ),
            ]);

            const profileData = (profileRes.data as any)?.data ?? profileRes.data;
            const appsData = (appsRes.data as any)?.data ?? appsRes.data;

            setProfile(profileData);
            setApps(Array.isArray(appsData) ? appsData : appsData?.applications ?? []);

            // Update delegation context with user name
            dispatch(setDelegation({
                userId: numericUserId,
                userName: `${profileData.first_name} ${profileData.last_name}`,
                userAvatar: profileData.avatar,
                scopes: [],
                assignmentId: null,
            }));
        } catch (err: any) {
            if (err?.response?.status === 403) {
                showToast('Access denied. You may not be assigned to this user.', 'error');
                navigate('/agent/dashboard');
            }
        } finally {
            setLoading(false);
        }
    }, [userId]);

    useEffect(() => { fetchData(); }, [fetchData]);

    const enterSession = () => {
        dispatch(setDelegation({
            userId: numericUserId,
            userName: profile ? `${profile.first_name} ${profile.last_name}` : undefined,
            userAvatar: profile?.avatar ?? undefined,
            scopes: [],
            assignmentId: null,
        }));
        navigate('/jobs');
    };

    return (
        <div className="min-h-screen bg-[#F3F1E4]">
            <DashboardNavbar />

            <main className="max-w-[1100px] mx-auto px-4 py-8 space-y-6">
                {/* Back */}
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
                ) : !profile ? (
                    <div className="bg-white rounded-2xl border border-red-200 p-8 text-center text-red-500">
                        <AlertCircle size={32} className="mx-auto mb-3" />
                        Could not load user profile.
                    </div>
                ) : (
                    <>
                        {/* Profile card */}
                        <div className="bg-white rounded-2xl border border-emerald-200 p-6 flex flex-col sm:flex-row items-start sm:items-center gap-5">
                            {profile.avatar ? (
                                <img src={profile.avatar} alt="" className="w-16 h-16 rounded-full object-cover border-4 border-emerald-200" />
                            ) : (
                                <div className="w-16 h-16 rounded-full bg-emerald-100 flex items-center justify-center text-emerald-600 font-bold text-2xl">
                                    {profile.first_name.charAt(0)}
                                </div>
                            )}
                            <div className="flex-1">
                                <div className="flex items-center gap-2 mb-0.5">
                                    <h2 className="text-xl font-extrabold text-slate-800">
                                        {profile.first_name} {profile.last_name}
                                    </h2>
                                    <span className="text-xs bg-emerald-100 text-emerald-700 px-2 py-0.5 rounded-full font-semibold border border-emerald-200 flex items-center gap-1">
                                        <UserCheck size={10} /> Delegated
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
                                        <a href={profile.linkedin_url} target="_blank" rel="noopener noreferrer"
                                            className="text-xs text-blue-500 hover:underline flex items-center gap-1">
                                            LinkedIn <ExternalLink size={11} />
                                        </a>
                                    )}
                                    {profile.github_url && (
                                        <a href={profile.github_url} target="_blank" rel="noopener noreferrer"
                                            className="text-xs text-slate-600 hover:underline flex items-center gap-1">
                                            GitHub <ExternalLink size={11} />
                                        </a>
                                    )}
                                    {profile.location && (
                                        <span className="text-xs text-slate-400">{profile.location}</span>
                                    )}
                                </div>
                            </div>
                            <div className="flex flex-col items-end gap-2 flex-shrink-0">
                                <div className="text-center border-l pl-6 border-slate-100">
                                    <p className="text-3xl font-extrabold text-emerald-700">{apps.length}</p>
                                    <p className="text-xs text-slate-400">applications</p>
                                </div>
                            </div>
                        </div>

                        {/* Enter session CTA */}
                        <div className="bg-white rounded-2xl border border-emerald-200 p-6 flex flex-col sm:flex-row items-center justify-between gap-4">
                            <div>
                                <p className="font-bold text-slate-800 text-base">Ready to apply on their behalf?</p>
                                <p className="text-sm text-slate-500 mt-0.5">Browse the jobs board and apply directly as this user.</p>
                            </div>
                            <button
                                onClick={enterSession}
                                className="flex-shrink-0 flex items-center gap-2 px-6 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold transition-colors"
                            >
                                <Rocket size={15} />
                                Browse &amp; Apply Jobs
                            </button>
                        </div>

                        {/* Applications table */}
                        <div className="bg-white rounded-2xl border border-slate-100 overflow-hidden">
                            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
                                <h3 className="font-bold text-slate-800 flex items-center gap-2">
                                    <Rocket size={16} className="text-emerald-500" />
                                    Applications ({apps.length})
                                </h3>
                            </div>

                            {apps.length === 0 ? (
                                <div className="text-center py-12 text-slate-400">
                                    <Briefcase size={32} className="mx-auto mb-3 opacity-40" />
                                    No applications logged yet.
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
                                                <th className="px-5 py-3"></th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-50">
                                            {apps.map((app) => (
                                                <tr key={app.id} className="hover:bg-slate-50 group">
                                                    <td className="px-5 py-4 font-semibold text-slate-800">{app.company}</td>
                                                    <td className="px-5 py-4 text-slate-600">{app.role_title}</td>
                                                    <td className="px-5 py-4">
                                                        <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${STATUS_COLOR[app.application_status] ?? 'bg-slate-100 text-slate-500 border-slate-200'}`}>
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
                                                        {new Date(app.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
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
