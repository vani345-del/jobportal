import { useState, useEffect } from "react";
import {
  ChevronLeft,
  Calendar,
  Clock,
  Video,
  RefreshCcw,
  X,
  Info,
  Loader2,
  AlertCircle,
} from "lucide-react";
import { Link, useParams, useNavigate, useSearchParams } from "react-router-dom";
import axios from "axios";
import { useAuth } from "@clerk/clerk-react";
import { API_ENDPOINTS, getApiUrl } from "../../../../config/api";
import DashboardNavbar from "../../../../components/layout/DashboardNavbar";
import dayjs from "dayjs";
import {
  formatUtcToLocal,
  getViewerTimeZone,
  parseUtcTimestamp,
} from '../../../../lib/dateTime';
import { useToast } from '../../../../context/ToastContext';

// --- Types ---
type ModalType = "none" | "reschedule" | "cancel";

export const ConsultationStatus = {
  PENDING: 1,
  ACCEPTED: 2,
  REJECTED: 3,
  CANCELLED: 4,
  RESCHEDULED: 5,
  COMPLETED: 6,
  REFUND_REQUESTED: 7,
  RESCHEDULE_REQUESTED: 8,
} as const;

const ConsultationStatusLabels: Record<number, string> = {
  [ConsultationStatus.PENDING]: "PENDING",
  [ConsultationStatus.ACCEPTED]: "SCHEDULED",
  [ConsultationStatus.REJECTED]: "REJECTED",
  [ConsultationStatus.CANCELLED]: "CANCELLED",
  [ConsultationStatus.RESCHEDULED]: "RESCHEDULED",
  [ConsultationStatus.COMPLETED]: "COMPLETED",
  [ConsultationStatus.REFUND_REQUESTED]: "REFUND REQUESTED",
  [ConsultationStatus.RESCHEDULE_REQUESTED]: "RESCHEDULE REQUESTED",
};

