import { useAuth } from '@clerk/clerk-react';
import axios from 'axios';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
    ArrowRight,
    ArrowUpRight,
    AlertCircle,
    BadgeDollarSign,
    Check,
    Clock3,
    Loader2,
    MapPin,
    Star,
} from 'lucide-react';
import DashboardNavbar from '../../../components/layout/DashboardNavbar';
import { API_ENDPOINTS, getApiUrl } from '../../../config/api';
import { useToast } from '../../../context/ToastContext';
import { formatUtcToLocal } from '../../../lib/dateTime';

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

interface ConsultantFeedback {
    id: number;
    rating: number;
    feedback: string;
    created_on: string;
    user?: {
        first_name?: string;
        last_name?: string;
        avatar?: string;
    };
}

interface ConsultantProfile {
    id: number;
    consultant_id: number;
    first_name?: string;
    last_name?: string;
    avatar?: string;
    current_position?: string;
    current_company?: string;
    location?: string;
    rating?: number;
    is_available?: boolean;
    commission_type?: 'service' | 'consultant_profile';
    consultant_profile_commission_percentage?: number | null;
    service_commission_percentage?: number;
    service_commission_varies?: boolean;
    effective_commission_percentage?: number;
    commission_percentage?: number;
    services?: ConsultantService[];
    feedback?: ConsultantFeedback[];
}

interface ConsultantCommissionHistoryEntry {
    id: string;
    previous_percentage: number;
    new_percentage: number;
    previous_commission_type?: 'service' | 'consultant_profile';
    new_commission_type?: 'service' | 'consultant_profile';
    changed_on?: string | null;
    changed_by?: {
        id?: number | null;
        name?: string;
    };
}

interface AdminSession {
    id: number;
    scheduled_at: string;
    duration_min: number;
    status: number;
    paid_amount: string | number;
    currency?: string;
    notes_from_user?: string;
    cancelled_reason?: string;
    rescheduled_reason?: string;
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

const DEFAULT_CONSULTANT_PROFILE_COMMISSION = 20;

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
        return 'bg-emerald-100 text-emerald-700 border border-emerald-200';
    }
    if (status === STATUS.ACCEPTED || status === STATUS.RESCHEDULED) {
        return 'bg-blue-100 text-blue-700 border border-blue-200';
    }
    if (status === STATUS.CANCELLED || status === STATUS.REJECTED) {
        return 'bg-red-100 text-red-700 border border-red-200';
    }
    if (status === STATUS.PENDING || status === STATUS.RESCHEDULE_REQUESTED) {
        return 'bg-amber-100 text-amber-700 border border-amber-200';
    }
    return 'bg-slate-100 text-slate-700 border border-slate-200';
};

