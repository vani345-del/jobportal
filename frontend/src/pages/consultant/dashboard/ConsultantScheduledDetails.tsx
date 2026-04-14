import { useAuth } from '@clerk/clerk-react';
import axios from 'axios';
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
    Calendar,
    ChevronLeft,
    ChevronRight,
    Clock3,
    FileText,
    Info,
    Loader2,
    MessageSquare,
    Video,
    X,
} from 'lucide-react';
import DashboardNavbar from '../../../components/layout/DashboardNavbar';
import { getApiUrl } from '../../../config/api';
import { useToast } from '../../../context/ToastContext';
import { formatUtcToLocal } from '../../../lib/dateTime';

type ModalType = 'none' | 'reschedule' | 'cancel' | 'request-message';
type RequestMessageKind = 'resume' | 'other';

const RESUME_REQUEST_MESSAGE = 'Resume requested by consultant';

interface ConsultationData {
    id: number;
    consultant_id: number;
    service_id: number;
    scheduled_at: string;
    duration_min: number;
    status: number;
    meeting_link: string | null;
    notes_from_user: string | null;
    notes_for_consultant: string | null;
    resume_url: string | null;
    consultant_message: string | null;
    service: {
        service?: string;
        title?: string;
    };
    user: {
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

const toDateKey = (date: Date) => {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
};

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

const toDownloadableResumeUrl = (url?: string | null) => {
    if (!url) return '';
    if (url.includes('/upload/')) {
        return url.replace('/upload/', '/upload/fl_attachment/');
    }
    return url;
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

function RescheduleModal({
    consultation,
    onClose,
    onSuccess,
    getToken,
    showToast,
}: {
    consultation: ConsultationData;
    onClose: () => void;
    onSuccess: () => Promise<void>;
    getToken: () => Promise<string | null>;
    showToast: (message: string, type?: 'success' | 'error' | 'info') => void;
}) {
    const [loadingSlots, setLoadingSlots] = useState(true);
    const [submitting, setSubmitting] = useState(false);
    const [availableSlots, setAvailableSlots] = useState<AvailableSlot[]>([]);
    const [selectedDateKey, setSelectedDateKey] = useState('');
    const [selectedSlotIso, setSelectedSlotIso] = useState('');
    const [error, setError] = useState('');
    const [monthCursor, setMonthCursor] = useState(new Date());

    useEffect(() => {
        const loadSlots = async () => {
            setLoadingSlots(true);
            setError('');
            try {
                const slotsRes = await axios.get(
                    getApiUrl(
                        `/api/consultations/consultants/${consultation.consultant_id}/services/${consultation.service_id}/available-slots`,
                    ),
                    {
                        params: {
                            excludeBookingId: consultation.id,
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
                console.error('[ConsultantScheduledDetails] failed to load slots', err);
                setError('Could not load available slots. Please try again.');
            } finally {
                setLoadingSlots(false);
            }
        };

        loadSlots();
    }, [consultation.consultant_id, consultation.service_id, consultation.id]);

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

    const availableDateKeys = useMemo(() => {
        return Array.from(dateGroups.keys()).sort();
    }, [dateGroups]);

    const slotsForSelectedDay = useMemo(() => {
        return dateGroups.get(selectedDateKey) || [];
    }, [dateGroups, selectedDateKey]);

    const suggestedDates = availableDateKeys.slice(0, 3);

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
                setError('Unable to authenticate your request.');
                showToast('Unable to authenticate your request.', 'error');
                setSubmitting(false);
                return;
            }

            await axios.patch(
                getApiUrl(`/api/consultations/consultant/sessions/${consultation.id}/status`),
                {
                    status: STATUS.RESCHEDULED,
                    scheduled_at: selectedSlotIso,
                    reason: 'Consultant rescheduled the session',
                },
                {
                    headers: { Authorization: `Bearer ${token}` },
                },
            );

            await onSuccess();
            showToast('Session rescheduled successfully.', 'success');
            onClose();
        } catch (err: any) {
            console.error('[ConsultantScheduledDetails] reschedule failed', err);
            const message = err?.response?.data?.message || 'Failed to reschedule consultation.';
            setError(message);
            showToast(message, 'error');
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div
            className="fixed inset-0 z-[10050] bg-black/40 backdrop-blur-[1px] p-4 flex items-center justify-center"
            onClick={onClose}
        >
            <div
                className="w-full max-w-5xl bg-white rounded-3xl max-h-[calc(100vh-2rem)] overflow-y-auto shadow-2xl grid md:grid-cols-[320px_1fr]"
                onClick={(event) => event.stopPropagation()}
            >
                <div className="bg-[#10B981] p-6 md:p-7 text-white">
                    <div className="w-11 h-11 rounded-xl bg-white/20 flex items-center justify-center mb-4">
                        <Calendar className="w-5 h-5" />
                    </div>
                    <h2 className="text-2xl font-bold leading-tight mb-5">
                        Reschedule
                        <br />
                        Consultation
                    </h2>

                    <div className="rounded-2xl border border-white/25 p-4">
                        <div className="flex items-center justify-between mb-3">
                            <p className="text-xs font-bold uppercase tracking-wide">
                                {monthCursor.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}
                            </p>
                            <div className="flex gap-1">
                                <button
                                    type="button"
                                    onClick={() =>
                                        setMonthCursor(
                                            (prev) => new Date(prev.getFullYear(), prev.getMonth() - 1, 1),
                                        )
                                    }
                                    className="w-7 h-7 rounded-md hover:bg-white/20 inline-flex items-center justify-center"
                                >
                                    <ChevronLeft className="w-4 h-4" />
                                </button>
                                <button
                                    type="button"
                                    onClick={() =>
                                        setMonthCursor(
                                            (prev) => new Date(prev.getFullYear(), prev.getMonth() + 1, 1),
                                        )
                                    }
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
                    <button
                        type="button"
                        onClick={onClose}
                        className="absolute right-5 top-5 text-slate-400 hover:text-slate-600"
                    >
                        <X className="w-5 h-5" />
                    </button>

                    <h3 className="text-xl font-bold text-slate-900 mb-1">Select New Slot</h3>
                    <p className="text-sm text-slate-500 mb-5">
                        Pick a suggested date and available time to reschedule this session.
                    </p>

                    {loadingSlots ? (
                        <div className="h-52 flex items-center justify-center">
                            <Loader2 className="w-7 h-7 animate-spin text-emerald-600" />
                        </div>
                    ) : availableDateKeys.length === 0 ? (
                        <div className="rounded-2xl bg-slate-50 border border-slate-100 p-5 text-sm text-slate-600">
                            No slots are available for the next 7 days. Please add new availability first.
                        </div>
                    ) : (
                        <>
                            <div className="mb-6">
                                <p className="text-[11px] font-bold uppercase tracking-wide text-slate-400 mb-3">
                                    Suggested Dates
                                </p>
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
                                                    {d.toLocaleDateString(undefined, {
                                                        month: 'short',
                                                        day: 'numeric',
                                                    })}
                                                </p>
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>

                            <div className="mb-6">
                                <p className="text-[11px] font-bold uppercase tracking-wide text-slate-400 mb-3">
                                    Available Time Slots
                                </p>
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
                                    Rescheduling will notify the student and update the session calendar instantly.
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
                            disabled={
                                loadingSlots ||
                                submitting ||
                                !selectedSlotIso ||
                                availableDateKeys.length === 0
                            }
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
    consultationId,
    onClose,
    onSuccess,
    getToken,
    showToast,
}: {
    consultationId: number;
    onClose: () => void;
    onSuccess: () => Promise<void>;
    getToken: () => Promise<string | null>;
    showToast: (message: string, type?: 'success' | 'error' | 'info') => void;
}) {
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
                setError('Unable to authenticate your request.');
                showToast('Unable to authenticate your request.', 'error');
                setSubmitting(false);
                return;
            }

            const isOtherReason = selectedReason === 'other';
            const normalizedNotes = notes.trim();
            if (isOtherReason && !normalizedNotes) {
                const message = 'Please provide details when selecting Other.';
                setError(message);
                showToast(message, 'error');
                setSubmitting(false);
                return;
            }

            const reasonTitle =
                CANCEL_REASONS.find((reason) => reason.id === selectedReason)?.title || selectedReason;
            const reason = isOtherReason ? `Other: ${normalizedNotes}` : reasonTitle;

            await axios.patch(
                getApiUrl(`/api/consultations/consultant/sessions/${consultationId}/status`),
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
            console.error('[ConsultantScheduledDetails] cancel failed', err);
            const message = err?.response?.data?.message || 'Failed to cancel consultation.';
            setError(message);
            showToast(message, 'error');
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div
            className="fixed inset-0 z-[10050] bg-black/45 backdrop-blur-[1px] p-4 flex items-center justify-center"
            onClick={onClose}
        >
            <div
                className="font-jakarta bg-white rounded-[18px] px-5 pt-5 pb-6 max-w-[380px] w-full shadow-[0_24px_60px_rgba(15,23,42,0.28)] max-h-[calc(100vh-2rem)] overflow-y-auto relative"
                onClick={(event) => event.stopPropagation()}
            >
                <button
                    type="button"
                    onClick={onClose}
                    className="absolute top-5 right-5 text-[#2D312C] hover:text-black transition-colors"
                    disabled={submitting}
                    aria-label="Close cancel modal"
                >
                    <X size={19} />
                </button>

                <h2 className="text-[31px] leading-[1.08] tracking-[-0.02em] font-bold text-[#20231F]">
                    Cancel Consultation
                </h2>
                <p className="text-[15px] leading-[1.35] text-[#5D635C] mt-2 mb-5">
                    Please let us know why you need to cancel this session.
                </p>

                <div className="space-y-3.5 mb-5">
                    {CANCEL_REASONS.map((reason) => {
                        const active = selectedReason === reason.id;
                        return (
                            <button
                                key={reason.id}
                                type="button"
                                disabled={submitting}
                                onClick={() => setSelectedReason(reason.id)}
                                className="w-full flex items-center gap-3 text-left"
                            >
                                <span
                                    className={`w-5 h-5 rounded-full border flex items-center justify-center transition-colors ${
                                        active ? 'border-[#0A8F61] bg-[#0A8F61]' : 'border-[#C8CEC7] bg-white'
                                    }`}
                                >
                                    {active ? (
                                        <span className="w-2 h-2 rounded-full bg-white" />
                                    ) : (
                                        <span className="w-3 h-3 rounded-full bg-transparent" />
                                    )}
                                </span>
                                <span className="text-[16px] leading-none font-medium text-[#1F231F]">
                                    {reason.title}
                                </span>
                            </button>
                        );
                    })}
                </div>

                {selectedReason === 'other' && (
                    <div className="mb-5">
                        <label className="block text-[11px] font-extrabold uppercase tracking-[0.12em] text-[#535B54] mb-2">
                            Additional comments
                        </label>
                        <textarea
                            value={notes}
                            onChange={(e) => setNotes(e.target.value)}
                            placeholder="Please share details for Other reason..."
                            disabled={submitting}
                            className="w-full h-[112px] rounded-[14px] bg-[#EEF0EE] border border-[#C9D0C9] px-4 py-3 text-[14px] text-[#272C27] placeholder:text-[#859188] resize-none outline-none focus:border-[#0A8F61]"
                        />
                    </div>
                )}

                {error && (
                    <div className="text-sm text-red-600 bg-red-50 border border-red-100 rounded-xl px-3 py-2 mb-4">
                        {error}
                    </div>
                )}

                <div className="mt-6 space-y-3">
                    <button
                        type="button"
                        onClick={handleConfirm}
                        disabled={submitting || !selectedReason}
                        className="w-full h-12 rounded-[13px] bg-[#C8141A] text-white text-[16px] font-semibold hover:bg-[#ac1116] transition-colors flex items-center justify-center gap-2 disabled:opacity-60"
                    >
                        {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                        Cancel Consultation
                    </button>

                    <button
                        type="button"
                        onClick={onClose}
                        disabled={submitting}
                        className="w-full h-12 rounded-[13px] bg-[#DADDE1] text-[#232723] text-[16px] font-semibold hover:bg-[#cfd3d8] transition-colors"
                    >
                        Keep Appointment
                    </button>
                </div>
            </div>
        </div>
    );
}

function RequestMessageModal({
    initialOtherMessage,
    existingMessage,
    sending,
    onClose,
    onSubmit,
}: {
    initialOtherMessage: string;
    existingMessage?: string | null;
    sending: boolean;
    onClose: () => void;
    onSubmit: (kind: RequestMessageKind, message: string) => Promise<void>;
}) {
    const [requestKind, setRequestKind] = useState<RequestMessageKind>('resume');
    const [otherMessage, setOtherMessage] = useState(initialOtherMessage);

    const isResumeRequest = requestKind === 'resume';
    const messageToSend = isResumeRequest ? RESUME_REQUEST_MESSAGE : otherMessage.trim();
    const canSend = isResumeRequest || Boolean(otherMessage.trim());

    return (
        <div
            className="fixed inset-0 z-[10050] bg-black/40 backdrop-blur-[1px] p-4 flex items-center justify-center"
            onClick={onClose}
        >
            <div
                className="w-full max-w-2xl bg-white rounded-3xl shadow-2xl p-6 max-h-[calc(100vh-2rem)] overflow-y-auto"
                onClick={(event) => event.stopPropagation()}
            >
                <div className="flex items-center justify-between mb-2">
                    <h2 className="text-xl font-bold text-slate-900">Send Request to Student</h2>
                    <button type="button" onClick={onClose} className="text-slate-400 hover:text-slate-600">
                        <X className="w-5 h-5" />
                    </button>
                </div>

                <p className="text-sm text-slate-500 mb-5">
                    Choose request type and send it to the student.
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-4">
                    <button
                        type="button"
                        onClick={() => setRequestKind('resume')}
                        className={`rounded-2xl border p-4 text-left transition-colors ${
                            requestKind === 'resume'
                                ? 'border-emerald-300 bg-emerald-50'
                                : 'border-slate-200 hover:bg-slate-50'
                        }`}
                    >
                        <p className="text-sm font-semibold text-slate-900 mb-1">Resume Request</p>
                        <p className="text-xs text-slate-500">Send a predefined resume request message.</p>
                    </button>

                    <button
                        type="button"
                        onClick={() => setRequestKind('other')}
                        className={`rounded-2xl border p-4 text-left transition-colors ${
                            requestKind === 'other'
                                ? 'border-emerald-300 bg-emerald-50'
                                : 'border-slate-200 hover:bg-slate-50'
                        }`}
                    >
                        <p className="text-sm font-semibold text-slate-900 mb-1">Other Request</p>
                        <p className="text-xs text-slate-500">Write and send a custom request message.</p>
                    </button>
                </div>

                {isResumeRequest ? (
                    <div className="rounded-xl border border-emerald-100 bg-emerald-50 p-4 mb-4">
                        <p className="text-[11px] font-bold uppercase tracking-wide text-emerald-700 mb-2">
                            Message Preview
                        </p>
                        <p className="text-sm text-emerald-900">{RESUME_REQUEST_MESSAGE}</p>
                    </div>
                ) : (
                    <div className="mb-4">
                        <label className="block text-[11px] font-bold uppercase tracking-wide text-slate-400 mb-2">
                            Custom Message
                        </label>
                        <textarea
                            value={otherMessage}
                            onChange={(e) => setOtherMessage(e.target.value)}
                            placeholder="Type your request for the student..."
                            className="w-full h-32 rounded-xl border border-slate-200 p-3 text-sm outline-none focus:ring-2 focus:ring-emerald-100 focus:border-emerald-300 resize-none"
                        />
                    </div>
                )}

                <div className="rounded-xl bg-slate-50 border border-slate-100 p-3 text-xs text-slate-500 mb-4">
                    {existingMessage?.trim()
                        ? 'Last sent message is shown on the consultation details card.'
                        : 'No previous message has been sent for this consultation.'}
                </div>

                <div className="grid grid-cols-2 gap-3">
                    <button
                        type="button"
                        onClick={onClose}
                        className="rounded-xl border border-slate-200 py-3 font-semibold text-slate-700 hover:bg-slate-50"
                    >
                        Cancel
                    </button>
                    <button
                        type="button"
                        onClick={() => onSubmit(requestKind, messageToSend)}
                        disabled={sending || !canSend}
                        className="rounded-xl bg-[#00A16A] text-white py-3 font-semibold hover:bg-[#008A59] disabled:opacity-60 disabled:cursor-not-allowed"
                    >
                        {sending ? 'Sending...' : 'Send Request'}
                    </button>
                </div>
            </div>
        </div>
    );
}

export default function ConsultantScheduledDetails() {
    const { getToken } = useAuth();
    const { showToast } = useToast();
    const [searchParams] = useSearchParams();

    const [loading, setLoading] = useState(true);
    const [consultation, setConsultation] = useState<ConsultationData | null>(null);
    const [error, setError] = useState('');
    const [activeModal, setActiveModal] = useState<ModalType>('none');
    const [avatarLoadFailed, setAvatarLoadFailed] = useState(false);
    const [studentMessageText, setStudentMessageText] = useState('');
    const [messageSubmitting, setMessageSubmitting] = useState(false);

    const consultationId = Number(searchParams.get('id'));

    const fetchConsultation = useCallback(async () => {
        if (!Number.isFinite(consultationId) || consultationId <= 0) {
            setLoading(false);
            setConsultation(null);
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

            const res = await axios.get(
                getApiUrl(`/api/consultations/consultant/sessions/${consultationId}`),
                {
                    headers: { Authorization: `Bearer ${token}` },
                },
            );

            setConsultation(res.data as ConsultationData);
            setAvatarLoadFailed(false);
        } catch (err: any) {
            console.error('[ConsultantScheduledDetails] failed to load session', err);
            setError(err?.response?.data?.message || 'Unable to load consultation details.');
            setConsultation(null);
        } finally {
            setLoading(false);
        }
    }, [consultationId, getToken]);

    useEffect(() => {
        fetchConsultation();
    }, [fetchConsultation]);

    useEffect(() => {
        if (!consultation) {
            setStudentMessageText('');
            return;
        }

        const existingMessage = consultation.consultant_message?.trim();
        if (existingMessage) {
            if (existingMessage.toLowerCase() === RESUME_REQUEST_MESSAGE.toLowerCase()) {
                setStudentMessageText('');
            } else {
                setStudentMessageText(existingMessage);
            }
            return;
        }

        setStudentMessageText('');
    }, [consultation?.id, consultation?.consultant_message, consultation?.resume_url]);

    const handleSendStudentMessage = async (
        messageInput: string,
        requestKind: RequestMessageKind,
    ) => {
        if (!consultation) return;

        const trimmed = messageInput.trim();
        if (!trimmed) {
            showToast('Please enter a message before sending.', 'error');
            return;
        }

        setMessageSubmitting(true);
        try {
            const token = await getToken();
            if (!token) {
                showToast('Unable to authenticate your request.', 'error');
                return;
            }

            const hadExistingMessage = Boolean(consultation.consultant_message?.trim());

            await axios.patch(
                getApiUrl(`/api/consultations/consultant/sessions/${consultation.id}/message`),
                { message: trimmed },
                { headers: { Authorization: `Bearer ${token}` } },
            );

            await fetchConsultation();
            if (requestKind === 'resume') {
                showToast('Resume request sent to student.', 'success');
            } else {
                showToast(
                    hadExistingMessage
                        ? 'Message updated and sent to student.'
                        : 'Message sent to student.',
                    'success',
                );
            }
            setActiveModal('none');
        } catch (err: any) {
            const msg = err?.response?.data?.message || 'Failed to send message.';
            showToast(msg, 'error');
        } finally {
            setMessageSubmitting(false);
        }
    };

    const canEditSession = useMemo(() => {
        if (!consultation) return false;
        const editableStatuses: number[] = [
            STATUS.PENDING,
            STATUS.ACCEPTED,
            STATUS.RESCHEDULED,
            STATUS.RESCHEDULE_REQUESTED,
        ];
        return editableStatuses.includes(consultation.status);
    }, [consultation]);

    if (loading) {
        return (
            <div className="min-h-screen bg-[#F5F6EF]">
                <DashboardNavbar />
                <div className="h-[70vh] flex items-center justify-center">
                    <Loader2 className="w-9 h-9 animate-spin text-[#008459]" />
                </div>
            </div>
        );
    }

    if (!consultation) {
        return (
            <div className="min-h-screen bg-[#F5F6EF]">
                <DashboardNavbar />
                <main className="max-w-245 mx-auto px-4 sm:px-6 lg:px-8 py-12">
                    <Link
                        to="/consultant/profile/dashboard"
                        className="inline-flex items-center gap-1 text-[#008459] font-semibold mb-5"
                    >
                        <ChevronLeft className="w-4 h-4" />
                        Back to Dashboard
                    </Link>

                    <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-8 text-center">
                        <h1 className="text-2xl font-bold text-slate-900 mb-2">Consultation not found</h1>
                        <p className="text-slate-500">
                            {error || 'The selected consultation does not exist or is unavailable.'}
                        </p>
                    </div>
                </main>
            </div>
        );
    }

    const studentName = `${consultation.user?.first_name || ''} ${consultation.user?.last_name || ''}`.trim() || 'Student';
    const serviceName = consultation.service?.service || consultation.service?.title || 'Consultation';
    const showStudentAvatar = Boolean(consultation.user?.avatar) && !avatarLoadFailed;

    return (
        <div className="min-h-screen bg-[#F5F6EF] pb-12">
            <DashboardNavbar />

            <main className="max-w-275 mx-auto px-4 sm:px-6 lg:px-8 py-8">
                <Link
                    to="/consultant/profile/dashboard"
                    className="inline-flex items-center gap-1 text-[#008459] font-semibold mb-6"
                >
                    <ChevronLeft className="w-4 h-4" />
                    Back to Dashboard
                </Link>

                <h1 className="text-3xl font-bold text-slate-900 mb-1">Consultation Details</h1>
                <p className="text-sm text-slate-500 mb-6">Review and manage this scheduled consultation.</p>

                <section className="bg-white rounded-3xl border border-slate-100 shadow-sm p-6 md:p-7">
                    <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-6 mb-6">
                        <div className="flex items-center gap-4">
                            {showStudentAvatar ? (
                                <img
                                    src={consultation.user?.avatar}
                                    alt={studentName}
                                    onError={() => setAvatarLoadFailed(true)}
                                    className="w-20 h-20 rounded-2xl object-cover border border-slate-100"
                                />
                            ) : (
                                <div className="w-20 h-20 rounded-2xl border border-emerald-200 bg-emerald-50 text-emerald-700 font-bold text-xl flex items-center justify-center">
                                    {getInitials(studentName)}
                                </div>
                            )}
                            <div>
                                <h2 className="text-2xl font-bold text-slate-900">{studentName}</h2>
                                <p className="text-slate-500 text-sm">{consultation.user?.email || 'No email provided'}</p>
                                <span className="inline-flex mt-3 px-3 py-1 rounded-lg bg-emerald-50 text-emerald-700 text-xs font-semibold">
                                    {serviceName}
                                </span>
                            </div>
                        </div>

                        <span className={`self-start px-3 py-1.5 rounded-full text-xs font-bold uppercase tracking-wide ${statusPill(consultation.status)}`}>
                            {statusLabel(consultation.status)}
                        </span>
                    </div>

                    <div className="rounded-2xl bg-white border border-slate-100 shadow-sm overflow-hidden mb-7">
                        <div className="grid grid-cols-1 lg:grid-cols-[1fr_360px]">
                            <div className="p-5 border-r-0 lg:border-r border-slate-100">
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-4">
                                    <div className="rounded-xl border border-slate-100 bg-slate-50 p-4">
                                        <p className="text-[11px] uppercase tracking-wide font-bold text-slate-400 mb-1">Date</p>
                                        <p className="text-sm font-semibold text-slate-900">
                                            {formatUtcToLocal(consultation.scheduled_at, { format: 'MMM D, YYYY', fallback: '' })}
                                        </p>
                                    </div>
                                    <div className="rounded-xl border border-slate-100 bg-slate-50 p-4">
                                        <p className="text-[11px] uppercase tracking-wide font-bold text-slate-400 mb-1">Time</p>
                                        <p className="text-sm font-semibold text-slate-900 inline-flex items-center gap-2">
                                            <Clock3 className="w-4 h-4 text-slate-500" />
                                            {formatUtcToLocal(consultation.scheduled_at, { format: 'hh:mm A', fallback: '' })}
                                        </p>
                                    </div>
                                    <div className="rounded-xl border border-slate-100 bg-slate-50 p-4">
                                        <p className="text-[11px] uppercase tracking-wide font-bold text-slate-400 mb-1">Duration</p>
                                        <p className="text-sm font-semibold text-slate-900">{consultation.duration_min} minutes</p>
                                    </div>
                                    <div className="rounded-xl border border-slate-100 bg-slate-50 p-4">
                                        <p className="text-[11px] uppercase tracking-wide font-bold text-slate-400 mb-1">Meeting</p>
                                        <p className="text-sm font-semibold text-slate-900 inline-flex items-center gap-2">
                                            <Video className="w-4 h-4 text-slate-500" />
                                            {consultation.meeting_link ? 'Meeting Link Ready' : 'Link Not Available'}
                                        </p>
                                    </div>
                                </div>

                                <div className="rounded-xl bg-emerald-50 border border-emerald-100 p-4 mb-4">
                                    <p className="text-[11px] uppercase tracking-wide font-bold text-emerald-700 mb-2">
                                        Notes from Student
                                    </p>
                                    <p className="text-sm text-emerald-900">
                                        {consultation.notes_from_user || 'No additional notes were shared for this session.'}
                                    </p>
                                </div>

                                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                                    <p className="text-[11px] uppercase tracking-wide font-bold text-slate-400 mb-2">
                                        Student Resume
                                    </p>
                                    {consultation.resume_url ? (
                                        <a
                                            href={toDownloadableResumeUrl(consultation.resume_url)}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#008459] text-white text-sm font-semibold hover:bg-[#006f4a] transition-colors"
                                        >
                                            <FileText className="w-4 h-4" />
                                            View Resume
                                        </a>
                                    ) : (
                                        <p className="text-sm text-slate-500">The student has not uploaded a resume yet.</p>
                                    )}
                                </div>
                            </div>

                            <div className="p-5 bg-[#FAFBFC] border-t lg:border-t-0 border-slate-100 flex flex-col min-h-full">
                                <div className="flex items-center gap-2 mb-3">
                                    <MessageSquare className="w-4 h-4 text-slate-400" />
                                    <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
                                        Request Message to Student
                                    </p>
                                    <span className="text-[10px] text-slate-400 ml-auto">Visible to Student</span>
                                </div>

                                <p className="text-xs text-slate-500 mb-3 leading-relaxed">
                                    Send a predefined resume request or write a custom request in a popup.
                                </p>

                                <div className="rounded-xl border border-slate-200 bg-white p-3 text-sm text-slate-700 min-h-[120px] mb-4">
                                    {consultation.consultant_message?.trim() ? (
                                        <p className="whitespace-pre-wrap break-words">
                                            {consultation.consultant_message}
                                        </p>
                                    ) : (
                                        <p className="text-slate-400">No request message sent yet.</p>
                                    )}
                                </div>

                                <button
                                    type="button"
                                    onClick={() => setActiveModal('request-message')}
                                    className="w-full rounded-xl bg-[#00A16A] text-white text-sm font-semibold py-2.5 hover:bg-[#008A59] transition-colors inline-flex items-center justify-center gap-2"
                                >
                                    <MessageSquare className="w-4 h-4" />
                                    Open Request Popup
                                </button>

                                <p className="mt-3 text-[11px] text-slate-400 leading-relaxed">
                                    Popup options: Resume Request or Other Request.
                                </p>
                            </div>
                        </div>
                    </div>

                    <div className="flex flex-col sm:flex-row gap-3">
                        <button
                            type="button"
                            onClick={() => {
                                if (consultation.meeting_link) {
                                    window.open(consultation.meeting_link, '_blank', 'noopener,noreferrer');
                                }
                            }}
                            disabled={!consultation.meeting_link}
                            className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-[#008459] text-white py-3 font-bold hover:bg-[#006f4a] disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                            <Video className="w-4 h-4" />
                            Start Meeting
                        </button>

                        <button
                            type="button"
                            onClick={() => setActiveModal('reschedule')}
                            disabled={!canEditSession}
                            className="flex-1 rounded-xl border border-slate-200 py-3 font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                            Reschedule
                        </button>

                        <button
                            type="button"
                            onClick={() => setActiveModal('cancel')}
                            disabled={!canEditSession}
                            className="flex-1 rounded-xl border border-red-200 text-red-600 py-3 font-semibold hover:bg-red-50 disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                            Cancel
                        </button>
                    </div>

                    {!consultation.meeting_link && (
                        <div className="mt-4 rounded-xl bg-amber-50 border border-amber-100 px-3 py-2 text-xs text-amber-700 inline-flex items-center gap-2">
                            <Info className="w-4 h-4" />
                            Meeting link is not available for this consultation yet.
                        </div>
                    )}
                </section>
            </main>

            {activeModal === 'reschedule' && (
                <RescheduleModal
                    consultation={consultation}
                    onClose={() => setActiveModal('none')}
                    onSuccess={fetchConsultation}
                    getToken={getToken}
                    showToast={showToast}
                />
            )}

            {activeModal === 'cancel' && (
                <CancelModal
                    consultationId={consultation.id}
                    onClose={() => setActiveModal('none')}
                    onSuccess={fetchConsultation}
                    getToken={getToken}
                    showToast={showToast}
                />
            )}

            {activeModal === 'request-message' && (
                <RequestMessageModal
                    initialOtherMessage={studentMessageText}
                    existingMessage={consultation.consultant_message}
                    sending={messageSubmitting}
                    onClose={() => setActiveModal('none')}
                    onSubmit={async (kind, message) => {
                        if (kind === 'other') {
                            setStudentMessageText(message);
                        }
                        await handleSendStudentMessage(message, kind);
                    }}
                />
            )}

        </div>
    );
}
