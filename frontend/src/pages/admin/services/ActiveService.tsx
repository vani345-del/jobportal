import { useEffect, useMemo, useState } from 'react';
import {
    AlertCircle,
    Banknote,
    Calendar,
    CheckCircle2,
    ChevronLeft,
    ChevronRight,
    ClipboardList,
    Loader2,
    Pencil,
    Plus,
    Star,
    Trash2,
    Users,
    X,
} from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '@clerk/clerk-react';
import axios from 'axios';
import DashboardNavbar from '../../../components/layout/DashboardNavbar';
import { getApiUrl, API_ENDPOINTS } from '../../../config/api';
import { useToast } from '../../../context/ToastContext';

interface MasterService {
    id: number;
    category_id?: number | null;
    service?: string | null;
    description?: string | null;
    default_price?: number | null;
    default_duration_minutes?: number | null;
    default_buffer_time?: number | null;
    default_commision_percentage?: number | null;
    is_popular?: boolean;
    status?: boolean;
    created_on?: string;
    image?: string | null;
    category?: {
        id?: number;
        category?: string;
    } | null;
}

type ConsultantTab = 'All' | 'Requests' | 'Active';

type ConsultantServiceStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

interface EnrolledConsultant {
    id: number;
    title: string;
    pricing: number;
    currency: string;
    duration_min: number;
    is_active: boolean;
    status: ConsultantServiceStatus;
    created_on: string;
    consultant: {
        user_id: number;
        first_name: string | null;
        last_name: string | null;
        email: string | null;
        avatar: string | null;
        current_position: string | null;
    };
}

