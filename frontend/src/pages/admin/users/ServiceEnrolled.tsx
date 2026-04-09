import { useAuth } from '@clerk/clerk-react';
import axios from 'axios';
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
    Calendar,
    ChevronLeft,
    ChevronRight,
    Clock3,
    Info,
    Loader2,
    Mail,
    RotateCcw,
    X,
    XCircle,
} from 'lucide-react';
import DashboardNavbar from '../../../components/layout/DashboardNavbar';
import { API_ENDPOINTS, getApiUrl } from '../../../config/api';
import { useToast } from '../../../context/ToastContext';
import { formatUtcToLocal } from '../../../lib/dateTime';

type ModalType = 'none' | 'reschedule' | 'cancel';

interface ConsultantService {
    id: number;
    title?: string;
    description?: string;
    pricing?: number;
    currency?: string;
    duration_min?: number;
    service?: string;
    category?: string;
    commision_percentage?: number;
    is_active?: boolean;
}

interface ConsultantProfile {
    id: number;
    consultant_id: number;
    first_name?: string;
    last_name?: string;
    avatar?: string;
    current_position?: string;
    rating?: number;
    services?: ConsultantService[];
}

interface AdminSession {
    id: number;
    consultant_id: number;
    service_id: number;
    scheduled_at: string;
    duration_min: number;
    status: number;
    paid_amount: string | number;
    currency?: string;
    meeting_link?: string | null;
    notes_from_user?: string | null;
    rescheduled_reason?: string | null;
    cancelled_reason?: string | null;
    service?: {
        service?: string;
        title?: string;
    };
    user?: {
        first_name?: string;
        last_name?: string;
        avatar?: string;
        email?: string;
    };
}

interface AvailableSlot {
    id: string;
    startTime: Date;
    endTime: Date;
}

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

const CANCEL_REASONS = [
    {
        id: 'conflict',
        title: 'Scheduling Conflict',
        description: 'Unexpected overlap with another event',
    },
    {
        id: 'emergency',
        title: 'Personal Emergency',
        description: 'Family or health related urgency',
    },
    {
        id: 'unavailable',
        title: 'No Longer Available',
        description: 'Current schedule no longer allows this session',
    },
    {
        id: 'other',
        title: 'Other',
        description: 'Reason not listed above',
    },
];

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
    if (status === STATUS.PENDING || status === STATUS.RESCHEDULE_REQUESTED) {
        return 'bg-amber-50 text-amber-700 border border-amber-100';
    }
    return 'bg-slate-100 text-slate-700 border border-slate-200';
};

const getDisplayName = (firstName?: string, lastName?: string) => {
    const name = `${firstName || ''} ${lastName || ''}`.trim();
    return name || 'Student';
};

const getInitials = (name: string) => {
    const initials = name
        .trim()
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((part) => part[0]?.toUpperCase() || '')
        .join('');

    return initials || 'NA';
};

const toDateKey = (date: Date) => {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
};

