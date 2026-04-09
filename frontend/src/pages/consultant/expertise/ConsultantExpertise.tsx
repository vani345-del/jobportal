import { useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@clerk/clerk-react';
import { useDispatch, useSelector } from 'react-redux';
import {
    Calendar,
    Briefcase,
    ClipboardList,
    Star,
    Plus,
    CircleDollarSign,
    DollarSign,
    Clock,
    Loader2,
    Wallet,
} from 'lucide-react';
import DashboardNavbar from '../../../components/layout/DashboardNavbar';
import { useToast } from '../../../context/ToastContext';
import type { AppDispatch, RootState } from '../../../store';
import { fetchConsultantServices } from '../../../store/slices/consultant';

export default function ConsultantExpertise() {
    const { getToken } = useAuth();
    const navigate = useNavigate();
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
                // error surfaced by redux state and toast effect
            }
        };

        void loadData();
    }, [dispatch, getToken]);

    useEffect(() => {
        if (consultantServicesError) {
            showToast(consultantServicesError, 'error');
        }
    }, [consultantServicesError, showToast]);

    const activeServices = useMemo(
        () => consultantServices.filter((service) => service.status === 'APPROVED'),
        [consultantServices],
    );

    const pendingRequests = useMemo(
        () => consultantServices.filter((service) => service.status === 'PENDING').length,
        [consultantServices],
    );

    const pendingServices = useMemo(
        () => consultantServices.filter((service) => service.status === 'PENDING'),
        [consultantServices],
    );

    const visibleServices = useMemo(
        () => (activeServices.length > 0 ? activeServices : pendingServices),
        [activeServices, pendingServices],
    );

    const servicesSectionTitle = activeServices.length > 0 ? 'Active Services' : 'Pending Services';
    const servicesSectionDescription =
        activeServices.length > 0
            ? 'Approved services currently visible for consultant bookings.'
            : 'No approved services yet. Showing only pending service requests.';

    const statusStyles = {
        APPROVED: 'bg-emerald-100 text-emerald-700 border border-emerald-200',
        PENDING: 'bg-amber-100 text-amber-700 border border-amber-200',
        REJECTED: 'bg-red-100 text-red-700 border border-red-200',
    } as const;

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

    return (
        <div className="min-h-screen bg-[#F3F1E4] font-sans text-gray-800 pb-12">
            <DashboardNavbar />

            <main className="max-w-350 mx-auto px-8 mt-10">
                <div className="flex justify-between items-end mb-8">
                    <div>
                        <h1 className="text-3xl font-bold text-gray-900 mb-2">Dashboard Overview</h1>
                        <p className="text-gray-500">Manage your approved consulting services and pending enrollments.</p>
                    </div>
                    <div className="flex items-center gap-2 text-gray-500 text-sm font-medium">
                        <Calendar size={16} />
                        <span>{new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</span>
                    </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-12">
                    <div className="bg-white rounded-2xl p-6 shadow-[0_2px_10px_-4px_rgba(0,0,0,0.05)]">
                        <h3 className="text-gray-600 font-medium mb-2">Active Services</h3>
                        <div className="flex justify-between items-end mt-2">
                            <span className="text-[40px] font-bold text-gray-800 leading-none">{activeServices.length}</span>
                            <div className="w-10 h-10 rounded-full bg-[#00966D] flex items-center justify-center">
                                <Briefcase size={20} className="text-white" />
                            </div>
                        </div>
                    </div>

                    <div className="bg-white rounded-2xl p-6 shadow-[0_2px_10px_-4px_rgba(0,0,0,0.05)]">
                        <h3 className="text-[#D97706] font-medium mb-2">Pending Approval</h3>
                        <div className="flex justify-between items-end mt-2">
                            <div>
                                <span className="text-[40px] font-bold text-gray-800 leading-none">{pendingRequests}</span>
                                <p className="text-xs text-gray-400 mt-1">Awaiting admin review</p>
                            </div>
                            <div className="w-10 h-10 rounded-full bg-[#00966D] flex items-center justify-center">
                                <ClipboardList size={20} className="text-white" />
                            </div>
                        </div>
                    </div>

                    <div className="bg-white rounded-2xl p-6 shadow-[0_2px_10px_-4px_rgba(0,0,0,0.05)]">
                        <h3 className="text-[#2563EB] font-medium mb-2">Total Revenue</h3>
                        <div className="flex justify-between items-end mt-2">
                            <div>
                                <span className="text-[40px] font-bold text-gray-800 leading-none">$0</span>
                                <p className="text-xs text-gray-400 mt-1">Will update after bookings</p>
                            </div>
                            <div className="w-10 h-10 rounded-full bg-[#00966D] flex items-center justify-center">
                                <Wallet size={20} className="text-white" />
                            </div>
                        </div>
                    </div>

                    <div className="bg-white rounded-2xl p-6 shadow-[0_2px_10px_-4px_rgba(0,0,0,0.05)]">
                        <h3 className="text-[#00966D] font-medium mb-2">Client Satisfaction</h3>
                        <div className="flex justify-between items-end mt-2">
                            <span className="text-[40px] font-bold text-gray-800 leading-none">0.0%</span>
                            <div className="w-10 h-10 rounded-full bg-[#00966D] flex items-center justify-center">
                                <Star size={20} className="text-white fill-white" />
                            </div>
                        </div>
                    </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                    <div className="lg:col-span-8">
                        <div className="flex justify-between items-center mb-6">
                            <div className="flex items-start gap-3">
                                <div className="text-[#00966D] mt-1">
                                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                                        <path d="M12 2L14.4 9.6L22 12L14.4 14.4L12 22L9.6 14.4L2 12L9.6 9.6L12 2Z" fill="currentColor" />
                                    </svg>
                                </div>
                                <div>
                                    <h2 className="text-2xl font-bold text-gray-900">{servicesSectionTitle}</h2>
                                    <p className="text-gray-500 mt-1 text-sm font-medium">
                                        {servicesSectionDescription}
                                    </p>
                                </div>
                            </div>
                            <button
                                onClick={() => navigate('/consultant/profile/expertise/enroll')}
                                className="bg-[#00966D] hover:bg-[#007F5C] text-white px-5 py-2.5 rounded-xl font-medium flex items-center gap-2 transition-colors"
                            >
                                Add Services <Plus size={18} />
                            </button>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            {visibleServices.map((service) => (
                                <div
                                    key={service.id}
                                    className="bg-white rounded-2xl p-6 shadow-[0_2px_10px_-4px_rgba(0,0,0,0.05)] flex flex-col"
                                >
                                    <div className="flex justify-between items-start mb-4">
                                        <div className="w-10 h-10 rounded-xl bg-[#F0FDF4] flex items-center justify-center">
                                            <CircleDollarSign size={20} className="text-[#00966D]" />
                                        </div>
                                        <div className="flex items-center gap-2">
                                            <span className="bg-[#F3F4F6] text-gray-600 text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-md">
                                                {service.category?.category || 'General'}
                                            </span>
                                            {service.status !== 'APPROVED' ? (
                                                <span className={`text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-md ${statusStyles[service.status]}`}>
                                                    {service.status}
                                                </span>
                                            ) : null}
                                        </div>
                                    </div>
                                    <h3 className="text-xl font-bold text-gray-900 mb-3">
                                        {service.title || service.service?.service || 'Untitled Service'}
                                    </h3>
                                    <p className="text-gray-500 text-sm leading-relaxed mb-6 grow">
                                        {service.description || 'No description provided.'}
                                    </p>
                                    <div className="flex items-center justify-between mb-4 text-sm font-medium text-gray-600">
                                        <div className="flex items-center gap-1.5">
                                            <DollarSign size={16} className="text-emerald-600" />
                                            <span>{service.pricing} {service.currency}</span>
                                        </div>
                                        <div className="flex items-center gap-1">
                                            <Clock size={14} className="text-emerald-600" />
                                            <span>{service.duration_min} mins</span>
                                        </div>
                                    </div>
                                    <button
                                        onClick={() => {
                                            if (service.status === 'APPROVED') {
                                                navigate(`/consultant/profile/expertise/${service.id}`);
                                            }
                                        }}
                                        disabled={service.status !== 'APPROVED'}
                                        className={`w-full py-3 rounded-xl font-semibold transition-colors ${
                                            service.status === 'APPROVED'
                                                ? 'bg-[#00966D] hover:bg-[#007F5C] text-white'
                                                : 'bg-gray-100 text-gray-500 cursor-not-allowed'
                                        }`}
                                    >
                                        {service.status === 'APPROVED' ? 'View Details' : service.status === 'PENDING' ? 'Pending Review' : 'Rejected'}
                                    </button>
                                </div>
                            ))}

                            {consultantServices.length === 0 && (
                                <div className="col-span-full py-16 text-center bg-white rounded-3xl border border-dashed border-gray-200">
                                    <Briefcase className="w-16 h-16 text-gray-200 mx-auto mb-4" />
                                    <h4 className="text-lg font-bold text-slate-900">No services yet</h4>
                                    <p className="text-gray-500 text-sm mt-1">Request services from the enrollment library to get started.</p>
                                </div>
                            )}

                            {consultantServices.length > 0 && visibleServices.length === 0 && (
                                <div className="col-span-full py-16 text-center bg-white rounded-3xl border border-dashed border-gray-200">
                                    <Briefcase className="w-16 h-16 text-gray-200 mx-auto mb-4" />
                                    <h4 className="text-lg font-bold text-slate-900">No active or pending services</h4>
                                    <p className="text-gray-500 text-sm mt-1">Only rejected services are currently available on your profile.</p>
                                </div>
                            )}
                        </div>
                    </div>

                    <div className="lg:col-span-4 flex flex-col gap-6">
                        <div className="bg-white rounded-2xl p-7 shadow-[0_2px_10px_-4px_rgba(0,0,0,0.05)]">
                            <div className="flex items-center gap-3 mb-6">
                                <ClipboardList size={26} className="text-[#00966D]" />
                                <h2 className="text-2xl font-bold text-gray-900">Approval Queue</h2>
                            </div>

                            <div className="space-y-4">
                                <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3">
                                    <p className="text-xs text-amber-700 font-semibold uppercase tracking-wide">Pending Requests</p>
                                    <p className="text-3xl font-bold text-amber-700 mt-1">{pendingRequests}</p>
                                </div>
                                <p className="text-sm text-gray-500 leading-relaxed">
                                    Requests usually move from pending to approved within 24-48 business hours after admin review.
                                </p>
                                <button
                                    onClick={() => navigate('/consultant/profile/expertise/enroll')}
                                    className="w-full py-2.5 rounded-lg border border-[#00966D] text-[#00966D] font-semibold hover:bg-[#00966D] hover:text-white transition-colors"
                                >
                                    Open Enrollment Library
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            </main>
        </div>
    );
}
