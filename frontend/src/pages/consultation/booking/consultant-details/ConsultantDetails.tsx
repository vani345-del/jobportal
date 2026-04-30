import React, { useState, useEffect, useMemo } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import axios from "axios";
import { useAuth } from "@clerk/clerk-react";
import { getApiUrl } from "../../../../config/api";
import {
  ArrowLeft,
  Star,
  Zap,
  Award,
  Clock,
  Video,
  ChevronRight,
  ShieldCheck,
  ThumbsUp,
  User,
  Briefcase,
  ChevronDown,
  MapPin,
  Loader2,
  Calendar,
  Gift,
  Percent,
} from "lucide-react";
import Navbar from "../../../../components/layout/Navbar";
import Footer from "../../../../components/layout/Footer";
import {
  formatUtcToLocal,
  getViewerTimeZone,
  parseUtcTimestamp,
} from '../../../../lib/dateTime';

// ─── Types ────────────────────────────────────────────────────────────────────

interface CareerEntry {
  job_role: string;
  company_name: string;
  location?: string;
  start_date: string;
  end_date?: string;
  is_current: boolean;
  description?: string;
  work_type?: string;
}

interface FeedbackItem {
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

interface ServiceItem {
  id: number;
  title: string;
  description: string;
  pricing: number;
  currency: string;
  duration_min: number;
  buffer_min?: number;
  service?: string;
  service_id?: number;
  category?: string;
  category_id?: number;
}

interface AvailabilitySlot {
  id: number | string;
  consultation_date: string;
  start_time: string;
  end_time: string;
  time_zone: string;
}

interface ConsultantData {
  id: number;
  consultant_id: number;
  first_name?: string;
  last_name?: string;
  avatar?: string;
  about_me?: string;
  carrer_journey?: CareerEntry[] | string;
  current_position?: string;
  current_company?: string;
  location?: string;
  linkedin_url?: string;
  rating?: number;
  services: ServiceItem[];
  availability: AvailabilitySlot[];
  feedback: FeedbackItem[];
  booked_slots?: { scheduled_at: string; duration_min: number }[];
}

// Consultation benefits from subscription
interface ConsultationBenefits {
  totalFreeConsultations: number;
  remainingFreeConsultations: number;
  maxDiscount: number;
  eligibleCategoryIds: number[];
  eligibleCategories: Array<{ id: number; category: string }>;
  eligibleServiceIds: number[];
  eligibleServices: Array<{ id: number; service: string; categoryId: number | null }>;
}

// ─── Small Components ─────────────────────────────────────────────────────────

const Tag = ({ children }: { children: React.ReactNode }) => (
  <span className="px-3 py-1.5 bg-[#F3F4F6] text-gray-700 rounded-full text-xs font-semibold">
    {children}
  </span>
);

function StarRow({ rating, size = 14 }: { rating: number; size?: number }) {
  return (
    <div className="flex items-center gap-0.5">
      {[1, 2, 3, 4, 5].map((i) => (
        <Star
          key={i}
          size={size}
          className={
            rating > 0 && i <= Math.round(Number(rating))
              ? "text-[#F59E0B] fill-[#F59E0B]"
              : "text-gray-200 fill-gray-200"
          }
        />
      ))}
    </div>
  );
}

function formatDate(dateStr?: string): string {
  if (!dateStr) return "";
  return formatUtcToLocal(dateStr, { format: 'MMM YYYY', fallback: dateStr });
}

function toLocalDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function formatSlotStartTime(startIso?: string): string {
  return startIso
    ? formatUtcToLocal(startIso, { format: "hh:mm A", fallback: "" })
    : "";
}

// ─── Main Component ───────────────────────────────────────────────────────────

export default function ConsultantDetails() {
  const { id } = useParams<{ id: string }>();
  const { getToken, isSignedIn } = useAuth();
  const navigate = useNavigate();
  const viewerTimeZone = useMemo(() => getViewerTimeZone('UTC'), []);

  const [consultant, setConsultant] = useState<ConsultantData | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [availableSlots, setAvailableSlots] = useState<AvailabilitySlot[]>([]);

  const [selectedPackage, setSelectedPackage] = useState<string>("");
  const [selectedDate, setSelectedDate] = useState<string>("");
  const [selectedTime, setSelectedTime] = useState<AvailabilitySlot | null>(
    null,
  );
  const [visibleReviews, setVisibleReviews] = useState(5);
  const [bookingLoading, setBookingLoading] = useState(false);

  const [bookingError, setBookingError] = useState("");
  
  // Consultation benefits state
  const [consultationBenefits, setConsultationBenefits] = useState<ConsultationBenefits | null>(null);

  // ── Fetch Consultation Benefits ────────────────────────────────────────────
  useEffect(() => {
    const fetchBenefits = async () => {
      if (!isSignedIn) return;
      
      try {
        const token = await getToken();
        const res = await axios.get(getApiUrl('/api/subscriptions/usage'), {
          headers: { Authorization: `Bearer ${token}` },
        });
        
        if (res.data?.consultationBenefits) {
          setConsultationBenefits(res.data.consultationBenefits);
        }
      } catch (error) {
        // Silently fail - benefits are optional
      }
    };
    
    fetchBenefits();
  }, [isSignedIn, getToken]);

  // ── Check if a service is eligible for free consultation ───────────────────
  const isServiceEligibleForFree = useMemo(() => {
    return (service: ServiceItem): boolean => {
      if (!consultationBenefits || consultationBenefits.remainingFreeConsultations <= 0) {
        return false;
      }
      
      // Ensure we're comparing numbers (handle potential string values from API)
      const serviceId = Number(service.service_id || service.id);
      const categoryId = service.category_id ? Number(service.category_id) : null;
      
      // Normalize eligible IDs to numbers
      const eligibleServiceIds = (consultationBenefits.eligibleServiceIds || []).map(Number);
      const eligibleCategoryIds = (consultationBenefits.eligibleCategoryIds || []).map(Number);
      
      // If specific service IDs are configured, check if this service is in the list
      if (eligibleServiceIds.length > 0) {
        return eligibleServiceIds.includes(serviceId);
      }
      
      // If category IDs are configured, check if this service's category is in the list
      if (eligibleCategoryIds.length > 0 && categoryId) {
        return eligibleCategoryIds.includes(categoryId);
      }
      
      // No restrictions - all services are eligible
      if (eligibleCategoryIds.length === 0 && eligibleServiceIds.length === 0) {
        return true;
      }
      
      return false;
    };
  }, [consultationBenefits]);

  // ── Fetch ──────────────────────────────────────────────────────────────────
  useEffect(() => {
    if (!id) return;
    setLoading(true);
    axios
      .get(getApiUrl(`/api/consultations/consultants/${id}`))
      .then((res) => {
        const data: ConsultantData = res.data;
        setConsultant(data);
        if (data.services?.length > 0) {
          setSelectedPackage(data.services[0].id.toString());
        }
      })
      .catch((err) => console.error("Failed to fetch consultant:", err))
      .finally(() => setLoading(false));
  }, [id]);

  // ── Availability calendar ─────────────────────────────────────────────────
  const currentPkg = consultant?.services?.find(
    (s) => s.id.toString() === selectedPackage,
  );

  useEffect(() => {
    if (!selectedPackage) {
      setAvailableSlots([]);
      return;
    }

    setLoadingSlots(true);
    setSelectedTime(null);

    axios
      .get(
        getApiUrl(
          `/api/consultations/consultant-services/${selectedPackage}/available-slots`,
        ),
      )
      .then((res) => {
        const nextSlots = Array.isArray(res.data?.slots) ? res.data.slots : [];
        setAvailableSlots(
          nextSlots.map((slot: AvailabilitySlot, index: number) => ({
            ...slot,
            id: slot.id ?? `${slot.start_time}-${index}`,
          })),
        );
      })
      .catch((err) => {
        console.error("Failed to fetch available slots:", err);
        setAvailableSlots([]);
      })
      .finally(() => setLoadingSlots(false));
  }, [selectedPackage]);

  const uniqueDatesMap = useMemo(() => {
    const map = new Map<
      string,
      { fullDate: string; day: string; date: string; slots: AvailabilitySlot[] }
    >();

    availableSlots.forEach((slot) => {
      const parsed = parseUtcTimestamp(slot.start_time);
      if (!parsed) return;

      const localStart = parsed.tz(viewerTimeZone);
      const startDate = localStart.toDate();
      const dateStr = toLocalDateKey(startDate);
      const day = startDate.toLocaleDateString("en-US", { weekday: "short" });
      const dateNum = startDate.getDate().toString();

      if (!map.has(dateStr)) {
        map.set(dateStr, {
          fullDate: dateStr,
          day,
          date: dateNum,
          slots: [],
        });
      }

      map.get(dateStr)!.slots.push(slot);
    });

    return map;
  }, [availableSlots, viewerTimeZone]);

  const availableDates = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    return Array.from(uniqueDatesMap.values())
      .filter((d) => {
        const dayDate = new Date(`${d.fullDate}T00:00:00`);
        return dayDate.getTime() >= today.getTime();
      })
      .sort((a, b) => a.fullDate.localeCompare(b.fullDate));
  }, [uniqueDatesMap]);

  // Auto-select first available date whenever package/window changes.
  useEffect(() => {
    if (availableDates.length === 0) {
      if (selectedDate) {
        setSelectedDate("");
        setSelectedTime(null);
      }
      return;
    }

    const hasCurrentDate = availableDates.some(
      (dateItem) => dateItem.fullDate === selectedDate,
    );

    if (!hasCurrentDate) {
      setSelectedDate(availableDates[0].fullDate);
      setSelectedTime(null);
    }
  }, [availableDates, selectedDate]);

  const currentDaySlots = useMemo(
    () => (selectedDate ? (uniqueDatesMap.get(selectedDate)?.slots ?? []) : []),
    [selectedDate, uniqueDatesMap],
  );

  const bookedSlotMinuteKeys = useMemo(() => {
    const slots = Array.isArray(consultant?.booked_slots) ? consultant.booked_slots : [];
    return new Set(
      slots
        .map((slot) => {
          const parsed = parseUtcTimestamp(slot?.scheduled_at);
          if (!parsed) {
            return '';
          }
          return String(Math.floor(parsed.valueOf() / 60_000));
        })
        .filter(Boolean),
    );
  }, [consultant?.booked_slots]);

  const bookingStartingPrice = consultant?.services?.length
    ? Math.min(...consultant.services.map((s) => Number(s.pricing)))
    : 0;

  // ── Career journey ─────────────────────────────────────────────────────────
  let careerJourney: CareerEntry[] = [];
  if (consultant?.carrer_journey) {
    const raw = consultant.carrer_journey;
    if (typeof raw === "string") {
      try {
        careerJourney = JSON.parse(raw);
      } catch {
        careerJourney = [];
      }
    } else if (Array.isArray(raw)) {
      careerJourney = raw;
    }
  }

  // ── Derived ────────────────────────────────────────────────────────────────
  const name =
    `${consultant?.first_name || ""} ${consultant?.last_name || ""}`.trim() ||
    "Consultant";
  const role = consultant?.current_position || "Career Consultant";
  const avatar =
    consultant?.avatar ||
    `https://ui-avatars.com/api/?name=${encodeURIComponent(name)}&background=E6F7ED&color=009A66&bold=true`;

  const categories = Array.from(
    new Set(
      (consultant?.services || []).map((s) => s.category).filter(Boolean),
    ),
  ) as string[];
  const tags = categories.slice(0, 4);

  const reviews: FeedbackItem[] = Array.isArray(consultant?.feedback)
    ? consultant!.feedback
    : [];

  // ── Booking ────────────────────────────────────────────────────────────────
  const handleBooking = async () => {
    // Check authentication first
    if (!isSignedIn) {
      // Redirect to sign-in page, then return to this page after login
      navigate('/sign-in', { 
        state: { 
          returnUrl: `/consultation/profile/${id}`,
          selectedPackage,
          selectedTime: selectedTime?.start_time
        } 
      });
      return;
    }

    if (!consultant) {
      setBookingError("Consultant data is not available. Please refresh and try again.");
      return;
    }

    if (!selectedPackage) {
      setBookingError("Please select a service package.");
      return;
    }
    if (!selectedTime) {
      setBookingError("Please select an available time slot.");
      return;
    }

    const durationMin = currentPkg?.duration_min ?? 50;
    const price = currentPkg?.pricing ?? 0;
    setBookingError("");

    try {
      setBookingLoading(true);
      const token = await getToken();

      const response = await axios.post(
        getApiUrl('/api/consultations/book/checkout-session'),
        {
          consultant_service_id: Number(selectedPackage),
          scheduled_at: selectedTime.start_time,
          duration_min: durationMin,
          paid_amount: price,
          currency: currentPkg?.currency || 'USD',
          time_zone:
            selectedTime.time_zone ||
            Intl.DateTimeFormat().resolvedOptions().timeZone,
        },
        {
          headers: { Authorization: `Bearer ${token}` },
        },
      );

      // Handle free consultation response (no Stripe redirect)
      if (response.data?.isFreeConsultation) {
        // Navigate to success page with booking data (same as paid flow)
        navigate('/consultation/success', { 
          state: { 
            booking: response.data.booking,
            isFreeConsultation: true 
          } 
        });
        return;
      }

      // Handle paid consultation (Stripe redirect)
      if (response.data?.url) {
        window.location.href = response.data.url;
        return;
      }

      throw new Error('Missing checkout URL');
    } catch (error: any) {
      console.error('Failed to initialize checkout:', error);
      setBookingError(
        error?.response?.data?.message ||
          'Unable to initialize payment right now. Please try again.',
      );
    } finally {
      setBookingLoading(false);
    }
  };

  // Check if current selected package is eligible for free consultation
  const isCurrentPkgFree = currentPkg ? isServiceEligibleForFree(currentPkg) : false;

  // ── Loading / Not found ────────────────────────────────────────────────────
  if (loading) {
    return (
      <div className="min-h-screen bg-[#F9F8F4] flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <Loader2 className="w-10 h-10 text-[#00A859] animate-spin" />
          <p className="text-gray-500 font-medium">
            Loading consultant profile…
          </p>
        </div>
      </div>
    );
  }

  if (!consultant) {
    return (
      <div className="min-h-screen bg-[#F9F8F4] flex flex-col items-center justify-center gap-4">
        <p className="text-xl font-bold text-gray-800">Consultant not found.</p>
        <Link
          to="/consultation"
          className="text-[#00A859] font-semibold hover:underline"
        >
          ← Back to Explore
        </Link>
      </div>
    );
  }

  // ── Render ─────────────────────────────────────────────────────────────────
  return (
    <div className="min-h-screen bg-[#F9F8F4] font-sans text-gray-800 pb-20">
      <Navbar />

      <main className="max-w-[1360px] mx-auto px-6 py-6">
        {/* Breadcrumb */}
        <div className="flex items-center text-sm mb-5">
          <Link
            to="/consultation"
            className="flex items-center text-gray-500 hover:text-[#00A859] font-medium transition-colors"
          >
            <ArrowLeft size={16} className="mr-2" />
            Back to Explore
          </Link>
          <span className="mx-3 text-gray-300">/</span>
          <span className="font-bold text-gray-900">{name}</span>
        </div>

        <div className="flex flex-col lg:flex-row gap-5 items-start">
          {/* ── Left Column ── */}
          <div className="flex-1 space-y-5 w-full min-w-0">
            {/* Hero Card */}
            <div className="bg-white rounded-[24px] p-6 shadow-sm border border-gray-100">
              <div className="flex flex-col md:flex-row gap-6 items-start">
                <img
                  src={avatar}
                  alt={name}
                  className="w-[120px] h-[120px] rounded-[20px] object-cover border border-gray-100 shadow-sm flex-shrink-0"
                />
                <div className="flex-1 min-w-0">
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 mb-2">
                    <div>
                      <h1 className="text-[26px] font-bold text-gray-900 leading-tight">
                        {name}
                      </h1>
                      <p className="text-base text-[#00A859] font-semibold mt-1">
                        {role}
                        {consultant.current_company
                          ? ` @ ${consultant.current_company}`
                          : ""}
                      </p>
                      {consultant.location && (
                        <div className="flex items-center gap-1.5 mt-1.5 text-sm text-gray-500">
                          <MapPin size={13} className="text-gray-400" />
                          <span>{consultant.location}</span>
                        </div>
                      )}
                    </div>
                    <div className="flex items-center gap-2 bg-[#F8FDF9] border border-[#E6F7ED] px-3 py-1.5 rounded-full h-fit flex-shrink-0">
                      <Star
                        size={15}
                        className={Number(consultant.rating) > 0 ? "text-[#F59E0B] fill-[#F59E0B]" : "text-gray-300"}
                      />
                      <span className="font-bold text-gray-900">
                        {Number(consultant.rating) > 0 ? Number(consultant.rating).toFixed(1) : "Not Rated"}
                      </span>
                      <span className="text-xs text-gray-500 font-medium">
                        ({reviews.length} reviews)
                      </span>
                    </div>
                  </div>

                  {tags.length > 0 && (
                    <div className="flex flex-wrap items-center gap-2 mt-4">
                      {tags.map((t, idx) => (
                        <Tag key={idx}>{t}</Tag>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* About Me */}
            <div className="bg-white rounded-[24px] p-6 shadow-sm border border-gray-100">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-9 h-9 rounded-xl bg-[#F4FDF7] flex items-center justify-center flex-shrink-0">
                  <User className="text-[#00A859]" size={20} />
                </div>
                <h2 className="text-lg font-bold text-gray-900">About Me</h2>
              </div>
              {consultant.about_me ? (
                <p className="text-gray-600 text-[14px] leading-relaxed whitespace-pre-line">
                  {consultant.about_me}
                </p>
              ) : (
                <p className="text-gray-400 text-sm italic">
                  This consultant hasn't added a bio yet.
                </p>
              )}
            </div>

            {/* Career Journey */}
            {careerJourney.length > 0 && (
              <div className="bg-white rounded-[24px] p-6 shadow-sm border border-gray-100">
                <div className="flex items-center gap-3 mb-6">
                  <div className="w-9 h-9 rounded-xl bg-[#F4FDF7] flex items-center justify-center flex-shrink-0">
                    <Briefcase className="text-[#00A859]" size={20} />
                  </div>
                  <h2 className="text-lg font-bold text-gray-900">
                    Career Journey
                  </h2>
                </div>

                <div className="relative border-l-2 border-gray-100 ml-4 space-y-8 py-1">
                  {careerJourney.map((exp, idx) => (
                    <div key={idx} className="relative pl-8">
                      <div
                        className={`absolute w-3.5 h-3.5 rounded-full -left-[9px] top-1.5 border-4 border-white shadow-sm ${
                          exp.is_current ? "bg-[#00A859]" : "bg-gray-300"
                        }`}
                      />
                      <h3 className="font-bold text-gray-900 text-[15px] leading-snug">
                        {exp.job_role}
                      </h3>
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-1 mb-2">
                        <span
                          className={`font-semibold text-sm ${
                            exp.is_current ? "text-[#00A859]" : "text-gray-700"
                          }`}
                        >
                          {exp.company_name}
                        </span>
                        {(exp.start_date || exp.end_date) && (
                          <>
                            <span className="text-gray-300 text-xs">•</span>
                            <span className="text-xs text-gray-500 font-medium flex items-center gap-1">
                              <Calendar size={11} className="text-gray-400" />
                              {formatDate(exp.start_date)}
                              {" – "}
                              {exp.is_current ? (
                                <span className="bg-[#E8F5E9] text-[#00A859] text-[10px] font-bold px-2 py-0.5 rounded-full">
                                  Present
                                </span>
                              ) : (
                                formatDate(exp.end_date)
                              )}
                            </span>
                          </>
                        )}
                        {exp.location && (
                          <>
                            <span className="text-gray-300 text-xs">•</span>
                            <span className="text-xs text-gray-500 flex items-center gap-1">
                              <MapPin size={11} className="text-gray-400" />
                              {exp.location}
                            </span>
                          </>
                        )}
                        {exp.work_type && (
                          <>
                            <span className="text-gray-300 text-xs">•</span>
                            <span className="text-xs text-gray-500">
                              {exp.work_type}
                            </span>
                          </>
                        )}
                      </div>
                      {exp.description && (
                        <p className="text-gray-600 text-[13px] leading-relaxed">
                          {exp.description}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Success Stories / Reviews */}
            <div className="bg-white rounded-[24px] p-6 shadow-sm border border-gray-100">
              <div className="flex items-center justify-between mb-6">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-[#F4FDF7] flex items-center justify-center flex-shrink-0">
                    <ThumbsUp className="text-[#00A859]" size={20} />
                  </div>
                  <h2 className="text-lg font-bold text-gray-900">
                    Success Stories
                  </h2>
                </div>
                {reviews.length > 0 && (
                  <div className="flex items-center gap-2">
                    <StarRow
                      rating={Number(consultant.rating || 0)}
                      size={14}
                    />
                    <span className="text-sm font-bold text-gray-900">
                      {Number(consultant.rating) > 0 ? Number(consultant.rating).toFixed(1) : "Not Rated"}
                    </span>
                    {Number(consultant.rating) > 0 && <span className="text-xs text-gray-400">/ 5.0</span>}
                  </div>
                )}
              </div>

              {reviews.length === 0 ? (
                <div className="py-12 text-center text-gray-400 font-medium text-sm border-2 border-dashed border-gray-100 rounded-3xl bg-gray-50/20">
                  No reviews yet. Be the first to consult!
                </div>
              ) : (
                <>
                  <div className="space-y-4">
                    {reviews.slice(0, visibleReviews).map((review) => {
                      const reviewerName = review.user
                        ? `${review.user.first_name || ""} ${review.user.last_name || ""}`.trim()
                        : "Anonymous";
                      const reviewerAvatar =
                        review.user?.avatar ||
                        `https://ui-avatars.com/api/?name=${encodeURIComponent(reviewerName)}&background=E6F7ED&color=009A66&bold=true`;
                      return (
                        <div
                          key={review.id}
                          className="p-5 rounded-[20px] border border-gray-100 bg-gray-50/40 hover:bg-white hover:shadow-md hover:border-gray-200 transition-all group"
                        >
                          <div className="flex items-start justify-between mb-3">
                            <div className="flex items-center gap-3">
                              <img
                                src={reviewerAvatar}
                                alt={reviewerName}
                                className="w-10 h-10 rounded-full border border-gray-200 object-cover"
                              />
                              <div>
                                <h4 className="font-bold text-gray-900 text-sm">
                                  {reviewerName}
                                </h4>
                                <StarRow
                                  rating={Number(review.rating)}
                                  size={12}
                                />
                              </div>
                            </div>
                            <span className="text-[10px] text-gray-400 font-medium flex-shrink-0">
                              {review.created_on
                                ? new Date(
                                    review.created_on,
                                  ).toLocaleDateString("en-US", {
                                    month: "short",
                                    day: "numeric",
                                    year: "numeric",
                                  })
                                : ""}
                            </span>
                          </div>
                          <p className="text-gray-600 text-[14px] leading-relaxed italic group-hover:text-gray-900 pr-2">
                            "{review.feedback}"
                          </p>
                        </div>
                      );
                    })}
                  </div>
                  {reviews.length > visibleReviews && (
                    <button
                      onClick={() => setVisibleReviews((v) => v + 5)}
                      className="w-full py-4 mt-4 text-sm font-bold text-[#00A859] bg-green-50/50 hover:bg-green-50 rounded-[20px] transition-all border border-green-100/50 hover:border-green-200 flex items-center justify-center gap-2 group"
                    >
                      Load More Reviews
                      <ChevronDown
                        size={16}
                        className="group-hover:translate-y-0.5 transition-transform"
                      />
                    </button>
                  )}
                </>
              )}
            </div>
          </div>

          {/* ── Right Column (Booking Widget) ── */}
          <aside className="w-full lg:w-[380px] flex-shrink-0 lg:sticky lg:top-24 space-y-4">
            {/* No services state */}
            {consultant.services.length === 0 ? (
              <div className="bg-white rounded-[24px] p-8 shadow-sm border border-gray-100 text-center">
                <div className="w-14 h-14 bg-gray-50 rounded-full flex items-center justify-center mx-auto mb-4">
                  <Briefcase size={28} className="text-gray-300" />
                </div>
                <h3 className="font-bold text-gray-800 mb-2">
                  No Services Available
                </h3>
                <p className="text-sm text-gray-500">
                  This consultant hasn't added any services yet. Check back
                  later.
                </p>
              </div>
            ) : (
              <div className="bg-white rounded-[24px] p-5 shadow-sm border border-gray-100">
                {/* Price Header */}
                <div className="flex items-start justify-between mb-6">
                  <div>
                    <p className="text-xs text-gray-500 font-medium mb-1">
                      Starting from
                    </p>
                    <div className="flex items-baseline gap-1">
                      <span className="text-3xl font-extrabold text-gray-900 tracking-tight">
                        ${bookingStartingPrice}
                      </span>
                      <span className="text-xs text-gray-500 font-medium">
                        / session
                      </span>
                    </div>
                  </div>
                  {availableDates.length > 0 && (
                    <div className="bg-[#EFF6FF] border border-[#DBEAFE] text-[#2563EB] px-2.5 py-1 rounded-full flex items-center gap-1.5">
                      <div className="w-1.5 h-1.5 rounded-full bg-[#2563EB]" />
                      <span className="text-[10px] font-bold uppercase tracking-wide">
                        Available
                      </span>
                    </div>
                  )}
                </div>

                {/* Service Packages */}
                <div className="mb-6">
                  <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-3">
                    Select a Package
                  </h3>
                  <div className="space-y-3">
                    {consultant.services.map((pkg) => {
                      const pkgId = pkg.id.toString();
                      const isSelected = selectedPackage === pkgId;
                      const isPkgFree = isServiceEligibleForFree(pkg);
                      const hasDiscount = !isPkgFree && consultationBenefits && consultationBenefits.maxDiscount > 0;
                      
                      return (
                        <div
                          key={pkgId}
                          onClick={() => {
                            setSelectedPackage(pkgId);
                            setSelectedTime(null);
                          }}
                          className={`relative p-4 rounded-xl cursor-pointer transition-all border-2 ${
                            isSelected
                              ? "border-[#00966D] bg-[#F4FDF7]"
                              : "border-gray-100 bg-white hover:border-gray-200 shadow-sm"
                          }`}
                        >
                          {/* FREE Badge */}
                          {isPkgFree && (
                            <div className="absolute -top-2 -right-2 bg-gradient-to-r from-green-500 to-emerald-500 text-white text-[10px] font-bold px-2.5 py-1 rounded-full shadow-md flex items-center gap-1 z-10">
                              <Gift size={12} />
                              FREE
                            </div>
                          )}
                          
                          {/* Discount Badge */}
                          {hasDiscount && !isPkgFree && (
                            <div className="absolute -top-2 -right-2 bg-gradient-to-r from-blue-500 to-indigo-500 text-white text-[10px] font-bold px-2.5 py-1 rounded-full shadow-md flex items-center gap-1 z-10">
                              <Percent size={12} />
                              {consultationBenefits.maxDiscount}% OFF
                            </div>
                          )}
                          
                          <div className="flex justify-between items-start mb-1">
                            <h4
                              className={`font-bold text-sm pr-2 ${
                                isSelected ? "text-[#00966D]" : "text-gray-900"
                              }`}
                            >
                              {pkg.title}
                            </h4>
                            <div className="flex flex-col items-end flex-shrink-0">
                              {isPkgFree ? (
                                <>
                                  <span className="font-bold text-green-600 text-sm">FREE</span>
                                  <span className="text-xs text-gray-400 line-through">
                                    {pkg.currency || "$"}{pkg.pricing}
                                  </span>
                                </>
                              ) : hasDiscount ? (
                                <>
                                  <span className="font-bold text-blue-600 text-sm">
                                    {pkg.currency || "$"}{(pkg.pricing * (1 - consultationBenefits.maxDiscount / 100)).toFixed(2)}
                                  </span>
                                  <span className="text-xs text-gray-400 line-through">
                                    {pkg.currency || "$"}{pkg.pricing}
                                  </span>
                                </>
                              ) : (
                                <span className="font-bold text-gray-900 text-sm">
                                  {pkg.currency || "$"}{pkg.pricing}
                                </span>
                              )}
                            </div>
                          </div>
                          {pkg.description && (
                            <p className="text-xs text-gray-500 mb-3 leading-relaxed pr-4 line-clamp-2">
                              {pkg.description}
                            </p>
                          )}
                          <div className="flex items-center gap-4 text-[10px] font-semibold text-gray-500 uppercase tracking-wider">
                            <span className="flex items-center gap-1.5">
                              <Clock size={12} className="text-gray-400" />
                              {pkg.duration_min} mins
                            </span>
                            <span className="flex items-center gap-1.5">
                              <Video size={12} className="text-gray-400" />
                              Google Meet
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Date & Time Slots */}
                <div className="mb-6">
                  <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-3">
                    Available Slots
                  </h3>

                  {/* Date Carousel */}
                  {loadingSlots ? (
                    <div className="flex items-center justify-center py-8 text-sm text-gray-500">
                      <Loader2 className="w-4 h-4 animate-spin mr-2 text-[#00966D]" />
                      Loading slots...
                    </div>
                  ) : availableDates.length === 0 ? (
                    <div className="text-sm font-medium text-gray-500 w-full text-center py-6 rounded-xl border border-dashed border-gray-200 bg-gray-50/50">
                      No availability set yet
                    </div>
                  ) : (
                    <>
                      <div className="flex gap-2 mb-4 overflow-x-auto pb-1 no-scrollbar">
                        {availableDates.map((d, i) => {
                          const isActive = selectedDate === d.fullDate;
                          return (
                            <button
                              key={i}
                              onClick={() => {
                                setSelectedDate(d.fullDate);
                                setSelectedTime(null);
                              }}
                              className={`flex flex-col items-center justify-center min-w-[58px] h-[66px] rounded-xl transition-all border flex-shrink-0 ${
                                isActive
                                  ? "bg-[#00966D] border-[#00966D] text-white shadow-md"
                                  : "bg-white border-gray-100 text-gray-600 hover:border-gray-200 hover:bg-gray-50 shadow-sm"
                              }`}
                            >
                              <span
                                className={`text-[9px] font-bold uppercase mb-1 ${
                                  isActive ? "text-green-100" : "text-gray-400"
                                }`}
                              >
                                {d.day}
                              </span>
                              <span className="text-lg font-extrabold">
                                {d.date}
                              </span>
                            </button>
                          );
                        })}
                      </div>

                      {/* Time Grid */}
                      {currentDaySlots.length === 0 ? (
                        <p className="text-xs text-gray-400 text-center py-4">
                          No slots for this date.
                        </p>
                      ) : (
                        <div className="grid grid-cols-3 gap-2">
                          {[...currentDaySlots]
                            .sort(
                              (a, b) =>
                                (parseUtcTimestamp(a.start_time)?.valueOf() ?? 0) -
                                (parseUtcTimestamp(b.start_time)?.valueOf() ?? 0),
                            )
                            .map((t, i) => {
                              const isActive = selectedTime?.id === t.id;
                              const parsedStart = parseUtcTimestamp(t.start_time);
                              if (!parsedStart) {
                                return null;
                              }
                              const startTimeMs = parsedStart.valueOf();
                              const nowMs = Date.now();

                              const isPast =
                                startTimeMs < nowMs + 2 * 60_000;
                              const slotMinuteKey = String(Math.floor(startTimeMs / 60_000));
                              const isBooked = bookedSlotMinuteKeys.has(slotMinuteKey);
                              const isDisabled = isPast || isBooked;
                              const disabledReason = isPast
                                ? 'Time elapsed'
                                : isBooked
                                  ? 'Already booked'
                                  : '';

                              const formattedTime = formatSlotStartTime(
                                t.start_time,
                              );

                              return (
                                <button
                                  key={`${t.id}-${i}`}
                                  disabled={isDisabled}
                                  onClick={() => setSelectedTime(t)}
                                  title={disabledReason || undefined}
                                  className={`py-2 px-1 rounded-lg text-[10px] font-bold transition-all border-2 ${
                                    isPast
                                      ? "border-gray-100 bg-gray-50 text-gray-300 cursor-not-allowed line-through"
                                      : isBooked
                                        ? "border-gray-100 bg-gray-50 text-gray-300 cursor-not-allowed"
                                      : isActive
                                        ? "border-[#00966D] text-[#00966D] bg-[#F4FDF7]"
                                        : "border-gray-100 bg-white text-gray-600 hover:border-gray-200 shadow-sm"
                                  }`}
                                >
                                  {formattedTime}
                                </button>
                              );
                            })}
                        </div>
                      )}
                    </>
                  )}
                </div>

                {/* Free Consultation Banner */}
                {isCurrentPkgFree && consultationBenefits && (
                  <div className="mb-4 bg-gradient-to-r from-green-50 to-emerald-50 border border-green-200 rounded-xl p-3">
                    <div className="flex items-center gap-2">
                      <Gift className="text-green-600" size={18} />
                      <div>
                        <p className="text-sm font-bold text-green-700">Free Consultation!</p>
                        <p className="text-xs text-green-600">
                          {consultationBenefits.remainingFreeConsultations} of {consultationBenefits.totalFreeConsultations} free sessions remaining
                        </p>
                      </div>
                    </div>
                  </div>
                )}

                {/* Discount Banner */}
                {!isCurrentPkgFree && consultationBenefits && consultationBenefits.maxDiscount > 0 && (
                  <div className="mb-4 bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-200 rounded-xl p-3">
                    <div className="flex items-center gap-2">
                      <Percent className="text-blue-600" size={18} />
                      <div>
                        <p className="text-sm font-bold text-blue-700">{consultationBenefits.maxDiscount}% Subscription Discount</p>
                        <p className="text-xs text-blue-600">
                          Applied automatically at checkout
                        </p>
                      </div>
                    </div>
                  </div>
                )}

                {/* CTA */}
                <div>
                  {bookingError && (
                    <p className="text-red-500 text-xs font-semibold mb-3 bg-red-50 px-3 py-2 rounded-lg border border-red-100">
                      {bookingError}
                    </p>
                  )}
                  <button
                    onClick={handleBooking}
                    disabled={availableDates.length === 0 || bookingLoading}
                    className={`w-full font-bold py-3.5 rounded-xl flex items-center justify-center gap-2.5 transition-all shadow-md text-[14px] group active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed ${
                      isCurrentPkgFree 
                        ? 'bg-gradient-to-r from-green-500 to-emerald-500 hover:from-green-600 hover:to-emerald-600 text-white'
                        : 'bg-[#00966D] hover:bg-[#007F5C] text-white'
                    }`}
                  >
                    {bookingLoading ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        {isCurrentPkgFree ? 'Booking Free Session...' : 'Redirecting to Payment...'}
                      </>
                    ) : (
                      <>
                        {isCurrentPkgFree ? (
                          <>
                            <Gift size={18} />
                            Book Free Session
                          </>
                        ) : (
                          <>
                            Confirm Booking
                            <ChevronRight
                              size={18}
                              strokeWidth={3}
                              className="transition-transform group-hover:translate-x-1"
                            />
                          </>
                        )}
                      </>
                    )}
                  </button>
                  <p className="text-center text-[10px] text-gray-400 font-medium mt-3">
                    Free cancellation up to 24 hours before the session.
                  </p>
                </div>
              </div>
            )}

            {/* Trust Badges */}
            <div className="bg-white rounded-[24px] p-5 shadow-sm border border-gray-100 flex items-center justify-between divide-x divide-gray-100">
              <div className="flex flex-col items-center flex-1 px-2">
                <ShieldCheck
                  className="text-[#00A859] mb-1.5"
                  size={22}
                  strokeWidth={1.5}
                />
                <span className="text-[9px] font-bold text-gray-400 uppercase tracking-widest text-center">
                  Verified
                </span>
              </div>
              <div className="flex flex-col items-center flex-1 px-2">
                <Zap
                  className="text-[#00A859] mb-1.5"
                  size={22}
                  strokeWidth={1.5}
                />
                <span className="text-[9px] font-bold text-gray-400 uppercase tracking-widest text-center">
                  Fast Reply
                </span>
              </div>
              <div className="flex flex-col items-center flex-1 px-2">
                <Award
                  className="text-[#00A859] mb-1.5"
                  size={22}
                  strokeWidth={1.5}
                />
                <span className="text-[9px] font-bold text-gray-400 uppercase tracking-widest text-center">
                  Top Rated
                </span>
              </div>
            </div>
          </aside>
        </div>
      </main>
      
      <Footer />
    </div>
  );
}