function RescheduleModal({
    session,
    getToken,
    onClose,
    onSuccess,
}: {
    session: AdminSession;
    getToken: () => Promise<string | null>;
    onClose: () => void;
    onSuccess: () => Promise<void>;
}) {
    const { showToast } = useToast();

    const [loadingSlots, setLoadingSlots] = useState(true);
    const [submitting, setSubmitting] = useState(false);
    const [availableSlots, setAvailableSlots] = useState<AvailableSlot[]>([]);
    const [selectedDateKey, setSelectedDateKey] = useState('');
    const [selectedSlotIso, setSelectedSlotIso] = useState('');
    const [monthCursor, setMonthCursor] = useState(new Date());
    const [error, setError] = useState('');

    useEffect(() => {
        const loadSlots = async () => {
            setLoadingSlots(true);
            setError('');
            try {
                const slotsRes = await axios.get(
                    getApiUrl(
                        `/api/consultations/consultants/${session.consultant_id}/services/${session.service_id}/available-slots`,
                    ),
                    {
                        params: {
                            excludeBookingId: session.id,
                        },
                    },
                );

                const slots = Array.isArray(slotsRes.data?.slots)
                    ? slotsRes.data.slots
                    : [];
                const normalizedSlots = slots
                    .map((slot: any) => {
                        const startTime = new Date(slot.start_time);
                        const endTime = new Date(slot.end_time);

                        if (
                            !Number.isFinite(startTime.getTime()) ||
                            !Number.isFinite(endTime.getTime())
                        ) {
                            return null;
                        }

                        return {
                            id: String(slot.id || slot.start_time),
                            startTime,
                            endTime,
                        } as AvailableSlot;
                    })
                    .filter((slot: AvailableSlot | null): slot is AvailableSlot => Boolean(slot));

                setAvailableSlots(normalizedSlots);

                if (normalizedSlots.length > 0) {
                    const firstDate = toDateKey(normalizedSlots[0].startTime);
                    setSelectedDateKey(firstDate);
                    setSelectedSlotIso(normalizedSlots[0].startTime.toISOString());
                    setMonthCursor(new Date(normalizedSlots[0].startTime));
                } else {
                    setSelectedDateKey('');
                    setSelectedSlotIso('');
                }
            } catch (err) {
                console.error('[AdminServiceEnrolled] failed to load slots', err);
                setError('Could not load available slots. Please try again.');
            } finally {
                setLoadingSlots(false);
            }
        };

        loadSlots();
    }, [session.consultant_id, session.service_id, session.id]);

    const dateGroups = useMemo(() => {
        const map = new Map<string, AvailableSlot[]>();
        availableSlots.forEach((slot) => {
            const key = toDateKey(slot.startTime);
            const list = map.get(key) || [];
            list.push(slot);
            map.set(key, list);
        });
        return map;
    }, [availableSlots]);

    const availableDateKeys = useMemo(() => Array.from(dateGroups.keys()).sort(), [dateGroups]);
    const suggestedDates = availableDateKeys.slice(0, 3);
    const slotsForSelectedDay = useMemo(() => dateGroups.get(selectedDateKey) || [], [dateGroups, selectedDateKey]);

    const miniCalendar = useMemo(() => {
        const year = monthCursor.getFullYear();
        const month = monthCursor.getMonth();
        const firstDay = new Date(year, month, 1).getDay();
        const totalDays = new Date(year, month + 1, 0).getDate();

        const cells: ReactNode[] = [];
        for (let i = 0; i < firstDay; i += 1) {
            cells.push(<div key={`blank-${i}`} className="h-8 w-8" />);
        }

        for (let day = 1; day <= totalDays; day += 1) {
            const date = new Date(year, month, day);
            const key = toDateKey(date);
            const isAvailable = dateGroups.has(key);
            const isSelected = selectedDateKey === key;

            cells.push(
                <button
                    type="button"
                    key={key}
                    onClick={() => {
                        if (!isAvailable) return;
                        setSelectedDateKey(key);
                        const firstSlot = (dateGroups.get(key) || [])[0];
                        if (firstSlot) {
                            setSelectedSlotIso(firstSlot.startTime.toISOString());
                        }
                    }}
                    className={`h-8 w-8 rounded-full text-xs font-semibold transition-colors ${
                        isSelected
                            ? 'bg-white text-emerald-700'
                            : isAvailable
                                ? 'text-white hover:bg-white/20'
                                : 'text-white/30 cursor-not-allowed'
                    }`}
                >
                    {day}
                </button>,
            );
        }

        return cells;
    }, [dateGroups, monthCursor, selectedDateKey]);

    const handleConfirm = async () => {
        if (!selectedSlotIso) return;

        setSubmitting(true);
        setError('');

        try {
            const token = await getToken();
            if (!token) {
                showToast('Unable to authenticate your request.', 'error');
                setSubmitting(false);
                return;
            }

            await axios.patch(
                getApiUrl(`/api/consultations/admin/sessions/${session.id}/process-reschedule`),
                {
                    status: STATUS.RESCHEDULED,
                    scheduled_at: selectedSlotIso,
                    reason: 'Admin rescheduled this session',
                },
                {
                    headers: { Authorization: `Bearer ${token}` },
                },
            );

            await onSuccess();
            showToast('Session rescheduled successfully.', 'success');
            onClose();
        } catch (err: any) {
            console.error('[AdminServiceEnrolled] failed to reschedule', err);
            const message = err?.response?.data?.message || 'Failed to reschedule session.';
            setError(message);
            showToast(message, 'error');
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div className="fixed inset-0 z-10000 bg-black/40 backdrop-blur-[1px] p-4 flex items-center justify-center">
            <div className="w-full max-w-5xl bg-white rounded-3xl overflow-hidden shadow-2xl grid md:grid-cols-[320px_1fr]">
                <div className="bg-[#10B981] p-6 md:p-7 text-white">
                    <div className="w-11 h-11 rounded-xl bg-white/20 flex items-center justify-center mb-4">
                        <Calendar className="w-5 h-5" />
                    </div>
                    <h2 className="text-2xl font-bold leading-tight mb-5">
                        Reschedule
                        <br />
                        Session
                    </h2>

                    <div className="rounded-2xl border border-white/25 p-4">
                        <div className="flex items-center justify-between mb-3">
                            <p className="text-xs font-bold uppercase tracking-wide">
                                {monthCursor.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}
                            </p>
                            <div className="flex gap-1">
                                <button
                                    type="button"
                                    onClick={() => setMonthCursor((prev) => new Date(prev.getFullYear(), prev.getMonth() - 1, 1))}
                                    className="w-7 h-7 rounded-md hover:bg-white/20 inline-flex items-center justify-center"
                                >
                                    <ChevronLeft className="w-4 h-4" />
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setMonthCursor((prev) => new Date(prev.getFullYear(), prev.getMonth() + 1, 1))}
                                    className="w-7 h-7 rounded-md hover:bg-white/20 inline-flex items-center justify-center"
                                >
                                    <ChevronRight className="w-4 h-4" />
                                </button>
                            </div>
                        </div>

                        <div className="grid grid-cols-7 gap-1 text-center mb-2">
                            {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((label) => (
                                <span key={label} className="text-[10px] font-bold text-white/75">
                                    {label}
                                </span>
                            ))}
                        </div>
                        <div className="grid grid-cols-7 gap-1">{miniCalendar}</div>
                    </div>
                </div>

                <div className="p-6 md:p-7 relative">
                    <button type="button" onClick={onClose} className="absolute right-5 top-5 text-slate-400 hover:text-slate-600">
                        <X className="w-5 h-5" />
                    </button>

                    <h3 className="text-xl font-bold text-slate-900 mb-1">Select New Slot</h3>
                    <p className="text-sm text-slate-500 mb-5">Pick a date and available time to reschedule this session.</p>

                    {loadingSlots ? (
                        <div className="h-52 flex items-center justify-center">
                            <Loader2 className="w-7 h-7 animate-spin text-emerald-600" />
                        </div>
                    ) : availableDateKeys.length === 0 ? (
                        <div className="rounded-2xl bg-slate-50 border border-slate-100 p-5 text-sm text-slate-600">
                            No available slots found for the selected consultant.
                        </div>
                    ) : (
                        <>
                            <div className="mb-6">
                                <p className="text-[11px] font-bold uppercase tracking-wide text-slate-400 mb-3">Suggested Dates</p>
                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                    {suggestedDates.map((dateKey) => {
                                        const d = new Date(`${dateKey}T00:00:00`);
                                        return (
                                            <button
                                                key={dateKey}
                                                type="button"
                                                onClick={() => {
                                                    setSelectedDateKey(dateKey);
                                                    const firstSlot = (dateGroups.get(dateKey) || [])[0];
                                                    if (firstSlot) {
                                                        setSelectedSlotIso(firstSlot.startTime.toISOString());
                                                    }
                                                }}
                                                className={`rounded-xl border px-3 py-3 text-left transition-colors ${
                                                    selectedDateKey === dateKey
                                                        ? 'border-emerald-300 bg-emerald-50'
                                                        : 'border-slate-200 hover:bg-slate-50'
                                                }`}
                                            >
                                                <p className="text-[11px] uppercase tracking-wide font-bold text-slate-500">
                                                    {d.toLocaleDateString(undefined, { weekday: 'short' })}
                                                </p>
                                                <p className="text-sm font-semibold text-slate-900">
                                                    {d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                                                </p>
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>

                            <div className="mb-6">
                                <p className="text-[11px] font-bold uppercase tracking-wide text-slate-400 mb-3">Available Time Slots</p>
                                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                                    {slotsForSelectedDay.map((slot) => {
                                        const iso = slot.startTime.toISOString();
                                        const selected = selectedSlotIso === iso;
                                        const label = `${slot.startTime.toLocaleTimeString([], {
                                            hour: '2-digit',
                                            minute: '2-digit',
                                        })} - ${slot.endTime.toLocaleTimeString([], {
                                            hour: '2-digit',
                                            minute: '2-digit',
                                        })}`;
                                        return (
                                            <button
                                                key={iso}
                                                type="button"
                                                onClick={() => setSelectedSlotIso(iso)}
                                                className={`rounded-xl px-3 py-3 text-sm font-semibold border transition-colors ${
                                                    selected
                                                        ? 'border-emerald-500 bg-emerald-50 text-emerald-700'
                                                        : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                                                }`}
                                            >
                                                {label}
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>

                            <div className="rounded-xl bg-emerald-50 border border-emerald-100 p-3 flex items-start gap-2 mb-6">
                                <Info className="w-4 h-4 mt-0.5 text-emerald-700" />
                                <p className="text-xs text-emerald-800">
                                    Rescheduling updates the session for both consultant and student immediately.
                                </p>
                            </div>
                        </>
                    )}

                    {error && (
                        <div className="text-sm text-red-600 bg-red-50 border border-red-100 rounded-xl px-3 py-2 mb-4">
                            {error}
                        </div>
                    )}

                    <div className="flex gap-3">
                        <button
                            type="button"
                            onClick={handleConfirm}
                            disabled={loadingSlots || submitting || !selectedSlotIso || availableDateKeys.length === 0}
                            className="flex-1 rounded-xl bg-[#10B981] text-white py-3 font-bold hover:bg-panda-green disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                            {submitting ? 'Saving...' : 'Confirm Reschedule'}
                        </button>
                        <button
                            type="button"
                            onClick={onClose}
                            className="px-5 py-3 rounded-xl border border-slate-200 text-slate-600 font-semibold hover:bg-slate-50"
                        >
                            Cancel
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}

function CancelModal({
    session,
    getToken,
    onClose,
    onSuccess,
}: {
    session: AdminSession;
    getToken: () => Promise<string | null>;
    onClose: () => void;
    onSuccess: () => Promise<void>;
}) {
    const { showToast } = useToast();
    const [selectedReason, setSelectedReason] = useState(CANCEL_REASONS[0].id);
    const [notes, setNotes] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState('');

    const handleConfirm = async () => {
        setSubmitting(true);
        setError('');

        try {
            const token = await getToken();
            if (!token) {
                showToast('Unable to authenticate your request.', 'error');
                setSubmitting(false);
                return;
            }

            const reasonTitle =
                CANCEL_REASONS.find((reason) => reason.id === selectedReason)?.title || selectedReason;
            const reason = notes.trim() ? `${reasonTitle}: ${notes.trim()}` : reasonTitle;

            await axios.patch(
                getApiUrl(`/api/consultations/admin/sessions/${session.id}/process-refund`),
                {
                    status: STATUS.CANCELLED,
                    reason,
                },
                {
                    headers: { Authorization: `Bearer ${token}` },
                },
            );

            await onSuccess();
            showToast('Session cancelled successfully.', 'success');
            onClose();
        } catch (err: any) {
            console.error('[AdminServiceEnrolled] failed to cancel session', err);
            const message = err?.response?.data?.message || 'Failed to cancel session.';
            setError(message);
            showToast(message, 'error');
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div className="fixed inset-0 z-10000 bg-black/40 backdrop-blur-[1px] p-4 flex items-center justify-center">
            <div className="w-full max-w-xl bg-white rounded-3xl shadow-2xl p-6">
                <div className="flex items-center justify-between mb-2">
                    <h2 className="text-xl font-bold text-slate-900">Cancel Session</h2>
                    <button type="button" onClick={onClose} className="text-slate-400 hover:text-slate-600">
                        <X className="w-5 h-5" />
                    </button>
                </div>
                <p className="text-sm text-slate-500 mb-5">
                    Select a reason for cancellation. This will be visible in session history.
                </p>

                <div className="space-y-3 mb-5">
                    {CANCEL_REASONS.map((reason) => {
                        const active = selectedReason === reason.id;
                        return (
                            <button
                                key={reason.id}
                                type="button"
                                onClick={() => setSelectedReason(reason.id)}
                                className={`w-full rounded-2xl border p-4 text-left transition-colors ${
                                    active ? 'border-red-300 bg-red-50' : 'border-slate-200 hover:bg-slate-50'
                                }`}
                            >
                                <p className={`font-semibold ${active ? 'text-red-700' : 'text-slate-800'}`}>
                                    {reason.title}
                                </p>
                                <p className="text-xs text-slate-500 mt-0.5">{reason.description}</p>
                            </button>
                        );
                    })}
                </div>

                <div className="mb-5">
                    <label className="block text-[11px] font-bold uppercase tracking-wide text-slate-400 mb-2">
                        Additional Notes (Optional)
                    </label>
                    <textarea
                        value={notes}
                        onChange={(event) => setNotes(event.target.value)}
                        placeholder="Add more details for this cancellation"
                        className="w-full h-28 rounded-xl border border-slate-200 p-3 text-sm outline-none focus:ring-2 focus:ring-red-100 focus:border-red-300"
                    />
                </div>

                {error && (
                    <div className="text-sm text-red-600 bg-red-50 border border-red-100 rounded-xl px-3 py-2 mb-4">
                        {error}
                    </div>
                )}

                <div className="grid grid-cols-2 gap-3">
                    <button
                        type="button"
                        onClick={onClose}
                        className="rounded-xl border border-slate-200 py-3 font-semibold text-slate-700 hover:bg-slate-50"
                    >
                        Go Back
                    </button>
                    <button
                        type="button"
                        onClick={handleConfirm}
                        disabled={submitting}
                        className="rounded-xl bg-red-600 text-white py-3 font-semibold hover:bg-red-700 disabled:opacity-60 disabled:cursor-not-allowed"
                    >
                        {submitting ? 'Cancelling...' : 'Confirm Cancellation'}
                    </button>
                </div>
            </div>
        </div>
    );
}

export default function ServiceEnrolled() {
    const { getToken } = useAuth();
    const { showToast } = useToast();
    const { consultantId } = useParams();

    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [activeModal, setActiveModal] = useState<ModalType>('none');

    const [profile, setProfile] = useState<ConsultantProfile | null>(null);
    const [sessions, setSessions] = useState<AdminSession[]>([]);
    const [selectedSession, setSelectedSession] = useState<AdminSession | null>(null);

    const fetchData = useCallback(async () => {
        if (!consultantId) {
            setLoading(false);
            setError('Consultant not found.');
            return;
        }

        setLoading(true);
        setError('');

        try {
            const token = await getToken();
            if (!token) {
                setError('Unable to authenticate your request.');
                setLoading(false);
                return;
            }

            const authHeader = { Authorization: `Bearer ${token}` };

            const [profileRes, sessionsRes] = await Promise.all([
                axios.get(
                    getApiUrl(API_ENDPOINTS.consultations.adminUserProfile.replace(':id', consultantId)),
                    { headers: authHeader },
                ),
                axios.get(
                    getApiUrl(API_ENDPOINTS.consultations.adminUserSessions.replace(':id', consultantId)),
                    { headers: authHeader },
                ),
            ]);

            setProfile(profileRes.data as ConsultantProfile);
            const consultantSessions = Array.isArray(sessionsRes.data?.asConsultant)
                ? (sessionsRes.data.asConsultant as AdminSession[])
                : [];

            setSessions(
                consultantSessions.sort(
                    (a, b) => new Date(b.scheduled_at).getTime() - new Date(a.scheduled_at).getTime(),
                ),
            );
        } catch (err: any) {
            console.error('[AdminServiceEnrolled] failed to load data', err);
            setError(err?.response?.data?.message || 'Failed to load enrolled services data.');
        } finally {
            setLoading(false);
        }
    }, [consultantId, getToken]);

    useEffect(() => {
        fetchData();
    }, [fetchData]);

    const consultantName = useMemo(() => {
        if (!profile) return 'Consultant';
        return getDisplayName(profile.first_name, profile.last_name);
    }, [profile]);

    const upcomingSession = useMemo(() => {
        const now = Date.now();
        return sessions
            .filter((session) => {
                const endAt =
                    new Date(session.scheduled_at).getTime() + Number(session.duration_min || 0) * 60 * 1000;
                const activeStatuses: number[] = [
                    STATUS.PENDING,
                    STATUS.ACCEPTED,
                    STATUS.RESCHEDULED,
                    STATUS.RESCHEDULE_REQUESTED,
                ];
                return activeStatuses.includes(Number(session.status || 0)) && endAt > now;
            })
            .sort((a, b) => new Date(a.scheduled_at).getTime() - new Date(b.scheduled_at).getTime())[0] || null;
    }, [sessions]);

    const totalRevenue = useMemo(() => {
        return sessions
            .filter((session) => Number(session.status || 0) === STATUS.COMPLETED)
            .reduce((sum, session) => sum + Number(session.paid_amount || 0), 0);
    }, [sessions]);

    const totalHours = useMemo(() => {
        return sessions
            .filter((session) => Number(session.status || 0) === STATUS.COMPLETED)
            .reduce((sum, session) => sum + Number(session.duration_min || 0) / 60, 0);
    }, [sessions]);

    const formatTimeRemaining = (session: AdminSession) => {
        const now = Date.now();
        const start = new Date(session.scheduled_at).getTime();
        const end = start + Number(session.duration_min || 0) * 60 * 1000;

        if (now >= start && now < end) {
            const minsLeft = Math.max(1, Math.ceil((end - now) / 60000));
            return `Live now • ${minsLeft} min left`;
        }

        if (now < start) {
            const diffMins = Math.ceil((start - now) / 60000);
            const hours = Math.floor(diffMins / 60);
            const mins = diffMins % 60;
            if (hours > 0) {
                return `Starts in ${hours}h ${mins}m`;
            }
            return `Starts in ${mins}m`;
        }

        return 'Ended';
    };

    const openReschedule = () => {
        if (!upcomingSession) {
            showToast('No upcoming session available to reschedule.', 'info');
            return;
        }
        setSelectedSession(upcomingSession);
        setActiveModal('reschedule');
    };

    const openCancel = () => {
        if (!upcomingSession) {
            showToast('No upcoming session available to cancel.', 'info');
            return;
        }
        setSelectedSession(upcomingSession);
        setActiveModal('cancel');
    };

    const handleSendResources = () => {
        if (!upcomingSession?.user?.email) {
            showToast('Student email is not available for this session.', 'error');
            return;
        }

        const studentName = getDisplayName(upcomingSession.user.first_name, upcomingSession.user.last_name);
        const serviceName = upcomingSession.service?.service || upcomingSession.service?.title || 'consultation';
        const subject = encodeURIComponent(`Resources for your ${serviceName} session`);
        const body = encodeURIComponent(
            `Hi ${studentName},\n\nSharing the resources discussed for your upcoming session.\n\nBest regards,\nCareerPanda Admin`,
        );

        window.location.href = `mailto:${upcomingSession.user.email}?subject=${subject}&body=${body}`;
        showToast('Email composer opened for sending resources.', 'success');
    };

    if (loading) {
        return (
            <div className="min-h-screen bg-[#F5F6EF]">
                <DashboardNavbar />
                <div className="h-[70vh] flex items-center justify-center">
                    <Loader2 className="w-10 h-10 animate-spin text-[#008459]" />
                </div>
            </div>
        );
    }

    if (!profile) {
        return (
            <div className="min-h-screen bg-[#F5F6EF]">
                <DashboardNavbar />
                <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
                    <Link to="/admin/users" className="inline-flex items-center gap-2 text-[#008459] font-semibold mb-6">
                        <ChevronLeft className="w-4 h-4" />
                        Back to Users
                    </Link>
                    <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-8 text-center">
                        <h1 className="text-2xl font-bold text-slate-900 mb-2">Unable to load consultant</h1>
                        <p className="text-slate-500">{error || 'The selected consultant could not be found.'}</p>
                    </div>
                </main>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-[#F5F6EF] pb-10">
            <DashboardNavbar />

            <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
                <div className="flex items-start justify-between gap-3">
                    <div>
                        <Link to={`/admin/users/${consultantId}`} className="inline-flex items-center gap-2 text-[#008459] font-semibold mb-3">
                            <ChevronLeft className="w-4 h-4" />
                            Back to Consultant
                        </Link>
                        <h1 className="text-3xl font-bold text-slate-900">Service Enrolled</h1>
                        <p className="text-sm text-slate-500 mt-1">Manage sessions and enrolled services for {consultantName}.</p>
                    </div>
                </div>

                <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                    <div className="lg:col-span-4 bg-white rounded-2xl border border-slate-100 shadow-sm p-6">
                        <div className="flex items-center gap-3 mb-5">
                            {profile.avatar ? (
                                <img src={profile.avatar} alt={consultantName} className="w-14 h-14 rounded-xl object-cover border border-slate-100" />
                            ) : (
                                <div className="w-14 h-14 rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-700 font-bold text-lg flex items-center justify-center">
                                    {getInitials(consultantName)}
                                </div>
                            )}
                            <div>
                                <h2 className="text-lg font-bold text-slate-900">{consultantName}</h2>
                                <p className="text-sm text-slate-500">{profile.current_position || 'Consultant'}</p>
                                <p className="text-xs text-slate-500 mt-1">Rating: {Number(profile.rating || 0).toFixed(1)}</p>
                            </div>
                        </div>

                        <div className="space-y-2 text-sm">
                            <div className="flex justify-between">
                                <span className="text-slate-500">Total Revenue</span>
                                <span className="font-bold text-slate-900">$ {totalRevenue.toFixed(2)}</span>
                            </div>
                            <div className="flex justify-between">
                                <span className="text-slate-500">Total Hours</span>
                                <span className="font-bold text-slate-900">{totalHours.toFixed(1)} hrs</span>
                            </div>
                            <div className="flex justify-between">
                                <span className="text-slate-500">Total Sessions</span>
                                <span className="font-bold text-slate-900">{sessions.length}</span>
                            </div>
                        </div>

                        <div className="mt-5 pt-5 border-t border-slate-100">
                            <p className="text-xs font-bold uppercase tracking-wide text-slate-400 mb-3">Services ({(profile.services || []).length})</p>
                            <div className="space-y-2 max-h-48 overflow-y-auto">
                                {(profile.services || []).map((service) => (
                                    <div key={service.id} className="rounded-xl border border-slate-100 px-3 py-2">
                                        <div className="flex items-center justify-between gap-2">
                                            <p className="text-sm font-semibold text-slate-800 truncate">
                                                {service.title || service.service || 'Consultation Service'}
                                            </p>
                                            <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold uppercase ${service.is_active ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}>
                                                {service.is_active ? 'Active' : 'Inactive'}
                                            </span>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>

                    <div className="lg:col-span-8 bg-white rounded-2xl border border-slate-100 shadow-sm p-6">
                        <h2 className="text-xl font-bold text-slate-900 mb-4">Upcoming Session Control</h2>

                        {!upcomingSession ? (
                            <div className="rounded-2xl border border-dashed border-slate-200 p-10 text-center text-slate-500">
                                No upcoming sessions found.
                            </div>
                        ) : (
                            <>
                                <div className="rounded-2xl border border-slate-100 p-4 mb-5">
                                    <div className="flex items-start justify-between gap-3 mb-3">
                                        <div>
                                            <p className="text-xs font-bold uppercase tracking-wide text-slate-400 mb-1">Next Session</p>
                                            <h3 className="text-xl font-bold text-slate-900">
                                                {upcomingSession.service?.service || upcomingSession.service?.title || 'Consultation'}
                                            </h3>
                                        </div>
                                        <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wide ${statusPill(Number(upcomingSession.status || 0))}`}>
                                            {statusLabel(Number(upcomingSession.status || 0))}
                                        </span>
                                    </div>

                                    <div className="flex flex-wrap items-center gap-4 text-sm text-slate-600 mb-3">
                                        <span>
                                            Student: <strong>{getDisplayName(upcomingSession.user?.first_name, upcomingSession.user?.last_name)}</strong>
                                        </span>
                                        <span>{formatUtcToLocal(upcomingSession.scheduled_at, { format: 'MMM D, YYYY, hh:mm A', fallback: '-' })}</span>
                                        <span>{upcomingSession.duration_min} mins</span>
                                    </div>

                                    <div className="rounded-xl bg-emerald-50 border border-emerald-100 px-3 py-2 text-xs text-emerald-800 inline-flex items-center gap-2">
                                        <Clock3 className="w-4 h-4" />
                                        {formatTimeRemaining(upcomingSession)}
                                    </div>
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                    <button
                                        type="button"
                                        onClick={openReschedule}
                                        className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 py-3 font-semibold text-slate-700 hover:bg-slate-50"
                                    >
                                        <RotateCcw className="w-4 h-4" />
                                        Reschedule Session
                                    </button>
                                    <button
                                        type="button"
                                        onClick={openCancel}
                                        className="inline-flex items-center justify-center gap-2 rounded-xl border border-red-200 text-red-600 py-3 font-semibold hover:bg-red-50"
                                    >
                                        <XCircle className="w-4 h-4" />
                                        Cancel Session
                                    </button>
                                    <button
                                        type="button"
                                        onClick={handleSendResources}
                                        className="inline-flex items-center justify-center gap-2 rounded-xl border border-blue-200 text-blue-700 py-3 font-semibold hover:bg-blue-50"
                                    >
                                        <Mail className="w-4 h-4" />
                                        Send Resources
                                    </button>
                                </div>
                            </>
                        )}
                    </div>
                </section>

                <section className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
                    <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
                        <h2 className="text-lg font-bold text-slate-900">Consultation History</h2>
                        <span className="text-xs font-semibold text-slate-500">{sessions.length} sessions</span>
                    </div>

                    {sessions.length === 0 ? (
                        <div className="p-10 text-center text-slate-500">No consultation history available.</div>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="min-w-full text-sm">
                                <thead className="bg-slate-50 text-slate-500 uppercase text-[11px] tracking-wide">
                                    <tr>
                                        <th className="text-left px-6 py-3">Student</th>
                                        <th className="text-left px-6 py-3">Service</th>
                                        <th className="text-left px-6 py-3">Date & Time</th>
                                        <th className="text-left px-6 py-3">Duration</th>
                                        <th className="text-left px-6 py-3">Status</th>
                                        <th className="text-left px-6 py-3">Amount</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {sessions.map((session) => (
                                        <tr key={session.id} className="hover:bg-slate-50/60">
                                            <td className="px-6 py-3">
                                                <p className="font-semibold text-slate-900">
                                                    {getDisplayName(session.user?.first_name, session.user?.last_name)}
                                                </p>
                                                <p className="text-xs text-slate-500">{session.user?.email || 'No email'}</p>
                                            </td>
                                            <td className="px-6 py-3 text-slate-700">
                                                {session.service?.service || session.service?.title || 'Consultation'}
                                            </td>
                                            <td className="px-6 py-3 text-slate-700">
                                                {formatUtcToLocal(session.scheduled_at, { format: 'MMM D, YYYY, hh:mm A', fallback: '-' })}
                                            </td>
                                            <td className="px-6 py-3 text-slate-700">{session.duration_min} mins</td>
                                            <td className="px-6 py-3">
                                                <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wide ${statusPill(Number(session.status || 0))}`}>
                                                    {statusLabel(Number(session.status || 0))}
                                                </span>
                                            </td>
                                            <td className="px-6 py-3 font-semibold text-slate-900">
                                                $ {Number(session.paid_amount || 0).toFixed(2)}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </section>
            </main>

            {activeModal === 'reschedule' && selectedSession && (
                <RescheduleModal
                    session={selectedSession}
                    getToken={getToken}
                    onClose={() => {
                        setActiveModal('none');
                        setSelectedSession(null);
                    }}
                    onSuccess={fetchData}
                />
            )}

            {activeModal === 'cancel' && selectedSession && (
                <CancelModal
                    session={selectedSession}
                    getToken={getToken}
                    onClose={() => {
                        setActiveModal('none');
                        setSelectedSession(null);
                    }}
                    onSuccess={fetchData}
                />
            )}
        </div>
    );
}
