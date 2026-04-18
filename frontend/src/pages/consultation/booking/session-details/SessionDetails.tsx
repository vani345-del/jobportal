import { useState, useEffect, useMemo, type ChangeEvent, type ReactNode } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Calendar,
  Circle,
  Video,
  RefreshCcw,
  X,
  Info,
  Loader2,
  AlertCircle,
  FileText,
  MessageSquare,
  CheckCircle2,
} from "lucide-react";
import { Link, useParams, useNavigate, useSearchParams } from "react-router-dom";
import axios from "axios";
import { useAuth } from "@clerk/clerk-react";
import { API_ENDPOINTS, getApiUrl } from "../../../../config/api";
import DashboardNavbar from "../../../../components/layout/DashboardNavbar";
import {
  formatUtcToLocal,
  parseUtcTimestamp,
} from '../../../../lib/dateTime';
import { useToast } from '../../../../context/ToastContext';
import { uploadConsultationResume } from '../../../resources/services/cloudinaryService';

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

const formatSlotRange = (startIso?: string) => {
  return startIso
    ? formatUtcToLocal(startIso, {
        format: "hh:mm A",
        fallback: "",
      })
    : "";
};

const toDownloadableResumeUrl = (url?: string | null) => {
  if (!url) return '';
  if (url.includes('/upload/')) {
    return url.replace('/upload/', '/upload/fl_attachment/');
  }
  return url;
};

