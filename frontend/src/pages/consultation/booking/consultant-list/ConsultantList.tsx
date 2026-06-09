import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { API_ENDPOINTS, getApiUrl } from '../../../../config/api';
import {
  Search,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  MoreVertical,
  Calendar,
  Clock,
  Video,
  Star,
  RefreshCcw,
  FileText,
  Lock,
  Sparkles,
  CheckSquare,
  Info,
  X,
} from 'lucide-react';
import { useAuth } from '@clerk/clerk-react';
import { formatUtcToLocal, parseUtcTimestamp } from '../../../../lib/dateTime';
import { useToast } from '../../../../context/ToastContext';

import DashboardNavbar from '../../../../components/layout/DashboardNavbar';

const PANDA_IMAGE_URL = 'https://res.cloudinary.com/dinjlr7se/image/upload/v1775272557/articles/post-1775272554461-1775272554461.png';
const TOP_CONSULTATION_AVATAR_URL = 'https://res.cloudinary.com/dinjlr7se/image/upload/v1776060876/man_2993720_1_mggvhu.png';

// --- Mock Data ---

// Old mock data removed since we're using real DB queries now!

const MOCK_ATTORNEYS = [
  { id: 1, name: 'Mr. Akheel', location: 'USA', flag: '🇺🇸', rating: 5.0, field: 'Construction Management', university: 'Illinois Institute of Technology, (IL)', languages: 'English, Hindi', tag: 'JOB', tagColor: 'bg-[#E6F7ED] text-[#00A859]', avatar: 'https://i.pravatar.cc/150?img=11' },
  { id: 2, name: 'Mr. Ajaybhaskar Reddy', location: 'USA', flag: '🇺🇸', rating: 5.0, field: 'Computer Science', university: 'Sacred Heart University, (CT)', languages: 'English and Telugu', tag: 'MASTERS', tagColor: 'bg-purple-100 text-purple-700', avatar: 'https://i.pravatar.cc/150?img=12' },
  { id: 3, name: 'Mr. Rahul', location: 'Canada', flag: '🇨🇦', rating: 5.0, field: 'Artificial Intelligence', university: 'Durham College, (ON)', languages: 'English, Telugu, Hindi', tag: 'JOB', tagColor: 'bg-[#E6F7ED] text-[#00A859]', avatar: 'https://i.pravatar.cc/150?img=13' }
];

const MOCK_CREATORS = [
  { id: 4, name: 'Ms. Amreen', location: 'USA', flag: '🇺🇸', rating: 5.0, field: 'Info & Tech Management (ITM)', university: 'Illinois Institute of Technology, (IL)', languages: 'English, Hindi, and Telugu', tag: 'MASTERS', tagColor: 'bg-purple-100 text-purple-700', avatar: 'https://i.pravatar.cc/150?img=5' },
  { id: 5, name: 'Ms. Yuktha', location: 'USA', flag: '🇺🇸', rating: 5.0, field: 'Management Information Systems', university: 'University of Houston, (TX)', languages: 'English, Telugu', tag: 'MASTERS', tagColor: 'bg-purple-100 text-purple-700', avatar: 'https://i.pravatar.cc/150?img=9' },
  { id: 6, name: 'Ms. Keerthi Reddy', location: 'Germany', flag: '🇩🇪', rating: 5.0, field: 'Masters in Agrigenomics', university: 'Christian Albrechts universita Zu Kiel, (GE)', languages: 'English, Telugu', tag: 'MASTERS', tagColor: 'bg-purple-100 text-purple-700', avatar: 'https://i.pravatar.cc/150?img=20' }
];

const MOCK_MENTORS = [
  { id: 7, name: 'Mr. Kowshik', location: 'USA', flag: '🇺🇸', rating: 5.0, field: 'Business Analytics', university: 'Unknown', languages: 'English', tag: 'MASTERS', tagColor: 'bg-purple-100 text-purple-700', avatar: 'https://i.pravatar.cc/150?img=15' },
  { id: 8, name: 'Mr. Ajendar Kumar', location: 'USA', flag: '🇺🇸', rating: 4.8, field: 'Geographical Information Science', university: 'Unknown', languages: 'English', tag: 'JOB', tagColor: 'bg-[#E6F7ED] text-[#00A859]', avatar: 'https://i.pravatar.cc/150?img=14' },
  { id: 9, name: 'Mr. Nichith', location: 'USA', flag: '🇺🇸', rating: 4.9, field: 'Computer Science', university: 'Unknown', languages: 'English', tag: 'MASTERS', tagColor: 'bg-purple-100 text-purple-700', avatar: 'https://i.pravatar.cc/150?img=8' }
];

