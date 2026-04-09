import { useAuth } from '@clerk/clerk-react';
import axios from 'axios';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
    ArrowRight,
    CalendarDays,
    Clock3,
    Gift,
    Loader2,
    Video,
    Wallet2,
} from 'lucide-react';
import DashboardNavbar from '../../../components/layout/DashboardNavbar';
import { API_ENDPOINTS, getApiUrl } from '../../../config/api';
import { formatUtcToLocal } from '../../../lib/dateTime';

interface ConsultantSession {
    id: number;
    scheduled_at: string;
    duration_min: number;
    status: number;
    service_name: string;
    meeting_link: string;
    student_name: string;
    student_avatar: string;
    consultant_payout_amount: number;
}

const getInitials = (name: string) => {
    const initials = name
        .trim()
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((part) => part[0]?.toUpperCase() || '')
        .join('');

    return initials || 'ST';
};

const STATUS = {
    PENDING: 1,
    ACCEPTED: 2,
    REJECTED: 3,
    CANCELLED: 4,
    RESCHEDULED: 5,
    COMPLETED: 6,
    REFUND_REQUESTED: 7,
    RESCHEDULE_REQUESTED: 8,
} as const;

const PAGE_SIZE = 5;

const statusPill = (status: number) => {
    if (status === STATUS.COMPLETED) {
        return 'bg-emerald-50 text-emerald-700 border border-emerald-100';
    }
    if (status === STATUS.ACCEPTED || status === STATUS.RESCHEDULED) {
        return 'bg-sky-50 text-sky-700 border border-sky-100';
    }
    if (status === STATUS.CANCELLED || status === STATUS.REJECTED) {
        return 'bg-rose-50 text-rose-700 border border-rose-100';
    }
    if (status === STATUS.REFUND_REQUESTED) {
        return 'bg-amber-50 text-amber-700 border border-amber-100';
    }
    return 'bg-slate-100 text-slate-600 border border-slate-200';
};

const statusLabel = (status: number) => {
    if (status === STATUS.PENDING) return 'Pending';
    if (status === STATUS.ACCEPTED) return 'Scheduled';
    if (status === STATUS.REJECTED) return 'Rejected';
    if (status === STATUS.CANCELLED) return 'Cancelled';
    if (status === STATUS.RESCHEDULED) return 'Rescheduled';
    if (status === STATUS.COMPLETED) return 'Completed';
    if (status === STATUS.REFUND_REQUESTED) return 'Refund Requested';
    if (status === STATUS.RESCHEDULE_REQUESTED) return 'Reschedule Requested';
    return 'Unknown';
};

const money = (value: number) => `$ ${Number(value || 0).toFixed(2)}`;