const getDisplayName = (firstName?: string, lastName?: string) => {
    const name = `${firstName || ''} ${lastName || ''}`.trim();
    return name || 'Consultant';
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

const normalizeBoolean = (value: unknown, fallback = false): boolean => {
    if (typeof value === 'boolean') return value;
    if (typeof value === 'number') return value !== 0;
    if (typeof value === 'string') {
        const normalized = value.trim().toLowerCase();
        if (['true', 't', '1', 'yes', 'y'].includes(normalized)) return true;
        if (['false', 'f', '0', 'no', 'n'].includes(normalized)) return false;
    }

    return fallback;
};

export default function ConsultantDetails() {
    const { getToken } = useAuth();
    const { showToast } = useToast();
    const { consultantId } = useParams();

    const [loading, setLoading] = useState(true);
    const [savingChanges, setSavingChanges] = useState(false);
    const [error, setError] = useState('');

    const [profile, setProfile] = useState<ConsultantProfile | null>(null);
    const [consultantSessions, setConsultantSessions] = useState<AdminSession[]>([]);
    const [commissionHistoryEntries, setCommissionHistoryEntries] = useState<ConsultantCommissionHistoryEntry[]>([]);
    const [commissionTypeDraft, setCommissionTypeDraft] = useState<'service' | 'consultant_profile'>('service');
    const [commissionDraft, setCommissionDraft] = useState('0');
    const [availabilityDraft, setAvailabilityDraft] = useState(true);

    const fetchCommissionHistory = useCallback(
        async (token: string) => {
            if (!consultantId) return;

            try {
                const response = await axios.get(
                    getApiUrl(API_ENDPOINTS.admin.consultantCommissionHistory.replace(':id', consultantId)),
                    { headers: { Authorization: `Bearer ${token}` } },
                );

                const rows = Array.isArray(response.data)
                    ? (response.data as ConsultantCommissionHistoryEntry[])
                    : [];

                setCommissionHistoryEntries(rows.map((row, index) => ({
                    id: String(row.id || `${index + 1}`),
                    previous_percentage: Number(row.previous_percentage || 0),
                    new_percentage: Number(row.new_percentage || 0),
                    previous_commission_type:
                        row.previous_commission_type === 'consultant_profile'
                            ? 'consultant_profile'
                            : 'service',
                    new_commission_type:
                        row.new_commission_type === 'consultant_profile'
                            ? 'consultant_profile'
                            : 'service',
                    changed_on: row.changed_on || null,
                    changed_by: {
                        id: Number(row.changed_by?.id || 0) || null,
                        name: row.changed_by?.name || 'Admin',
                    },
                })));
            } catch (err) {
                console.error('[AdminConsultantDetails] failed to load commission history', err);
                setCommissionHistoryEntries([]);
            }
        },
        [consultantId],
    );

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

            const profileData = profileRes.data as ConsultantProfile;
            const sessionsData = Array.isArray(sessionsRes.data?.asConsultant)
                ? (sessionsRes.data.asConsultant as AdminSession[])
                : [];

            const sortedSessions = [...sessionsData].sort(
                (a, b) => new Date(b.scheduled_at).getTime() - new Date(a.scheduled_at).getTime(),
            );

            setProfile(profileData);
            setConsultantSessions(sortedSessions);
            const incomingCommissionType =
                profileData.commission_type === 'consultant_profile'
                    ? 'consultant_profile'
                    : 'service';
            const incomingCustomCommission = Number(
                profileData.consultant_profile_commission_percentage ??
                DEFAULT_CONSULTANT_PROFILE_COMMISSION,
            );

            setCommissionTypeDraft(incomingCommissionType);
            setCommissionDraft(String(incomingCustomCommission));
            setAvailabilityDraft(
                normalizeBoolean(profileData.is_available, true),
            );
            await fetchCommissionHistory(token);
        } catch (err: any) {
            console.error('[AdminConsultantDetails] failed to load data', err);
            setError(err?.response?.data?.message || 'Failed to load consultant details.');
        } finally {
            setLoading(false);
        }
    }, [consultantId, fetchCommissionHistory, getToken]);

    useEffect(() => {
        fetchData();
    }, [fetchData]);

    const consultantName = useMemo(() => {
        if (!profile) return 'Consultant';
        return getDisplayName(profile.first_name, profile.last_name);
    }, [profile]);

    const services = profile?.services || [];
    const feedback = profile?.feedback || [];
    const displayedServices = services.slice(0, 2);
    const displayedFeedback = feedback.slice(0, 4);

    const completedSessions = useMemo(() => {
        return consultantSessions.filter((session) => Number(session.status) === STATUS.COMPLETED);
    }, [consultantSessions]);

    const successfulHires = completedSessions.length;

    const categorySummary = useMemo(() => {
        const values = services
            .map((service) => service.category || service.service || service.title || '')
            .filter(Boolean);

        if (!values.length) return 'No expertise added';
        return Array.from(new Set(values)).slice(0, 3).join(', ');
    }, [services]);

    const currentCommissionType =
        profile?.commission_type === 'consultant_profile'
            ? 'consultant_profile'
            : 'service';
    const currentServiceCommission = Number(profile?.service_commission_percentage || 0);
    const currentCommission = Number(
        profile?.effective_commission_percentage ??
        profile?.commission_percentage ??
        currentServiceCommission,
    );
    const currentCustomCommission = Number(
        profile?.consultant_profile_commission_percentage ?? DEFAULT_CONSULTANT_PROFILE_COMMISSION,
    );

    const parsedCommission = Number(commissionDraft);
    const isCustomModeDraft = commissionTypeDraft === 'consultant_profile';
    const isCommissionValid =
        !isCustomModeDraft || (
            commissionDraft.trim() !== '' &&
            Number.isFinite(parsedCommission) &&
            parsedCommission >= 0 &&
            parsedCommission <= 100
        );

    const isCommissionTypeChanged = profile
        ? commissionTypeDraft !== currentCommissionType
        : false;

    const isCustomCommissionChanged = profile && isCustomModeDraft
        ? isCommissionValid && Math.abs(parsedCommission - currentCustomCommission) > 0.0001
        : false;

    const isCommissionChanged = isCommissionTypeChanged || isCustomCommissionChanged;

    const isAvailabilityChanged = profile
        ? availabilityDraft !== normalizeBoolean(profile.is_available, true)
        : false;

    const hasUnsavedChanges = isCommissionChanged || isAvailabilityChanged;
    const shouldShowSaveBar = hasUnsavedChanges || savingChanges;
    const unsavedAreas = [
        isCommissionChanged ? 'commission settings' : null,
        isAvailabilityChanged ? 'account access' : null,
    ].filter(Boolean).join(' and ');

    const handleSaveChanges = async () => {
        if (!consultantId || !profile) return;

        if (!isCommissionValid) {
            showToast('Commission must be between 0 and 100.', 'error');
            return;
        }

        if (!hasUnsavedChanges) {
            showToast('No changes to save.', 'info');
            return;
        }

        setSavingChanges(true);
        try {
            const token = await getToken();
            if (!token) {
                showToast('Unable to authenticate your request.', 'error');
                setSavingChanges(false);
                return;
            }

            let nextCommissionType: 'service' | 'consultant_profile' = currentCommissionType;
            let nextCustomCommission: number | null =
                profile.consultant_profile_commission_percentage === null ||
                profile.consultant_profile_commission_percentage === undefined
                    ? null
                    : Number(profile.consultant_profile_commission_percentage);
            let nextServiceCommission = Number(profile.service_commission_percentage || 0);
            let nextCommission = currentCommission;
            let nextAvailability = normalizeBoolean(profile.is_available, true);

            if (isCommissionChanged) {
                const commissionResponse = await axios.patch(
                    getApiUrl(API_ENDPOINTS.admin.consultantCommission.replace(':id', consultantId)),
                    {
                        commissionType: commissionTypeDraft,
                        consultantProfileCommissionPercentage:
                            commissionTypeDraft === 'consultant_profile'
                                ? parsedCommission
                                : null,
                    },
                    { headers: { Authorization: `Bearer ${token}` } },
                );

                nextCommissionType =
                    commissionResponse.data?.commission_type === 'consultant_profile'
                        ? 'consultant_profile'
                        : 'service';

                nextCustomCommission =
                    commissionResponse.data?.consultant_profile_commission_percentage === null ||
                    commissionResponse.data?.consultant_profile_commission_percentage === undefined
                        ? null
                        : Number(
                            commissionResponse.data?.consultant_profile_commission_percentage,
                        );

                nextServiceCommission = Number(
                    commissionResponse.data?.service_commission_percentage ??
                    profile.service_commission_percentage ??
                    0,
                );

                nextCommission = Number(
                    commissionResponse.data?.effective_commission_percentage ??
                    commissionResponse.data?.commission_percentage ??
                    (
                        nextCommissionType === 'consultant_profile'
                            ? (nextCustomCommission ?? 0)
                            : nextServiceCommission
                    ),
                );

                await fetchCommissionHistory(token);
            }

            if (isAvailabilityChanged) {
                const availabilityResponse = await axios.patch(
                    getApiUrl(API_ENDPOINTS.admin.consultantAvailability.replace(':id', consultantId)),
                    { isAvailable: availabilityDraft },
                    { headers: { Authorization: `Bearer ${token}` } },
                );
                nextAvailability = normalizeBoolean(
                    availabilityResponse.data?.is_available,
                    availabilityDraft,
                );
            }

            setProfile((prev) => {
                if (!prev) return prev;
                return {
                    ...prev,
                    commission_type: nextCommissionType,
                    consultant_profile_commission_percentage: nextCustomCommission,
                    service_commission_percentage: nextServiceCommission,
                    effective_commission_percentage: nextCommission,
                    commission_percentage: nextCommission,
                    is_available: nextAvailability,
                };
            });
            setCommissionTypeDraft(nextCommissionType);
            setCommissionDraft(String(
                nextCommissionType === 'consultant_profile'
                    ? Number(nextCustomCommission ?? nextCommission)
                    : Number(nextCommission),
            ));
            setAvailabilityDraft(nextAvailability);

            showToast('Changes saved successfully.', 'success');
        } catch (err: any) {
            console.error('[AdminConsultantDetails] failed to save changes', err);
            showToast(err?.response?.data?.message || 'Failed to save changes.', 'error');
        } finally {
            setSavingChanges(false);
        }
    };

    const handleCancelChanges = () => {
        if (!profile) return;

        const resetType =
            profile.commission_type === 'consultant_profile'
                ? 'consultant_profile'
                : 'service';

        const resetCommissionValue =
            resetType === 'consultant_profile'
                ? Number(
                    profile.consultant_profile_commission_percentage ??
                    DEFAULT_CONSULTANT_PROFILE_COMMISSION,
                )
                : Number(
                    profile.effective_commission_percentage ??
                    profile.commission_percentage ??
                    0,
                );

        setCommissionTypeDraft(resetType);
        setCommissionDraft(String(resetCommissionValue));
        setAvailabilityDraft(normalizeBoolean(profile.is_available, true));
    };

    if (loading) {
        return (
            <div className="min-h-screen bg-[#F3F1E7]">
                <DashboardNavbar />
                <div className="h-[70vh] flex items-center justify-center">
                    <Loader2 className="w-10 h-10 animate-spin text-[#008459]" />
                </div>
            </div>
        );
    }

    if (!profile) {
        return (
            <div className="min-h-screen bg-[#F3F1E7]">
                <DashboardNavbar />
                <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
                    <Link to="/admin/users" className="inline-flex items-center text-[#008459] font-semibold mb-6">
                        Back to Users
                    </Link>
                    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-8 text-center">
                        <AlertCircle className="w-10 h-10 mx-auto text-red-500 mb-3" />
                        <h1 className="text-2xl font-bold text-slate-900 mb-2">Unable to load consultant</h1>
                        <p className="text-slate-500">{error || 'The selected consultant could not be found.'}</p>
                    </div>
                </main>
            </div>
        );
    }

    const ratingText = Number(profile.rating || 0) > 0
        ? Number(profile.rating || 0).toFixed(1)
        : 'Not Rated';
    const userRole = 'Consultant';
    const isDisabledDraft = !availabilityDraft;
    const activeCommissionLabel =
        currentCommissionType === 'consultant_profile'
            ? 'Consultant Profile Commission'
            : 'Service Commission';
    const isServiceCommissionVariable =
        currentCommissionType === 'service' &&
        Boolean(profile.service_commission_varies);
    const currentCommissionDisplay = isServiceCommissionVariable
        ? 'Per Service'
        : `${currentCommission.toFixed(1)}%`;

    return (
        <div className={`min-h-screen bg-[#F3F1E7] ${shouldShowSaveBar ? 'pb-36' : 'pb-12'}`}>
            <DashboardNavbar />

            <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-7 pb-12 space-y-6">
                <div className="text-sm text-slate-500 font-medium flex items-center gap-2">
                    <Link to="/admin/users" className="hover:text-[#008459] transition-colors">User Manage</Link>
                    <span>&gt;</span>
                    <Link to="/admin/users" className="hover:text-[#008459] transition-colors">Consultants</Link>
                    <span>&gt;</span>
                    <span className="text-slate-700">{consultantName}</span>
                </div>

                <section className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6">
                    <div className="grid gap-5 lg:grid-cols-[1fr_220px]">
                        <div className="flex items-start gap-5 min-w-0">
                            {profile.avatar ? (
                                <img
                                    src={profile.avatar}
                                    alt={consultantName}
                                    className="w-20 h-20 rounded-full object-cover border-2 border-slate-100"
                                />
                            ) : (
                                <div className="w-20 h-20 rounded-full border border-emerald-200 bg-emerald-50 text-emerald-700 font-bold text-2xl flex items-center justify-center">
                                    {getInitials(consultantName)}
                                </div>
                            )}

                            <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-center gap-2.5">
                                    <h1 className="text-2xl font-bold text-slate-900">{consultantName}</h1>
                                    <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wide border ${availabilityDraft ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-red-50 text-red-700 border-red-200'}`}>
                                        {availabilityDraft ? 'Active' : 'Disabled'}
                                    </span>
                                </div>

                                <p className="text-base text-slate-600 mt-1.5">{profile.current_position || 'Career Consultant'}</p>

                                <div className="flex flex-wrap items-center gap-5 mt-3 text-sm text-slate-500">
                                    <span className="inline-flex items-center gap-1.5">
                                        <MapPin className="w-4 h-4" />
                                        {profile.location || 'Location unavailable'}
                                    </span>
                                    <span className="inline-flex items-center gap-1.5">
                                        <Clock3 className="w-4 h-4" />
                                        UTC timezone
                                    </span>
                                </div>
                            </div>
                        </div>

                        <div className="w-full lg:w-56">
                            <label className="text-xs font-semibold text-slate-500 block mb-1.5">User Role</label>
                            <select
                                value={userRole}
                                disabled
                                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-medium text-slate-700"
                            >
                                <option value="Consultant">Consultant</option>
                            </select>
                        </div>
                    </div>

                    <div className="mt-6 grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-slate-100 border border-slate-100 rounded-xl bg-slate-50">
                        <div className="px-5 py-4">
                            <p className="text-[11px] text-slate-400 font-semibold uppercase tracking-wide">Tech Stack</p>
                            <p className="text-base font-bold text-slate-900 mt-1 truncate">{categorySummary}</p>
                        </div>
                        <div className="px-5 py-4 sm:text-center">
                            <p className="text-[11px] text-slate-400 font-semibold uppercase tracking-wide">Successful Hires</p>
                            <p className="text-base font-bold text-slate-900 mt-1">{successfulHires}</p>
                        </div>
                        <div className="px-5 py-4 sm:text-right sm:flex sm:flex-col sm:items-end">
                            <p className="text-[11px] text-slate-400 font-semibold uppercase tracking-wide">Avg Rating</p>
                            <p className="text-base font-bold text-slate-900 mt-1 inline-flex items-center gap-1.5">
                                <Star className="w-4 h-4 text-amber-400" fill="#f59e0b" />
                                {ratingText}
                            </p>
                        </div>
                    </div>
                </section>

                <section className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6">
                    <div className="flex items-center justify-between mb-3">
                        <h2 className="text-lg font-bold text-slate-900">Services Enrolled</h2>
                        <Link
                            to={`/admin/users/${consultantId}/services`}
                            className="text-sm font-semibold text-[#00A859] hover:underline"
                        >
                            View All
                        </Link>
                    </div>

                    {displayedServices.length === 0 ? (
                        <div className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-sm text-slate-500">
                            No services enrolled.
                        </div>
                    ) : (
                        <div className="grid gap-4 md:grid-cols-2">
                            {displayedServices.map((service) => (
                                <div key={service.id} className="rounded-xl border border-slate-100 bg-white p-5 shadow-[0_1px_0_rgba(15,23,42,0.02)]">
                                    <div className="flex items-start justify-between gap-3">
                                        <div className="min-w-0">
                                            <p className="text-base font-bold text-slate-900">
                                                {service.title || service.service || 'Consultation Service'}
                                            </p>
                                            <p className="text-sm text-slate-500 mt-1 line-clamp-2">
                                                {service.description || 'No description available'}
                                            </p>
                                        </div>
                                        <span className={`shrink-0 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase ${service.is_active ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}`}>
                                            {service.is_active ? 'Active' : 'Inactive'}
                                        </span>
                                    </div>

                                    <div className="mt-5 flex items-center justify-between gap-3">
                                        <div className="inline-flex items-center gap-2 rounded-lg border border-emerald-100 bg-emerald-50 px-3 py-1.5">
                                            <span className="text-sm font-bold text-emerald-700">
                                                {(service.currency || 'USD').toUpperCase()} {Number(service.pricing || 0).toFixed(2)}
                                            </span>
                                            <span className="text-xs text-emerald-700">/{service.duration_min || 0} min</span>
                                        </div>

                                        <Link
                                            to={`/admin/users/${consultantId}/services`}
                                            className="inline-flex items-center rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
                                        >
                                            View Details
                                        </Link>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </section>

                <section className="grid gap-6 lg:grid-cols-12">
                    <div className="lg:col-span-8">
                        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 h-full">
                            <div className="flex items-center justify-between mb-4">
                                <h2 className="text-lg font-bold text-slate-900">Student Reviews</h2>
                                <span className="text-sm font-semibold text-[#00A859]">View All</span>
                            </div>

                            {displayedFeedback.length === 0 ? (
                                <div className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-sm text-slate-500">
                                    No reviews yet.
                                </div>
                            ) : (
                                <div className="space-y-3.5">
                                    {displayedFeedback.map((review) => {
                                        const reviewerName = getDisplayName(
                                            review.user?.first_name,
                                            review.user?.last_name,
                                        );

                                        return (
                                            <div key={review.id} className="rounded-xl border border-slate-100 p-4">
                                                <div className="flex items-start justify-between gap-3">
                                                    <div className="flex items-start gap-2.5">
                                                        {review.user?.avatar ? (
                                                            <img
                                                                src={review.user.avatar}
                                                                alt={reviewerName}
                                                                className="w-9 h-9 rounded-full object-cover border border-slate-200"
                                                            />
                                                        ) : (
                                                            <div className="w-9 h-9 rounded-full border border-emerald-200 bg-emerald-50 text-emerald-700 text-xs font-bold flex items-center justify-center">
                                                                {getInitials(reviewerName)}
                                                            </div>
                                                        )}

                                                        <div>
                                                            <p className="text-sm font-bold text-slate-900">{reviewerName}</p>
                                                            <div className="inline-flex items-center gap-0.5 mt-0.5">
                                                                {Array.from({ length: 5 }).map((_, idx) => (
                                                                    <Star
                                                                        key={`${review.id}-${idx}`}
                                                                        className={idx < Number(review.rating || 0) ? 'w-3.5 h-3.5 text-amber-400' : 'w-3.5 h-3.5 text-slate-200'}
                                                                        fill={idx < Number(review.rating || 0) ? '#f59e0b' : 'none'}
                                                                    />
                                                                ))}
                                                            </div>
                                                        </div>
                                                    </div>

                                                    <span className="text-xs text-slate-400">
                                                        {formatUtcToLocal(review.created_on, { format: 'MMM D, YYYY', fallback: '' })}
                                                    </span>
                                                </div>

                                                <p className="text-sm text-slate-600 mt-2.5 leading-relaxed">{review.feedback}</p>
                                            </div>
                                        );
                                    })}
                                </div>
                            )}
                        </div>
                    </div>

                    <div className="lg:col-span-4 space-y-5">
                        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6">
                            <h2 className="text-lg font-bold text-slate-900 mb-4">Edit Commission</h2>

                            <div className="rounded-xl border border-emerald-100 bg-emerald-50 p-4">
                                <div className="flex items-start justify-between gap-3">
                                    <div>
                                        <p className="text-[11px] uppercase tracking-wide font-semibold text-emerald-700">Current Commission</p>
                                        <p className={`${isServiceCommissionVariable ? 'text-xl' : 'text-3xl'} font-bold text-slate-900 mt-1`}>{currentCommissionDisplay}</p>
                                        <p className="text-xs text-slate-600 mt-1">{activeCommissionLabel}</p>
                                    </div>
                                    <div className="w-10 h-10 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center">
                                        <BadgeDollarSign className="w-5 h-5" />
                                    </div>
                                </div>
                                {currentCommissionType === 'service' && currentServiceCommission > 0 && (
                                    <p className="text-xs text-emerald-700 mt-2 font-medium">Service rate: {currentServiceCommission.toFixed(1)}%</p>
                                )}
                            </div>

                            {/* Toggle: Service vs Profile commission */}
                            <div className="mt-4">
                                <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
                                    <div className="min-w-0">
                                        <p className="text-sm font-semibold text-slate-800">
                                            {commissionTypeDraft === 'consultant_profile' ? 'Custom Profile Commission' : 'Service Commission'}
                                        </p>
                                        <p className="text-xs text-slate-500 mt-0.5">
                                            {commissionTypeDraft === 'consultant_profile'
                                                ? 'One custom % rate applied across this consultant\'s profile'
                                                : 'Commission is calculated per booked service'}
                                        </p>
                                    </div>
                                    <button
                                        type="button"
                                        role="switch"
                                        aria-checked={commissionTypeDraft === 'consultant_profile'}
                                        onClick={() => setCommissionTypeDraft(
                                            commissionTypeDraft === 'consultant_profile' ? 'service' : 'consultant_profile'
                                        )}
                                        className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 ${commissionTypeDraft === 'consultant_profile' ? 'bg-emerald-500' : 'bg-slate-300'}`}
                                    >
                                        <span className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${commissionTypeDraft === 'consultant_profile' ? 'translate-x-6' : 'translate-x-1'}`} />
                                    </button>
                                </div>
                            </div>

                            <div className="mt-4">
                                <div className="flex items-center justify-between gap-2 mb-2">
                                    <label className="text-sm font-semibold text-slate-700 block">Set New Rate (%)</label>
                                    <span className={`text-[11px] font-semibold uppercase tracking-wide ${isCustomModeDraft ? 'text-emerald-700' : 'text-slate-400'}`}>
                                        {isCustomModeDraft ? 'Custom Enabled' : 'Disabled'}
                                    </span>
                                </div>
                                <div className="flex items-center gap-2">
                                    <input
                                        type="number"
                                        min={0}
                                        max={100}
                                        value={commissionDraft}
                                        onChange={(event) => setCommissionDraft(event.target.value)}
                                        disabled={!isCustomModeDraft}
                                        className="flex-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-base font-semibold text-slate-900 outline-none focus:border-emerald-400 disabled:bg-slate-50 disabled:text-slate-400"
                                    />
                                    <button
                                        type="button"
                                        onClick={handleSaveChanges}
                                        disabled={!isCommissionChanged || !isCommissionValid || savingChanges}
                                        className="px-4 py-2 rounded-lg bg-[#00A859] text-sm font-semibold text-white hover:bg-[#008a4a] disabled:opacity-50"
                                    >
                                        Apply
                                    </button>
                                </div>
                                <p className="text-xs text-slate-500 mt-2">
                                    {isCustomModeDraft
                                        ? 'Enter a custom commission between 0 and 100.'
                                        : 'Service mode calculates commission using the selected service rules.'}
                                </p>
                            </div>

                            {!isCommissionValid && isCustomModeDraft && (
                                <p className="text-xs text-red-600 mt-3">Commission must be between 0 and 100.</p>
                            )}
                        </div>

                        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6">
                            <div className="flex items-center justify-between mb-3">
                                <h2 className="text-lg font-bold text-slate-900">Recent commission history</h2>
                                <span className="text-xs text-[#00A859] font-semibold">{commissionHistoryEntries.length}</span>
                            </div>

                            {commissionHistoryEntries.length === 0 ? (
                                <div className="rounded-xl border border-dashed border-slate-200 p-4 text-sm text-slate-500">
                                    No commission adjustments recorded yet.
                                </div>
                            ) : (
                                <div className="relative">
                                    <div className="absolute left-[12px] top-2 bottom-2 border-l border-dashed border-slate-300" />
                                    <div className="space-y-4">
                                        {commissionHistoryEntries.map((entry, index) => {
                                            const isLatest = index === 0;

                                            return (
                                                <div key={entry.id} className="relative pl-8">
                                                    <div className={`absolute left-0 top-1.5 h-6 w-6 rounded-full border flex items-center justify-center ${isLatest ? 'bg-emerald-600 border-emerald-600 text-white' : 'bg-slate-100 border-slate-200 text-slate-500'}`}>
                                                        {isLatest ? (
                                                            <ArrowUpRight className="w-3.5 h-3.5" />
                                                        ) : (
                                                            <div className="h-2 w-2 rounded-full bg-slate-500" />
                                                        )}
                                                    </div>

                                                    <div className="flex items-center justify-between mb-1.5">
                                                        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                                                            {entry.changed_on
                                                                ? formatUtcToLocal(entry.changed_on, { format: 'MMM D, YYYY', fallback: 'Unknown date' })
                                                                : 'Unknown date'}
                                                        </p>
                                                        {isLatest && (
                                                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-emerald-100 text-emerald-700">
                                                                Latest Adjustment
                                                            </span>
                                                        )}
                                                    </div>

                                                    <div className="rounded-xl border border-slate-100 bg-slate-50 p-3">
                                                        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
                                                            <div>
                                                                <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">Previous</p>
                                                                <p className="text-xl font-bold text-slate-700">{Number(entry.previous_percentage || 0).toFixed(1)}%</p>
                                                                <p className="text-[10px] text-slate-400 mt-0.5">
                                                                    {entry.previous_commission_type === 'consultant_profile' ? 'Profile rate' : 'Service rate'}
                                                                </p>
                                                            </div>
                                                            <ArrowRight className="w-4 h-4 text-slate-500" />
                                                            <div className="text-right">
                                                                <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">New Rate</p>
                                                                <p className="text-xl font-bold text-emerald-700">{Number(entry.new_percentage || 0).toFixed(1)}%</p>
                                                                <p className="text-[10px] text-emerald-600 mt-0.5">
                                                                    {entry.new_commission_type === 'consultant_profile' ? 'Profile rate' : 'Service rate'}
                                                                </p>
                                                            </div>
                                                        </div>

                                                        <div className="mt-2 pt-2 border-t border-slate-200 flex flex-col gap-1 text-[11px] text-slate-500">
                                                            {entry.previous_commission_type !== entry.new_commission_type && (
                                                                <p className="font-semibold text-amber-600">
                                                                    Mode: {entry.previous_commission_type === 'consultant_profile' ? 'Profile' : 'Service'} → {entry.new_commission_type === 'consultant_profile' ? 'Profile' : 'Service'}
                                                                </p>
                                                            )}
                                                            <p>Changed by {entry.changed_by?.name || 'Admin'}</p>
                                                        </div>
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                </section>

                <section className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                    <div className="px-5 py-3 border-b border-slate-100 flex items-center justify-between">
                        <h2 className="text-base font-bold text-slate-900">Consultation History</h2>
                        <span className="text-[11px] font-semibold text-slate-500">{consultantSessions.length} sessions</span>
                    </div>

                    {consultantSessions.length === 0 ? (
                        <div className="p-10 text-center text-slate-500">No consultation history available.</div>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="min-w-full text-xs">
                                <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] tracking-wide">
                                    <tr>
                                        <th className="text-left px-4 py-3">Student Name</th>
                                        <th className="text-left px-4 py-3">Service Provided</th>
                                        <th className="text-left px-4 py-3">Schedule</th>
                                        <th className="text-left px-4 py-3">Status</th>
                                        <th className="text-left px-4 py-3">Feedback Prompt</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {consultantSessions.map((session) => {
                                        const studentName = getDisplayName(
                                            session.user?.first_name,
                                            session.user?.last_name,
                                        );

                                        return (
                                            <tr key={session.id} className="hover:bg-slate-50/60">
                                                <td className="px-4 py-3">
                                                    <p className="font-semibold text-slate-900 text-xs">{studentName}</p>
                                                    <p className="text-[11px] text-slate-500">{session.user?.email || 'No email'}</p>
                                                </td>
                                                <td className="px-4 py-3 text-slate-700 text-xs">
                                                    {session.service?.service || session.service?.title || 'Consultation'}
                                                </td>
                                                <td className="px-4 py-3 text-slate-700 text-xs">
                                                    <p>{formatUtcToLocal(session.scheduled_at, { format: 'MMM D, YYYY', fallback: '' })}</p>
                                                    <p className="text-[11px] text-slate-500 mt-0.5">
                                                        {formatUtcToLocal(session.scheduled_at, { format: 'hh:mm A', fallback: '' })}
                                                    </p>
                                                </td>
                                                <td className="px-4 py-3">
                                                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wide ${statusPill(Number(session.status || 0))}`}>
                                                        {statusLabel(Number(session.status || 0))}
                                                    </span>
                                                </td>
                                                <td className="px-4 py-3 text-xs text-slate-600">
                                                    {session.notes_from_user || session.rescheduled_reason || session.cancelled_reason || '-'}
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    )}
                </section>

                <section className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5">
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                        <div>
                            <h2 className="text-base font-bold text-slate-900">Disable Account</h2>
                            <p className="text-xs text-red-500 mt-1">Prevent this consultant from accessing consultant dashboard routes</p>
                        </div>
                        <button
                            type="button"
                            onClick={() => setAvailabilityDraft((prev) => !prev)}
                            className={`relative inline-flex h-7 w-12 items-center rounded-full transition-colors ${isDisabledDraft ? 'bg-red-500' : 'bg-emerald-500'}`}
                            role="switch"
                            aria-checked={isDisabledDraft}
                        >
                            <span
                                className={`inline-block h-5 w-5 transform rounded-full bg-white transition-transform ${isDisabledDraft ? 'translate-x-6' : 'translate-x-1'}`}
                            />
                        </button>
                    </div>
                    <p className="mt-2 text-xs text-slate-500">
                        {isDisabledDraft
                            ? 'Consultant access is set to disabled.'
                            : 'Consultant access is set to enabled.'}
                    </p>
                </section>
            </main>

            {shouldShowSaveBar && (
                <div className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white/95 backdrop-blur">
                    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                        <p className="text-sm text-slate-700 font-medium">
                            {savingChanges
                                ? 'Saving your consultant updates...'
                                : `You have unsaved changes in ${unsavedAreas || 'this profile'}.`}
                        </p>

                        <div className="flex items-center justify-end gap-2">
                            <button
                                type="button"
                                onClick={handleCancelChanges}
                                disabled={savingChanges}
                                className="px-5 py-2 rounded-lg border border-slate-200 text-sm font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-50"
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                onClick={handleSaveChanges}
                                disabled={!hasUnsavedChanges || savingChanges}
                                className="px-5 py-2 rounded-lg bg-[#00A859] text-sm font-semibold text-white hover:bg-[#008a4a] disabled:opacity-50 inline-flex items-center gap-2"
                            >
                                {savingChanges ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
                                Save Changes
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}