export default function ActiveService() {
    const { id } = useParams<{ id: string }>();
    const navigate = useNavigate();
    const { getToken } = useAuth();
    const { showToast } = useToast();

    const [activeTab, setActiveTab] = useState<ConsultantTab>('All');
    const [service, setService] = useState<MasterService | null>(null);
    const [loading, setLoading] = useState(true);
    const [loadingConsultants, setLoadingConsultants] = useState(true);
    const [deleting, setDeleting] = useState(false);
    const [updatingConsultantAction, setUpdatingConsultantAction] = useState<{
        id: number;
        status: ConsultantServiceStatus;
    } | null>(null);
    const [showDeleteModal, setShowDeleteModal] = useState(false);
    const [pageError, setPageError] = useState<string | null>(null);
    const [deleteError, setDeleteError] = useState<string | null>(null);
    const [consultantError, setConsultantError] = useState<string | null>(null);
    const [enrolledConsultants, setEnrolledConsultants] = useState<EnrolledConsultant[]>([]);

    const normalizeServiceStatus = (status: any, isActive: any): ConsultantServiceStatus => {
        const normalized = typeof status === 'string' ? status.trim().toUpperCase() : '';
        if (normalized === 'PENDING' || normalized === 'APPROVED' || normalized === 'REJECTED') {
            return normalized;
        }
        return Boolean(isActive) ? 'APPROVED' : 'PENDING';
    };

    useEffect(() => {
        if (!id) {
            setPageError('Service id is missing.');
            setLoading(false);
            return;
        }

        void Promise.all([fetchService(), fetchConsultantRequests()]);
    }, [id, getToken]);

    const fetchService = async () => {
        if (!id) return;

        try {
            setLoading(true);
            setPageError(null);

            const token = await getToken();
            const endpoint = API_ENDPOINTS.admin.consultationServiceById.replace(':id', id);
            const response = await axios.get(getApiUrl(endpoint), {
                headers: token ? { Authorization: `Bearer ${token}` } : undefined,
            });

            const data: MasterService = response.data?.data ?? response.data;
            setService(data);
        } catch (err) {
            console.error('Error fetching service details:', err);
            setPageError('Failed to load this service.');
        } finally {
            setLoading(false);
        }
    };

    const fetchConsultantRequests = async () => {
        if (!id) return;

        try {
            setLoadingConsultants(true);
            setConsultantError(null);

            const token = await getToken();
            const endpoint = API_ENDPOINTS.consultations.adminEnrolledConsultants.replace(':serviceId', id);
            const response = await axios.get(getApiUrl(endpoint), {
                headers: token ? { Authorization: `Bearer ${token}` } : undefined,
            });

            const rows = Array.isArray(response.data) ? response.data : [];
            const normalized = rows.map((row: any) => ({
                constStatus: normalizeServiceStatus(row.status, row.is_active),
                ...row,
            })).map((row: any) => {
                const consultantProfile = row.consultant || {};
                const consultantUser = consultantProfile.consultant || consultantProfile;

                return {
                    id: Number(row.id),
                    title: row.title || row.service?.service || 'Untitled',
                    pricing: Number(row.pricing || 0),
                    currency: row.currency || 'USD',
                    duration_min: Number(row.duration_min || 0),
                    status: row.constStatus,
                    is_active: row.constStatus === 'APPROVED',
                    created_on: row.created_on,
                    consultant: {
                        user_id: Number(consultantUser.id || consultantProfile.consultant_id || 0),
                        first_name: consultantUser.first_name || consultantProfile.first_name || null,
                        last_name: consultantUser.last_name || consultantProfile.last_name || null,
                        email: consultantUser.email || consultantProfile.email || row.email || null,
                        avatar: consultantUser.avatar || consultantProfile.avatar || null,
                        current_position: consultantUser.current_position || consultantProfile.current_position || null,
                    },
                };
            }) as EnrolledConsultant[];

            setEnrolledConsultants(normalized);
        } catch (err: any) {
            console.error('Error fetching enrolled consultants:', err);
            const message = err?.response?.data?.message;
            const normalizedMessage = Array.isArray(message)
                ? message.join(', ')
                : message || 'Failed to load consultant requests.';
            setConsultantError(normalizedMessage);
        } finally {
            setLoadingConsultants(false);
        }
    };

    const handleUpdateConsultantStatus = async (
        consultantServiceId: number,
        status: ConsultantServiceStatus,
    ) => {
        try {
            setUpdatingConsultantAction({ id: consultantServiceId, status });
            const token = await getToken();
            const endpoint = API_ENDPOINTS.consultations.updateConsultantServiceStatus.replace(':id', String(consultantServiceId));

            await axios.patch(
                getApiUrl(endpoint),
                {
                    status,
                    isActive: status === 'APPROVED',
                },
                {
                    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
                },
            );

            setEnrolledConsultants((prev) =>
                prev.map((row) =>
                    row.id === consultantServiceId
                        ? {
                              ...row,
                              status,
                              is_active: status === 'APPROVED',
                          }
                        : row,
                ),
            );

            showToast(
                status === 'APPROVED'
                    ? 'Consultant request approved successfully.'
                    : 'Consultant request rejected successfully.',
                'success',
            );
        } catch (err: any) {
            console.error('Error updating consultant status:', err);
            const message = err?.response?.data?.message;
            const normalizedMessage = Array.isArray(message)
                ? message.join(', ')
                : message || 'Failed to update consultant status.';
            showToast(normalizedMessage, 'error');
        } finally {
            setUpdatingConsultantAction(null);
        }
    };

    const handleDeleteService = async () => {
        if (!id) return;

        try {
            setDeleting(true);
            setDeleteError(null);
            const token = await getToken();
            const endpoint = API_ENDPOINTS.admin.consultationServiceById.replace(':id', id);

            await axios.delete(getApiUrl(endpoint), {
                headers: token ? { Authorization: `Bearer ${token}` } : undefined,
            });

            navigate('/admin/users', { replace: true });
        } catch (err: any) {
            console.error('Error deleting service:', err);
            const message = err?.response?.data?.message;
            setDeleteError(Array.isArray(message) ? message.join(', ') : message || 'Failed to delete this service.');
        } finally {
            setDeleting(false);
        }
    };

    const filteredConsultants = useMemo(() => {
        if (activeTab === 'All') return enrolledConsultants;
        if (activeTab === 'Requests') return enrolledConsultants.filter((item) => item.status === 'PENDING');
        return enrolledConsultants.filter((item) => item.status === 'APPROVED');
    }, [activeTab, enrolledConsultants]);

    const getInitials = (name: string) => {
        return name
            .split(' ')
            .filter(Boolean)
            .slice(0, 2)
            .map((part) => part[0])
            .join('')
            .toUpperCase();
    };

    const formatDate = (dateString?: string) => {
        if (!dateString) return 'N/A';

        const date = new Date(dateString);
        if (Number.isNaN(date.getTime())) return 'N/A';

        return date.toLocaleDateString('en-US', {
            month: 'short',
            day: 'numeric',
            year: 'numeric',
        });
    };

    const statsCards = useMemo(() => {
        const activeCount = enrolledConsultants.filter((row) => row.status === 'APPROVED').length;
        const pendingCount = enrolledConsultants.filter((row) => row.status === 'PENDING').length;

        return [
            {
                title: 'Active Consultants',
                value: String(activeCount),
                trend: 'Approved',
                trendColor: 'bg-emerald-50 text-emerald-600',
                icon: Users,
                iconColor: 'text-blue-500',
                iconBg: 'bg-blue-50',
            },
            {
                title: 'New Requests',
                value: String(pendingCount),
                trend: 'Pending',
                trendColor: 'bg-amber-50 text-amber-600',
                icon: ClipboardList,
                iconColor: 'text-amber-500',
                iconBg: 'bg-amber-50',
            },
            {
                title: 'Project Revenue',
                value: '$12,460',
                trend: '+6%',
                trendColor: 'bg-emerald-50 text-emerald-600',
                icon: Banknote,
                iconColor: 'text-emerald-500',
                iconBg: 'bg-emerald-50',
            },
            {
                title: 'Performance Score',
                value: '4.8/5.0',
                trend: 'Avg',
                trendColor: 'bg-slate-100 text-slate-500',
                icon: Star,
                iconColor: 'text-purple-500',
                iconBg: 'bg-purple-50',
            },
        ];
    }, [enrolledConsultants]);

    if (loading) {
        return (
            <div className="min-h-screen bg-[#F3F1E4] flex flex-col items-center justify-center">
                <Loader2 className="w-12 h-12 text-[#009A6A] animate-spin mb-4" />
                <p className="text-slate-600 font-medium">Loading service brief...</p>
            </div>
        );
    }

    if (pageError || !service) {
        return (
            <div className="min-h-screen bg-[#F3F1E4] flex flex-col items-center justify-center p-6">
                <AlertCircle className="w-12 h-12 text-red-500 mb-4" />
                <p className="text-slate-600 font-medium mb-4">{pageError || 'Service not found.'}</p>
                <button
                    onClick={() => navigate('/admin/users')}
                    className="px-6 py-2 bg-[#009A6A] text-white rounded-lg font-semibold"
                >
                    Back to User Management
                </button>
            </div>
        );
    }

    const serviceName = service.service?.trim() || 'Untitled Service';
    const serviceDescription = service.description?.trim() || 'No description provided for this service.';
    const categoryLabel = service.category?.category || 'General Consultation';
    const serviceImage = service.image?.trim() || '';

    return (
        <div className="min-h-screen bg-[#F3F1E4] font-sans text-slate-800 pb-12">
            <DashboardNavbar />

            <main className="max-w-300 mx-auto px-6 py-8 space-y-6">
                <div className="flex items-center justify-between flex-wrap gap-3">
                    <h1 className="text-3xl font-bold text-slate-900 tracking-tight">Active Service Brief</h1>
                    <div className="flex items-center space-x-3">
                        <button
                            onClick={() => {
                                setDeleteError(null);
                                setShowDeleteModal(true);
                            }}
                            className="flex items-center space-x-2 px-4 py-2 bg-white border border-slate-200 rounded-lg text-sm font-semibold text-slate-600 hover:bg-slate-50 transition-colors shadow-sm"
                        >
                            <Trash2 className="w-4 h-4" />
                            <span>Delete Service</span>
                        </button>

                        <button
                            onClick={() => navigate('/admin/services/add')}
                            className="flex items-center space-x-2 px-4 py-2 bg-[#009A6A] rounded-lg text-sm font-semibold text-white hover:bg-[#008259] transition-colors shadow-sm"
                        >
                            <Plus className="w-4 h-4" />
                            <span>Add Service</span>
                        </button>

                        <button
                            onClick={() => navigate(`/admin/services/edit/${service.id}`)}
                            className="flex items-center space-x-2 px-4 py-2 bg-white border border-slate-200 rounded-lg text-sm font-semibold text-slate-600 hover:bg-slate-50 transition-colors shadow-sm"
                        >
                            <Pencil className="w-4 h-4" />
                            <span>Edit Service</span>
                        </button>
                    </div>
                </div>

                <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-100">
                    <div className="flex items-start gap-8 flex-wrap lg:flex-nowrap">
                        <div className="w-45 h-45 rounded-xl flex items-center justify-center shrink-0 shadow-sm overflow-hidden bg-slate-100">
                            {serviceImage ? (
                                <img
                                    src={serviceImage}
                                    alt={serviceName}
                                    className="w-full h-full object-cover"
                                />
                            ) : (
                                <div className="w-full h-full bg-linear-to-br from-emerald-500 to-emerald-700 flex items-center justify-center">
                                    <CheckCircle2 className="w-24 h-24 text-white" />
                                </div>
                            )}
                        </div>

                        <div className="flex-1 pt-1 min-w-75">
                            <span className="inline-block px-2.5 py-1 bg-emerald-50 text-[#009A6A] text-xs font-bold rounded uppercase tracking-wide mb-3">
                                {categoryLabel}
                            </span>
                            <h2 className="text-2xl font-bold text-slate-900 mb-2">{serviceName}</h2>
                            <p className="text-slate-500 text-sm mb-6 max-w-2xl leading-relaxed">{serviceDescription}</p>

                            <div className="flex items-center space-x-8 text-sm text-slate-500 border-t border-slate-100 pt-6 flex-wrap gap-y-2">
                                <div className="flex items-center space-x-2">
                                    <Calendar className="w-4 h-4 text-[#009A6A]" />
                                    <span className="font-medium text-slate-700">Started:</span>
                                    <span>{formatDate(service.created_on)}</span>
                                </div>
                                <div className="flex items-center space-x-2 text-[#009A6A]">
                                    <CheckCircle2 className="w-4 h-4" />
                                    <span className="font-medium">Status: {service.status ? 'Active' : 'Inactive'}</span>
                                </div>
                                <div className="flex items-center space-x-2">
                                    <Banknote className="w-4 h-4 text-[#009A6A]" />
                                    <span className="font-medium text-slate-700">Rate:</span>
                                    <span>${Number(service.default_price || 0)} / hr</span>
                                </div>
                                <div className="flex items-center space-x-2">
                                    <Calendar className="w-4 h-4 text-[#009A6A]" />
                                    <span className="font-medium text-slate-700">Duration:</span>
                                    <span>{Number(service.default_duration_minutes || 0)} mins</span>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    {statsCards.map((stat) => (
                        <div key={stat.title} className="bg-white rounded-2xl p-5 shadow-sm border border-slate-100 flex flex-col justify-between">
                            <div className="flex items-start justify-between mb-4">
                                <div className={`p-2 rounded-lg ${stat.iconBg}`}>
                                    <stat.icon className={`w-5 h-5 ${stat.iconColor}`} />
                                </div>
                                <span className={`px-2 py-0.5 rounded text-xs font-bold ${stat.trendColor}`}>
                                    {stat.trend}
                                </span>
                            </div>
                            <div>
                                <p className="text-sm font-medium text-slate-500 mb-1">{stat.title}</p>
                                <p className="text-2xl font-bold text-slate-900">{stat.value}</p>
                            </div>
                        </div>
                    ))}
                </div>

                <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
                    <div className="px-6 py-5 border-b border-slate-100 flex items-center justify-between">
                        <div>
                            <h3 className="text-xl font-bold text-slate-900">Consultation Management</h3>
                            <p className="text-sm text-slate-500 mt-1">Approve or move back consultant service requests for this service.</p>
                        </div>

                        <div className="flex items-center bg-slate-50 border border-slate-200 rounded-lg p-1">
                            {(['All', 'Requests', 'Active'] as ConsultantTab[]).map((tab) => (
                                <button
                                    key={tab}
                                    onClick={() => setActiveTab(tab)}
                                    className={`px-4 py-1.5 rounded-md text-sm font-semibold transition-all ${
                                        activeTab === tab
                                            ? 'bg-white text-slate-800 shadow-sm border border-slate-200'
                                            : 'text-slate-500 hover:text-slate-700'
                                    }`}
                                >
                                    {tab}
                                </button>
                            ))}
                        </div>
                    </div>

                    <div className="overflow-x-auto">
                        <table className="w-full text-left">
                            <thead>
                                <tr className="bg-slate-50/50">
                                    <th className="px-6 py-4 text-xs font-bold text-slate-400 uppercase tracking-wider">Consultant</th>
                                    <th className="px-6 py-4 text-xs font-bold text-slate-400 uppercase tracking-wider">Specialization</th>
                                    <th className="px-6 py-4 text-xs font-bold text-slate-400 uppercase tracking-wider">Status</th>
                                    <th className="px-6 py-4 text-xs font-bold text-slate-400 uppercase tracking-wider">Requested On</th>
                                    <th className="px-6 py-4 text-xs font-bold text-slate-400 uppercase tracking-wider">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {loadingConsultants ? (
                                    <tr>
                                        <td colSpan={5} className="px-6 py-8 text-center">
                                            <div className="inline-flex items-center gap-2 text-sm text-slate-500 font-medium">
                                                <Loader2 className="w-4 h-4 animate-spin" />
                                                Loading consultant requests...
                                            </div>
                                        </td>
                                    </tr>
                                ) : consultantError ? (
                                    <tr>
                                        <td colSpan={5} className="px-6 py-8 text-center text-sm text-red-600 font-medium">
                                            {consultantError}
                                        </td>
                                    </tr>
                                ) : filteredConsultants.length === 0 ? (
                                    <tr>
                                        <td colSpan={5} className="px-6 py-8 text-center text-sm text-slate-500 font-medium">
                                            No consultant records found for this filter.
                                        </td>
                                    </tr>
                                ) : (
                                    filteredConsultants.map((consultant) => {
                                        const fullName = `${consultant.consultant.first_name || ''} ${consultant.consultant.last_name || ''}`.trim() || consultant.consultant.email || 'Unknown Consultant';
                                        const isUpdatingThisConsultant = updatingConsultantAction?.id === consultant.id;
                                        const isApprovingThisConsultant =
                                            isUpdatingThisConsultant && updatingConsultantAction?.status === 'APPROVED';
                                        const isRejectingThisConsultant =
                                            isUpdatingThisConsultant && updatingConsultantAction?.status === 'REJECTED';
                                        const statusClass =
                                            consultant.status === 'APPROVED'
                                                ? 'bg-emerald-100 text-emerald-700'
                                                : consultant.status === 'REJECTED'
                                                  ? 'bg-red-100 text-red-700'
                                                  : 'bg-amber-100 text-amber-700';

                                        return (
                                            <tr key={consultant.id} className="hover:bg-slate-50/50 transition-colors">
                                                <td className="px-6 py-4">
                                                    <div className="flex items-center space-x-4">
                                                        {consultant.consultant.avatar ? (
                                                            <img src={consultant.consultant.avatar} alt={fullName} className="w-10 h-10 rounded-full object-cover" />
                                                        ) : (
                                                            <div className="w-10 h-10 rounded-full flex items-center justify-center font-bold text-sm bg-slate-100 text-slate-600">
                                                                {getInitials(fullName)}
                                                            </div>
                                                        )}
                                                        <div>
                                                            <p className="text-sm font-bold text-slate-900">{fullName}</p>
                                                            <p className="text-xs text-slate-500 font-medium">{consultant.consultant.email || 'No email'}</p>
                                                        </div>
                                                    </div>
                                                </td>
                                                <td className="px-6 py-4">
                                                    <span className="text-sm font-medium text-slate-700">{consultant.title}</span>
                                                </td>
                                                <td className="px-6 py-4">
                                                    <span
                                                        className={`inline-flex px-2.5 py-1 text-[10px] font-bold rounded uppercase tracking-wide ${statusClass}`}
                                                    >
                                                        {consultant.status}
                                                    </span>
                                                </td>
                                                <td className="px-6 py-4">
                                                    <span className="text-sm text-slate-600">{formatDate(consultant.created_on)}</span>
                                                </td>
                                                <td className="px-6 py-4">
                                                    <div className="flex items-center gap-2">
                                                        <button
                                                            onClick={() => handleUpdateConsultantStatus(consultant.id, 'APPROVED')}
                                                            disabled={isUpdatingThisConsultant || consultant.status === 'APPROVED'}
                                                            className={`px-4 py-1.5 text-xs font-bold rounded-md transition-colors inline-flex items-center gap-2 ${
                                                                consultant.status === 'APPROVED'
                                                                    ? 'bg-emerald-100 text-emerald-700 cursor-not-allowed'
                                                                    : 'bg-[#009A6A] text-white hover:bg-[#008259]'
                                                            } disabled:opacity-60`}
                                                        >
                                                            {isApprovingThisConsultant ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : null}
                                                            {consultant.status === 'APPROVED' ? 'Approved' : 'Approve'}
                                                        </button>

                                                        <button
                                                            onClick={() => handleUpdateConsultantStatus(consultant.id, 'REJECTED')}
                                                            disabled={isUpdatingThisConsultant || consultant.status === 'REJECTED'}
                                                            className={`px-4 py-1.5 text-xs font-bold rounded-md transition-colors inline-flex items-center gap-2 ${
                                                                consultant.status === 'REJECTED'
                                                                    ? 'bg-red-100 text-red-700 cursor-not-allowed'
                                                                    : 'bg-white border border-red-200 text-red-600 hover:bg-red-50'
                                                            } disabled:opacity-60`}
                                                        >
                                                            {isRejectingThisConsultant ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : null}
                                                            {consultant.status === 'REJECTED' ? 'Rejected' : 'Reject'}
                                                        </button>
                                                    </div>
                                                </td>
                                            </tr>
                                        );
                                    })
                                )}
                            </tbody>
                        </table>
                    </div>

                    <div className="px-6 py-4 border-t border-slate-100 flex items-center justify-between bg-slate-50/30">
                        <p className="text-sm font-medium text-slate-500">
                            Showing {filteredConsultants.length} consultant request{filteredConsultants.length === 1 ? '' : 's'}
                        </p>
                        <div className="flex items-center space-x-1">
                            <button className="p-1 text-slate-400 hover:text-slate-600" disabled>
                                <ChevronLeft className="w-4 h-4" />
                            </button>
                            <button className="w-7 h-7 flex items-center justify-center rounded bg-[#009A6A] text-white text-sm font-bold shadow-sm">
                                1
                            </button>
                            <button className="p-1 text-slate-400 hover:text-slate-600" disabled>
                                <ChevronRight className="w-4 h-4" />
                            </button>
                        </div>
                    </div>
                </div>
            </main>

            {showDeleteModal ? (
                <div className="fixed inset-0 bg-black/45 flex items-center justify-center p-4" style={{ zIndex: 10000 }}>
                    <div className="w-full max-w-105 bg-white rounded-2xl border border-slate-100 shadow-2xl overflow-hidden">
                        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
                            <h3 className="text-[18px] font-bold text-slate-900">Delete Service</h3>
                            <button
                                type="button"
                                onClick={() => {
                                    if (!deleting) {
                                        setDeleteError(null);
                                        setShowDeleteModal(false);
                                    }
                                }}
                                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>

                        <div className="px-5 py-5">
                            <p className="text-sm text-slate-600 leading-relaxed">
                                This will permanently delete <span className="font-semibold text-slate-900">{serviceName}</span>. This action cannot be undone.
                            </p>

                            {deleteError ? (
                                <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-600 font-medium">
                                    {deleteError}
                                </div>
                            ) : null}

                            <div className="mt-5 flex justify-end gap-2.5">
                                <button
                                    type="button"
                                    onClick={() => {
                                        setDeleteError(null);
                                        setShowDeleteModal(false);
                                    }}
                                    disabled={deleting}
                                    className="px-4 py-2 rounded-lg border border-slate-200 text-slate-600 text-sm font-semibold hover:bg-slate-50 disabled:opacity-50"
                                >
                                    Cancel
                                </button>

                                <button
                                    type="button"
                                    onClick={handleDeleteService}
                                    disabled={deleting}
                                    className="px-4 py-2 rounded-lg bg-red-600 text-white text-sm font-semibold hover:bg-red-700 disabled:opacity-50 inline-flex items-center gap-2"
                                >
                                    {deleting ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
                                    {deleting ? 'Deleting...' : 'Delete Service'}
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            ) : null}
        </div>
    );
}
