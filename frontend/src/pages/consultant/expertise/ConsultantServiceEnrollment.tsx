import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@clerk/clerk-react';
import { useDispatch, useSelector } from 'react-redux';
import {
    Loader2,
    Info,
    Search,
    Users,
    ChevronLeft,
    Check,
    Clock3,
    XCircle,
} from 'lucide-react';
import DashboardNavbar from '../../../components/layout/DashboardNavbar';
import type { AppDispatch, RootState } from '../../../store';
import { fetchConsultantServices, fetchEnrollmentLibrary } from '../../../store/slices/consultant';
import { useToast } from '../../../context/ToastContext';

function EnrollmentCardIcon({
    icon,
    serviceName,
}: {
    icon?: string | null;
    serviceName?: string;
}) {
    const [hasImageError, setHasImageError] = useState(false);
    const normalizedIcon = (icon || '').trim();
    const isUrlIcon = /^https?:\/\//i.test(normalizedIcon);

    if (!normalizedIcon || hasImageError) {
        return <Users className="w-4 h-4 text-emerald-600" />;
    }

    if (!isUrlIcon) {
        return <span className="text-sm font-semibold text-emerald-600 leading-none">{normalizedIcon}</span>;
    }

    return (
        <img
            src={normalizedIcon}
            alt={`${serviceName || 'Service'} icon`}
            className="w-5 h-5 object-contain"
            onError={() => setHasImageError(true)}
        />
    );
}

