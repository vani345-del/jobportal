import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useDispatch, useSelector } from 'react-redux';
import { useAuth } from '@clerk/clerk-react';
import { useNavigate } from 'react-router-dom';
import { fetchEventSource } from '@microsoft/fetch-event-source';
import {
    Bell,
    X,
    Calendar,
    CheckCircle2,
    XCircle,
    RefreshCw,
    DollarSign,
    AlertCircle,
    FileText,
} from 'lucide-react';
import type { AppDispatch, RootState } from '../../store';
import {
    fetchNotifications,
    fetchUnreadCount,
    markNotificationRead,
    markAllNotificationsRead,
    addNotification,
} from '../../store/slices/notifications/notificationSlice';
import type { AppNotification } from '../../services/notificationApi';
import { API_BASE_URL } from '../../config/api';

function formatRelative(dateStr: string): string {
    const diff = Date.now() - new Date(dateStr).getTime();
    const mins = Math.floor(diff / 60_000);
    if (mins < 1) return 'Just now';
    if (mins < 60) return `${mins}m Ago`;
    const hours = Math.floor(mins / 60);
    if (hours < 24) return `${hours}h Ago`;
    const days = Math.floor(hours / 24);
    return `${days}d Ago`;
}

function groupByDate(notifications: AppNotification[]): { label: string; items: AppNotification[] }[] {
    const groups: Record<string, AppNotification[]> = {};
    const today = new Date().toDateString();
    for (const n of notifications) {
        const d = new Date(n.delivered_at).toDateString();
        const label = d === today ? 'Today' : 'Earlier';
        if (!groups[label]) groups[label] = [];
        groups[label].push(n);
    }
    // Ensure Today comes first
    const order = ['Today', 'Earlier'];
    return order.filter((l) => groups[l]).map((label) => ({ label, items: groups[label] }));
}

