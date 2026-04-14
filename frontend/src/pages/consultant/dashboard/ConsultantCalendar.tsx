import { useAuth } from '@clerk/clerk-react';
import axios from 'axios';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import {
    Calendar as CalendarIcon,
    ChevronLeft,
    ChevronRight,
    Loader2,
    Search,
} from 'lucide-react';
import DashboardNavbar from '../../../components/layout/DashboardNavbar';
import { API_ENDPOINTS, getApiUrl } from '../../../config/api';
import { formatUtcToLocal, parseUtcTimestamp } from '../../../lib/dateTime';

interface ConsultantSession {
    id: number;
    scheduled_at: string;
    duration_min: number;
    status: number;
    student_name: string;
    service_name: string;
}

interface SessionLayout extends ConsultantSession {
    start: Date;
    end: Date;
    laneIndex: number;
    laneCount: number;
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

const HOUR_HEIGHT = 56;
const START_HOUR = 0;
const END_HOUR = 23;
const SCROLL_TO_HOUR = 7; // auto-scroll target on load (7 AM)

const toDateKey = (date: Date) => {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
};

const sameDay = (a: Date, b: Date) => {
    return (
        a.getFullYear() === b.getFullYear() &&
        a.getMonth() === b.getMonth() &&
        a.getDate() === b.getDate()
    );
};

const isCancelledStatus = (status: number) => {
    return status === STATUS.CANCELLED || status === STATUS.REJECTED;
};

const statusCardClass = (status: number) => {
    if (status === STATUS.ACCEPTED || status === STATUS.RESCHEDULED || status === STATUS.PENDING) {
        return 'bg-[#059669] text-white border border-[#047857]';
    }
    if (status === STATUS.COMPLETED) {
        return 'bg-emerald-50 text-emerald-700 border border-emerald-100';
    }
    if (status === STATUS.RESCHEDULE_REQUESTED) {
        return 'bg-amber-400 text-slate-900 border border-amber-500';
    }
    if (isCancelledStatus(status)) {
        return 'bg-[#CBD2D3] text-[#4B5563] border border-[#BAC2C3]';
    }
    return 'bg-slate-100 text-slate-700 border border-slate-200';
};

const statusLabel = (status: number) => {
    if (status === STATUS.ACCEPTED) return 'Scheduled';
    if (status === STATUS.RESCHEDULED) return 'Rescheduled';
    if (status === STATUS.COMPLETED) return 'Completed';
    if (status === STATUS.CANCELLED) return 'Cancelled';
    if (status === STATUS.REJECTED) return 'Rejected';
    if (status === STATUS.PENDING) return 'Pending';
    if (status === STATUS.RESCHEDULE_REQUESTED) return 'Reschedule Requested';
    if (status === STATUS.REFUND_REQUESTED) return 'Refund';
    return 'Unknown';
};

const formatHourLabel = (hour: number) => {
    return `${hour % 12 || 12}${hour < 12 ? 'AM' : 'PM'}`;
};

const getSessionTimes = (session: ConsultantSession) => {
    const start = parseUtcTimestamp(session.scheduled_at)?.toDate();
    if (!start) {
        return null;
    }

    const end = new Date(start.getTime() + session.duration_min * 60000);
    return { start, end };
};

const buildDayLayouts = (daySessions: ConsultantSession[]): SessionLayout[] => {
    const sorted = [...daySessions]
        .map((session) => {
            const times = getSessionTimes(session);
            if (!times) {
                return null;
            }

            return {
                ...session,
                start: times.start,
                end: times.end,
                laneIndex: 0,
                laneCount: 1,
            } as SessionLayout;
        })
        .filter((session): session is SessionLayout => Boolean(session))
        .sort((a, b) => a.start.getTime() - b.start.getTime());

    const laneEndTimes: number[] = [];
    const activeLayouts: SessionLayout[] = [];

    const overlaps = (a: SessionLayout, b: SessionLayout) => {
        return a.start.getTime() < b.end.getTime() && a.end.getTime() > b.start.getTime();
    };

    sorted.forEach((session) => {
        for (let i = activeLayouts.length - 1; i >= 0; i -= 1) {
            if (activeLayouts[i].end.getTime() <= session.start.getTime()) {
                activeLayouts.splice(i, 1);
            }
        }

        let laneIndex = laneEndTimes.findIndex((endTime) => endTime <= session.start.getTime());
        if (laneIndex === -1) {
            laneIndex = laneEndTimes.length;
            laneEndTimes.push(session.end.getTime());
        } else {
            laneEndTimes[laneIndex] = session.end.getTime();
        }

        session.laneIndex = laneIndex;
        activeLayouts.push(session);
    });

    const overlapGroups: SessionLayout[][] = [];
    sorted.forEach((session) => {
        const group = overlapGroups.find((items) => items.some((item) => overlaps(item, session)));
        if (group) {
            group.push(session);
        } else {
            overlapGroups.push([session]);
        }
    });

    overlapGroups.forEach((group) => {
        const laneCount = Math.max(...group.map((item) => item.laneIndex)) + 1;
        group.forEach((item) => {
            item.laneCount = laneCount;
        });
    });

    return sorted;
};

export default function ConsultantCalendar() {
    const { getToken } = useAuth();

    const [loading, setLoading] = useState(true);
    const [sessions, setSessions] = useState<ConsultantSession[]>([]);
    const [selectedDate, setSelectedDate] = useState(new Date());
    const [currentMonth, setCurrentMonth] = useState(new Date());
    const [search, setSearch] = useState('');
    const gridScrollRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const load = async () => {
            try {
                const token = await getToken();
                if (!token) {
                    setLoading(false);
                    return;
                }

                const res = await axios.get(getApiUrl(API_ENDPOINTS.consultations.consultantSessions), {
                    headers: { Authorization: `Bearer ${token}` },
                });

                const normalized: ConsultantSession[] = Array.isArray(res.data)
                    ? res.data.map((row: any) => ({
                        id: Number(row.id),
                        scheduled_at: row.scheduled_at,
                        duration_min: Number(row.duration_min || 50),
                        status: Number(row.status || STATUS.PENDING),
                        student_name: `${row.user?.first_name || ''} ${row.user?.last_name || ''}`.trim() || 'Student',
                        service_name: row.service?.service || row.service?.title || 'Consultation',
                    }))
                    : [];

                setSessions(normalized);
            } catch (error) {
                console.error('[ConsultantCalendar] failed to load sessions', error);
            } finally {
                setLoading(false);
            }
        };

        load();
    }, [getToken]);

    // Auto-scroll the time grid to SCROLL_TO_HOUR after data loads
    useEffect(() => {
        if (!loading && gridScrollRef.current) {
            gridScrollRef.current.scrollTop = SCROLL_TO_HOUR * HOUR_HEIGHT;
        }
    }, [loading]);

    const filteredSessions = useMemo(() => {
        const query = search.trim().toLowerCase();
        if (!query) return sessions;
        return sessions.filter((session) => {
            const hay = `${session.student_name} ${session.service_name}`.toLowerCase();
            return hay.includes(query);
        });
    }, [search, sessions]);

    const weekDays = useMemo(() => {
        const start = new Date(selectedDate);
        const day = start.getDay();
        const mondayOffset = (day + 6) % 7;
        start.setDate(start.getDate() - mondayOffset);
        start.setHours(0, 0, 0, 0);

        return Array.from({ length: 7 }).map((_, index) => {
            const next = new Date(start);
            next.setDate(start.getDate() + index);
            return next;
        });
    }, [selectedDate]);

    const appointmentMap = useMemo(() => {
        const map = new Map<string, ConsultantSession[]>();
        filteredSessions.forEach((session) => {
            const when = parseUtcTimestamp(session.scheduled_at)?.toDate();
            if (!when) {
                return;
            }
            const key = toDateKey(when);
            const list = map.get(key) || [];
            list.push(session);
            map.set(key, list);
        });

        map.forEach((value) => {
            value.sort(
                (a, b) => new Date(a.scheduled_at).getTime() - new Date(b.scheduled_at).getTime(),
            );
        });

        return map;
    }, [filteredSessions]);

    const appointmentLayoutMap = useMemo(() => {
        const map = new Map<string, SessionLayout[]>();

        appointmentMap.forEach((daySessions, key) => {
            map.set(key, buildDayLayouts(daySessions));
        });

        return map;
    }, [appointmentMap]);

    const monthStats = useMemo(() => {
        const allKeys = new Set<string>();
        sessions.forEach((session) => {
            allKeys.add(toDateKey(new Date(session.scheduled_at)));
        });
        return allKeys;
    }, [sessions]);

    const renderMiniCalendar = () => {
        const year = currentMonth.getFullYear();
        const month = currentMonth.getMonth();
        const first = new Date(year, month, 1).getDay();
        const total = new Date(year, month + 1, 0).getDate();

        const monthLabel = currentMonth.toLocaleString(undefined, {
            month: 'long',
            year: 'numeric',
        });

        const cells: ReactNode[] = [];

        for (let i = 0; i < first; i += 1) {
            cells.push(<div key={`blank-${i}`} className="h-9 w-9" />);
        }

        for (let day = 1; day <= total; day += 1) {
            const date = new Date(year, month, day);
            const key = toDateKey(date);
            const hasSession = monthStats.has(key);
            const isSelected = sameDay(date, selectedDate);

            cells.push(
                <button
                    type="button"
                    key={key}
                    onClick={() => setSelectedDate(date)}
                    className={`h-9 w-9 rounded-full text-xs font-semibold transition-colors relative ${
                        isSelected
                            ? 'bg-panda-green text-white'
                            : 'text-slate-700 hover:bg-slate-100'
                    }`}
                >
                    {day}
                    {!isSelected && hasSession && (
                        <span className="absolute bottom-1 left-1/2 -translate-x-1/2 w-1.5 h-1.5 rounded-full bg-panda-green" />
                    )}
                </button>,
            );
        }

        return (
            <div className="bg-white rounded-2xl border border-[#E8EAE0] p-4 shadow-[0_2px_10px_rgba(15,23,42,0.04)]">
                <div className="flex items-center justify-between mb-4">
                    <h3 className="text-sm font-bold text-slate-800">{monthLabel}</h3>
                    <div className="flex items-center gap-1">
                        <button
                            type="button"
                            onClick={() => setCurrentMonth((prev) => new Date(prev.getFullYear(), prev.getMonth() - 1, 1))}
                            className="w-7 h-7 rounded-md hover:bg-slate-100 text-slate-500 inline-flex items-center justify-center"
                        >
                            <ChevronLeft className="w-4 h-4" />
                        </button>
                        <button
                            type="button"
                            onClick={() => setCurrentMonth((prev) => new Date(prev.getFullYear(), prev.getMonth() + 1, 1))}
                            className="w-7 h-7 rounded-md hover:bg-slate-100 text-slate-500 inline-flex items-center justify-center"
                        >
                            <ChevronRight className="w-4 h-4" />
                        </button>
                    </div>
                </div>

                <div className="grid grid-cols-7 gap-1 text-center mb-1">
                    {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((day) => (
                        <span key={day} className="text-[10px] font-bold text-slate-400">
                            {day}
                        </span>
                    ))}
                </div>

                <div className="grid grid-cols-7 gap-1">{cells}</div>
            </div>
        );
    };

    if (loading) {
        return (
            <div className="min-h-screen bg-[#F2F3E8]">
                <DashboardNavbar />
                <div className="h-[65vh] flex items-center justify-center">
                    <Loader2 className="w-9 h-9 animate-spin text-panda-green" />
                </div>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-[#F2F3E8]">
            <DashboardNavbar />

            <main className="max-w-330 mx-auto px-4 sm:px-6 lg:px-8 py-8">
                <div className="flex items-center gap-2 mb-5">
                    <CalendarIcon className="w-4.5 h-4.5 text-panda-green" />
                    <h1 className="text-[32px] font-bold text-slate-800 leading-tight">Consultation Calendar</h1>
                </div>

                <section className="bg-white border border-[#E4E7DD] rounded-xl p-3 shadow-[0_2px_14px_rgba(15,23,42,0.04)]">
                    <div className="flex flex-col xl:flex-row gap-4">
                        <aside className="xl:w-66.25 shrink-0 xl:border-r xl:border-[#ECEEE5] xl:pr-4">
                            {renderMiniCalendar()}

                            <div className="mt-4">
                                <p className="text-[11px] text-slate-500 mb-2">Meet with...</p>
                                <div className="relative">
                                    <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                                    <input
                                        value={search}
                                        onChange={(e) => setSearch(e.target.value)}
                                        placeholder="Search for people"
                                        className="w-full h-8 rounded-md border border-[#E6E8DF] bg-[#F5F7F2] pl-8 pr-3 text-[11px] text-slate-600 outline-none focus:ring-2 focus:ring-emerald-100 focus:border-emerald-300"
                                    />
                                </div>
                            </div>
                        </aside>

                        <div className="flex-1 relative overflow-hidden">
                            <div className="hidden xl:flex absolute right-2 top-3 z-10 flex-col gap-2">
                                <button type="button" className="w-5 h-5 rounded-full bg-[#FACC15]" aria-label="calendar-state" />
                                <button type="button" className="w-5 h-5 rounded-full bg-[#3B82F6]" aria-label="calendar-state" />
                                <button type="button" className="w-5 h-5 rounded-full border border-[#D7DCE0] text-[#94A3B8] text-xs leading-none">+</button>
                            </div>

                            <div className="overflow-x-auto">
                                <div className="min-w-[700px] rounded-[10px] border border-[#ECEEE5] overflow-hidden">
                                    <div className="grid grid-cols-[64px_repeat(7,minmax(0,1fr))] border-b border-[#ECEEE5] bg-[#FBFCFA]">
                                        <div className="h-14 border-r border-[#ECEEE5]" />
                                        {weekDays.map((day) => (
                                            <button
                                                type="button"
                                                key={toDateKey(day)}
                                                onClick={() => setSelectedDate(new Date(day))}
                                                className="h-14 text-center border-r last:border-r-0 border-[#ECEEE5] hover:bg-[#F6F8F3]"
                                            >
                                                <p className="text-[9px] uppercase tracking-wide font-semibold text-slate-400">
                                                    {day.toLocaleDateString(undefined, { weekday: 'short' })}
                                                </p>
                                                <div
                                                    className={`w-6 h-6 mt-1 mx-auto rounded-full inline-flex items-center justify-center text-xs font-semibold ${
                                                        sameDay(day, selectedDate)
                                                            ? 'bg-panda-green text-white'
                                                            : 'text-slate-700'
                                                    }`}
                                                >
                                                    {day.getDate()}
                                                </div>
                                            </button>
                                        ))}
                                    </div>

                                    <div
                                        ref={gridScrollRef}
                                        className="grid grid-cols-[64px_repeat(7,minmax(0,1fr))] max-h-[600px] overflow-y-auto"
                                        style={{ scrollbarGutter: 'stable' }}
                                    >
                                        <div className="border-r border-[#ECEEE5] bg-[#FAFBF8]">
                                            {Array.from({ length: END_HOUR - START_HOUR + 1 }).map((_, index) => {
                                                const hour = START_HOUR + index;
                                                return (
                                                    <div
                                                        key={hour}
                                                        className="h-12 pr-3 text-[10px] font-semibold text-slate-500 border-b border-[#F0F1EC] text-right flex items-start justify-end pt-0.5"
                                                    >
                                                        {formatHourLabel(hour)}
                                                    </div>
                                                );
                                            })}
                                        </div>

                                        {weekDays.map((day) => {
                                            const key = toDateKey(day);
                                            const daySessions = appointmentLayoutMap.get(key) || [];
                                            const gridHeight = (END_HOUR - START_HOUR + 1) * HOUR_HEIGHT;

                                            return (
                                                <div key={key} className="relative border-r border-[#ECEEE5] last:border-r-0 bg-white">
                                                    {Array.from({ length: END_HOUR - START_HOUR + 1 }).map((_, index) => (
                                                        <div
                                                            key={`${key}-line-${index}`}
                                                            className="h-12 border-b border-[#F0F1EC]"
                                                        />
                                                    ))}

                                                    {daySessions.map((session) => {
                                                        const start = session.start;
                                                        const end = session.end;
                                                        const hour = start.getHours();
                                                        const minutes = start.getMinutes();
                                                        const rawTop = (hour - START_HOUR + minutes / 60) * HOUR_HEIGHT;
                                                        const rawHeight = Math.max(64, (session.duration_min / 60) * HOUR_HEIGHT);
                                                        const top = Math.max(2, Math.min(rawTop, gridHeight - 52));
                                                        const height = Math.max(52, Math.min(rawHeight, gridHeight - top - 2));
                                                        const laneGap = 6;
                                                        const laneWidth = Math.max(100 / Math.max(session.laneCount, 1), 33);
                                                        const leftPercent = Math.min(session.laneIndex * laneWidth, 100 - laneWidth);
                                                        const cardWidth = Math.max(laneWidth - laneGap, 32);
                                                        const compactCard = session.laneCount >= 3 || cardWidth < 42 || height < 70;

                                                        if (top > gridHeight) {
                                                            return null;
                                                        }

                                                        const cancelled = isCancelledStatus(session.status);

                                                        return (
                                                            <Link
                                                                key={session.id}
                                                                to={`/consultant/profile/scheduled?id=${session.id}`}
                                                                className={`absolute rounded-md px-2 py-1.5 shadow-[0_2px_8px_rgba(15,23,42,0.08)] transition-transform hover:scale-[1.01] ${statusCardClass(session.status)}`}
                                                                style={{
                                                                    top: `${top}px`,
                                                                    left: `${leftPercent}%`,
                                                                    width: `calc(${cardWidth}% - ${laneGap}px)`,
                                                                    minHeight: `${height}px`,
                                                                    zIndex: session.laneIndex + 1,
                                                                }}
                                                            >
                                                                <div className="flex items-center gap-1.5 mb-1 min-w-0">
                                                                    <span className="w-3.5 h-3.5 rounded-full bg-white/90 text-[#065F46] text-[8px] font-bold inline-flex items-center justify-center">
                                                                        {session.student_name.charAt(0).toUpperCase()}
                                                                    </span>
                                                                    <p className="text-[9px] font-semibold truncate min-w-0">{session.student_name}</p>
                                                                </div>
                                                                <p className="text-[8px] mt-1 font-semibold opacity-95 bg-white/20 rounded px-1 py-0.5 inline-block max-w-full truncate">
                                                                    {formatUtcToLocal(session.scheduled_at, { format: 'hh:mm A', fallback: '' })}
                                                                    {' '}-{' '}
                                                                    {formatUtcToLocal(end.toISOString(), { format: 'hh:mm A', fallback: '' })}
                                                                </p>

                                                                {cancelled && (
                                                                    <div className="mt-1 text-[8px] font-semibold text-[#DC2626] bg-white/75 border border-[#FCA5A5] rounded px-1 py-0.5 text-center">
                                                                        Consultation Cancelled
                                                                    </div>
                                                                )}

                                                                {!cancelled && !compactCard && (
                                                                    <p className="text-[8px] mt-1 uppercase tracking-wide font-semibold opacity-90 truncate">
                                                                        {statusLabel(session.status)}
                                                                    </p>
                                                                )}

                                                                <div className="mt-1 bg-white text-slate-900 border border-white/70 rounded px-1 py-0.5">
                                                                    <p
                                                                        className={`leading-tight truncate min-w-0 font-semibold ${
                                                                            compactCard ? 'text-[7px]' : 'text-[8px]'
                                                                        }`}
                                                                    >
                                                                        {session.service_name}
                                                                    </p>
                                                                </div>
                                                            </Link>
                                                        );
                                                    })}
                                                </div>
                                            );
                                        })}
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </section>
            </main>
        </div>
    );
}