const toLocalDateKey = (date: Date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

const formatSlotRange = (startIso?: string, endIso?: string) => {
  const startLabel = startIso
    ? formatUtcToLocal(startIso, {
        format: "hh:mm A",
        fallback: "",
      })
    : "";
  const endLabel = endIso
    ? formatUtcToLocal(endIso, {
        format: "hh:mm A",
        fallback: "",
      })
    : "";

  if (startLabel && endLabel) {
    return `${startLabel} - ${endLabel}`;
  }

  return startLabel || endLabel || "";
};

const viewerTimeZone = getViewerTimeZone('UTC');
const PANDA_IMAGE_URL = 'https://res.cloudinary.com/dinjlr7se/image/upload/v1775272557/articles/post-1775272554461-1775272554461.png';

interface SessionData {
  id: number;
  consultant: {
    consultant: {
      first_name: string;
      last_name: string;
      avatar: string;
    };
    current_position?: string;
  };
  service: {
    title: string;
  };
  service_id: number;
  duration_min: number;
  scheduled_at: string;
  status: number;
  meeting_link?: string | null;
  notes_from_user?: string;
  notes_for_consultant?: string;
  rescheduled_reason?: string;
  consultant_id: number;
  has_feedback?: boolean;
  user_feedback?: {
    id: number;
    rating: number;
    feedback?: string;
  } | null;
}

const RescheduleModal = ({
  onClose,
  sessionId,
  onSuccess,
  consultantId,
  serviceId,
}: {
  onClose: () => void;
  sessionId: number;
  onSuccess: () => void;
  consultantId?: number;
  serviceId?: number;
}) => {
  const [loading, setLoading] = useState(false);
  const [fetchingSlots, setFetchingSlots] = useState(false);
  const [availableSlots, setAvailableSlots] = useState<any[]>([]);
  const [selectedDate, setSelectedDate] = useState<string>("");
  const [selectedSlot, setSelectedSlot] = useState<any>(null);
  const { getToken } = useAuth();
  const { showToast } = useToast();

  useEffect(() => {
    if (consultantId && serviceId) {
      setFetchingSlots(true);
      axios
        .get(
          getApiUrl(
            `/api/consultations/consultants/${consultantId}/services/${serviceId}/available-slots`,
          ),
          {
            params: {
              excludeBookingId: sessionId,
            },
          },
        )
        .then(res => {
          const slots = Array.isArray(res.data?.slots) ? res.data.slots : [];
          setAvailableSlots(
            slots.map((slot: any, index: number) => ({
              ...slot,
              id: slot.id ?? `${slot.start_time}-${index}`,
            })),
          );
          const dates = Array.from(
            new Set(
              slots.map((slot: any) => {
                const parsed = parseUtcTimestamp(slot.start_time);
                if (!parsed) {
                  return '';
                }

                return toLocalDateKey(parsed.tz(viewerTimeZone).toDate());
              }),
            ),
          )
            .filter((dateKey) => Boolean(dateKey))
            .sort() as string[];
          if (dates.length > 0) {
            setSelectedDate(dates[0]);
          } else {
            setSelectedDate("");
            setSelectedSlot(null);
          }
        })
        .finally(() => setFetchingSlots(false));
    } else {
      setAvailableSlots([]);
      setSelectedDate("");
      setSelectedSlot(null);
    }
  }, [consultantId, serviceId, sessionId]);

  const uniqueDatesMap = new Map<string, { fullDate: string; day: string; date: string; slots: any[] }>();
  availableSlots.forEach((slot: any) => {
    const parsed = parseUtcTimestamp(slot.start_time);
    if (!parsed) return;
    const start = parsed.tz(viewerTimeZone).toDate();

    const dateStr = toLocalDateKey(start);
    if (!uniqueDatesMap.has(dateStr)) {
      const d = dayjs(dateStr);
      uniqueDatesMap.set(dateStr, {
        fullDate: dateStr,
        day: d.format("ddd"),
        date: d.date().toString(),
        slots: [],
      });
    }
    uniqueDatesMap.get(dateStr)!.slots.push(slot);
  });

  const availableDates = Array.from(uniqueDatesMap.values())
    .filter(d => {
      const dayStart = new Date(`${d.fullDate}T00:00:00`);
      const now = new Date();
      now.setHours(0, 0, 0, 0);
      return dayStart.getTime() >= now.getTime();
    })
    .sort((a, b) => a.fullDate.localeCompare(b.fullDate));

  const currentDaySlots = selectedDate ? (uniqueDatesMap.get(selectedDate)?.slots ?? []) : [];

  const handleConfirm = async () => {
    if (!selectedSlot) {
      showToast('Please select a time slot.', 'error');
      return;
    }
    try {
      setLoading(true);
      const token = await getToken();
      await axios.post(
        getApiUrl(API_ENDPOINTS.consultations.userReschedule),
        {
          consultation_booking_id: sessionId,
          scheduled_at: selectedSlot.start_time,
        },
        { headers: { Authorization: `Bearer ${token}` } },
      );
      showToast('Reschedule successful', 'success');
      onSuccess();
      onClose();
    } catch (err) {
      console.error("Failed to request reschedule", err);
      showToast('Failed to reschedule session. Please try again.', 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
      <div className="bg-white rounded-2xl max-w-lg w-full p-8 shadow-2xl relative">
        <button onClick={onClose} className="absolute top-4 right-4 text-gray-400 hover:text-gray-600">
          <X size={20} />
        </button>
        <h2 className="text-xl font-bold text-gray-900 mb-1">Select New Slot</h2>
        <p className="text-gray-500 text-xs mb-6">
          Pick a new time for your consultation.
        </p>
        
        {fetchingSlots ? (
          <div className="flex justify-center py-10">
            <Loader2 className="w-8 h-8 text-[#00A859] animate-spin" />
          </div>
        ) : availableDates.length === 0 ? (
          <div className="text-center py-10 text-gray-400 text-sm italic">
            No availability found for this consultant.
          </div>
        ) : (
          <>
            <div className="mb-6">
              <h4 className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-3">Available Dates</h4>
              <div className="flex gap-2 mb-4 overflow-x-auto pb-1 no-scrollbar">
                {availableDates.map((d, i) => {
                  const isActive = selectedDate === d.fullDate;
                  return (
                    <button
                      key={i}
                      onClick={() => { setSelectedDate(d.fullDate); setSelectedSlot(null); }}
                      className={`flex flex-col items-center justify-center min-w-[54px] h-[64px] rounded-xl transition-all border flex-shrink-0 ${
                        isActive ? "bg-[#00A859] border-[#00A859] text-white shadow-md" : "bg-white border-gray-100 text-gray-600 hover:border-gray-200"
                      }`}
                    >
                      <span className={`text-[8px] font-bold uppercase mb-1 ${isActive ? "text-green-50" : "text-gray-400"}`}>{d.day}</span>
                      <span className="text-base font-extrabold">{d.date}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="mb-8">
              <h4 className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-3">Available Times</h4>
              <div className="grid grid-cols-3 gap-2">
                {currentDaySlots.map((slot: any, i: number) => {
                  const isActive = selectedSlot?.id === slot.id;
                    const parsedStart = parseUtcTimestamp(slot.start_time);
                    if (!parsedStart) {
                      return null;
                    }

                    const isPast = parsedStart.valueOf() < Date.now() + 2 * 60_000;
                    const isDisabled = isPast;

                    const time = formatSlotRange(slot.start_time, slot.end_time);
                  return (
                    <button
                      key={i}
                        disabled={isDisabled}
                      onClick={() => setSelectedSlot(slot)}
                      className={`py-2 px-1 rounded-lg text-xs font-bold transition-all border-2 ${
                          isDisabled
                            ? "border-gray-100 bg-gray-50 text-gray-300 cursor-not-allowed line-through"
                            : isActive
                              ? "border-[#00A859] text-[#00A859] bg-[#F4FDF7]"
                              : "border-gray-100 bg-white text-gray-600 hover:border-gray-200 shadow-sm"
                      }`}
                    >
                      {time}
                    </button>
                  );
                })}
              </div>
            </div>
          </>
        )}

        <div className="flex gap-4">
          <button
            onClick={handleConfirm}
            disabled={loading || !selectedSlot}
            className="flex-1 bg-[#00A859] text-white py-3 rounded-xl font-bold hover:bg-[#00904C] transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
          >
            {loading && <Loader2 className="w-4 h-4 animate-spin" />}
            Confirm Reschedule
          </button>
          <button onClick={onClose} className="px-4 py-3 font-bold text-gray-400 hover:text-gray-600">
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
};

const CancelModal = ({
  onClose,
  sessionId,
  onSuccess,
}: {
  onClose: () => void;
  sessionId: number;
  onSuccess: () => void;
}) => {
  const [loading, setLoading] = useState(false);
  const [reason, setReason] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const { getToken } = useAuth();
  const { showToast } = useToast();

  const handleConfirm = async () => {
    const normalizedReason = reason.trim();
    if (!normalizedReason) {
      showToast('Reason is required to request a refund.', 'error');
      return;
    }

    try {
      setLoading(true);
      const token = await getToken();
      await axios.post(
        getApiUrl(API_ENDPOINTS.consultations.userRequestRefund),
        {
          consultation_booking_id: sessionId,
          refund_reason: normalizedReason,
        },
        { headers: { Authorization: `Bearer ${token}` } },
      );
      setSubmitted(true);
      showToast('Refund request submitted', 'success');
      onSuccess();
    } catch (err) {
      console.error('Failed to request refund', err);
      showToast('Failed to submit refund request.', 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
      <div className="bg-white rounded-[32px] p-8 max-w-lg w-full shadow-2xl relative">
        <button onClick={onClose} className="absolute top-4 right-4 text-gray-400 hover:text-gray-600" disabled={loading}>
          <X size={20} />
        </button>

        {!submitted ? (
          <>
            <h2 className="text-xl font-bold text-gray-900 mb-2">Cancel Consultation</h2>
            <p className="text-gray-500 text-sm mb-8">
              Submit a refund request for this cancellation. A reason is required.
            </p>

            <div className="mb-6">
              <label className="block text-xs font-bold text-gray-400 uppercase tracking-widest mb-2">
                Reason*
              </label>
              <textarea
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Explain why you need a refund"
                className="w-full h-24 bg-gray-50 border border-gray-100 rounded-xl p-4 text-sm outline-none focus:border-red-500 resize-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <button onClick={onClose} className="bg-gray-100 text-gray-800 py-3 rounded-xl font-bold hover:bg-gray-200 transition-colors" disabled={loading}>
                Go Back
              </button>
              <button
                onClick={handleConfirm}
                disabled={loading || !reason.trim()}
                className="bg-red-600 text-white py-3 rounded-xl font-bold flex items-center justify-center gap-2 hover:bg-red-700 transition-all shadow-lg shadow-red-100 disabled:opacity-60"
              >
                {loading && <Loader2 className="w-4 h-4 animate-spin" />}
                Request Refund
              </button>
            </div>
          </>
        ) : (
          <div className="text-center py-4">
            <img src={PANDA_IMAGE_URL} alt="CareerPanda" className="w-24 h-24 mx-auto object-contain" />
            <h3 className="text-lg font-bold text-gray-900 mt-2">Refund request submitted</h3>
            <p className="text-sm text-gray-500 mt-2 mb-6">Admin will review your request within 1-2 days.</p>
            <button
              onClick={onClose}
              className="bg-[#00A859] text-white px-6 py-2.5 rounded-xl font-semibold hover:bg-[#00904C] transition-colors"
            >
              Close
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export default function SessionDetails() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { getToken } = useAuth();
  
  const [session, setSession] = useState<SessionData | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeModal, setActiveModal] = useState<ModalType>("none");

  const fetchSession = async () => {
    try {
      setLoading(true);
      const token = await getToken();
      const response = await axios.get(getApiUrl(`/api/consultations/my-sessions/${id}`), {
        headers: { Authorization: `Bearer ${token}` }
      });
      setSession(response.data);
    } catch (err) {
      console.error("Failed to fetch session", err);
      setSession(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSession();
    if (searchParams.get("action") === "reschedule") {
      setActiveModal("reschedule");
    }
  }, [id, searchParams]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F9F9F4] flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-[#00A859] animate-spin" />
      </div>
    );
  }

  if (!session) {
    return (
      <div className="min-h-screen bg-[#F9F9F4] flex flex-col items-center justify-center gap-4">
        <h1 className="text-2xl font-bold text-gray-800">Session not found</h1>
        <Link to="/consultation" className="text-[#00A859] font-bold">Back to Explore</Link>
      </div>
    );
  }

  const name = `${session.consultant?.consultant?.first_name || ''} ${session.consultant?.consultant?.last_name || ''}`.trim() || 'Consultant';
  const role = session.consultant?.current_position || 'Career Expert';
  const scheduledDateLabel = formatUtcToLocal(session.scheduled_at, {
    format: 'MMM D, YYYY',
    fallback: '-',
  });
  const scheduledTimeLabel = formatUtcToLocal(session.scheduled_at, {
    format: 'h:mm A',
    fallback: '-',
  });

  return (
    <div className="min-h-screen bg-[#F9F9F4] font-sans pb-20">
      <DashboardNavbar />

      <main className="max-w-[1100px] mx-auto px-6 py-10">
        <button
          onClick={() => navigate(-1)}
          className="flex items-center gap-1 text-[#00A859] font-bold text-sm mb-6 hover:text-[#00904C] transition-colors"
        >
          <ChevronLeft className="w-4 h-4" />
          Back
        </button>

        <h1 className="text-3xl font-bold text-[#1a1a1a] mb-1">Consultation Details</h1>
        <p className="text-gray-400 text-[15px] mb-10">Review and manage your upcoming session.</p>

        <div className="space-y-8">
          <div className="bg-white rounded-[24px] overflow-hidden shadow-sm border border-gray-100">
            <div className="h-[100px] bg-[#E9F7F2]" />
            <div className="px-8 pb-8">
              <div className="flex items-start justify-between -mt-12">
                <div className="flex gap-7 w-full">
                  <div className="relative w-32 h-32 shrink-0">
                    <div className="w-full h-full rounded-[28px] border-[6px] border-white overflow-hidden shadow-sm bg-white">
                      <img
                        src={session.consultant?.consultant?.avatar || `https://ui-avatars.com/api/?name=${encodeURIComponent(name)}&background=random`}
                        alt={name}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className={`absolute -bottom-2 left-1/2 -translate-x-1/2 text-white text-[10px] font-bold px-4 py-1.5 rounded-lg shadow-md whitespace-nowrap border-2 border-white z-10 ${
                      session.status === ConsultationStatus.CANCELLED ? "bg-red-500" : 
                      session.status === ConsultationStatus.RESCHEDULE_REQUESTED ||
                      session.status === ConsultationStatus.REFUND_REQUESTED
                        ? "bg-amber-500"
                        : "bg-[#00A859]"
                    }`}>
                      {ConsultationStatusLabels[session.status] || "CONFIRMED"}
                    </div>
                  </div>

                  <div className="mt-14 flex-1">
                    <div className="flex items-start justify-between">
                      <div>
                        <h2 className="text-2xl font-bold text-[#1a1a1a]">{name}</h2>
                        <p className="text-[#00A859] font-semibold text-[15px] mt-1">{role}</p>
                        <p className="text-gray-500 text-sm mt-1">{session.service?.title}</p>
                      </div>
                      <div className="bg-[#EBF1FF] text-[#4F46E5] text-[10px] font-bold px-4 py-2 rounded-lg">
                        {session.duration_min} MIN SESSION
                      </div>
                    </div>

                    <div className="mt-6 py-4 border-t border-b border-gray-100 flex items-center gap-20">
                      <div className="flex items-center gap-4">
                        <div className="bg-[#F6F8FA] p-3 rounded-xl border border-gray-100">
                          <Calendar className="w-5 h-5 text-gray-400" />
                        </div>
                        <div className="flex flex-col">
                          <span className="text-[10px] text-gray-400 font-bold uppercase tracking-widest">Date</span>
                          <span className="font-bold text-[#1a1a1a] text-base">{scheduledDateLabel}</span>
                        </div>
                      </div>

                      <div className="flex items-center gap-4">
                        <div className="bg-[#F6F8FA] p-3 rounded-xl border border-gray-100">
                          <Clock className="w-5 h-5 text-gray-400" />
                        </div>
                        <div className="flex flex-col">
                          <span className="text-[10px] text-gray-400 font-bold uppercase tracking-widest">Time</span>
                          <span className="font-bold text-[#1a1a1a] text-base">{scheduledTimeLabel}</span>
                        </div>
                      </div>
                    </div>

                    <div className="mt-6 flex items-center gap-4">
                      {(session.status === ConsultationStatus.ACCEPTED ||
                        session.status === ConsultationStatus.RESCHEDULED) && (
                        <>
                          {session.meeting_link ? (
                            <a
                              href={session.meeting_link}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="bg-[#00A859] hover:bg-[#00904C] text-white px-10 py-3 rounded-xl font-bold flex items-center justify-center gap-3 transition-colors shadow-sm"
                            >
                              <Video className="w-5 h-5" /> Join Meeting
                            </a>
                          ) : (
                            <div className="bg-gray-100 text-gray-400 px-10 py-3 rounded-xl font-bold flex items-center justify-center gap-3 cursor-not-allowed">
                              <Video className="w-5 h-5" /> Link Pending
                            </div>
                          )}
                          <button
                            onClick={() => setActiveModal("reschedule")}
                            className="bg-[#EDF1F5] hover:bg-[#E2E8F0] text-[#1a1a1a] px-8 py-3 rounded-xl font-bold flex items-center justify-center gap-2 transition-colors"
                          >
                            <RefreshCcw className="w-4 h-4" /> Reschedule
                          </button>
                          <button
                            onClick={() => setActiveModal("cancel")}
                            className="bg-white border-2 border-red-100 text-red-500 hover:bg-red-50 px-8 py-3 rounded-xl font-bold transition-colors"
                          >
                            Cancel
                          </button>
                        </>
                      )}

                      {session.status === ConsultationStatus.COMPLETED && (
                        <div className="flex items-center gap-3 bg-[#F4FDF7] text-[#065F46] px-6 py-3 rounded-xl border border-[#D1FADF] font-semibold w-full justify-between">
                          <span>This consultation is completed. Please share your feedback.</span>
                          <button
                            onClick={() =>
                              navigate(
                                session.has_feedback
                                  ? `/consultation/feedback/${session.id}?mode=view`
                                  : `/consultation/feedback/${session.id}`,
                              )
                            }
                            className="bg-[#00A859] hover:bg-[#00904C] text-white px-5 py-2 rounded-lg font-bold transition-colors"
                          >
                            {session.has_feedback ? 'View Feedback' : 'Give Review'}
                          </button>
                        </div>
                      )}
                      
                      {session.status === ConsultationStatus.RESCHEDULE_REQUESTED && (
                        <div className="flex items-center gap-3 bg-amber-50 text-amber-700 px-6 py-3 rounded-xl border border-amber-100 font-bold w-full">
                          <Info className="w-4 h-4 shrink-0" />
                          Reschedule request sent. Awaiting consultant's response.
                        </div>
                      )}

                      {session.status === ConsultationStatus.REFUND_REQUESTED && (
                        <div className="flex items-center gap-3 bg-amber-50 text-amber-700 px-6 py-3 rounded-xl border border-amber-100 font-bold w-full">
                          <Info className="w-4 h-4 shrink-0" />
                          Refund request submitted. Admin will review your request within 1-2 days.
                        </div>
                      )}

                      {session.status === ConsultationStatus.CANCELLED && (
                        <div className="flex items-center gap-3 bg-red-50 text-red-700 px-6 py-3 rounded-xl border border-red-100 font-bold w-full">
                          <AlertCircle className="w-4 h-4 shrink-0" />
                          This session has been cancelled.
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-[24px] p-8 shadow-sm border border-gray-100">
            <h3 className="text-xl font-bold text-[#1a1a1a] mb-6">Instructions</h3>
            <ul className="space-y-4 text-gray-500 text-[15px]">
              <li className="flex items-start gap-2">• Join the meeting 5 minutes early to test your audio and video.</li>
              <li className="flex items-start gap-2">• Ensure you are in a quiet environment with a stable internet connection.</li>
              <li className="flex items-start gap-2">• Prepare any documents or questions you'd like to discuss.</li>
            </ul>
          </div>
        </div>
      </main>

      {activeModal === "reschedule" && (
        <RescheduleModal
          onClose={() => setActiveModal("none")}
          sessionId={session.id}
          consultantId={session.consultant_id}
          serviceId={session.service_id}
          onSuccess={fetchSession}
        />
      )}
      {activeModal === "cancel" && (
        <CancelModal
          onClose={() => setActiveModal("none")}
          sessionId={session.id}
          onSuccess={fetchSession}
        />
      )}
    </div>
  );
}