function sanitizeAdminNotificationMessage(message: string): string {
    return message
        .replace(/#\d+\b/g, '')
        .replace(/\s{2,}/g, ' ')
        .replace(/\s+([.,!?;:])/g, '$1')
        .trim();
}

const TYPE_CONFIG: Record<number, {
    bg: string;
    Icon: React.FC<{ size?: number; className?: string }>;
}> = {
    1: { bg: 'bg-green-100', Icon: Calendar },
    2: { bg: 'bg-blue-100', Icon: CheckCircle2 },
    3: { bg: 'bg-red-100', Icon: XCircle },
    4: { bg: 'bg-orange-100', Icon: RefreshCw },
    5: { bg: 'bg-green-100', Icon: DollarSign },
    6: { bg: 'bg-red-100', Icon: AlertCircle },
    7: { bg: 'bg-sky-100', Icon: Calendar },
    8: { bg: 'bg-amber-100', Icon: FileText },
    9: { bg: 'bg-emerald-100', Icon: CheckCircle2 },
    10: { bg: 'bg-rose-100', Icon: XCircle },
    16: { bg: 'bg-indigo-100', Icon: FileText },
};

const DEFAULT_CONFIG = {
    bg: 'bg-gray-100',
    Icon: Bell,
};

function NotificationRow({
    notification,
    onMarkRead,
    onNavigate,
    isAdminView,
}: {
    notification: AppNotification;
    onMarkRead: (id: number) => void;
    onNavigate: (notification: AppNotification) => void;
    isAdminView: boolean;
}) {
    const config = TYPE_CONFIG[notification.notification_type] ?? DEFAULT_CONFIG;
    const { bg, Icon } = config;
    const isUnread = notification.status === 0;

    const rawMessage = notification.message_text ?? notification.email_subject ?? 'Notification';
    const displayMessage = isAdminView
        ? sanitizeAdminNotificationMessage(rawMessage)
        : rawMessage;

    const handleClick = () => {
        // Mark as read if unread
        if (isUnread) {
            onMarkRead(notification.id);
        }
        // Navigate if redirect URL exists
        if (notification.redirect_url) {
            onNavigate(notification);
        }
    };

    return (
        <div
            className={`flex items-start gap-3 px-4 py-4 border-b border-gray-100 last:border-0 bg-white ${notification.redirect_url ? 'cursor-pointer hover:bg-gray-50' : ''
                } transition-colors`}
            onClick={handleClick}
        >
            {/* Avatar */}
            <div className={`relative flex-shrink-0 w-11 h-11 rounded-full ${bg} flex items-center justify-center`}>
                <Icon size={20} className="text-gray-600" />
                {isUnread && (
                    <span className="absolute -top-0.5 -right-0.5 w-3 h-3 rounded-full bg-[#059669] border-2 border-white" />
                )}
            </div>

            {/* Content */}
            <div className="flex-1 min-w-0">
                <p className="text-[13px] font-medium text-gray-800 leading-snug line-clamp-2">
                    {displayMessage || 'Notification'}
                </p>
            </div>

            {/* Time */}
            <span className="flex-shrink-0 text-[11px] text-gray-400 whitespace-nowrap mt-0.5">
                {formatRelative(notification.delivered_at)}
            </span>
        </div>
    );
}

export default function NotificationDropdown() {
    const { getToken, isLoaded, isSignedIn } = useAuth();
    const dispatch = useDispatch<AppDispatch>();
    const navigate = useNavigate();

    const { notifications, unreadCount, loading } = useSelector(
        (state: RootState) => state.notifications,
    );

    const [open, setOpen] = useState(false);
    const [mounted, setMounted] = useState(false);
    const panelRef = useRef<HTMLDivElement>(null);
    const currentRole = String(localStorage.getItem('userRole') || '').trim().toLowerCase();
    const isAdminView = currentRole === 'admin' || currentRole === 'super admin' || currentRole === 'superadmin';

    useEffect(() => {
        setMounted(true);
    }, []);

    // ── SSE: real-time push from server ───────────────────────────────────────
    // Uses @microsoft/fetch-event-source which supports Authorization headers.
    // On every (re)connection we re-fetch the unread count to catch any
    // notifications that arrived while the connection was being established.
    useEffect(() => {
        if (!isLoaded || !isSignedIn) {
            return;
        }

        const ctrl = new AbortController();
        const UNAUTHORIZED_SSE_ERROR = 'SSE_UNAUTHORIZED';

        const connect = async (): Promise<void> => {
            try {
                const token = await getToken({ skipCache: true });
                if (!token || ctrl.signal.aborted) return;

                // Sync badge count on every (re)connect
                dispatch(fetchUnreadCount(token));

                await fetchEventSource(`${API_BASE_URL}/api/notifications/stream`, {
                    headers: { Authorization: `Bearer ${token}` },
                    signal: ctrl.signal,
                    async onopen(response) {
                        if (response.status === 401 || response.status === 403) {
                            // Auth may be stale or missing; stop auto-retries to avoid noisy console errors.
                            throw new Error(UNAUTHORIZED_SSE_ERROR);
                        }
                        if (!response.ok) {
                            throw new Error(`SSE open failed: ${response.status}`);
                        }
                        // Refresh badge on reconnect (may have missed events)
                        const t = await getToken({ skipCache: true });
                        if (t && !ctrl.signal.aborted) dispatch(fetchUnreadCount(t));
                    },
                    onmessage(ev) {
                        if (!ev.data || ev.data === 'heartbeat') return;
                        try {
                            const n = JSON.parse(ev.data) as AppNotification;
                            dispatch(addNotification(n));
                        } catch { /* ignore parse errors */ }
                    },
                    onerror() {
                        // Throw so fetchEventSource stops its internal retry;
                        // our reconnect loop below handles retrying with a fresh token.
                        throw new Error('SSE error');
                    },
                });
            } catch (err: any) {
                if (ctrl.signal.aborted) return; // Intentional abort (unmount)

                // Unauthorized stream attempts should not spin reconnect loops.
                if (err?.message === UNAUTHORIZED_SSE_ERROR) {
                    return;
                }

                // Wait 3s then reconnect — Clerk's getToken() will refresh the JWT
                await new Promise<void>((res) => setTimeout(res, 3_000));
                if (!ctrl.signal.aborted) void connect();
            }
        };

        void connect();
        return () => ctrl.abort();
    }, [dispatch, getToken, isLoaded, isSignedIn]);

    // ── Load list when panel opens (removed auto-mark all read) ──────────────
    useEffect(() => {
        if (!open) return;
        let mounted = true;
        (async () => {
            try {
                const token = await getToken();
                if (!token || !mounted) return;
                // Load the list so the user sees the notifications
                await dispatch(fetchNotifications({ token, page: 1, limit: 20 }));
            } catch { /* silent */ }
        })();
        return () => { mounted = false; };
    }, [open, dispatch, getToken]);

    // ── Close on outside click ────────────────────────────────────────────────
    useEffect(() => {
        if (!open) return;
        const handler = (e: MouseEvent) => {
            if (panelRef.current && !panelRef.current.contains(e.target as Node)) {
                setOpen(false);
            }
        };
        document.addEventListener('mousedown', handler);
        return () => document.removeEventListener('mousedown', handler);
    }, [open]);

    useEffect(() => {
        if (!open) return;

        const onKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                setOpen(false);
            }
        };

        const previousOverflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        document.addEventListener('keydown', onKeyDown);

        return () => {
            document.removeEventListener('keydown', onKeyDown);
            document.body.style.overflow = previousOverflow;
        };
    }, [open]);

    const handleMarkRead = async (id: number) => {
        try {
            const token = await getToken();
            if (token) dispatch(markNotificationRead({ token, id }));
        } catch { /* silent */ }
    };

    const handleMarkAllRead = async () => {
        try {
            const token = await getToken();
            if (token) dispatch(markAllNotificationsRead(token));
        } catch { /* silent */ }
    };

    const handleNavigate = (notification: AppNotification) => {
        if (notification.redirect_url) {
            setOpen(false); // Close the drawer
            navigate(notification.redirect_url);
        }
    };

    const grouped = groupByDate(notifications);

    return (
        <>
            {/* Bell button */}
            <button
                onClick={() => setOpen((v) => !v)}
                className={`relative flex flex-col items-center justify-center min-w-[60px] px-2 xl:px-3 py-2 rounded-lg transition-all duration-200 group
                    ${open ? 'text-[#059669] bg-gray-50' : 'text-gray-500 hover:text-[#059669] hover:bg-gray-50'}`}
                aria-label="Notifications"
            >
                <div className="relative">
                    <Bell
                        size={18}
                        strokeWidth={open ? 2.5 : 2}
                        className={`mb-0.5 transition-transform group-hover:scale-110 ${open ? 'text-[#059669]' : 'text-gray-400 group-hover:text-[#059669]'
                            }`}
                    />
                    {unreadCount > 0 && (
                        <span className="absolute -top-1.5 -right-1.5 min-w-[16px] h-4 px-0.5 rounded-full bg-red-500 text-white text-[9px] font-bold flex items-center justify-center leading-none">
                            {unreadCount > 99 ? '99+' : unreadCount}
                        </span>
                    )}
                </div>
                <span className={`text-[10px] font-medium whitespace-nowrap ${open ? 'font-bold' : ''}`}>
                    Notification
                </span>
            </button>

            {mounted &&
                createPortal(
                    <>
                        {/* Backdrop */}
                        <div
                            className={`fixed inset-0 bg-black/20 z-[2147483645] transition-opacity duration-200 ${open ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'}`}
                            onClick={() => setOpen(false)}
                            aria-hidden={!open}
                        />

                        {/* Drawer panel */}
                        <div
                            ref={panelRef}
                            className={`fixed inset-y-0 right-0 h-[100dvh] w-[360px] max-w-[92vw] bg-white shadow-2xl z-[2147483646] flex flex-col transform transition-transform duration-250 ease-out will-change-transform ${open ? 'translate-x-0 pointer-events-auto' : 'translate-x-full pointer-events-none'}`}
                            style={{ maxHeight: '100dvh' }}
                            aria-hidden={!open}
                        >
                            {/* Header */}
                            <div className="flex items-center justify-between px-5 py-4 border-b border-gray-200 flex-shrink-0">
                                <h2 className="text-[17px] font-bold text-gray-900">Notifications</h2>
                                <div className="flex items-center gap-3">
                                    {unreadCount > 0 && (
                                        <button
                                            onClick={handleMarkAllRead}
                                            className="text-xs text-[#059669] font-medium hover:underline"
                                        >
                                            Mark all read
                                        </button>
                                    )}
                                    <button
                                        onClick={() => setOpen(false)}
                                        className="w-7 h-7 rounded-full flex items-center justify-center hover:bg-gray-100 transition-colors"
                                        aria-label="Close"
                                    >
                                        <X size={16} className="text-gray-600" />
                                    </button>
                                </div>
                            </div>

                            {/* Content */}
                            <div className="flex-1 overflow-y-auto">
                                {loading && notifications.length === 0 ? (
                                    <div className="flex items-center justify-center py-20">
                                        <div className="h-6 w-6 border-2 border-[#059669] border-t-transparent rounded-full animate-spin" />
                                    </div>
                                ) : notifications.length === 0 ? (
                                    <div className="flex flex-col items-center justify-center py-20 text-center px-6">
                                        <div className="w-14 h-14 rounded-full bg-gray-100 flex items-center justify-center mb-3">
                                            <Bell size={24} className="text-gray-300" />
                                        </div>
                                        <p className="text-gray-600 font-medium">No notifications yet</p>
                                        <p className="text-gray-400 text-sm mt-1">We'll notify you when something happens.</p>
                                    </div>
                                ) : (
                                    grouped.map(({ label, items }) => (
                                        <div key={label}>
                                            {/* Section label */}
                                            <p className="px-5 pt-4 pb-1 text-[13px] font-bold text-gray-900">
                                                {label}
                                            </p>
                                            {items.map((n) => (
                                                <NotificationRow
                                                    key={n.id}
                                                    notification={n}
                                                    onMarkRead={handleMarkRead}
                                                    onNavigate={handleNavigate}
                                                    isAdminView={isAdminView}
                                                />
                                            ))}
                                        </div>
                                    ))
                                )}
                            </div>
                        </div>
                    </>,
                    document.body,
                )}
        </>
    );
}