const NewConsultationCard = ({ data }: { data: any }) => (
  <div className="group relative bg-white rounded-2xl p-6 border border-[#00A859]/30 flex flex-col justify-between w-full h-[250px] shadow-[0_2px_8px_-2px_rgba(0,0,0,0.05)] hover:shadow-[0_12px_24px_-4px_rgba(0,168,89,0.12)] hover:-translate-y-1.5 transition-all duration-300 mt-8">
    <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-[#00A859] to-[#00D47E] rounded-t-2xl" />
    
    <div className="absolute -top-8 right-6 flex flex-col items-center">
      <img src={data.avatar} alt={data.name} className="w-[72px] h-[72px] rounded-full object-cover border-[4px] border-white shadow-md bg-gray-50 group-hover:shadow-lg group-hover:scale-105 transition-all duration-300" />
      <span className={`mt-1.5 text-[9px] font-extrabold px-2.5 py-0.5 rounded-md uppercase tracking-wider shadow-sm ${data.tagColor}`}>
        {data.tag}
      </span>
    </div>

    <div className="pr-16 pt-1">
      <h3 className="text-gray-900 font-extrabold text-[17px] leading-tight group-hover:text-[#00A859] transition-colors">{data.name}</h3>
      <div className="flex items-center gap-1.5 text-[11px] text-gray-500 mt-1 mb-4 font-medium">
        <span className="text-[13px]">{data.flag}</span>
        <span>{data.location}</span>
        <span className="text-gray-300">•</span>
        <span className="flex items-center text-[#F59E0B]">
          <Star size={11} className="fill-[#F59E0B] mr-0.5" />
          <span className="text-gray-700 font-bold">{data.rating.toFixed(1)}</span>
        </span>
      </div>

      <div className="space-y-1.5 text-[13px] text-gray-600 font-medium">
        <p className="truncate text-gray-800 font-semibold" title={data.field}>{data.field}</p>
        <p className="truncate text-gray-500 text-xs" title={data.university}>{data.university !== 'Unknown' ? data.university : ' '}</p>
        <p className="truncate text-gray-500 text-xs">{data.languages}</p>
      </div>
    </div>

    <button className="w-full mt-auto py-2.5 rounded-xl bg-[#00A859] text-white text-sm font-bold shadow-[0_4px_10px_-2px_rgba(0,168,89,0.3)] hover:shadow-[0_6px_14px_-2px_rgba(0,168,89,0.4)] hover:bg-[#00904C] hover:-translate-y-0.5 active:scale-95 transition-all duration-200">
      Schedule Appointment
    </button>
  </div>
);

const ConsultationCategoryCarousel = ({ title, items }: { title: string, items: any[] }) => {
  return (
    <div className="w-full">
      <h3 className="text-[20px] leading-tight font-extrabold text-gray-900 mb-2 px-2 flex items-center gap-2">
        <span className="w-1 h-5 rounded-full bg-[#00A859]"></span>
        {title}
      </h3>
      <div className="w-full grid grid-cols-1 md:grid-cols-3 gap-6 px-2">
        {items.map((item) => (
          <NewConsultationCard key={item.id} data={item} />
        ))}
      </div>
    </div>
  );
};

// --- Components ---

const Badge = ({ children, variant = 'success' }: { children: React.ReactNode, variant?: 'success' | 'primary' }) => {
  const styles = {
    success: 'bg-[#E6F7ED] text-[#00A859]',
    primary: 'bg-[#EBF4FF] text-[#2563EB]'
  };
  return (
    <span className={`px-2 py-0.5 rounded-full text-xs font-medium ml-3 ${styles[variant] || styles.success}`}>
      {children}
    </span>
  );
};

const Tag = ({ children }: { children: React.ReactNode }) => (
  <span className="px-3 py-1 bg-gray-50 text-gray-600 rounded-full text-xs font-medium border border-gray-100">
    {children}
  </span>
);

function ServiceCardIcon({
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
    return <FileText size={20} />;
  }

  if (!isUrlIcon) {
    return <span className="text-sm font-semibold leading-none">{normalizedIcon}</span>;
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

export default function ConsultantList() {
  const navigate = useNavigate();
  const { getToken } = useAuth();
  const { showToast } = useToast();
  const [consultants, setConsultants] = useState<any[]>([]);
  const [allConsultants, setAllConsultants] = useState<any[]>([]);
  const [topMentors, setTopMentors] = useState<any[]>([]);
  const [topConsultants, setTopConsultants] = useState<any[]>([]);
  const [services, setServices] = useState<any[]>([]);
  const [popularServiceIds, setPopularServiceIds] = useState<number[]>([]);
  const [expertiseOptions, setExpertiseOptions] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  
  // My Sessions State
  const [mySessions, setMySessions] = useState<any[]>([]);
  const [activeTab, setActiveTab] = useState<'upcoming' | 'completed' | 'pending' | 'cancelled'>('upcoming');

  // Filter & Sort State
  const [searchQuery, setSearchQuery] = useState('');
  const [sortOption, setSortOption] = useState('Highest Rated');
  const [selectedExpertise, setSelectedExpertise] = useState<string[]>([]);
  const [ratingRange, setRatingRange] = useState<string>('');
  const [selectedAvailability, setSelectedAvailability] = useState<string[]>([]);
  const [maxPrice, setMaxPrice] = useState<number>(250);
  
  // Pagination State
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const itemsPerPage = 9;

  useEffect(() => {
    const fetchConsultants = async () => {
      setLoading(true);
      try {
        const response = await axios.get(getApiUrl('/api/consultations/consultants'), {
           params: {
              search: searchQuery,
              sort: sortOption,
              expertise: selectedExpertise.length > 0 ? selectedExpertise.join(',') : undefined,
              ratingRange: ratingRange || undefined,
              maxPrice: maxPrice < 250 ? maxPrice : undefined,
              availability: selectedAvailability.length > 0 ? selectedAvailability.join(',') : undefined,
              page: currentPage,
              limit: itemsPerPage
           }
        });
        setConsultants(response.data.data);
        setTotalPages(response.data.meta.totalPages);

        // Fetch User's Own Sessions
        try {
          const token = await getToken();
          if (token) {
            const sessionsResponse = await axios.get(getApiUrl(API_ENDPOINTS.consultations.userSessions), {
               headers: { Authorization: `Bearer ${token}` }
            });
            setMySessions(sessionsResponse.data);
          }
        } catch (sessionErr) {
          console.error("Failed to fetch user's sessions", sessionErr);
        }

      } catch (error) {
        console.error('Failed to fetch consultants:', error);
      } finally {
        setLoading(false);
      }
    };
    fetchConsultants();
  }, [searchQuery, sortOption, selectedExpertise, ratingRange, maxPrice, selectedAvailability, currentPage]);

  useEffect(() => {
    const fetchHomeSidebarData = async () => {
      try {
        const [
          topConsultantsResponse,
          servicesResponse,
          popularServicesResponse,
          categoriesResponse,
          allConsultantsResponse,
          topConsultantsFeaturedResponse,
        ] = await Promise.all([
          axios.get(getApiUrl('/api/consultations/consultants'), {
            params: {
              sort: 'Highest Rated',
              page: 1,
              limit: 3,
            },
          }),
          axios.get(getApiUrl('/api/consultations/master-services')),
          axios.get(getApiUrl('/api/consultations/popular-services')),
          axios.get(getApiUrl('/api/consultations/categories')),
          axios.get(getApiUrl('/api/consultations/consultants'), {
            params: {
              sort: 'Highest Rated',
              page: 1,
              limit: 200,
            },
          }),
          axios.get(getApiUrl('/api/consultations/top-consultants')),
        ]);

        setTopMentors(topConsultantsResponse.data?.data || []);
        setTopConsultants(topConsultantsFeaturedResponse.data || []);
        setServices(servicesResponse.data || []);
        setPopularServiceIds(
          (popularServicesResponse.data || [])
            .map((service: any) => Number(service.id))
            .filter((id: number) => Number.isFinite(id)),
        );

        const categoryNamesFromApi = Array.from(
          new Set(
            (categoriesResponse.data || [])
              .map((category: any) => category?.category)
              .filter(Boolean),
          ),
        ) as string[];

        const allConsultantsData = allConsultantsResponse.data?.data || [];
        setAllConsultants(allConsultantsData);

        const categoryNamesFromConsultants = Array.from(
          new Set(
            allConsultantsData
              .flatMap((consultant: any) => consultant.services || [])
              .map((service: any) => service?.category)
              .filter(Boolean),
          ),
        ) as string[];

        setExpertiseOptions(
          categoryNamesFromApi.length > 0
            ? categoryNamesFromApi
            : categoryNamesFromConsultants,
        );
      } catch (error) {
        console.error('Failed to fetch consultation home sidebar data:', error);
      }
    };

    fetchHomeSidebarData();
  }, []);

  // Status Mapping from backend (1=PENDING, 2=ACCEPTED, 3=REJECTED, 4=CANCELLED, 5=RESCHEDULED, 6=COMPLETED, 7=REFUND_REQUESTED)
  const STATUS = {
     PENDING: 1,
     ACCEPTED: 2,
     REJECTED: 3,
     CANCELLED: 4,
     RESCHEDULED: 5,
     COMPLETED: 6,
     REFUND_REQUESTED: 7,
      RESCHEDULE_REQUESTED: 8,
  };

  const getStatusLabel = (status: number) => {
    const statusKey = Object.keys(STATUS).find(
      (key) => STATUS[key as keyof typeof STATUS] === status,
    );

    return (statusKey || 'UNKNOWN').replaceAll('_', ' ');
  };

  const isConsultantRequestedCancellation = (session: any) => {
    const cancelledBy = Number(session?.cancelled_by || 0);
    const consultantUserId = Number(session?.consultant?.consultant?.id || 0);

    return (
      Number(session?.status) === STATUS.REFUND_REQUESTED &&
      cancelledBy > 0 &&
      consultantUserId > 0 &&
      cancelledBy === consultantUserId
    );
  };

  const toUtcMs = (value: unknown) => parseUtcTimestamp(value)?.valueOf() ?? Number.NaN;

  const isPaymentConfirmedSession = (session: any) => {
    const paidAmount = Number(session?.paid_amount || 0);
    const transactionId = Number(session?.transaction_id || 0);

    // Paid bookings must have a recorded transaction.
    // Free/internal bookings can have zero paid amount.
    if (paidAmount <= 0) {
      return true;
    }

    return transactionId > 0;
  };

  // Derived Sessions Filter logic
  const nowMs = Date.now();
  // Upcoming = future sessions with active statuses + payment confirmed only
  const upcomingSessions = mySessions.filter(s =>
    (s.status === STATUS.ACCEPTED ||
      s.status === STATUS.RESCHEDULED ||
      s.status === STATUS.RESCHEDULE_REQUESTED) &&
    isPaymentConfirmedSession(s) &&
    toUtcMs(s.scheduled_at) >= nowMs,
  );
  // Completed = only COMPLETED status + payment confirmed
  const completedSessions = mySessions.filter(s =>
    s.status === STATUS.COMPLETED && isPaymentConfirmedSession(s),
  );
  // Pending Requests = awaiting refund resolution (for paid/confirmed sessions)
  const pendingSessions = mySessions.filter(s =>
    s.status === STATUS.REFUND_REQUESTED && isPaymentConfirmedSession(s),
  );

  // Cancelled Sessions = final cancelled state only.
  // Refunds pending admin review stay in the "Pending Requests" tab.
  const cancelledSessions = mySessions.filter(
    (s) => s.status === STATUS.CANCELLED && isPaymentConfirmedSession(s),
  );

  const displayedSessions = (
    activeTab === 'upcoming' ? upcomingSessions
    : activeTab === 'completed' ? completedSessions
    : activeTab === 'pending' ? pendingSessions
    : cancelledSessions
  ).slice(0, 3);

  // Reset to page 1 when filters change (using a separate effect)
  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, sortOption, selectedExpertise, ratingRange, maxPrice, selectedAvailability]);

  useEffect(() => {
    if (!expertiseOptions.length) {
      return;
    }

    setSelectedExpertise((previous) =>
      previous.filter((option) => expertiseOptions.includes(option)),
    );
  }, [expertiseOptions]);

  const expertiseCounts = useMemo(() => {
    const counts: Record<string, number> = {};

    allConsultants.forEach((mentor) => {
      const mentorCategories = Array.from(
        new Set(
          (mentor.services || [])
            .map((service: any) => service?.category)
            .filter(Boolean),
        ),
      ) as string[];

      mentorCategories.forEach((category) => {
        counts[category] = (counts[category] || 0) + 1;
      });
    });

    return counts;
  }, [allConsultants]);

  const serviceInsights = useMemo(() => {
    const insights = new Map<
      number,
      { avatars: string[]; studentCount: number; consultantCount: number }
    >();

    services.forEach((service: any) => {
      const normalizedServiceName = String(service?.service || '').trim().toLowerCase();

      const matchingConsultants = allConsultants.filter((mentor: any) =>
        (mentor.services || []).some((consultantService: any) => {
          const matchesId = Number(consultantService?.id) === Number(service?.id);
          const matchesName =
            String(consultantService?.service || '').trim().toLowerCase() === normalizedServiceName;
          return matchesId || matchesName;
        }),
      );

      const avatars = Array.from(
        new Set(
          matchingConsultants.map((mentor: any) => {
            const fullName = `${mentor.first_name || ''} ${mentor.last_name || ''}`.trim() || 'Consultant';
            return mentor.avatar || `https://ui-avatars.com/api/?name=${encodeURIComponent(fullName)}&background=random`;
          }),
        ),
      ) as string[];

      const totalFeedback = matchingConsultants.reduce(
        (sum: number, mentor: any) => sum + (mentor.feedback?.length || 0),
        0,
      );

      insights.set(Number(service?.id), {
        avatars: avatars.slice(0, 3),
        consultantCount: matchingConsultants.length,
        studentCount: Math.max(totalFeedback, matchingConsultants.length * 6),
      });
    });

    return insights;
  }, [allConsultants, services]);



  const [openPopoverId, setOpenPopoverId] = useState<number | null>(null);
  const [refundSession, setRefundSession] = useState<any | null>(null);
  const [refundReason, setRefundReason] = useState('');
  const [requestingRefund, setRequestingRefund] = useState(false);
  const [refundSubmitted, setRefundSubmitted] = useState(false);

  const handleReschedule = (sessionId: number) => {
    navigate(`/consultation/session/${sessionId}?action=reschedule`);
  };

  const openRefundRequestModal = (session: any) => {
    setRefundSession(session);
    setRefundReason('');
    setRefundSubmitted(false);
    setRequestingRefund(false);
    setOpenPopoverId(null);
  };

  const closeRefundRequestModal = () => {
    if (requestingRefund) return;
    setRefundSession(null);
    setRefundReason('');
    setRefundSubmitted(false);
  };

  const submitRefundRequest = async () => {
    if (!refundSession?.id) {
      return;
    }

    const normalizedReason = refundReason.trim();
    if (!normalizedReason) {
      showToast('Please enter a reason before requesting refund.', 'error');
      return;
    }

    try {
      setRequestingRefund(true);
      const token = await getToken();
      await axios.post(
        getApiUrl(API_ENDPOINTS.consultations.userRequestRefund),
        {
          consultation_booking_id: refundSession.id,
          refund_reason: normalizedReason,
        },
        {
          headers: { Authorization: `Bearer ${token}` },
        },
      );

      setMySessions((prev) =>
        prev.map((session) =>
          session.id === refundSession.id
            ? {
                ...session,
                status: STATUS.REFUND_REQUESTED,
                cancelled_reason: normalizedReason,
              }
            : session,
        ),
      );

      setRefundSubmitted(true);
      showToast('Refund request submitted', 'success');
    } catch (err) {
      console.error('Failed to request refund', err);
      showToast('Failed to submit refund request.', 'error');
    } finally {
      setRequestingRefund(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F9F8F4] font-sans text-gray-800">
      <DashboardNavbar />
      
      {/* Popover Backdrop to close when clicking outside */}
      {openPopoverId && (
        <div className="fixed inset-0 z-40" onClick={() => setOpenPopoverId(null)} />
      )}

      {refundSession && (
        <div
          className="fixed inset-0 z-50 bg-black/45 backdrop-blur-[1px] p-4 flex items-center justify-center"
          onClick={closeRefundRequestModal}
        >
          <div
            className="w-full max-w-[520px] rounded-3xl bg-white shadow-2xl border border-gray-100 p-6 sm:p-7"
            onClick={(event) => event.stopPropagation()}
          >
            {!refundSubmitted ? (
              <>
                <div className="flex items-center justify-between mb-3">
                  <h2 className="text-2xl font-bold text-gray-900">Cancel + Request Refund</h2>
                  <button
                    onClick={closeRefundRequestModal}
                    disabled={requestingRefund}
                    className="text-gray-400 hover:text-gray-600"
                  >
                    <X size={20} />
                  </button>
                </div>

                <p className="text-sm text-gray-500 mb-5">
                  Tell us why you need to cancel this consultation. This reason is required and will be reviewed by admin.
                </p>

                <label className="block text-[11px] font-bold uppercase tracking-wide text-gray-400 mb-2">
                  Reason*
                </label>
                <textarea
                  value={refundReason}
                  onChange={(event) => setRefundReason(event.target.value)}
                  placeholder="Please provide your cancellation and refund reason"
                  className="w-full h-32 rounded-2xl border border-gray-200 p-4 text-sm outline-none focus:border-[#00A859] focus:ring-2 focus:ring-[#00A859]/10 resize-none"
                />

                <div className="mt-6 grid grid-cols-2 gap-3">
                  <button
                    onClick={closeRefundRequestModal}
                    disabled={requestingRefund}
                    className="rounded-xl border border-gray-200 py-3 text-sm font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-60"
                  >
                    Go Back
                  </button>
                  <button
                    onClick={submitRefundRequest}
                    disabled={requestingRefund || !refundReason.trim()}
                    className="rounded-xl bg-[#00A859] py-3 text-sm font-semibold text-white hover:bg-[#00904C] disabled:opacity-60 disabled:cursor-not-allowed"
                  >
                    {requestingRefund ? 'Submitting...' : 'Request Refund'}
                  </button>
                </div>
              </>
            ) : (
              <div className="text-center py-2">
                <img
                  src={PANDA_IMAGE_URL}
                  alt="CareerPanda"
                  className="w-28 h-28 mx-auto object-contain"
                />
                <h3 className="text-xl font-bold text-gray-900 mt-2 mb-2">Refund request submitted</h3>
                <p className="text-sm text-gray-500 mb-6">
                  Admin will review your request within 1–2 days.
                </p>
                <button
                  onClick={closeRefundRequestModal}
                  className="inline-flex items-center justify-center rounded-xl bg-[#00A859] px-7 py-3 text-sm font-semibold text-white hover:bg-[#00904C]"
                >
                  Close
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      <main className="max-w-[1440px] mx-auto px-6 py-8">
        {/* Hero Heading */}
        <section className="mb-4">
          <h1 className="text-[30px] lg:text-[34px] leading-tight font-extrabold text-gray-900">Personalized Learning Consultation</h1>
          <p className="text-sm text-gray-600 mt-1">Unlock your full academic potential with one-on-one expert sessions.</p>
        </section>

        {/* Hero Card */}
        <section className="mb-8 rounded-3xl border border-[#D7FFF3] bg-linear-to-r from-[#FFFFFF] to-[#D7FFF3] px-6 py-4 lg:px-8 lg:py-5 flex flex-col lg:flex-row gap-4 lg:gap-8 items-center justify-between">
          <div className="max-w-xl">
            <p className="text-[10px] tracking-[0.18em] uppercase text-[#0F5132] font-bold mb-3">CareerPanda Consultation</p>
            <h2 className="text-[28px] lg:text-[32px] leading-[1.12] font-extrabold text-gray-900 mb-2">Bridge the Gap from Student to Professional</h2>
            <p className="text-sm text-gray-600 mb-5">Get 1:1 coaching for projects, internships, interviews, and career direction with practical guidance from experienced consultants.</p>
            <button
              onClick={() => navigate('/consultation/services')}
              className="inline-flex items-center gap-2 rounded-xl bg-[#111827] hover:bg-[#1F2937] text-white text-sm font-semibold px-5 py-3 transition-colors"
            >
              Book a Consultation
            </button>
          </div>
          <div className="w-full max-w-[200px] sm:max-w-[230px] lg:max-w-[260px] shrink-0 flex items-end justify-center">
            <img
              src={PANDA_IMAGE_URL}
              alt="CareerPanda consultation mascot"
              className="w-full h-auto max-h-[190px] lg:max-h-[210px] object-contain object-bottom"
            />
          </div>
        </section>

        {/* ─── NEW Consultation Sections ─────────────────────────── */}
        <section className="mb-12 rounded-3xl border border-[#D7FFF3] p-6 sm:p-8 lg:p-10 relative overflow-hidden" style={{ background: 'linear-gradient(180deg, #FFFFFF 0%, #F0FCF8 100%)' }}>
          {/* Decorative background blobs */}
          <div className="absolute top-0 right-0 -mt-20 -mr-20 w-80 h-80 bg-[#00A859] opacity-[0.04] rounded-full blur-3xl pointer-events-none" />
          <div className="absolute bottom-0 left-0 -mb-20 -ml-20 w-80 h-80 bg-[#00D47E] opacity-[0.04] rounded-full blur-3xl pointer-events-none" />

          {/* Section Header */}
          <div className="mb-10 text-center max-w-2xl mx-auto relative z-10">
             <span className="inline-flex items-center gap-1.5 rounded-full border border-[#D3EEDD] bg-[#EEFFF5] px-3 py-1 text-[11px] font-bold text-[#0A9B6D] uppercase tracking-wider mb-3 shadow-sm">
                <Sparkles size={12} className="text-[#00A859]" />
                Find Your Perfect Guide
             </span>
             <h2 className="text-[28px] lg:text-[34px] leading-[1.15] font-extrabold text-gray-900 mb-3">
               Connect with Industry Experts
             </h2>
             <p className="text-sm text-gray-500">
               Choose from highly vetted professionals across various fields to accelerate your career and overcome challenges.
             </p>
          </div>

          <div className="space-y-12 relative z-10">
            <ConsultationCategoryCarousel title="Attorney Consultation" items={MOCK_ATTORNEYS} />
            <ConsultationCategoryCarousel title="Content Creator Consultation" items={MOCK_CREATORS} />
            <ConsultationCategoryCarousel title="Mentor Consultation" items={MOCK_MENTORS} />
          </div>
        </section>

        {/* Top Section: Upcoming & Top Mentors */}
        <div className="flex flex-col lg:flex-row gap-6 mb-12">
          
          {/* Left: Upcoming Sessions */}
          <div className="flex-1 bg-white rounded-2xl p-6 shadow-sm border border-gray-100 min-w-0">
            {/* Tabs */}
            <div className="flex overflow-x-auto hide-scrollbar space-x-8 border-b border-gray-100 mb-6 w-full">
              <button
                onClick={() => setActiveTab('upcoming')}
                className={`pb-3 text-sm font-semibold transition-colors flex items-center gap-2 whitespace-nowrap shrink-0 ${activeTab === 'upcoming' ? 'text-[#00A859] border-b-2 border-[#00A859]' : 'text-gray-500 hover:text-gray-900'}`}
              >
                Upcoming
                {upcomingSessions.length > 0 && <span className="bg-[#E6F7ED] text-[#00A859] text-[10px] font-bold px-1.5 py-0.5 rounded-full">{upcomingSessions.length}</span>}
              </button>
              <button
                onClick={() => setActiveTab('completed')}
                className={`pb-3 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 ${activeTab === 'completed' ? 'text-[#00A859] border-b-2 border-[#00A859]' : 'text-gray-500 hover:text-gray-900'}`}
              >
                Completed
              </button>
              <button
                onClick={() => setActiveTab('pending')}
                className={`pb-3 text-sm font-semibold transition-colors flex items-center gap-2 whitespace-nowrap shrink-0 ${activeTab === 'pending' ? 'text-[#00A859] border-b-2 border-[#00A859]' : 'text-gray-500 hover:text-gray-900'}`}
              >
                Pending Requests
                {pendingSessions.length > 0 && <span className="bg-amber-100 text-amber-600 text-[10px] font-bold px-1.5 py-0.5 rounded-full">{pendingSessions.length}</span>}
              </button>
              <button
                onClick={() => setActiveTab('cancelled')}
                className={`pb-3 text-sm font-semibold transition-colors flex items-center gap-2 whitespace-nowrap shrink-0 ${activeTab === 'cancelled' ? 'text-[#00A859] border-b-2 border-[#00A859]' : 'text-gray-500 hover:text-gray-900'}`}
              >
                Cancelled Sessions
                {cancelledSessions.length > 0 && <span className="bg-rose-100 text-rose-600 text-[10px] font-bold px-1.5 py-0.5 rounded-full">{cancelledSessions.length}</span>}
              </button>
            </div>

            <div className="space-y-4">
              {displayedSessions.length === 0 ? (
                 <div className="text-center py-10 text-gray-400 font-medium text-sm">
                   No {activeTab} sessions found.
                 </div>
              ) : displayedSessions.map((session) => {
                const name = `${session.consultant?.consultant?.first_name || ''} ${session.consultant?.consultant?.last_name || ''}`.trim() || 'Consultant';
                const role = session.consultant?.current_position || 'Expert Consultant';
                const consultantRequestedCancellation = isConsultantRequestedCancellation(session);
                return (
                <div 
                  key={session.id} 
                  onClick={() => navigate(`/consultation/session/${session.id}`)}
                  className="flex flex-col sm:flex-row items-start sm:items-center justify-between p-5 rounded-xl border border-gray-100 bg-gray-50/50 hover:bg-white transition-colors group cursor-pointer"
                >
                  <div className="flex items-start gap-4 mb-4 sm:mb-0">
                    <img src={session.consultant?.avatar || `https://ui-avatars.com/api/?name=${encodeURIComponent(name)}&background=random`} alt={name} className="w-12 h-12 rounded-full object-cover border border-gray-200" />
                    <div>
                      <div className="flex items-center flex-wrap gap-2 mb-1">
                        <h3 className="font-bold text-gray-900">{session.service?.title || 'Consultation'}</h3>
                        <Badge variant={session.status === STATUS.PENDING ? 'primary' : 'success'}>
                          {getStatusLabel(session.status)}
                        </Badge>
                        {session.consultant_message && (
                          <span
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold bg-amber-100 text-amber-700 border border-amber-200"
                            title="Your consultant has sent you a request or message"
                          >
                            <span className="w-1.5 h-1.5 rounded-full bg-amber-500 inline-block" />
                            Consultant Request
                          </span>
                        )}
                        {consultantRequestedCancellation && (
                          <span
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold bg-amber-100 text-amber-700 border border-amber-200"
                            title="Consultant requested cancellation and refund review is pending"
                          >
                            Consultant Cancellation Request
                          </span>
                        )}
                      </div>
                      <p className="text-sm text-gray-600 mb-2">{name} • {role}</p>
                      <div className="flex items-center text-xs text-gray-500 gap-4 font-medium">
                        <span className="flex items-center gap-1.5"><Calendar size={14} className="text-gray-400" /> {formatUtcToLocal(session.scheduled_at, { format: 'MMM D, YYYY', fallback: '' })}</span>
                        <span className="flex items-center gap-1.5"><Clock size={14} className="text-gray-400" /> {formatUtcToLocal(session.scheduled_at, { format: 'hh:mm A', fallback: '' })} ({session.duration_min}m)</span>
                      </div>
                      {session.status === STATUS.REFUND_REQUESTED && (
                        <div className="mt-2 inline-flex items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-700">
                          <Info size={13} className="text-amber-600" />
                          {consultantRequestedCancellation
                            ? 'Consultant requested cancellation. Admin review pending. You will get your refund soon.'
                            : 'Cancellation is in admin review. Refund will be processed soon.'}
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-3 w-full sm:w-auto relative">
                    {session.consultant_message && (
                      <button
                        onClick={(e) => { e.stopPropagation(); navigate(`/consultation/session/${session.id}`); }}
                        className="flex-1 sm:flex-none flex items-center justify-center gap-2 px-4 py-2.5 bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-700 text-sm font-semibold rounded-lg transition-colors"
                      >
                        <FileText size={15} />
                        Consultant Request
                      </button>
                    )}
                    {session.status === STATUS.ACCEPTED ? (
                      <button 
                        onClick={(e) => { e.stopPropagation(); window.open(session.meeting_link || '#', '_blank'); }}
                        className={`flex-1 sm:flex-none flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-medium rounded-lg transition-colors ${session.meeting_link ? 'bg-[#00A859] hover:bg-[#00904C] text-white' : 'bg-gray-100 text-gray-400 cursor-not-allowed'}`}
                      >
                        {session.meeting_link ? <><Video size={16} /> Meeting Link</> : <><Lock size={16} /> Link Pending</>}
                      </button>
                    ) : session.status === STATUS.COMPLETED ? (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          navigate(
                            session.has_feedback
                              ? `/consultation/feedback/${session.id}?mode=view`
                              : `/consultation/feedback/${session.id}`,
                          );
                        }}
                        className="flex-1 sm:flex-none flex items-center justify-center gap-2 px-5 py-2.5 bg-[#00A859] hover:bg-[#00904C] text-white text-sm font-medium rounded-lg transition-colors"
                      >
                        <Star size={16} /> {session.has_feedback ? 'View Feedback' : 'Give Review'}
                      </button>
                    ) : session.status === STATUS.REFUND_REQUESTED ? (
                      <button
                        onClick={(e) => e.stopPropagation()}
                        className="flex-1 sm:flex-none flex items-center justify-center gap-2 px-5 py-2.5 bg-amber-100 text-amber-700 text-sm font-medium rounded-lg cursor-not-allowed"
                      >
                        <Lock size={16} className="text-amber-600" />
                        Refund In Review
                      </button>
                    ) : session.status === STATUS.CANCELLED ? (
                      <button
                        onClick={(e) => e.stopPropagation()}
                        className="flex-1 sm:flex-none flex items-center justify-center gap-2 px-5 py-2.5 bg-rose-100 text-rose-700 text-sm font-medium rounded-lg cursor-not-allowed"
                      >
                        <X size={16} className="text-rose-600" />
                        Session Cancelled
                      </button>
                    ) : (
                      <button 
                        onClick={(e) => e.stopPropagation()}
                        className="flex-1 sm:flex-none flex items-center justify-center gap-2 px-5 py-2.5 bg-gray-100 text-gray-400 text-sm font-medium rounded-lg cursor-not-allowed"
                      >
                        <Lock size={16} className="text-gray-300"/>
                        {session.status === STATUS.COMPLETED ? 'Session Ended' : 'Awaiting Approval'}
                      </button>
                    )}
                    
                    {activeTab === 'upcoming' && (
                      <div className="relative">
                        <button 
                          onClick={(e) => { e.stopPropagation(); setOpenPopoverId(openPopoverId === session.id ? null : session.id); }}
                          className="p-2 text-gray-400 hover:text-gray-600 rounded-lg hover:bg-gray-100"
                        >
                          <MoreVertical size={20} />
                        </button>

                        {openPopoverId === session.id && (
                          <div 
                            className="absolute right-0 mt-2 w-48 bg-white rounded-xl shadow-xl border border-gray-100 py-2 z-50 text-sm font-semibold text-gray-700"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <button 
                              onClick={() => { handleReschedule(session.id); setOpenPopoverId(null); }}
                              className="w-full text-left px-4 py-3 hover:bg-gray-50 flex items-center gap-2"
                            >
                              <RefreshCcw size={16} className="text-[#00A859]" />
                              Reschedule
                            </button>
                            <button 
                              onClick={() => openRefundRequestModal(session)}
                              className="w-full text-left px-4 py-3 hover:bg-red-50 text-red-600 flex items-center gap-2"
                            >
                              <X size={16} />
                              Cancel
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              )})}
            </div>
          </div>

          {/* Right: Top Mentors Widget */}
          <div
            className="w-full lg:w-[320px] rounded-2xl p-6 shadow-sm flex flex-col border border-[#CFF7E9]"
            style={{ background: 'linear-gradient(180deg, #FFFFFF 0%, #D3FFF1 100%)' }}
          >
            <div className="flex items-center gap-3 mb-6">
              <img
                src={TOP_CONSULTATION_AVATAR_URL}
                alt="Top consultation guide"
                className="w-11 h-11 rounded-xl object-cover border border-white shadow-sm"
              />
              <div>
                <h2 className="text-base font-bold text-[#0F5132] leading-tight">Top Consultation Picks</h2>
                <p className="text-[11px] text-[#2E6655] mt-0.5">Start with highly rated mentors</p>
              </div>
            </div>
            <div className="space-y-4 flex-1">
              {topMentors.map((mentor) => {
                const name = `${mentor.first_name || ''} ${mentor.last_name || ''}`.trim() || 'Consultant';
                return (
                <div key={mentor.id} className="flex items-center gap-3 bg-white p-3 rounded-xl shadow-sm cursor-pointer hover:bg-gray-50 transition-colors" onClick={() => navigate(`/consultation/profile/${mentor.id}`)}>
                  <img src={mentor.avatar || `https://ui-avatars.com/api/?name=${encodeURIComponent(name)}&background=random`} alt={name} className="w-10 h-10 rounded-full border border-gray-100 object-cover" />
                  <div>
                    <h4 className="text-sm font-bold text-gray-900">{name}</h4>
                    <div className="flex items-center gap-2 text-xs text-gray-500 mt-0.5">
                      <span className="flex items-center text-[#F59E0B] font-medium">
                        <Star size={12} fill={Number(mentor.rating) > 0 ? "currentColor" : "none"} className="mr-1" /> 
                        {Number(mentor.rating) > 0 ? Number(mentor.rating).toFixed(1) : "Not Rated"}
                      </span>
                      <span>• {mentor.feedback?.length || 0} Consulted</span>
                    </div>
                  </div>
                </div>
              )})}
            </div>
          </div>
        </div>



        {/* Expertise Distilled Service Categories */}
        <section className="mb-12 rounded-3xl border border-[#E3ECE6] bg-white p-6 lg:p-7">
          <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 mb-5">
            <div>
              <h2 className="text-[28px] leading-tight font-bold text-gray-900">Expertise Distilled service Categories</h2>
              <p className="text-sm text-gray-500 mt-1">Unlock your full academic potential with one-on-one expert sessions.</p>
              <span className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-[#D3EEDD] bg-[#EEFFF5] px-3 py-1 text-[11px] font-semibold text-[#0A9B6D]">
                <Sparkles size={12} />
                Popular Services
              </span>
            </div>
            <button
              onClick={() => navigate('/consultation/services')}
              className="text-sm font-semibold text-[#00A859] hover:underline"
            >
              View All Services
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {services.map((service: any) => {
              const serviceInsight = serviceInsights.get(Number(service.id));
              const avatars = serviceInsight?.avatars || [];
              const consultantCount = serviceInsight?.consultantCount || 0;
              const studentCount = serviceInsight?.studentCount || 0;
              const extraAvatarCount = Math.max(consultantCount - avatars.length, 0);
              const isPopular = popularServiceIds.includes(Number(service.id));

              return (
                <div
                  key={service.id}
                  onClick={() => navigate(`/consultation/service/${service.id}`)}
                  className="bg-white rounded-2xl border border-[#E3ECE6] shadow-sm p-5 cursor-pointer hover:shadow-md hover:border-[#00A859]/30 transition-all"
                >
                  <div className="flex items-start justify-between gap-3 mb-4">
                    <div className="w-11 h-11 rounded-xl bg-[#ECFDF5] text-[#00A859] flex items-center justify-center">
                      <ServiceCardIcon icon={service.icon} serviceName={service.service} />
                    </div>
                    {isPopular && (
                      <span className="inline-flex rounded-md bg-[#E6F7ED] text-[#00A859] px-2 py-1 text-[10px] font-bold uppercase tracking-wide">
                        Popular
                      </span>
                    )}
                  </div>
                  <h3 className="text-[18px] font-bold text-gray-900 mb-2 leading-tight line-clamp-2">{service.service}</h3>
                  <p className="text-sm text-gray-600 leading-relaxed line-clamp-3">
                    {service.description || 'One-on-one expert guidance tailored to your current career stage and goals.'}
                  </p>

                  <div className="mt-5 pt-4 border-t border-[#EEF3EF] flex items-center justify-between gap-3">
                    <div className="flex items-center -space-x-2.5">
                      {avatars.length > 0 ? avatars.map((avatar, index) => (
                        <img
                          key={`${service.id}-avatar-${index}`}
                          src={avatar}
                          alt="Consultant avatar"
                          className="w-7 h-7 rounded-full object-cover border-2 border-white"
                        />
                      )) : (
                        <span className="w-7 h-7 rounded-full bg-[#E6F7ED] border-2 border-white" />
                      )}
                      {extraAvatarCount > 0 && (
                        <span className="w-7 h-7 rounded-full border-2 border-white bg-[#00A859] text-white text-[10px] font-bold inline-flex items-center justify-center">
                          +{extraAvatarCount}
                        </span>
                      )}
                    </div>
                    <p className="text-xs font-semibold text-gray-600 text-right">
                      {Math.max(studentCount, 0)}+ Students Enrolled
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <div className="mb-5">
          <h2 className="text-[28px] leading-tight font-bold text-gray-900">Explore top Ranked Consultant</h2>
          <p className="text-sm text-gray-500 mt-1">Use smart filters to find the right consultant for your goal and budget.</p>
        </div>

        {/* Main Explorer Section */}
        <div className="flex flex-col lg:flex-row gap-8">
          
          {/* Sidebar Filters */}
          <aside className="w-full lg:w-64 flex-shrink-0">
            <div className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm lg:sticky lg:top-24 h-fit">
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-lg font-bold text-gray-900">Filters</h2>
                <button 
                  onClick={() => { setSelectedExpertise([]); setRatingRange(''); setSearchQuery(''); setSortOption('Highest Rated'); setMaxPrice(250); setSelectedAvailability([]); }}
                  className="text-xs text-[#00A859] font-medium hover:underline"
                >
                  Clear All
                </button>
              </div>

              {/* Expertise */}
              <div className="mb-6">
                <h3 className="text-sm font-bold text-gray-900 mb-3">Expertise</h3>
                <div className="space-y-3">
                  {expertiseOptions.length === 0 && (
                    <p className="text-xs text-gray-400">No expertise filters available right now.</p>
                  )}
                  {expertiseOptions.map((item) => {
                    const isChecked = selectedExpertise.includes(item);
                    return (
                    <label key={item} className="flex items-center gap-3 cursor-pointer group">
                      <input 
                        type="checkbox" 
                        className="hidden" 
                        checked={isChecked}
                        onChange={() => {
                          setSelectedExpertise(prev => prev.includes(item) ? prev.filter(x => x !== item) : [...prev, item]);
                        }}
                      />
                      <div className={`w-4 h-4 rounded-md flex items-center justify-center border transition-colors ${isChecked ? 'bg-[#00966D] border-[#00966D]' : 'border-gray-300 group-hover:border-[#00966D]'}`}>
                        {isChecked && <CheckSquare size={12} className="text-white" strokeWidth={3} />}
                      </div>
                      <span className="text-sm text-gray-600 group-hover:text-gray-900">{item}</span>
                      <span className="ml-auto text-xs text-gray-400">{expertiseCounts[item] || 0}</span>
                    </label>
                  )})}
                </div>
              </div>

              <div className="border-t border-gray-100 my-5"></div>

              {/* Price Range */}
              <div className="mb-6">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-sm font-bold text-gray-900">Price Range</h3>
                  <span className="text-xs font-semibold text-[#00A859]">${maxPrice}</span>
                </div>
                <div className="px-1">
                  <input 
                    type="range" 
                    min="0" 
                    max="250" 
                    step="5"
                    value={maxPrice} 
                    onChange={(e) => setMaxPrice(Number(e.target.value))}
                    className="w-full h-1.5 bg-gray-200 rounded-lg appearance-none cursor-pointer accent-[#00966D]"
                  />
                  <div className="flex items-center justify-between text-xs text-gray-500 font-medium mt-2">
                    <span>$0</span>
                    <span>$250+</span>
                  </div>
                </div>
              </div>

              <div className="border-t border-gray-100 my-5"></div>

              {/* Availability */}
              <div className="mb-6">
                <h3 className="text-sm font-bold text-gray-900 mb-3">Availability</h3>
                <div className="space-y-3">
                  {['Available Today', 'This Week'].map((item, i) => {
                    const isChecked = selectedAvailability.includes(item);
                    return (
                    <label key={i} className="flex items-center gap-3 cursor-pointer group">
                      <input 
                        type="checkbox" 
                        className="hidden" 
                        checked={isChecked}
                        onChange={() => {
                          setSelectedAvailability(prev => prev.includes(item) ? prev.filter(x => x !== item) : [...prev, item]);
                        }}
                      />
                       <div className={`w-4 h-4 rounded-full flex items-center justify-center border transition-colors ${isChecked ? 'border-[#00966D]' : 'border-gray-300 group-hover:border-[#00966D]'}`}>
                          {isChecked && <div className="w-2 h-2 rounded-full bg-[#00966D]" />}
                       </div>
                      <span className="text-sm text-gray-600 group-hover:text-gray-900">{item}</span>
                    </label>
                  )})}
                </div>
              </div>

              <div className="border-t border-gray-100 my-5"></div>

              {/* Minimum Rating */}
              <div>
                <h3 className="text-sm font-bold text-gray-900 mb-3">Rating Range</h3>
                <div className="space-y-3">
                  {[
                    { label: '4.0 to 4.5', range: '4.0-4.5' },
                    { label: '4.5 to 5.0', range: '4.5-5.0' },
                  ].map((item, i) => {
                    const isChecked = ratingRange === item.range;
                    return (
                    <label key={i} className="flex items-center gap-3 cursor-pointer group">
                      <input type="radio" className="hidden" name="ratingRange" checked={isChecked} onChange={() => setRatingRange(item.range)} onClick={() => { if(isChecked) setRatingRange(''); }} />
                      <div className={`w-4 h-4 rounded-full flex items-center justify-center border transition-colors ${isChecked ? 'border-[#00966D]' : 'border-gray-300 group-hover:border-[#00966D]'}`}>
                        {isChecked && <div className="w-2 h-2 rounded-full bg-[#00966D]" />}
                      </div>
                      <span className="text-sm text-gray-600 ml-1">{item.label}</span>
                    </label>
                  )})}
                </div>
              </div>
            </div>
          </aside>




          {/* Right Area: Grid & Controls */}
          <div className="flex-1">
            {/* Search & Sort Bar */}
            <div className="flex flex-col sm:flex-row gap-4 mb-6">
              <div className="flex-1 relative">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
                <input 
                  type="text" 
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search by name, title, or skills..." 
                  className="w-full bg-white border border-gray-200 rounded-xl pl-11 pr-4 py-3 text-sm outline-none focus:border-[#00A859] focus:ring-1 focus:ring-[#00A859] transition-all shadow-sm"
                />
              </div>
              <div className="w-full sm:w-64 relative bg-white border border-gray-200 rounded-xl shadow-sm flex items-center px-4">
                 <span className="text-xs text-gray-500 mr-2 uppercase tracking-wide font-medium">Sort by:</span>
                 <select 
                   value={sortOption}
                   onChange={(e) => setSortOption(e.target.value)}
                   className="flex-1 bg-transparent text-sm font-medium text-gray-900 outline-none appearance-none cursor-pointer py-3 pr-8"
                 >
                   <option>Highest Rated</option>
                   <option>Price: Low to High</option>
                   <option>Price: High to Low</option>
                 </select>
                 <ChevronDown size={16} className="absolute right-4 text-gray-400 pointer-events-none" />
              </div>
            </div>

            {/* Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-10">
              {loading ? (
                <div className="col-span-full py-20 text-center text-gray-500 font-medium">Loading consultants...</div>
              ) : consultants.length === 0 ? (
                <div className="col-span-full py-20 text-center text-gray-500 font-medium">No consultants found matching your criteria.</div>
              ) : consultants.map((mentor) => {
                const name = `${mentor.first_name || ''} ${mentor.last_name || ''}`.trim() || 'Consultant';
                const role = mentor.current_position || 'Career Consultant';
                const lowestPrice = mentor.services?.length ? Math.min(...mentor.services.map((s: any) => Number(s.pricing))) : 0;
                // Generate a few tags based on categories
                const categories = Array.from(new Set(mentor.services?.map((s: any) => s.category) || [])) as string[];
                const tags = categories.filter(Boolean).slice(0, 3);
                if (tags.length === 0) tags.push('Career Advice');

                return (
                <div 
                  key={mentor.id} 
                  onClick={() => navigate(`/consultation/profile/${mentor.id}`)}
                  className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm hover:shadow-md transition-shadow flex flex-col h-full cursor-pointer hover:border-[#00A859]/30"
                >
                  <div className="flex items-start gap-3 mb-4">
                    <img src={mentor.avatar || `https://ui-avatars.com/api/?name=${encodeURIComponent(name)}&background=random`} alt={name} className="w-12 h-12 rounded-xl object-cover border border-gray-100" />
                    <div>
                      <h3 className="font-bold text-gray-900 text-sm">{name}</h3>
                      <p className="text-xs text-gray-500 mb-1">{role}</p>
                      <div className="flex items-center text-xs font-medium">
                        <Star size={12} className={Number(mentor.rating) > 0 ? "text-[#F59E0B] fill-current mr-1" : "text-gray-300 mr-1"} />
                        <span className="text-gray-900 mr-1">{Number(mentor.rating) > 0 ? Number(mentor.rating).toFixed(1) : "Not Rated"}</span>
                        <span className="text-gray-400">({mentor.feedback?.length || 0} reviews)</span>
                      </div>
                    </div>
                  </div>
                  
                  <p className="text-sm text-gray-600 line-clamp-2 mb-4 flex-1">
                    {mentor.about_me || "Passionate about helping professionals achieve their career goals through personalized coaching."}
                  </p>
                  
                  <div className="flex flex-wrap gap-2 mb-6">
                    {tags.map((tag, i) => (
                      <Tag key={i}>{tag}</Tag>
                    ))}
                  </div>
                  
                  <div className="flex items-center justify-between mt-auto pt-4 border-t border-gray-50">
                    <div>
                      <p className="text-[10px] text-gray-400 font-medium uppercase tracking-wide mb-0.5">Starts From</p>
                      <p className="font-bold text-gray-900 text-lg">${lowestPrice}<span className="text-sm text-gray-500 font-normal">/hr</span></p>
                    </div>
                    <button className="px-5 py-2 bg-[#00A859] hover:bg-[#00904C] text-white text-sm font-medium rounded-lg transition-colors shadow-sm">
                      View More
                    </button>
                  </div>
                </div>
              )})}
            </div>

            {/* Pagination */}
            {totalPages > 1 && (
            <div className="flex items-center justify-center space-x-2 mt-8">
              <button 
                onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                disabled={currentPage === 1}
                className="w-8 h-8 flex items-center justify-center rounded-lg text-gray-400 hover:text-gray-900 hover:bg-gray-100 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                <ChevronLeft size={16} />
              </button>
              
              {[...Array(totalPages)].map((_, i) => (
                <button 
                  key={i}
                  onClick={() => setCurrentPage(i + 1)}
                  className={`w-8 h-8 flex items-center justify-center rounded-lg font-medium text-sm transition-colors ${
                    currentPage === i + 1 ? 'bg-[#00A859] text-white shadow-sm' : 'text-gray-600 hover:bg-gray-100'
                  }`}
                >
                  {i + 1}
                </button>
              ))}

              <button 
                onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                disabled={currentPage === totalPages}
                className="w-8 h-8 flex items-center justify-center rounded-lg text-gray-400 hover:text-gray-900 hover:bg-gray-100 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                <ChevronRight size={16} />
              </button>
            </div>
            )}
          </div>
        </div>

      </main>
    </div>
  );
}