export default function ConsultantDashboard() {
    const { getToken } = useAuth();
    const navigate = useNavigate();

    const [loading, setLoading] = useState(true);
    const [sessions, setSessions] = useState<ConsultantSession[]>([]);
    const [brokenAvatarIds, setBrokenAvatarIds] = useState<Set<number>>(new Set());
    const [feedbackBookingIds, setFeedbackBookingIds] = useState<Set<number>>(new Set());
    const [referralBonus, setReferralBonus] = useState(0);
    const [page, setPage] = useState(1);

    const fetchDashboard = useCallback(async () => {
        setLoading(true);
        try {
            const token = await getToken();
            if (!token) {
                setLoading(false);
                return;
            }

            const authHeader = { Authorization: `Bearer ${token}` };
            const [sessionsRes, meRes, feedbackRes] = await Promise.all([
                axios.get(getApiUrl(API_ENDPOINTS.consultations.consultantSessions), {
                    headers: authHeader,
                }),
                axios.get(getApiUrl(API_ENDPOINTS.users.me), {
                    headers: authHeader,
                }),
                axios
                    .get(getApiUrl('/api/consultations/consultant/feedback'), {
                        headers: authHeader,
                    })
                    .catch(() => ({ data: [] })),
            ]);

            const normalized: ConsultantSession[] = Array.isArray(sessionsRes.data)
                ? sessionsRes.data.map((row: any) => {
                    const firstName =
                        row.user?.first_name || row.student?.first_name || row.student_first_name || '';
                    const lastName =
                        row.user?.last_name || row.student?.last_name || row.student_last_name || '';

                    return {
                        id: Number(row.id),
                        scheduled_at: row.scheduled_at,
                        duration_min: Number(row.duration_min || 50),
                        status: Number(row.status || STATUS.PENDING),
                        service_name: row.service?.service || row.service?.title || 'Consultation',
                        meeting_link: row.meeting_link || '',
                        student_name: `${firstName} ${lastName}`.trim() || 'Student',
                        student_avatar:
                            row.user?.avatar || row.student?.avatar || row.user_avatar || row.student_avatar || '',
                        consultant_payout_amount: Number(row.consultant_payout_amount ?? row.paid_amount ?? 0),
                    };
                })
                : [];

            setSessions(normalized);
            setBrokenAvatarIds(new Set());

            const referralValue = Number(
                meRes.data?.commission_balance ?? meRes.data?.commissionBalance ?? 0,
            );
            setReferralBonus(Number.isFinite(referralValue) ? referralValue : 0);

            const feedbackBookingIdSet = new Set<number>();
            if (Array.isArray(feedbackRes.data)) {
                feedbackRes.data.forEach((item: any) => {
                    const bookingId = Number(item?.consultation?.id);
                    if (Number.isFinite(bookingId) && bookingId > 0) {
                        feedbackBookingIdSet.add(bookingId);
                    }
                });
            }
            setFeedbackBookingIds(feedbackBookingIdSet);
        } catch (error) {
            console.error('[ConsultantDashboard] failed to load data', error);
        } finally {
            setLoading(false);
        }
    }, [getToken]);

    useEffect(() => {
        fetchDashboard();
    }, [fetchDashboard]);

    const upcomingSessions = useMemo(() => {
        const now = Date.now();
        return sessions
            .filter((session) => {
                const endAt =
                    new Date(session.scheduled_at).getTime() +
                    Number(session.duration_min || 0) * 60 * 1000;
                const activeStatuses: number[] = [
                    STATUS.PENDING,
                    STATUS.ACCEPTED,
                    STATUS.RESCHEDULED,
                    STATUS.RESCHEDULE_REQUESTED,
                ];
                return activeStatuses.includes(session.status) && endAt > now;
            })
            .sort(
                (a, b) =>
                    new Date(a.scheduled_at).getTime() - new Date(b.scheduled_at).getTime(),
            )
            .slice(0, 6);
    }, [sessions]);

    const previousConsultationsAll = useMemo(() => {
        return sessions
            .filter((session) => {
                const historicalStatuses: number[] = [
                    STATUS.COMPLETED,
                    STATUS.CANCELLED,
                    STATUS.REJECTED,
                    STATUS.REFUND_REQUESTED,
                ];
                return historicalStatuses.includes(session.status);
            })
            .sort(
                (a, b) =>
                    new Date(b.scheduled_at).getTime() - new Date(a.scheduled_at).getTime(),
            );
    }, [sessions]);

    const totalPages = Math.max(1, Math.ceil(previousConsultationsAll.length / PAGE_SIZE));
    const previousConsultations = previousConsultationsAll.slice(
        (page - 1) * PAGE_SIZE,
        page * PAGE_SIZE,
    );

    useEffect(() => {
        if (page > totalPages) {
            setPage(totalPages);
        }
    }, [page, totalPages]);

    const totalEarnings = useMemo(() => {
        return sessions
            .filter((session) => session.status === STATUS.COMPLETED)
            .reduce((sum, session) => sum + Number(session.consultant_payout_amount || 0), 0);
    }, [sessions]);

    const totalHours = useMemo(() => {
        return sessions
            .filter((session) => session.status === STATUS.COMPLETED)
            .reduce((sum, session) => sum + Number(session.duration_min || 0) / 60, 0);
    }, [sessions]);

    return (
        <div className="min-h-screen bg-[#F5F6EF]">
            <DashboardNavbar />

            <main className="max-w-345 mx-auto px-4 sm:px-6 lg:px-8 py-8">
                <div className="mb-6">
                    <h1 className="text-3xl font-bold text-slate-900">Consultant Dashboard</h1>
                    <p className="text-sm text-slate-500 mt-1">
                        Track your earnings, sessions, and student feedback in one place.
                    </p>
                </div>

                {loading ? (
                    <div className="bg-white rounded-3xl border border-slate-100 h-80 flex items-center justify-center">
                        <Loader2 className="w-8 h-8 text-[#008459] animate-spin" />
                    </div>
                ) : (
                    <>
                        <section className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
                            <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-5">
                                <div className="flex items-center justify-between mb-3">
                                    <p className="text-[13px] font-semibold text-slate-500">Total Earnings</p>
                                    <div className="w-9 h-9 rounded-xl bg-emerald-50 flex items-center justify-center">
                                        <Wallet2 className="w-5 h-5 text-emerald-600" />
                                    </div>
                                </div>
                                <p className="text-[30px] leading-none font-bold text-slate-900">{money(totalEarnings)}</p>
                            </div>

                            <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-5">
                                <div className="flex items-center justify-between mb-3">
                                    <p className="text-[13px] font-semibold text-slate-500">Total Hours</p>
                                    <div className="w-9 h-9 rounded-xl bg-cyan-50 flex items-center justify-center">
                                        <Clock3 className="w-5 h-5 text-cyan-700" />
                                    </div>
                                </div>
                                <p className="text-[30px] leading-none font-bold text-slate-900">{totalHours.toFixed(1)}</p>
                            </div>

                            <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-5">
                                <div className="flex items-center justify-between mb-3">
                                    <p className="text-[13px] font-semibold text-slate-500">Referral Bonus</p>
                                    <div className="w-9 h-9 rounded-xl bg-amber-50 flex items-center justify-center">
                                        <Gift className="w-5 h-5 text-amber-600" />
                                    </div>
                                </div>
                                <p className="text-[30px] leading-none font-bold text-slate-900">{money(referralBonus)}</p>
                            </div>
                        </section>

                        <section className="mb-8">
                            <div className="flex items-center justify-between mb-4">
                                <h2 className="text-xl font-bold text-slate-900">Upcoming Sessions</h2>
                                <Link
                                    to="/consultant/profile/calendar"
                                    className="text-sm font-semibold text-[#008459] inline-flex items-center gap-1 hover:opacity-80"
                                >
                                    View Calendar
                                    <ArrowRight className="w-4 h-4" />
                                </Link>
                            </div>

                            {upcomingSessions.length === 0 ? (
                                <div className="bg-white border border-slate-100 rounded-2xl p-10 text-center text-slate-500">
                                    <CalendarDays className="w-10 h-10 mx-auto mb-3 text-slate-300" />
                                    No upcoming sessions right now.
                                </div>
                            ) : (
                                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                                    {upcomingSessions.map((session) => {
                                        const showStudentAvatar =
                                            Boolean(session.student_avatar) && !brokenAvatarIds.has(session.id);

                                        return (
                                            <div
                                                key={session.id}
                                                className="bg-white border border-slate-100 rounded-2xl p-5 shadow-sm"
                                            >
                                                <div className="flex items-start justify-between gap-2 mb-4">
                                                    <div className="flex items-center gap-3 min-w-0">
                                                        {showStudentAvatar ? (
                                                            <img
                                                                src={session.student_avatar}
                                                                alt={session.student_name}
                                                                onError={() => {
                                                                    setBrokenAvatarIds((prev) => {
                                                                        if (prev.has(session.id)) return prev;
                                                                        const next = new Set(prev);
                                                                        next.add(session.id);
                                                                        return next;
                                                                    });
                                                                }}
                                                                className="w-11 h-11 rounded-xl object-cover border border-slate-100"
                                                            />
                                                        ) : (
                                                            <div className="w-11 h-11 rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-700 font-bold text-xs flex items-center justify-center">
                                                                {getInitials(session.student_name)}
                                                            </div>
                                                        )}
                                                        <div className="min-w-0">
                                                            <p className="font-bold text-slate-900 truncate">{session.student_name}</p>
                                                            <p className="text-xs text-slate-500 truncate">{session.service_name}</p>
                                                        </div>
                                                    </div>
                                                    <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wide ${statusPill(session.status)}`}>
                                                        {statusLabel(session.status)}
                                                    </span>
                                                </div>

                                                <div className="text-sm text-slate-600 space-y-1 mb-4">
                                                    <p>{formatUtcToLocal(session.scheduled_at, { format: 'MMM D, YYYY, hh:mm A', fallback: '-' })}</p>
                                                    <p>{session.duration_min} mins</p>
                                                </div>

                                                <div className="flex gap-2">
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            if (session.meeting_link) {
                                                                window.open(session.meeting_link, '_blank', 'noopener,noreferrer');
                                                            }
                                                        }}
                                                        disabled={!session.meeting_link}
                                                        className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs font-bold bg-[#008459] text-white hover:bg-[#006f4a] disabled:opacity-40 disabled:cursor-not-allowed"
                                                    >
                                                        <Video className="w-4 h-4" />
                                                        Start Meeting
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => navigate(`/consultant/profile/scheduled?id=${session.id}`)}
                                                        className="flex-1 rounded-xl px-3 py-2 text-xs font-bold border border-slate-200 text-slate-700 hover:bg-slate-50"
                                                    >
                                                        View Details
                                                    </button>
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            )}
                        </section>

                        <section className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
                            <div className="px-5 py-4 border-b border-slate-100">
                                <h2 className="text-lg font-bold text-slate-900">Previous Consultations</h2>
                            </div>

                            {previousConsultations.length === 0 ? (
                                <div className="p-10 text-center text-slate-500">No previous consultations available.</div>
                            ) : (
                                <div className="overflow-x-auto">
                                    <table className="min-w-full text-sm">
                                        <thead className="bg-slate-50 text-slate-500 uppercase text-[11px] tracking-wide">
                                            <tr>
                                                <th className="text-left px-5 py-3">Session</th>
                                                <th className="text-left px-5 py-3">Date and Time</th>
                                                <th className="text-left px-5 py-3">Status</th>
                                                <th className="text-left px-5 py-3">Earnings</th>
                                                <th className="text-left px-5 py-3">Action</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-100">
                                            {previousConsultations.map((session) => (
                                                <tr key={session.id} className="hover:bg-slate-50/60">
                                                    <td className="px-5 py-3">
                                                        <p className="font-semibold text-slate-900">{session.student_name}</p>
                                                        <p className="text-xs text-slate-500">{session.service_name}</p>
                                                    </td>
                                                    <td className="px-5 py-3 text-slate-700">
                                                        {formatUtcToLocal(session.scheduled_at, { format: 'MMM D, YYYY, hh:mm A', fallback: '-' })}
                                                    </td>
                                                    <td className="px-5 py-3">
                                                        <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wide ${statusPill(session.status)}`}>
                                                            {statusLabel(session.status)}
                                                        </span>
                                                    </td>
                                                    <td className="px-5 py-3 font-semibold text-slate-900">
                                                        {money(session.consultant_payout_amount)}
                                                    </td>
                                                    <td className="px-5 py-3">
                                                        {feedbackBookingIds.has(session.id) ? (
                                                            <Link
                                                                to={`/consultant/profile/feedback?bookingId=${session.id}`}
                                                                className="inline-flex items-center gap-1 text-[#008459] font-semibold hover:underline"
                                                            >
                                                                View Feedback
                                                                <ArrowRight className="w-4 h-4" />
                                                            </Link>
                                                        ) : (
                                                            <span className="text-slate-400 text-xs font-medium">No feedback yet</span>
                                                        )}
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            )}

                            {totalPages > 1 && (
                                <div className="px-5 py-4 border-t border-slate-100 flex items-center justify-between">
                                    <p className="text-xs text-slate-500">Page {page} of {totalPages}</p>
                                    <div className="flex gap-2">
                                        <button
                                            type="button"
                                            onClick={() => setPage((prev) => Math.max(1, prev - 1))}
                                            disabled={page === 1}
                                            className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-50"
                                        >
                                            Previous
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setPage((prev) => Math.min(totalPages, prev + 1))}
                                            disabled={page === totalPages}
                                            className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-50"
                                        >
                                            Next
                                        </button>
                                    </div>
                                </div>
                            )}
                        </section>
                    </>
                )}
            </main>
        </div>
    );
}
