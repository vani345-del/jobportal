import { useEffect, useMemo } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '@clerk/clerk-react';
import { useDispatch, useSelector } from 'react-redux';
import {
    Loader2,
    Banknote,
    Clock,
    CheckCircle2,
    AlertCircle,
    ChevronLeft,
    BadgeCheck,
    Shield,
} from 'lucide-react';
import DashboardNavbar from '../../../components/layout/DashboardNavbar';
import { useToast } from '../../../context/ToastContext';
import type { AppDispatch, RootState } from '../../../store';
import { fetchConsultantServices } from '../../../store/slices/consultant';
import { formatUtcToLocal } from '../../../lib/dateTime';

export default function ConsultantServiceDetails() {
    const { id } = useParams<{ id: string }>();
    const navigate = useNavigate();
    const { getToken } = useAuth();
    const dispatch = useDispatch<AppDispatch>();
    const { showToast } = useToast();

    const { consultantServices, consultantServicesStatus, consultantServicesError } = useSelector(
        (state: RootState) => state.consultantExpertise,
    );

    useEffect(() => {
        const loadData = async () => {
            try {
                const token = await getToken();
                if (!token) return;
                await dispatch(fetchConsultantServices({ token })).unwrap();
            } catch {
                // errors handled by state and toast
            }
        };

        void loadData();
    }, [dispatch, getToken]);

    useEffect(() => {
        if (consultantServicesError) {
            showToast(consultantServicesError, 'error');
        }
    }, [consultantServicesError, showToast]);

    const service = useMemo(() => {
        if (!id) return null;
        return consultantServices.find((row) => String(row.id) === String(id)) || null;
    }, [consultantServices, id]);

    const isLoading = consultantServicesStatus === 'loading' || consultantServicesStatus === 'idle';

    if (isLoading) {
        return (
            <div className="min-h-screen bg-[#F3F1E4] flex flex-col">
                <DashboardNavbar />
                <div className="flex-1 flex items-center justify-center">
                    <Loader2 className="w-12 h-12 text-emerald-600 animate-spin" />
                </div>
            </div>
        );
    }

    if (!service) {
        return (
            <div className="min-h-screen bg-[#F3F1E4] flex flex-col">
                <DashboardNavbar />
                <div className="flex-1 flex flex-col items-center justify-center gap-4 px-6 text-center">
                    <h1 className="text-2xl font-bold text-gray-800">Service not available</h1>
                    <p className="text-sm text-gray-500">This service request could not be found.</p>
                    <button
                        onClick={() => navigate('/consultant/profile/expertise')}
                        className="flex items-center gap-2 text-[#0F8E73] font-bold hover:underline"
                    >
                        <ChevronLeft size={20} /> Back to Expertise
                    </button>
                </div>
            </div>
        );
    }

    const statusConfig = {
        APPROVED: {
            badgeClass: 'bg-emerald-100 text-emerald-700',
            textClass: 'text-emerald-700',
            label: 'Approved',
            summary: 'This service is live and visible in your consultant expertise profile.',
            noteClass: 'border-emerald-200 bg-emerald-50 text-emerald-700',
            note: 'This service is active and visible to eligible users.',
            Icon: CheckCircle2,
        },
        PENDING: {
            badgeClass: 'bg-amber-100 text-amber-700',
            textClass: 'text-amber-700',
            label: 'Pending',
            summary: 'This service request is under review and is not visible to users yet.',
            noteClass: 'border-amber-200 bg-amber-50 text-amber-700',
            note: 'Your request is pending admin approval.',
            Icon: Clock,
        },
        REJECTED: {
            badgeClass: 'bg-red-100 text-red-700',
            textClass: 'text-red-700',
            label: 'Rejected',
            summary: 'This service request was rejected and is currently not visible to users.',
            noteClass: 'border-red-200 bg-red-50 text-red-700',
            note: 'Please contact support or admin if you need clarification.',
            Icon: AlertCircle,
        },
    } as const;

    const currentStatus = statusConfig[service.status];

    return (
        <div className="min-h-screen bg-[#F3F1E4] font-sans text-gray-800 pb-12">
            <DashboardNavbar />

            <main className="max-w-237.5 mx-auto mt-8 px-4 space-y-6">
                <button
                    onClick={() => navigate('/consultant/profile/expertise')}
                    className="flex items-center gap-2 text-gray-500 hover:text-gray-800 transition-colors font-medium text-sm"
                >
                    <ChevronLeft size={18} /> Back to Expertise
                </button>

                <section className="bg-white rounded-3xl p-8 shadow-sm border border-gray-100">
                    <div className="flex items-center justify-between mb-4 flex-wrap gap-3">
                        <span className="bg-[#0F8E73] text-white text-[10px] font-bold uppercase tracking-widest px-2.5 py-1 rounded">
                            {service.category?.category || 'General'}
                        </span>
                        <span className={`inline-flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-1 rounded-full uppercase tracking-wide ${currentStatus.badgeClass}`}>
                            <BadgeCheck className="w-3.5 h-3.5" />
                            {currentStatus.label}
                        </span>
                    </div>

                    <h1 className="text-[34px] font-bold text-gray-900 tracking-tight mb-3">
                        {service.title || service.service?.service || 'Untitled Service'}
                    </h1>
                    <p className="text-gray-500 leading-relaxed max-w-175 text-[15px]">
                        {service.description || 'No description provided.'}
                    </p>
                </section>

                <section className="grid grid-cols-1 md:grid-cols-3 gap-5">
                    <div className="bg-white rounded-[20px] p-5 flex items-center gap-4 shadow-sm border border-gray-100">
                        <div className="w-12 h-12 rounded-xl bg-[#E5F4F0] flex items-center justify-center shrink-0">
                            <Banknote className="w-6 h-6 text-[#0F8E73]" />
                        </div>
                        <div>
                            <p className="text-[11px] font-bold text-gray-500 uppercase tracking-wider mb-1">Session Cost</p>
                            <div className="flex items-baseline gap-1">
                                <span className="text-2xl font-bold text-gray-900">{service.currency} {service.pricing}</span>
                                <span className="text-xs text-gray-500">/ session</span>
                            </div>
                        </div>
                    </div>

                    <div className="bg-white rounded-[20px] p-5 flex items-center gap-4 shadow-sm border border-gray-100">
                        <div className="w-12 h-12 rounded-xl bg-blue-50 flex items-center justify-center shrink-0">
                            <Clock className="w-6 h-6 text-blue-500" />
                        </div>
                        <div>
                            <p className="text-[11px] font-bold text-gray-500 uppercase tracking-wider mb-1">Duration</p>
                            <div className="flex items-baseline gap-1">
                                <span className="text-2xl font-bold text-gray-900">{service.duration_min}</span>
                                <span className="text-xs text-gray-500">Minutes</span>
                            </div>
                        </div>
                    </div>

                    <div className="bg-white rounded-[20px] p-5 flex items-center gap-4 shadow-sm border border-gray-100">
                        <div className="w-12 h-12 rounded-xl bg-emerald-50 flex items-center justify-center shrink-0">
                            <Shield className="w-6 h-6 text-emerald-600" />
                        </div>
                        <div>
                            <p className="text-[11px] font-bold text-gray-500 uppercase tracking-wider mb-1">Approval Status</p>
                            <span className={`text-2xl font-bold ${currentStatus.textClass}`}>{currentStatus.label}</span>
                        </div>
                    </div>
                </section>

                <section className="bg-white rounded-3xl p-8 shadow-sm border border-gray-100">
                    <h2 className="text-[18px] font-bold text-gray-900 mb-3">Service Summary</h2>
                    <p className="text-sm text-gray-500 mb-6">
                        {currentStatus.summary}
                    </p>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                        <div className="rounded-xl border border-gray-100 bg-gray-50 px-4 py-3">
                            <p className="text-gray-500 text-xs uppercase tracking-wide mb-1">Buffer Time</p>
                            <p className="font-semibold text-gray-900">{service.buffer_min} mins</p>
                        </div>
                        <div className="rounded-xl border border-gray-100 bg-gray-50 px-4 py-3">
                            <p className="text-gray-500 text-xs uppercase tracking-wide mb-1">Commission</p>
                            <p className="font-semibold text-gray-900">{service.commision_percentage}%</p>
                        </div>
                        <div className="rounded-xl border border-gray-100 bg-gray-50 px-4 py-3 sm:col-span-2">
                            <p className="text-gray-500 text-xs uppercase tracking-wide mb-1">Created On</p>
                            <p className="font-semibold text-gray-900">
                                {service.created_on
                                    ? formatUtcToLocal(service.created_on, { format: 'MMM D, YYYY', fallback: 'N/A' })
                                    : 'N/A'}
                            </p>
                        </div>
                    </div>

                    <div className={`mt-6 rounded-xl border px-4 py-3 text-sm inline-flex items-center gap-2 font-semibold ${currentStatus.noteClass}`}>
                        <currentStatus.Icon className="w-4 h-4" />
                        {currentStatus.note}
                    </div>
                </section>
            </main>
        </div>
    );
}
