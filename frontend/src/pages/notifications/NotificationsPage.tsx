import { useEffect, useCallback } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useAuth } from '@clerk/clerk-react';
import { useNavigate } from 'react-router-dom';
import {
    Bell,
    CheckCheck,
    Calendar,
    CheckCircle2,
    XCircle,
    RefreshCw,
    DollarSign,
    AlertCircle,
    FileText,
    ArrowLeft,
} from 'lucide-react';
import DashboardNavbar from '../../components/layout/DashboardNavbar';
import type { AppDispatch, RootState } from '../../store';
import {
    fetchNotifications,
    markNotificationRead,
    markAllNotificationsRead,
    resetNotifications,
} from '../../store/slices/notifications/notificationSlice';
import type { AppNotification } from '../../services/notificationApi';

function formatRelative(dateStr: string): string {
    const diff = Date.now() - new Date(dateStr).getTime();
    const mins = Math.floor(diff / 60_000);
    if (mins < 1) return 'Just now';
    if (mins < 60) return `${mins}m Ago`;
    const hours = Math.floor(mins / 60);
    if (hours < 24) return `${hours}h Ago`;
    const days = Math.floor(hours / 24);
    if (days < 30) return `${days}d Ago`;
    return new Date(dateStr).toLocaleDateString(undefined, {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
    });
}

function groupByDate(
    notifications: AppNotification[],
): { label: string; items: AppNotification[] }[] {
    const groups: Record<string, AppNotification[]> = {};
    const today = new Date().toDateString();
    const yesterday = new Date(Date.now() - 86_400_000).toDateString();

    for (const n of notifications) {
        const d = new Date(n.delivered_at).toDateString();
        const label =
            d === today
                ? 'Today'
                : d === yesterday
                  ? 'Yesterday'
                  : new Date(n.delivered_at).toLocaleDateString(undefined, {
                        day: 'numeric',
                        month: 'long',
                        year: 'numeric',
                    });
        if (!groups[label]) groups[label] = [];
        groups[label].push(n);
    }

    return Object.entries(groups).map(([label, items]) => ({ label, items }));
}

