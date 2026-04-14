import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '@clerk/clerk-react';
import { useDispatch, useSelector } from 'react-redux';
import axios from 'axios';
import {
    Info,
    DollarSign,
    Clock,
    Users,
    Check,
    ShieldCheck,
    FileCheck2,
    Loader2,
    ChevronLeft,
    Clock4,
    X,
    XCircle,
} from 'lucide-react';
import DashboardNavbar from '../../../components/layout/DashboardNavbar';
import type { AppDispatch, RootState } from '../../../store';
import {
    clearConsultantRequestState,
    createConsultantServiceRequest,
    fetchConsultantServices,
    fetchMasterServiceDetails,
} from '../../../store/slices/consultant';
import { useToast } from '../../../context/ToastContext';
import { API_ENDPOINTS, getApiUrl } from '../../../config/api';

export default function ConsultantServiceEnrollStep() {
    const { id } = useParams<{ id: string }>();
    const navigate = useNavigate();
    const { getToken } = useAuth();
    const dispatch = useDispatch<AppDispatch>();
    const { showToast } = useToast();
    const [providerBaseCount, setProviderBaseCount] = useState<number>(0);
    const [providerBaseStatus, setProviderBaseStatus] = useState<'idle' | 'loading' | 'succeeded' | 'failed'>('idle');
    const [showSuccessModal, setShowSuccessModal] = useState(false);
    const [submittedServiceName, setSubmittedServiceName] = useState('');

    const {
        selectedMasterService,
        selectedMasterServiceStatus,
        selectedMasterServiceError,
        consultantServices,
        consultantServicesStatus,
        requestStatus,
        requestError,
    } = useSelector((state: RootState) => state.consultantExpertise);

    useEffect(() => {
        const loadData = async () => {
            if (!id) return;

            try {
                setProviderBaseStatus('loading');
                const token = await getToken();
                if (!token) {
                    setProviderBaseStatus('failed');
                    return;
                }

                const consultantsEndpoint = API_ENDPOINTS.consultations.consultantsForService.replace(
                    ':serviceId',
                    String(id),
                );

                const [, , consultantsResponse] = await Promise.all([
                    dispatch(fetchMasterServiceDetails({ token, id })).unwrap(),
                    dispatch(fetchConsultantServices({ token })).unwrap(),
                    axios.get(getApiUrl(consultantsEndpoint)),
                ]);

                const consultantRows = Array.isArray(consultantsResponse.data)
                    ? consultantsResponse.data
                    : [];
                setProviderBaseCount(consultantRows.length);
                setProviderBaseStatus('succeeded');
            } catch {
                setProviderBaseStatus('failed');
                // errors are handled in error states and toasts
            }
        };

        void loadData();

        return () => {
            dispatch(clearConsultantRequestState());
        };
    }, [dispatch, getToken, id]);

    useEffect(() => {
        if (requestError) {
            showToast(requestError, 'error');
        }
    }, [requestError, showToast]);

    const existingEnrollment = useMemo(() => {
        if (!id) return null;
        return consultantServices.find(
            (row) => String(row.service_id) === String(id),
        ) || null;
    }, [consultantServices, id]);

    const isLoading =
        selectedMasterServiceStatus === 'loading' ||
        selectedMasterServiceStatus === 'idle' ||
        consultantServicesStatus === 'loading' ||
        consultantServicesStatus === 'idle' ||
        providerBaseStatus === 'loading' ||
        providerBaseStatus === 'idle';

    const handleSubmitRequest = async () => {
        if (!selectedMasterService) return;

        if (selectedMasterService.status === false) {
            showToast('This service is inactive and cannot accept new enrollment requests.', 'error');
            return;
        }

        try {
            const token = await getToken();
            if (!token) {
                showToast('Authentication token not found.', 'error');
                return;
            }

            await dispatch(
                createConsultantServiceRequest({
                    token,
                    payload: {
                        category_id: Number(selectedMasterService.category_id),
                        service_id: Number(selectedMasterService.id),
                        title: selectedMasterService.service,
                        description:
                            selectedMasterService.description ||
                            'Review the details for this service offering. You are requesting to add this expertise to your consultant profile for client booking.',
                        pricing: Number(selectedMasterService.default_price || 0),
                        currency: 'USD',
                        duration_min: Number(selectedMasterService.default_duration_minutes || 50),
                        buffer_min: Number(selectedMasterService.default_buffer_time || 10),
                        commision_percentage: Number(selectedMasterService.default_commision_percentage || 0),
                    },
                }),
            ).unwrap();

            setSubmittedServiceName(selectedMasterService.service);
            setShowSuccessModal(true);
            showToast('Request submitted successfully. Waiting for admin approval.', 'success');
        } catch {
            // handled by requestError toast
        }
    };

    if (isLoading) {
        return (
            <div className="min-h-screen bg-[#F3F1E4] flex flex-col">
                <DashboardNavbar />
                <div className="flex-1 flex items-center justify-center">
                    <Loader2 className="w-12 h-12 text-[#0F9D58] animate-spin" />
                </div>
            </div>
        );
    }

    if (!selectedMasterService) {
        return (
            <div className="min-h-screen bg-[#F3F1E4] flex flex-col">
                <DashboardNavbar />
                <div className="flex-1 flex flex-col items-center justify-center gap-4 px-6 text-center">
                    <h1 className="text-2xl font-bold text-gray-800">Service not found</h1>
                    <p className="text-sm text-gray-500">
                        {selectedMasterServiceError || 'This service no longer exists in the enrollment library.'}
                    </p>
                    <button
                        onClick={() => navigate('/consultant/profile/expertise/enroll')}
                        className="flex items-center gap-2 text-[#0F9D58] font-bold hover:underline"
                    >
                        <ChevronLeft size={20} /> Back to Library
                    </button>
                </div>
            </div>
        );
    }

    const service = selectedMasterService;
    const isServiceInactive = service.status === false;
    const existingStatus = existingEnrollment?.status;
    const serviceDescription =
        service.description ||
        'Review the details for this service offering. You are requesting to add this expertise to your consultant profile for client booking.';
    const heroImage = service.image?.trim() || '';

    return (
        <div className="min-h-screen bg-[#F3F1E4] font-sans text-gray-800 selection:bg-[#0F9D58] selection:text-white pb-12">
            <DashboardNavbar />

            <main className="max-w-300 mx-auto px-4 sm:px-6 lg:px-8 pt-8">
                <button
                    onClick={() => navigate('/consultant/profile/expertise/enroll')}
                    className="flex items-center gap-2 text-gray-500 hover:text-gray-800 transition-colors font-medium text-sm mb-6"
                >
                    <ChevronLeft size={18} /> Back to Library
                </button>

                <div className="bg-[#0F9D58] text-white rounded-xl p-4 px-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-6 shadow-sm">
                    <div className="flex items-start gap-3">
                        <Info className="w-5 h-5 mt-0.5 shrink-0" strokeWidth={2} />
                        <div>
                            <h3 className="font-semibold text-[15px] mb-0.5">Admin Note</h3>
                            <p className="text-white/90 text-[13.5px]">
                                New enrollment requests are typically reviewed within 24-48 business hours. You'll receive a notification once approved.
                            </p>
                        </div>
                    </div>
                    <span className="text-sm font-semibold whitespace-nowrap">View Enrollment Policy</span>
                </div>

                {isServiceInactive ? (
                    <div className="mb-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">
                        This service is inactive. New consultant enrollment requests are currently disabled.
                    </div>
                ) : null}

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                    <div className="lg:col-span-8 space-y-6">
                        <div className="relative rounded-2xl overflow-hidden min-h-70 shadow-sm">
                            {heroImage ? (
                                <img
                                    src={heroImage}
                                    alt={service.service}
                                    className="absolute inset-0 w-full h-full object-cover"
                                />
                            ) : (
                                <div className="absolute inset-0 bg-linear-to-r from-[#14532d] via-[#166534] to-[#15803d]" />
                            )}
                            <div className="absolute inset-0 bg-linear-to-r from-black/65 via-black/45 to-black/25" />
                            <div className="relative z-10 p-8 py-10 text-white">
                                <div className="bg-white/90 w-11 h-11 rounded-lg flex items-center justify-center mb-5 text-[#0F9D58]">
                                    <DollarSign size={24} strokeWidth={2.5} />
                                </div>
                                <h1 className="text-[40px] font-bold leading-tight mb-3">{service.service}</h1>
                                <p className="text-white/90 text-[15px] max-w-lg leading-relaxed">
                                    {serviceDescription}
                                </p>
                            </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                            <div className="bg-white rounded-2xl p-6 shadow-[0_2px_10px_-4px_rgba(0,0,0,0.05)] border border-gray-100/50">
                                <div className="w-9 h-9 bg-[#E6F4ED] text-[#0F9D58] rounded-lg flex items-center justify-center mb-4">
                                    <DollarSign size={18} strokeWidth={2.5} />
                                </div>
                                <p className="text-[12px] font-semibold text-gray-500 mb-1 flex items-center gap-1.5 uppercase tracking-wider">
                                    Standard Rate
                                    <span className="text-[#0F9D58] text-[10px] bg-[#E6F4ED] px-1.5 py-0.5 rounded-sm normal-case tracking-normal">
                                        (Default)
                                    </span>
                                </p>
                                <p className="text-[22px] font-bold text-gray-900">${Number(service.default_price || 0)}/session</p>
                            </div>

                            <div className="bg-white rounded-2xl p-6 shadow-[0_2px_10px_-4px_rgba(0,0,0,0.05)] border border-gray-100/50">
                                <div className="w-9 h-9 bg-[#E6F4ED] text-[#0F9D58] rounded-lg flex items-center justify-center mb-4">
                                    <Clock size={18} strokeWidth={2.5} />
                                </div>
                                <p className="text-[12px] font-semibold text-gray-500 mb-1 flex items-center gap-1.5 uppercase tracking-wider">
                                    Duration
                                    <span className="text-[#0F9D58] text-[10px] bg-[#E6F4ED] px-1.5 py-0.5 rounded-sm normal-case tracking-normal">
                                        (Default)
                                    </span>
                                </p>
                                <p className="text-[22px] font-bold text-gray-900">{Number(service.default_duration_minutes || 0)} Minutes</p>
                            </div>

                            <div className="bg-white rounded-2xl p-6 shadow-[0_2px_10px_-4px_rgba(0,0,0,0.05)] border border-gray-100/50">
                                <div className="w-9 h-9 bg-[#E6F4ED] text-[#0F9D58] rounded-lg flex items-center justify-center mb-4">
                                    <Users size={18} strokeWidth={2.5} />
                                </div>
                                <p className="text-[12px] font-semibold text-gray-500 mb-1 uppercase tracking-wider">
                                    Current Provider Base
                                </p>
                                <p className="text-[22px] font-bold text-gray-900">
                                    {providerBaseCount} {providerBaseCount === 1 ? 'Consultant' : 'Consultants'}
                                </p>
                            </div>
                        </div>

                        <div className="bg-white rounded-2xl p-7 shadow-[0_2px_10px_-4px_rgba(0,0,0,0.05)] border border-gray-100/50">
                            <h2 className="text-[18px] font-bold text-gray-900 mb-1">Service Deliverables</h2>
                            <p className="text-[14px] text-gray-500 mb-8">
                                By adding this service, you agree to provide the following to clients:
                            </p>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-12 gap-y-8">
                                <div className="flex items-start gap-3">
                                    <div className="mt-1 w-5 h-5 rounded-full bg-[#E6F4ED] flex items-center justify-center shrink-0">
                                        <Check size={12} strokeWidth={3} className="text-[#0F9D58]" />
                                    </div>
                                    <div>
                                        <h4 className="text-[14px] font-semibold text-gray-900 mb-1">Personalized Coaching</h4>
                                        <p className="text-[13px] text-gray-500 leading-relaxed">
                                            One-on-one session tailored to the client's specific career stage and industry standards.
                                        </p>
                                    </div>
                                </div>

                                <div className="flex items-start gap-3">
                                    <div className="mt-1 w-5 h-5 rounded-full bg-[#E6F4ED] flex items-center justify-center shrink-0">
                                        <Check size={12} strokeWidth={3} className="text-[#0F9D58]" />
                                    </div>
                                    <div>
                                        <h4 className="text-[14px] font-semibold text-gray-900 mb-1">Market Data Analysis</h4>
                                        <p className="text-[13px] text-gray-500 leading-relaxed">
                                            Comprehensive review of current compensation benchmarks for the client's role.
                                        </p>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>

                    <div className="lg:col-span-4 space-y-6">
                        <div className="bg-white rounded-2xl p-6 shadow-[0_2px_15px_-3px_rgba(0,0,0,0.05)] border border-gray-100/50">
                            <div className="flex justify-between items-start mb-6">
                                <div className="flex items-baseline gap-1">
                                    <span className="text-[32px] font-bold text-gray-900 tracking-tight">
                                        ${Number(service.default_price || 0)}
                                    </span>
                                    <span className="text-[14px] text-gray-500 font-medium">/ session</span>
                                </div>
                                <span className="bg-[#E6F4ED] text-[#0F9D58] text-[10px] font-bold px-2 py-1 rounded tracking-wider uppercase">
                                    HIGH DEMAND
                                </span>
                            </div>

                            {existingEnrollment ? (
                                <div className="w-full bg-gray-100 text-gray-800 font-semibold py-3.5 rounded-xl text-center text-[15px] mb-4 border border-gray-200">
                                    You already requested this service ({existingStatus})
                                </div>
                            ) : isServiceInactive ? (
                                <div className="w-full bg-red-50 text-red-700 font-semibold py-3.5 rounded-xl text-center text-[15px] mb-4 border border-red-200">
                                    Enrollment disabled for inactive service
                                </div>
                            ) : (
                                <button
                                    onClick={handleSubmitRequest}
                                    disabled={requestStatus === 'loading'}
                                    className="w-full bg-[#0F9D58] hover:bg-[#0c8248] text-white font-semibold py-3.5 rounded-xl transition-colors text-[15px] mb-4 flex items-center justify-center gap-2 disabled:opacity-50"
                                >
                                    {requestStatus === 'loading' && <Loader2 className="w-4 h-4 animate-spin" />}
                                    {requestStatus === 'loading' ? 'Submitting...' : 'Submit Request to Admin'}
                                </button>
                            )}

                            <p className="text-[12px] text-gray-400 text-center px-4 leading-relaxed mb-8">
                                Admins typically review service requests within 24-48 hours.
                            </p>

                            <div className="space-y-3.5 pt-4 border-t border-gray-100">
                                <div className="flex items-center gap-2.5">
                                    <ShieldCheck size={16} strokeWidth={2} className="text-[#0F9D58]" />
                                    <span className="text-[13px] text-gray-600 font-medium">Platform Quality Guarantee</span>
                                </div>
                                <div className="flex items-center gap-2.5">
                                    <FileCheck2 size={16} strokeWidth={2} className="text-[#0F9D58]" />
                                    <span className="text-[13px] text-gray-600 font-medium">Standardized Curriculum</span>
                                </div>
                            </div>
                        </div>

                        <div className="bg-white rounded-2xl p-6 shadow-[0_2px_15px_-3px_rgba(0,0,0,0.05)] border border-gray-100/50">
                            <h3 className="text-[11px] font-bold text-gray-400 tracking-widest uppercase mb-4">
                                Profile Review
                            </h3>

                            <div className="flex items-center gap-4">
                                <div className="w-18 h-18 bg-[#C2E0CE] rounded-xl flex items-center justify-center overflow-hidden border border-[#A8D3BC]">
                                    <div className="w-full h-full relative">
                                        <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-8 h-10 bg-[#333] rounded-t-sm"></div>
                                        <div className="absolute top-4 left-1/2 -translate-x-1/2 w-3.5 h-3.5 bg-white rounded-full"></div>
                                        <div className="absolute bottom-4 left-1/2 -translate-x-1/2 w-1.5 h-6 bg-white"></div>
                                    </div>
                                </div>

                                <div>
                                    <h4 className="text-[16px] font-bold text-gray-900 mb-0.5">Consultant Review</h4>
                                    <p className="text-[13px] text-[#0F9D58] font-medium mb-2">{service.service}</p>

                                    <div className="flex items-center gap-2">
                                        <span className="text-[11px] font-bold text-gray-500 uppercase tracking-wide">Status :</span>
                                        {existingEnrollment ? (
                                            <span
                                                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[10px] font-bold uppercase tracking-wide ${
                                                    existingStatus === 'APPROVED'
                                                        ? 'bg-emerald-100 text-emerald-700'
                                                        : existingStatus === 'REJECTED'
                                                          ? 'bg-red-100 text-red-700'
                                                          : 'bg-[#FEF3C7] text-[#D97706]'
                                                }`}
                                            >
                                                {existingStatus === 'APPROVED' ? (
                                                    <ShieldCheck size={12} strokeWidth={2.5} />
                                                ) : existingStatus === 'REJECTED' ? (
                                                    <XCircle size={12} strokeWidth={2.5} />
                                                ) : (
                                                    <Clock4 size={12} strokeWidth={2.5} />
                                                )}
                                                {existingStatus === 'APPROVED'
                                                    ? 'Approved'
                                                    : existingStatus === 'REJECTED'
                                                      ? 'Rejected'
                                                      : 'Pending Review'}
                                            </span>
                                        ) : (
                                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-gray-100 text-gray-500 text-[10px] font-bold uppercase tracking-wide">
                                                Not Enrolled
                                            </span>
                                        )}
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </main>

            {showSuccessModal && (
                <div className="fixed inset-0 z-[10000] bg-black/35 backdrop-blur-md p-4 flex items-center justify-center">
                    <div className="bg-white/95 backdrop-blur-xl rounded-[32px] p-8 max-w-lg w-full shadow-[0_20px_70px_rgba(15,23,42,0.30)] border border-white/50 relative">
                        <button
                            type="button"
                            onClick={() => setShowSuccessModal(false)}
                            className="absolute top-4 right-4 text-gray-400 hover:text-gray-600"
                            aria-label="Close"
                        >
                            <X size={20} />
                        </button>

                        <div className="text-center py-2">
                            <img
                                src="https://res.cloudinary.com/dinjlr7se/image/upload/v1775284249/Adobe_Express_-_file_45_1_bursjy.png"
                                alt="Request submitted"
                                className="w-24 h-24 mx-auto object-contain"
                            />
                            <h3 className="text-2xl font-bold text-gray-900 mt-3">Request Submitted</h3>
                            <p className="text-sm text-gray-500 mt-2 mb-3 leading-relaxed">
                                Your request for <span className="font-semibold text-gray-800">{submittedServiceName || service.service}</span> has been submitted.
                                Admin will review your enrollment within 24-48 business hours.
                            </p>
                            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-emerald-300 bg-emerald-50 text-emerald-700 text-sm font-semibold mb-6">
                                <span className="w-2 h-2 rounded-full bg-emerald-500" />
                                Verification in progress
                            </div>

                            <p className="text-xs text-gray-400">Close this popup using the top-right icon.</p>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