interface SessionData {
  id: number;
  consultant: {
    consultant: {
      id?: number;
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
  resume_url?: string | null;
  consultant_message?: string | null;
  user_admin_request?: string | null;
  cancelled_by?: number | null;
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
  type AvailableSlot = {
    id: string;
    startTime: Date;
    endTime: Date;
    isBooked: boolean;
  };

  const [loading, setLoading] = useState(false);
  const [fetchingSlots, setFetchingSlots] = useState(false);
  const [availableSlots, setAvailableSlots] = useState<AvailableSlot[]>([]);
  const [selectedDateKey, setSelectedDateKey] = useState('');
  const [selectedSlotIso, setSelectedSlotIso] = useState('');
  const [monthCursor, setMonthCursor] = useState(new Date());
  const [error, setError] = useState('');
  const { getToken } = useAuth();
  const { showToast } = useToast();

  useEffect(() => {
    if (!consultantId || !serviceId) {
      setAvailableSlots([]);
      setSelectedDateKey('');
      setSelectedSlotIso('');
      setError('');
      return;
    }

    const loadSlots = async () => {
      setFetchingSlots(true);
      setError('');
      try {
        const response = await axios.get(
          getApiUrl(
            `/api/consultations/consultants/${consultantId}/services/${serviceId}/available-slots`,
          ),
          {
            params: {
              excludeBookingId: sessionId,
            },
          },
        );

        const slots = Array.isArray(response.data?.slots)
          ? response.data.slots
          : [];

        const normalizedSlots = slots
          .map((slot: any, index: number) => {
            const startTime = new Date(slot.start_time);
            const endTime = new Date(slot.end_time);
            const isBooked = Boolean(
              slot?.is_booked ?? slot?.booked ?? slot?.is_reserved ?? false,
            );

            if (
              !Number.isFinite(startTime.getTime()) ||
              !Number.isFinite(endTime.getTime())
            ) {
              return null;
            }

            return {
              id: String(slot.id ?? `${slot.start_time}-${index}`),
              startTime,
              endTime,
              isBooked,
            } as AvailableSlot;
          })
          .filter((slot: AvailableSlot | null): slot is AvailableSlot => Boolean(slot))
          .sort((a, b) => a.startTime.getTime() - b.startTime.getTime());

        setAvailableSlots(normalizedSlots);

        const thresholdMs = Date.now() + 2 * 60_000;
        const firstSelectableSlot =
          normalizedSlots.find(
            (slot) => slot.startTime.getTime() >= thresholdMs && !slot.isBooked,
          ) || null;

        const fallbackSlot = normalizedSlots[0] || null;

        if (firstSelectableSlot) {
          const dateKey = toLocalDateKey(firstSelectableSlot.startTime);
          setSelectedDateKey(dateKey);
          setSelectedSlotIso(firstSelectableSlot.startTime.toISOString());
          setMonthCursor(new Date(firstSelectableSlot.startTime));
        } else if (fallbackSlot) {
          setSelectedDateKey(toLocalDateKey(fallbackSlot.startTime));
          setSelectedSlotIso('');
          setMonthCursor(new Date(fallbackSlot.startTime));
        } else {
          setSelectedDateKey('');
          setSelectedSlotIso('');
        }
      } catch (err) {
        console.error('Failed to fetch available slots', err);
        setAvailableSlots([]);
        setSelectedDateKey('');
        setSelectedSlotIso('');
        setError('Could not load available slots. Please try again.');
      } finally {
        setFetchingSlots(false);
      }
    };

    loadSlots();
  }, [consultantId, serviceId, sessionId]);

  const dateGroups = useMemo(() => {
    const map = new Map<string, AvailableSlot[]>();
    availableSlots.forEach((slot) => {
      const key = toLocalDateKey(slot.startTime);
      const list = map.get(key) || [];
      list.push(slot);
      map.set(key, list);
    });
    return map;
  }, [availableSlots]);

  const availableDateKeys = useMemo(() => Array.from(dateGroups.keys()).sort(), [dateGroups]);

  const suggestedDates = useMemo(() => availableDateKeys.slice(0, 3), [availableDateKeys]);

  const slotsForSelectedDay = useMemo(
    () => dateGroups.get(selectedDateKey) || [],
    [dateGroups, selectedDateKey],
  );

  const miniCalendar = useMemo(() => {
    const year = monthCursor.getFullYear();
    const month = monthCursor.getMonth();
    const firstDay = new Date(year, month, 1).getDay();
    const totalDays = new Date(year, month + 1, 0).getDate();

    const cells: ReactNode[] = [];

    for (let i = 0; i < firstDay; i += 1) {
      cells.push(<div key={`blank-${i}`} className="h-8 w-8" />);
    }

    for (let day = 1; day <= totalDays; day += 1) {
      const date = new Date(year, month, day);
      const dateKey = toLocalDateKey(date);
      const isAvailable = dateGroups.has(dateKey);
      const isSelected = selectedDateKey === dateKey;

      cells.push(
        <button
          key={dateKey}
          type="button"
          onClick={() => {
            if (!isAvailable) return;

            setSelectedDateKey(dateKey);
            const firstSelectableSlot =
              (dateGroups.get(dateKey) || []).find(
                (slot) => slot.startTime.getTime() >= Date.now() + 2 * 60_000 && !slot.isBooked,
              ) || null;

            if (firstSelectableSlot) {
              setSelectedSlotIso(firstSelectableSlot.startTime.toISOString());
            } else {
              setSelectedSlotIso('');
            }
          }}
          className={`h-8 w-8 rounded-full text-xs font-semibold transition-colors ${
            isSelected
              ? 'bg-white text-emerald-700'
              : isAvailable
                ? 'text-white hover:bg-white/20'
                : 'text-white/30 cursor-not-allowed'
          }`}
        >
          {day}
        </button>,
      );
    }

    return cells;
  }, [dateGroups, monthCursor, selectedDateKey]);

  const handleConfirm = async () => {
    if (!selectedSlotIso) {
      showToast('Please select a time slot.', 'error');
      return;
    }

    try {
      setLoading(true);
      setError('');
      const token = await getToken();
      await axios.post(
        getApiUrl(API_ENDPOINTS.consultations.userReschedule),
        {
          consultation_booking_id: sessionId,
          scheduled_at: selectedSlotIso,
        },
        { headers: { Authorization: `Bearer ${token}` } },
      );
      showToast('Reschedule successful', 'success');
      onSuccess();
      onClose();
    } catch (err) {
      console.error("Failed to request reschedule", err);
      setError('Failed to reschedule session. Please try again.');
      showToast('Failed to reschedule session. Please try again.', 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[10050] bg-black/45 backdrop-blur-[2px] p-4 flex items-center justify-center"
      onClick={onClose}
    >
      <div
        className="w-full max-w-5xl bg-white rounded-3xl max-h-[calc(100vh-2rem)] overflow-y-auto shadow-[0_30px_70px_rgba(15,23,42,0.28)] grid md:grid-cols-[320px_1fr]"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="bg-gradient-to-b from-[#0CA26F] to-[#0A8E62] p-6 md:p-7 text-white">
          <div className="w-11 h-11 rounded-xl bg-white/20 flex items-center justify-center mb-4">
            <Calendar className="w-5 h-5" />
          </div>
          <h2 className="text-2xl font-bold leading-tight mb-5">
            Reschedule
            <br />
            Session
          </h2>

          <div className="rounded-2xl border border-white/25 p-4">
            <div className="flex items-center justify-between mb-3">
              <p className="text-xs font-bold uppercase tracking-wide">
                {monthCursor.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}
              </p>
              <div className="flex gap-1">
                <button
                  type="button"
                  onClick={() =>
                    setMonthCursor(
                      (prev) => new Date(prev.getFullYear(), prev.getMonth() - 1, 1),
                    )
                  }
                  className="w-7 h-7 rounded-md hover:bg-white/20 inline-flex items-center justify-center"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setMonthCursor(
                      (prev) => new Date(prev.getFullYear(), prev.getMonth() + 1, 1),
                    )
                  }
                  className="w-7 h-7 rounded-md hover:bg-white/20 inline-flex items-center justify-center"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-7 gap-1 text-center mb-2">
              {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((label) => (
                <span key={label} className="text-[10px] font-bold text-white/75">
                  {label}
                </span>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-1">{miniCalendar}</div>
          </div>
        </div>

        <div className="p-6 md:p-7 relative">
          <button
            onClick={onClose}
            className="absolute right-5 top-5 text-slate-400 hover:text-slate-600"
            aria-label="Close reschedule modal"
          >
            <X className="w-5 h-5" />
          </button>

          <h3 className="text-xl font-bold text-slate-900 mb-1">Select New Slot</h3>
          <p className="text-sm text-slate-500 mb-5">Pick a date and available time to reschedule this session.</p>

          {fetchingSlots ? (
            <div className="h-52 flex items-center justify-center">
              <Loader2 className="w-7 h-7 animate-spin text-emerald-600" />
            </div>
          ) : availableDateKeys.length === 0 ? (
            <div className="rounded-2xl bg-slate-50 border border-slate-100 p-5 text-sm text-slate-600">
              No available slots found for this consultant.
            </div>
          ) : (
            <>
              <div className="mb-6">
                <p className="text-[11px] font-bold uppercase tracking-wide text-slate-400 mb-3">Suggested Dates</p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {suggestedDates.map((dateKey) => {
                    const date = new Date(`${dateKey}T00:00:00`);
                    return (
                      <button
                        key={dateKey}
                        type="button"
                        onClick={() => {
                          setSelectedDateKey(dateKey);
                          const firstSelectableSlot =
                            (dateGroups.get(dateKey) || []).find(
                              (slot) => slot.startTime.getTime() >= Date.now() + 2 * 60_000 && !slot.isBooked,
                            ) || null;

                          if (firstSelectableSlot) {
                            setSelectedSlotIso(firstSelectableSlot.startTime.toISOString());
                          } else {
                            setSelectedSlotIso('');
                          }
                        }}
                        className={`rounded-xl border px-3 py-3 text-left transition-colors ${
                          selectedDateKey === dateKey
                            ? 'border-emerald-300 bg-emerald-50'
                            : 'border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        <p className="text-[11px] uppercase tracking-wide font-bold text-slate-500">
                          {date.toLocaleDateString(undefined, { weekday: 'short' })}
                        </p>
                        <p className="text-sm font-semibold text-slate-900">
                          {date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="mb-6">
                <p className="text-[11px] font-bold uppercase tracking-wide text-slate-400 mb-3">Available Time Slots</p>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {slotsForSelectedDay.map((slot) => {
                    const iso = slot.startTime.toISOString();
                    const selected = selectedSlotIso === iso;
                    const isPast = slot.startTime.getTime() < Date.now() + 2 * 60_000;
                    const isBooked = Boolean(slot.isBooked);
                    const isDisabled = isPast || isBooked;
                    const disabledReason = isPast
                      ? 'Time elapsed'
                      : isBooked
                        ? 'Already booked'
                        : '';

                    return (
                      <button
                        key={iso}
                        type="button"
                        disabled={isDisabled}
                        onClick={() => setSelectedSlotIso(iso)}
                        title={disabledReason || undefined}
                        className={`rounded-xl px-3 py-3 text-sm font-semibold border transition-colors ${
                          isPast
                            ? 'border-slate-100 bg-slate-50 text-slate-300 cursor-not-allowed line-through'
                            : isBooked
                              ? 'border-slate-100 bg-slate-50 text-slate-300 cursor-not-allowed'
                            : selected
                              ? 'border-emerald-500 bg-emerald-50 text-emerald-700'
                              : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        {formatSlotRange(slot.startTime.toISOString())}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="rounded-xl bg-emerald-50 border border-emerald-100 p-3 flex items-start gap-2 mb-6">
                <Info className="w-4 h-4 mt-0.5 text-emerald-700 shrink-0" />
                <p className="text-xs text-emerald-800">
                  Rescheduling updates the session for both you and your consultant instantly.
                </p>
              </div>
            </>
          )}

          {error && (
            <div className="text-sm text-red-600 bg-red-50 border border-red-100 rounded-xl px-3 py-2 mb-4">
              {error}
            </div>
          )}

          <div className="flex gap-3">
            <button
              onClick={handleConfirm}
              disabled={fetchingSlots || loading || !selectedSlotIso || availableDateKeys.length === 0}
              className="flex-1 rounded-xl bg-[#10B981] text-white py-3 font-bold hover:bg-[#0A8F61] disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? 'Saving...' : 'Confirm Reschedule'}
            </button>
            <button
              onClick={onClose}
              className="px-5 py-3 rounded-xl border border-slate-200 text-slate-600 font-semibold hover:bg-slate-50"
            >
              Cancel
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

const CancelModal = ({
  onClose,
  onReschedule,
  sessionId,
}: {
  onClose: () => void;
  onReschedule: () => void;
  sessionId: number;
}) => {
  const [loading, setLoading] = useState(false);
  const cancellationReasons = [
    'Scheduling conflict',
    'Personal emergency',
    'Technical issues',
    'Other',
  ] as const;
  const [selectedReason, setSelectedReason] = useState<(typeof cancellationReasons)[number]>('Scheduling conflict');
  const [additionalComments, setAdditionalComments] = useState('');
  const navigate = useNavigate();
  const { getToken } = useAuth();
  const { showToast } = useToast();

  const handleConfirm = async () => {
    const normalizedComments = additionalComments.trim();
    const isOtherReason = selectedReason === 'Other';
    const normalizedReason = isOtherReason
      ? `Other: ${normalizedComments}`
      : selectedReason;

    if (isOtherReason && !normalizedComments) {
      showToast('Please provide details when selecting Other.', 'error');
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
      showToast('Refund request submitted', 'success');
      navigate(`/consultation/session/${sessionId}/cancelled`);
    } catch (err) {
      console.error('Failed to request refund', err);
      showToast('Failed to submit refund request.', 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[10050] flex items-center justify-center p-4 bg-black/45 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <div
        className="font-jakarta bg-white rounded-[18px] px-5 pt-5 pb-6 max-w-[380px] w-full shadow-[0_24px_60px_rgba(15,23,42,0.28)] relative"
        onClick={(event) => event.stopPropagation()}
      >
        <button
          onClick={onClose}
          className="absolute top-5 right-5 text-[#2D312C] hover:text-black transition-colors"
          disabled={loading}
          aria-label="Close cancel modal"
        >
          <X size={19} />
        </button>

        <h2 className="text-[31px] leading-[1.08] tracking-[-0.02em] font-bold text-[#20231F]">Cancel Consultation</h2>
        <p className="text-[15px] leading-[1.35] text-[#5D635C] mt-2 mb-5">
          Please let us know why you need to cancel this session.
        </p>

        <div className="space-y-3.5 mb-5">
          {cancellationReasons.map((reason) => {
            const isSelected = selectedReason === reason;
            return (
              <button
                key={reason}
                type="button"
                disabled={loading}
                onClick={() => setSelectedReason(reason)}
                className="w-full flex items-center gap-3 text-left"
              >
                <span
                  className={`w-5 h-5 rounded-full border flex items-center justify-center transition-colors ${
                    isSelected ? 'border-[#0A8F61] bg-[#0A8F61]' : 'border-[#C8CEC7] bg-white'
                  }`}
                >
                  {isSelected ? (
                    <span className="w-2 h-2 rounded-full bg-white" />
                  ) : (
                    <Circle className="w-3 h-3 text-transparent" />
                  )}
                </span>
                <span className="text-[16px] leading-none font-medium text-[#1F231F]">{reason}</span>
              </button>
            );
          })}
        </div>

        {selectedReason === 'Other' && (
          <>
            <label className="block text-[11px] font-extrabold uppercase tracking-[0.12em] text-[#535B54] mb-2">
              Additional comments
            </label>
            <textarea
              value={additionalComments}
              onChange={(e) => setAdditionalComments(e.target.value)}
              placeholder="Please share details for Other reason..."
              disabled={loading}
              className="w-full h-[112px] rounded-[14px] bg-[#EEF0EE] border border-[#C9D0C9] px-4 py-3 text-[14px] text-[#272C27] placeholder:text-[#859188] resize-none outline-none focus:border-[#0A8F61]"
            />
          </>
        )}

        <div className="mt-6 space-y-3">
          <button
            onClick={handleConfirm}
            disabled={loading || !selectedReason}
            className="w-full h-12 rounded-[13px] bg-[#C8141A] text-white text-[16px] font-semibold hover:bg-[#ac1116] transition-colors flex items-center justify-center gap-2 disabled:opacity-60"
          >
            {loading && <Loader2 className="w-4 h-4 animate-spin" />}
            Cancel Consultation
          </button>

          <button
            onClick={onReschedule}
            disabled={loading}
            className="w-full h-12 rounded-[13px] bg-[#0A8F61] text-white text-[16px] font-semibold hover:bg-[#08744f] transition-colors disabled:opacity-60"
          >
            Reschedule Consultation
          </button>

          <button
            onClick={onClose}
            disabled={loading}
            className="w-full h-12 rounded-[13px] bg-[#DADDE1] text-[#232723] text-[16px] font-semibold hover:bg-[#cfd3d8] transition-colors"
          >
            Keep Appointment
          </button>
        </div>
      </div>
    </div>
  );
};

export default function SessionDetails() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { getToken } = useAuth();
  const { showToast } = useToast();
  
  const [session, setSession] = useState<SessionData | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeModal, setActiveModal] = useState<ModalType>("none");
  const [currentTime, setCurrentTime] = useState(() => Date.now());
  const [userNoteText, setUserNoteText] = useState('');
  const [noteSubmitting, setNoteSubmitting] = useState(false);
  const [resumeUploading, setResumeUploading] = useState(false);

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

  useEffect(() => {
    setUserNoteText(session?.notes_from_user || '');
  }, [session?.id, session?.notes_from_user]);

  useEffect(() => {
    const timer = window.setInterval(() => setCurrentTime(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const handleSaveUserNote = async () => {
    if (!session) return;

    const trimmedNote = userNoteText.trim();
    if (!trimmedNote) {
      showToast('Please add a note before saving.', 'error');
      return;
    }

    try {
      setNoteSubmitting(true);
      const token = await getToken();
      await axios.patch(
        getApiUrl(`/api/consultations/my-sessions/${session.id}/note`),
        { noteUrl: trimmedNote },
        { headers: { Authorization: `Bearer ${token}` } },
      );
      showToast('Note shared with consultant.', 'success');
      await fetchSession();
    } catch (err) {
      console.error('Failed to save note', err);
      showToast('Failed to save note. Please try again.', 'error');
    } finally {
      setNoteSubmitting(false);
    }
  };

  const handleResumeUpload = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file || !session) return;

    const hadExistingResume = Boolean(session.resume_url);

    try {
      setResumeUploading(true);
      const uploadedResumeUrl = await uploadConsultationResume(file);
      const token = await getToken();

      await axios.patch(
        getApiUrl(`/api/consultations/my-sessions/${session.id}/resume`),
        { resumeUrl: uploadedResumeUrl },
        { headers: { Authorization: `Bearer ${token}` } },
      );

      showToast(
        hadExistingResume ? 'Resume replaced successfully.' : 'Resume uploaded successfully.',
        'success',
      );
      await fetchSession();
    } catch (err) {
      console.error('Failed to upload resume', err);
      showToast('Failed to upload resume. Please try again.', 'error');
    } finally {
      setResumeUploading(false);
      event.target.value = '';
    }
  };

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
    format: 'dddd, MMM D, YYYY',
    fallback: '-',
  });
  const scheduledTimeLabel = formatUtcToLocal(session.scheduled_at, {
    format: 'h:mm A',
    fallback: '-',
  });
  const scheduledStart = parseUtcTimestamp(session.scheduled_at);

  const platformLabel = session.meeting_link
    ? session.meeting_link.includes('zoom')
      ? 'Zoom Pro HD'
      : session.meeting_link.includes('meet.google.com')
        ? 'Google Meet'
        : 'Online Meeting'
    : 'Link Pending';

  const isActionableStatus =
    session.status === ConsultationStatus.ACCEPTED ||
    session.status === ConsultationStatus.RESCHEDULED;

  const formatCountdown = (milliseconds: number) => {
    if (milliseconds <= 0) return '0s';

    const totalSeconds = Math.floor(milliseconds / 1000);
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;

    if (hours > 0) {
      return `${hours}h ${minutes}m ${seconds}s`;
    }

    if (minutes > 0) {
      return `${minutes}m ${seconds}s`;
    }

    return `${seconds}s`;
  };

  const msUntilStart = scheduledStart ? scheduledStart.valueOf() - currentTime : 0;
  const msUntilAutoConnect = msUntilStart - 10 * 60_000;

  const startsInLabel = isActionableStatus && msUntilStart > 0
    ? formatCountdown(msUntilStart)
    : '0s';

  const autoConnectLabel = isActionableStatus && msUntilStart > 0
    ? `Auto-connect: ${formatCountdown(msUntilAutoConnect)}`
    : 'Auto-connect: --';

  const hostStatusPillClass =
    session.status === ConsultationStatus.CANCELLED
      ? 'bg-red-100 text-red-700'
      : session.status === ConsultationStatus.REFUND_REQUESTED ||
          session.status === ConsultationStatus.RESCHEDULE_REQUESTED
        ? 'bg-amber-100 text-amber-700'
        : 'bg-[#E6F7ED] text-[#0A8F61]';

  const consultantUserId = Number(session.consultant?.consultant?.id || 0);
  const cancelledBy = Number(session.cancelled_by || 0);
  const consultantRequestedCancellation =
    session.status === ConsultationStatus.REFUND_REQUESTED &&
    consultantUserId > 0 &&
    cancelledBy > 0 &&
    consultantUserId === cancelledBy;

  const savedUserNote = session.notes_from_user?.trim() || '';
  const noteIsDirty = userNoteText.trim() !== savedUserNote;

  const instructionItems: Array<{ icon: 'check' | 'info'; text: string }> = [
    {
      icon: 'check',
      text: 'Join the meeting 5 minutes early to test your audio and video.',
    },
    {
      icon: 'check',
      text: 'Ensure you are in a quiet environment with a stable internet connection.',
    },
    {
      icon: 'check',
      text: 'Prepare any documents or questions you would like to discuss.',
    },
  ];

  if (session.notes_from_user?.trim()) {
    instructionItems.push({
      icon: 'info',
      text: session.notes_from_user.trim(),
    });
  }

  return (
    <div className="min-h-screen bg-[#F3F1E4] font-sans pb-16">
      <DashboardNavbar />

      <main className="max-w-[1220px] mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
        <button
          onClick={() => navigate(-1)}
          className="flex items-center gap-1 text-[#6B6F66] font-semibold text-sm mb-6 hover:text-[#4D5049] transition-colors"
        >
          <ChevronLeft className="w-4 h-4" />
          Back to Consultation
        </button>

        <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_320px] gap-6 lg:gap-8">
          <section className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-[minmax(0,1fr)_220px] gap-4">
              <div className="rounded-[18px] bg-gradient-to-r from-[#09895F] via-[#0AA26F] to-[#1CC58D] px-6 py-6 sm:px-8 sm:py-7 text-white shadow-[0_12px_30px_rgba(11,170,115,0.18)]">
                <span className="inline-flex items-center rounded-full bg-[#0B815B] px-3 py-1 text-[9px] font-extrabold tracking-[0.16em] uppercase">
                  Upcoming Consultation
                </span>
                <h1 className="mt-3 text-[30px] leading-[1.1] font-extrabold tracking-tight">
                  {session.service?.title || 'Consultation Session'}
                </h1>
                <p className="mt-1 text-sm text-white/90">
                  Session with {name}
                </p>
              </div>

              <div className="rounded-[16px] border border-[#EBECE6] border-t-[3px] border-t-[#0AA26F] bg-white px-5 py-6 text-center shadow-[0_2px_0_rgba(15,23,42,0.03)]">
                <p className="text-[10px] font-extrabold tracking-[0.16em] uppercase text-[#6E7168]">Starts In</p>
                <p className="mt-2 text-[44px] leading-none font-extrabold text-[#0A8F61] tabular-nums min-h-[48px]">
                  <span className="inline-block min-w-[170px]">{startsInLabel}</span>
                </p>
                <p className="mt-2 text-[11px] text-[#7A7E75] tabular-nums">{autoConnectLabel}</p>
              </div>
            </div>

            <div>
              <div className="flex items-center gap-3 mb-4">
                <span className="w-8 h-[3px] rounded-full bg-[#0BAA73]" />
                <h2 className="text-[36px] leading-none font-bold tracking-tight text-[#1E1E1C]">Session Host</h2>
              </div>

              <div className="rounded-2xl border border-[#EBECE6] bg-white p-5 sm:p-6 shadow-[0_2px_0_rgba(15,23,42,0.03)]">
                <div className="flex items-center gap-4 sm:gap-5">
                  <img
                    src={session.consultant?.consultant?.avatar || `https://ui-avatars.com/api/?name=${encodeURIComponent(name)}&background=random`}
                    alt={name}
                    className="w-[72px] h-[72px] rounded-[18px] object-cover bg-[#F2F3EE]"
                  />
                  <div className="min-w-0">
                    <h3 className="text-xl sm:text-2xl font-bold text-[#20201E] leading-tight truncate">{name}</h3>
                    <p className="text-[#0A8F61] text-sm sm:text-base font-semibold mt-1">{role}</p>
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <span className={`rounded-md px-2.5 py-1 text-[10px] sm:text-[11px] font-semibold ${hostStatusPillClass}`}>
                        {ConsultationStatusLabels[session.status] || 'SCHEDULED'}
                      </span>
                      <span className="rounded-md bg-[#ECEEE9] px-2.5 py-1 text-[10px] sm:text-[11px] font-semibold text-[#4A4E46]">
                        {session.duration_min} min session
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div>
              <div className="flex items-center gap-3 mb-4">
                <span className="w-8 h-[3px] rounded-full bg-[#0BAA73]" />
                <h2 className="text-[36px] leading-none font-bold tracking-tight text-[#1E1E1C]">Instructions &amp; Notes</h2>
              </div>

              <div className="rounded-2xl border border-[#EBECE6] bg-white p-5 sm:p-6 shadow-[0_2px_0_rgba(15,23,42,0.03)]">
                <div className="border-l-[3px] border-[#0BAA73] pl-4">
                  <p className="text-[10px] font-extrabold tracking-[0.16em] uppercase text-[#0A8F61] mb-4">
                    Before The Session
                  </p>
                  <ul className="space-y-3.5">
                    {instructionItems.map((item, index) => (
                      <li key={`${item.icon}-${index}`} className="flex items-start gap-2.5 text-sm leading-relaxed text-[#4A4E46]">
                        {item.icon === 'check' ? (
                          <CheckCircle2 className="w-4 h-4 mt-0.5 text-[#08A56E] shrink-0" />
                        ) : (
                          <Info className="w-4 h-4 mt-0.5 text-[#08A56E] shrink-0" />
                        )}
                        <span>{item.text}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>

            <div className="bg-white rounded-[20px] p-6 sm:p-8 shadow-sm border border-[#E5EFEA]">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 mb-3">
                    <FileText className="w-5 h-5 text-[#00A859]" />
                    <h3 className="text-lg font-bold text-[#1a1a1a]">Resume for Consultant</h3>
                  </div>

                  {session.resume_url ? (
                    <div className="rounded-xl bg-[#F4FDF7] border border-[#BDEBCC] p-4">
                      <p className="text-sm font-semibold text-[#116149]">Your resume is uploaded.</p>
                      <a
                        href={toDownloadableResumeUrl(session.resume_url)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex mt-3 items-center justify-center px-3 py-2 rounded-lg bg-white border border-[#BDEBCC] text-xs font-semibold text-[#0A8F61] hover:bg-[#ECFAF2]"
                      >
                        Download Uploaded Resume
                      </a>
                    </div>
                  ) : (
                    <div className="rounded-xl bg-amber-50 border border-amber-200 p-4 text-sm text-amber-800">
                      <p className="font-semibold mb-1">No resume uploaded yet</p>
                      <p className="text-xs text-amber-700">Upload your latest resume so the consultant can review it before the session.</p>
                    </div>
                  )}

                  <label
                    className={`mt-4 inline-flex items-center justify-center px-4 py-2.5 rounded-xl bg-[#00A859] text-white text-sm font-semibold transition-colors ${
                      resumeUploading ? 'opacity-60 cursor-wait' : 'hover:bg-[#00904C] cursor-pointer'
                    }`}
                  >
                    {resumeUploading
                      ? 'Uploading Resume...'
                      : session.resume_url
                        ? 'Replace Resume'
                        : 'Upload Resume to Consultant'}
                    <input
                      type="file"
                      accept=".pdf,.doc,.docx"
                      className="hidden"
                      onChange={handleResumeUpload}
                      disabled={resumeUploading}
                    />
                  </label>
                </div>

                <div className="min-w-0">
                  <div className="flex items-center gap-2 mb-3">
                    <MessageSquare className="w-5 h-5 text-[#00A859]" />
                    <h3 className="text-lg font-bold text-[#1a1a1a]">Note to Consultant</h3>
                  </div>

                  <textarea
                    value={userNoteText}
                    onChange={(event) => setUserNoteText(event.target.value)}
                    placeholder="Write a note for your consultant (goals, questions, context)..."
                    className="w-full h-28 rounded-xl border border-gray-200 p-3 text-sm outline-none focus:ring-2 focus:ring-[#0BAA73]/10 focus:border-[#0BAA73] resize-none"
                  />

                  <div className="mt-3 flex items-center justify-between gap-3">
                    <p className="text-xs text-gray-500">
                      {savedUserNote && !noteIsDirty ? 'Saved' : 'Not saved'}
                    </p>
                    <button
                      type="button"
                      onClick={handleSaveUserNote}
                      disabled={noteSubmitting || !userNoteText.trim() || !noteIsDirty}
                      className="px-4 py-2.5 rounded-xl bg-[#00A859] text-white text-sm font-semibold hover:bg-[#00904C] disabled:opacity-60 disabled:cursor-not-allowed"
                    >
                      {noteSubmitting ? 'Saving...' : 'Save Note'}
                    </button>
                  </div>
                </div>
              </div>
            </div>

          </section>

          <aside className="space-y-5">
            <div className="rounded-[16px] border border-[#EBECE6] bg-white px-5 py-5 shadow-[0_2px_0_rgba(15,23,42,0.03)]">
              <h3 className="text-[34px] leading-none font-bold text-[#1E1E1C] mb-5">Session Details</h3>

              <div className="space-y-3.5">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-[10px] border border-[#E9ECE3] bg-[#FAFBF8] flex items-center justify-center">
                    <Calendar className="w-4 h-4 text-[#0A8F61]" />
                  </div>
                  <div>
                    <p className="text-[9px] font-bold uppercase tracking-[0.14em] text-[#787C72]">Date</p>
                    <p className="text-sm font-bold text-[#1F211D]">{scheduledDateLabel}</p>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-[10px] border border-[#E9ECE3] bg-[#FAFBF8] flex items-center justify-center">
                    <Video className="w-4 h-4 text-[#0A8F61]" />
                  </div>
                  <div>
                    <p className="text-[9px] font-bold uppercase tracking-[0.14em] text-[#787C72]">Platform</p>
                    <p className="text-sm font-bold text-[#1F211D]">{platformLabel}</p>
                  </div>
                </div>
              </div>

              <div className="mt-5 space-y-2.5">
                {isActionableStatus && (
                  <>
                    {session.meeting_link ? (
                      <a
                        href={session.meeting_link}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="w-full h-11 rounded-xl bg-[#048A5F] hover:bg-[#06724f] text-white text-sm font-bold inline-flex items-center justify-center gap-2"
                      >
                        <Video className="w-4 h-4" /> Join Meeting
                      </a>
                    ) : (
                      <div className="w-full h-11 rounded-xl bg-gray-200 text-gray-500 text-sm font-bold inline-flex items-center justify-center gap-2 cursor-not-allowed">
                        <Video className="w-4 h-4" /> Link Pending
                      </div>
                    )}

                    <button
                      onClick={() => setActiveModal("reschedule")}
                      className="w-full h-11 rounded-xl bg-[#E6E9E7] hover:bg-[#d9ddda] text-[#20211E] text-sm font-bold inline-flex items-center justify-center gap-2"
                    >
                      <RefreshCcw className="w-4 h-4" /> re-Schedule
                    </button>

                    <button
                      onClick={() => setActiveModal("cancel")}
                      className="w-full h-11 rounded-xl border border-[#F2C9C9] text-[#D14343] hover:bg-[#FFF5F5] text-sm font-bold"
                    >
                      Cancel Consultation
                    </button>
                  </>
                )}

                {session.status === ConsultationStatus.COMPLETED && (
                  <button
                    onClick={() =>
                      navigate(
                        session.has_feedback
                          ? `/consultation/feedback/${session.id}?mode=view`
                          : `/consultation/feedback/${session.id}`,
                      )
                    }
                    className="w-full h-11 rounded-xl bg-[#048A5F] hover:bg-[#06724f] text-white text-sm font-bold"
                  >
                    {session.has_feedback ? 'View Feedback' : 'Give Review'}
                  </button>
                )}

                {!isActionableStatus &&
                  session.status !== ConsultationStatus.COMPLETED && (
                    <div className="w-full rounded-xl border border-[#E6E8E1] bg-[#F6F7F2] px-4 py-3 text-xs font-semibold text-[#5D6158]">
                      Current status: {ConsultationStatusLabels[session.status] || 'UNAVAILABLE'}
                    </div>
                  )}
              </div>

              {session.status === ConsultationStatus.RESCHEDULE_REQUESTED && (
                <div className="mt-3 flex items-start gap-2 rounded-xl bg-amber-50 border border-amber-200 px-3 py-2 text-[11px] font-semibold text-amber-700">
                  <Info className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                  Reschedule request sent. Awaiting consultant response.
                </div>
              )}

              {session.status === ConsultationStatus.REFUND_REQUESTED && (
                <div className="mt-3 flex items-start gap-2 rounded-xl bg-amber-50 border border-amber-200 px-3 py-2 text-[11px] font-semibold text-amber-700">
                  <Info className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                  {consultantRequestedCancellation
                    ? 'Consultant requested session cancellation. Admin review is pending and your refund will be processed soon.'
                    : 'Refund request submitted. Admin review in 1-2 days.'}
                </div>
              )}

              {session.status === ConsultationStatus.CANCELLED && (
                <div className="mt-3 flex items-start gap-2 rounded-xl bg-red-50 border border-red-200 px-3 py-2 text-[11px] font-semibold text-red-700">
                  <AlertCircle className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                  This session has been cancelled.
                </div>
              )}
            </div>

            {session.consultant_message && (
              <div className="rounded-[16px] border border-amber-100 bg-white px-5 py-5 shadow-[0_2px_0_rgba(15,23,42,0.03)]">
                <div className="flex items-center gap-2 mb-3">
                  <MessageSquare className="w-4 h-4 text-amber-500" />
                  <h3 className="text-[12px] font-bold uppercase tracking-[0.14em] text-[#1E1E1C]">From Consultant</h3>
                </div>
                <div className="rounded-xl bg-amber-50 border border-amber-200 p-4 mb-4">
                  <p className="text-sm text-amber-900 leading-relaxed whitespace-pre-wrap break-words">
                    {session.consultant_message}
                  </p>
                </div>

                {session.user_admin_request && (
                  <div className="flex items-center gap-2 text-xs text-gray-500 bg-gray-50 border border-gray-100 rounded-xl px-3 py-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#00A859] shrink-0" />
                    Admin request submitted
                  </div>
                )}
              </div>
            )}
          </aside>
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
          onReschedule={() => setActiveModal("reschedule")}
          sessionId={session.id}
        />
      )}
    </div>
  );
}