function sanitizeAdminNotificationMessage(message: string): string {
    return message
        .replace(/#\d+\b/g, '')
        .replace(/\s{2,}/g, ' ')
        .replace(/\s+([.,!?;:])/g, '$1')
        .trim();
}

const TYPE_CONFIG: Record<
    number,
    {
        bg: string;
        iconColor: string;
        Icon: React.FC<{ size?: number; className?: string }>;
        actionLabel: string;
        actionPath: string;
    }
> = {
    1: { bg: 'bg-green-100',  iconColor: 'text-green-700',  Icon: Calendar,     actionLabel: 'View Session',  actionPath: '/consultation' },
    2: { bg: 'bg-blue-100',   iconColor: 'text-blue-600',   Icon: CheckCircle2, actionLabel: 'View Session',  actionPath: '/consultation' },
    3: { bg: 'bg-red-100',    iconColor: 'text-red-600',    Icon: XCircle,      actionLabel: 'View Sessions', actionPath: '/consultation' },
    4: { bg: 'bg-orange-100', iconColor: 'text-orange-600', Icon: RefreshCw,    actionLabel: 'View Status',   actionPath: '/consultation' },
    5: { bg: 'bg-green-100',  iconColor: 'text-green-700',  Icon: DollarSign,   actionLabel: 'View Details',  actionPath: '/consultation' },
    6: { bg: 'bg-red-100',    iconColor: 'text-red-600',    Icon: AlertCircle,  actionLabel: 'View Details',  actionPath: '/consultation' },
    7: { bg: 'bg-sky-100',    iconColor: 'text-sky-700',    Icon: Calendar,     actionLabel: 'View Session',  actionPath: '/consultation' },
    8: { bg: 'bg-amber-100',  iconColor: 'text-amber-700',  Icon: FileText,     actionLabel: 'Review Article', actionPath: '/admin/approvals?tab=articles' },
    9: { bg: 'bg-emerald-100', iconColor: 'text-emerald-700', Icon: CheckCircle2, actionLabel: 'View Article', actionPath: '/author/resources/posts' },
    10: { bg: 'bg-rose-100',  iconColor: 'text-rose-700',   Icon: XCircle,      actionLabel: 'View Feedback', actionPath: '/author/resources/posts' },
    16: { bg: 'bg-indigo-100', iconColor: 'text-indigo-700', Icon: FileText, actionLabel: 'Review Request', actionPath: '/admin/referral-requests' },
};

const DEFAULT_CONFIG = {
    bg: 'bg-gray-100',
    iconColor: 'text-gray-500',
    Icon: Bell,
    actionLabel: 'View',
    actionPath: '/notifications',
};

function NotificationCard({
    notification,
    onMarkRead,
    onAction,
    isAdminView,
}: {
    notification: AppNotification;
    onMarkRead: (id: number) => void;
    onAction: (path: string, id: number) => void;
    isAdminView: boolean;
}) {
    const config = TYPE_CONFIG[notification.notification_type] ?? DEFAULT_CONFIG;
    const { bg, iconColor, Icon, actionLabel, actionPath } = config;
    const isUnread = notification.status === 0;
    const rawMessage = notification.message_text ?? notification.email_subject ?? 'Notification';
    const displayMessage = isAdminView
        ? sanitizeAdminNotificationMessage(rawMessage)
        : rawMessage;

    return (
        <div className="flex items-start gap-4 bg-white px-5 py-4 border-b border-gray-100 last:border-0">
            {/* Avatar */}
            <div className={`relative flex-shrink-0 w-12 h-12 rounded-full ${bg} flex items-center justify-center`}>
                <Icon size={22} className={iconColor} />
                {isUnread && (
                    <span className="absolute -top-0.5 -right-0.5 w-3 h-3 rounded-full bg-[#059669] border-2 border-white" />
                )}
            </div>

            {/* Content */}
            <div className="flex-1 min-w-0">
                <p className="text-[14px] font-medium text-gray-800 leading-snug">
                    {displayMessage || 'Notification'}
                </p>
                <button
                    onClick={() => {
                        onMarkRead(notification.id);
                        onAction(actionPath, notification.id);
                    }}
                    className="mt-2.5 inline-flex items-center px-4 py-1.5 rounded-full border border-[#059669] text-[#059669] text-xs font-medium hover:bg-[#059669] hover:text-white transition-colors"
                >
                    {actionLabel}
                </button>
            </div>

            {/* Time */}
            <span className="flex-shrink-0 text-[12px] text-gray-400 whitespace-nowrap mt-0.5">
                {formatRelative(notification.delivered_at)}
            </span>
        </div>
    );
}

export default function NotificationsPage() {
    const { getToken } = useAuth();
    const dispatch = useDispatch<AppDispatch>();
    const navigate = useNavigate();

    const { notifications, total, unreadCount, page, loading, loadingMore } = useSelector(
        (state: RootState) => state.notifications,
    );
    const currentRole = String(localStorage.getItem('userRole') || '').trim().toLowerCase();
    const isAdminView = currentRole === 'admin' || currentRole === 'super admin' || currentRole === 'superadmin';

    const LIMIT = 20;
    const hasMore = notifications.length < total;

    const loadPage = useCallback(
        async (p: number) => {
            const token = await getToken();
            if (token) dispatch(fetchNotifications({ token, page: p, limit: LIMIT }));
        },
        [dispatch, getToken],
    );

    useEffect(() => {
        dispatch(resetNotifications());
        loadPage(1);
    }, []);

    const handleMarkRead = async (id: number) => {
        const token = await getToken();
        if (token) dispatch(markNotificationRead({ token, id }));
    };

    const handleMarkAllRead = async () => {
        const token = await getToken();
        if (token) dispatch(markAllNotificationsRead(token));
    };

    const handleAction = (path: string, id: number) => {
        handleMarkRead(id);
        navigate(path);
    };

    const grouped = groupByDate(notifications);

    return (
        <div className="min-h-screen bg-[#F3F1E4]">
            <DashboardNavbar />

            <main className="max-w-2xl mx-auto px-4 sm:px-6 py-8">
                {/* Header */}
                <div className="flex items-center justify-between mb-6">
                    <div className="flex items-center gap-3">
                        <button
                            onClick={() => navigate(-1)}
                            className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-white transition-colors"
                        >
                            <ArrowLeft size={18} className="text-gray-600" />
                        </button>
                        <div>
                            <h1 className="text-xl font-bold text-gray-900">Notifications</h1>
                            {unreadCount > 0 && (
                                <p className="text-xs text-gray-500">
                                    {unreadCount} unread
                                </p>
                            )}
                        </div>
                    </div>
                    {unreadCount > 0 && (
                        <button
                            onClick={handleMarkAllRead}
                            className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-white border border-gray-200 text-sm font-medium text-[#059669] hover:bg-green-50 transition-colors shadow-sm"
                        >
                            <CheckCheck size={15} />
                            Mark all as read
                        </button>
                    )}
                </div>

                {/* Panel */}
                <div className="bg-white rounded-2xl shadow-sm overflow-hidden">
                    {loading && notifications.length === 0 ? (
                        <div className="flex items-center justify-center py-24">
                            <div className="h-7 w-7 border-2 border-[#059669] border-t-transparent rounded-full animate-spin" />
                        </div>
                    ) : notifications.length === 0 ? (
                        <div className="flex flex-col items-center justify-center py-24 text-center">
                            <div className="w-16 h-16 rounded-full bg-gray-100 flex items-center justify-center mb-4">
                                <Bell size={28} className="text-gray-300" />
                            </div>
                            <h3 className="text-gray-700 font-semibold">No notifications yet</h3>
                            <p className="text-gray-400 text-sm mt-1">
                                We'll notify you when something important happens.
                            </p>
                        </div>
                    ) : (
                        <>
                            {grouped.map(({ label, items }) => (
                                <div key={label}>
                                    {/* Section label */}
                                    <p className="px-5 pt-5 pb-1 text-[13px] font-bold text-gray-900">
                                        {label}
                                    </p>
                                    {items.map((n) => (
                                        <NotificationCard
                                            key={n.id}
                                            notification={n}
                                            onMarkRead={handleMarkRead}
                                            onAction={handleAction}
                                            isAdminView={isAdminView}
                                        />
                                    ))}
                                </div>
                            ))}

                            {hasMore && (
                                <div className="px-5 py-4 text-center border-t border-gray-100">
                                    <button
                                        onClick={() => loadPage(page + 1)}
                                        disabled={loadingMore}
                                        className="px-6 py-2 rounded-full border border-gray-200 text-sm font-medium text-gray-600 hover:bg-gray-50 transition-colors disabled:opacity-50"
                                    >
                                        {loadingMore ? 'Loading…' : 'Load more'}
                                    </button>
                                </div>
                            )}
                        </>
                    )}
                </div>
            </main>
        </div>
    );
}