export default function ConsultantServiceEnrollment() {
    const navigate = useNavigate();
    const { getToken } = useAuth();
    const dispatch = useDispatch<AppDispatch>();
    const { showToast } = useToast();

    const [searchQuery, setSearchQuery] = useState('');

    const {
        consultantServices,
        consultantServicesStatus,
        consultantServicesError,
        enrollmentLibrary,
        enrollmentLibraryStatus,
        enrollmentLibraryError,
    } = useSelector((state: RootState) => state.consultantExpertise);

    useEffect(() => {
        const loadData = async () => {
            try {
                const token = await getToken();
                if (!token) return;
                await Promise.all([
                    dispatch(fetchEnrollmentLibrary({ token })).unwrap(),
                    dispatch(fetchConsultantServices({ token })).unwrap(),
                ]);
            } catch {
                // state errors are handled via toasts below
            }
        };

        void loadData();
    }, [dispatch, getToken]);

    useEffect(() => {
        if (consultantServicesError) {
            showToast(consultantServicesError, 'error');
        }
    }, [consultantServicesError, showToast]);

    useEffect(() => {
        if (enrollmentLibraryError) {
            showToast(enrollmentLibraryError, 'error');
        }
    }, [enrollmentLibraryError, showToast]);

    const enrollmentByServiceId = useMemo(() => {
        const map = new Map<number, { status: 'PENDING' | 'APPROVED' | 'REJECTED' }>();
        consultantServices.forEach((service) => {
            map.set(service.service_id, { status: service.status });
        });
        return map;
    }, [consultantServices]);

    const filteredServices = useMemo(() => {
        const normalized = searchQuery.trim().toLowerCase();
        if (!normalized) return enrollmentLibrary;

        return enrollmentLibrary.filter((service) => {
            const title = (service.service || '').toLowerCase();
            const category = (service.category?.category || '').toLowerCase();
            const description = (service.description || '').toLowerCase();
            return (
                title.includes(normalized) ||
                category.includes(normalized) ||
                description.includes(normalized)
            );
        });
    }, [enrollmentLibrary, searchQuery]);

    const isLoading =
        consultantServicesStatus === 'loading' ||
        consultantServicesStatus === 'idle' ||
        enrollmentLibraryStatus === 'loading' ||
        enrollmentLibraryStatus === 'idle';

    if (isLoading) {
        return (
            <div className="min-h-screen bg-[#F3F1E4] flex flex-col">
                <DashboardNavbar />
                <div className="flex-1 flex items-center justify-center">
                    <Loader2 className="w-12 h-12 text-[#0b9164] animate-spin" />
                </div>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-[#F3F1E4] font-sans text-gray-900 pb-20">
            <DashboardNavbar />

            <main className="max-w-7xl mx-auto px-6 py-8">
                <button
                    onClick={() => navigate('/consultant/profile/expertise')}
                    className="flex items-center gap-2 text-gray-500 hover:text-gray-800 transition-colors font-medium text-sm mb-6"
                >
                    <ChevronLeft size={18} /> Back to Expertise
                </button>

                <div className="bg-[#0b9164] rounded-xl p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between shadow-sm mb-10">
                    <div className="flex items-start space-x-3 mb-3 sm:mb-0">
                        <Info className="w-5 h-5 text-white mt-0.5 shrink-0" />
                        <div>
                            <h3 className="text-white font-semibold text-sm">Admin Note</h3>
                            <p className="text-green-50 text-sm mt-0.5">
                                New enrollment requests are typically reviewed within 24-48 business hours. You'll receive a notification once approved.
                            </p>
                        </div>
                    </div>
                    <span className="text-white text-sm font-medium whitespace-nowrap pl-8 sm:pl-0">
                        View Enrollment Policy
                    </span>
                </div>

                <div className="flex flex-col md:flex-row md:items-end justify-between mb-8">
                    <div>
                        <h1 className="text-2xl font-bold text-gray-900 mb-2">Service Enrollment Library</h1>
                        <p className="text-gray-500">Discover and enroll in professional services created by admins.</p>
                    </div>
                    <div className="mt-4 md:mt-0 relative w-full md:w-80">
                        <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                            <Search className="h-4 w-4 text-gray-400" />
                        </div>
                        <input
                            type="text"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            className="block w-full pl-10 pr-3 py-2.5 border border-gray-200 rounded-lg leading-5 bg-white placeholder-gray-400 focus:outline-none focus:ring-1 focus:ring-[#0b9164] focus:border-[#0b9164] sm:text-sm transition-colors shadow-sm"
                            placeholder="Search services..."
                        />
                    </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                    {filteredServices.map((service) => {
                        const enrollment = enrollmentByServiceId.get(Number(service.id));
                        const isEnrolled = Boolean(enrollment);
                        const serviceStatus = enrollment?.status;
                        const isServiceInactive = service.status === false;

                        const statusClass =
                            serviceStatus === 'APPROVED'
                                ? 'bg-emerald-100 text-emerald-700 border-emerald-200'
                                : serviceStatus === 'REJECTED'
                                  ? 'bg-red-100 text-red-700 border-red-200'
                                  : 'bg-amber-100 text-amber-700 border-amber-200';

                        return (
                            <div key={service.id} className="bg-white rounded-xl p-6 shadow-sm border border-gray-100 flex flex-col h-full hover:shadow-md transition-shadow">
                                <div className="flex justify-between items-start mb-4">
                                    <div className="w-10 h-10 rounded-full flex items-center justify-center bg-[#00A86B1A]">
                                        <EnrollmentCardIcon icon={service.icon} serviceName={service.service} />
                                    </div>
                                    <div className="flex flex-col items-end gap-1.5">
                                        <div className="flex items-center gap-1.5">
                                            {isServiceInactive ? (
                                                <span className="inline-flex items-center px-2 py-1 rounded bg-red-100 text-red-700 text-[10px] font-bold tracking-wide uppercase border border-red-200">
                                                    Inactive
                                                </span>
                                            ) : null}
                                            <span className="inline-flex items-center px-2 py-1 rounded bg-gray-50 text-gray-500 text-[10px] font-bold tracking-wide uppercase border border-gray-100">
                                                {service.category?.category || 'GENERAL'}
                                            </span>
                                        </div>
                                        {isEnrolled ? (
                                            <span className={`inline-flex items-center gap-1 px-2 py-1 rounded text-[10px] font-bold tracking-wide uppercase border ${statusClass}`}>
                                                {serviceStatus === 'APPROVED' ? <Check size={10} strokeWidth={3} /> : null}
                                                {serviceStatus === 'PENDING' ? <Clock3 size={10} strokeWidth={3} /> : null}
                                                {serviceStatus === 'REJECTED' ? <XCircle size={10} strokeWidth={3} /> : null}
                                                {serviceStatus}
                                            </span>
                                        ) : null}
                                    </div>
                                </div>

                                <h3 className="text-lg font-semibold text-gray-900 mb-2 leading-tight">
                                    {service.service}
                                </h3>
                                <p className="text-sm text-gray-500 grow leading-relaxed">
                                    {service.description || 'Master your career with expert guidance and personalized sessions.'}
                                </p>

                                {isServiceInactive ? (
                                    <p className="mt-3 text-xs font-semibold text-red-600">
                                        This service is inactive. New enrollment requests are disabled.
                                    </p>
                                ) : null}

                                <div className="mt-6">
                                    <button
                                        onClick={() => navigate(`/consultant/profile/expertise/enroll/${service.id}`)}
                                        className={`w-full flex items-center justify-center px-4 py-2.5 rounded-lg text-sm font-semibold transition-colors shadow-sm ${
                                            isServiceInactive
                                                ? 'bg-gray-100 text-gray-600 border border-gray-200 hover:bg-gray-100'
                                                : 'bg-[#0b9164] text-white hover:bg-[#097b55]'
                                        }`}
                                    >
                                        View Details
                                    </button>
                                </div>
                            </div>
                        );
                    })}
                </div>

                {filteredServices.length === 0 && (
                    <div className="py-20 text-center text-gray-500 italic">
                        No services found matching your search.
                    </div>
                )}
            </main>
        </div>
    );
}
