import { useAuth } from '@clerk/clerk-react';
import axios from 'axios';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Ban,
  CheckCircle2,
  ChevronDown,
  Clock3,
  Eye,
  Filter,
  Loader2,
  RefreshCcw,
  Search,
  X,
} from 'lucide-react';
import DashboardNavbar from '../../../components/layout/DashboardNavbar';
import { API_ENDPOINTS, getApiUrl } from '../../../config/api';
import { useToast } from '../../../context/ToastContext';
import { formatUtcToLocal, parseUtcTimestamp } from '../../../lib/dateTime';

type ApprovalTab = 'all' | 'pending' | 'history';
type HistoryStatusFilter = 'ALL' | 'APPROVED' | 'REJECTED' | 'RESCHEDULED';
type RequestStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'RESCHEDULED';
type ActionLoading = 'approve' | 'deny' | 'reschedule' | null;

interface AdminSession {
  id: number;
  consultant_id: number;
  service_id: number;
  scheduled_at: string;
  duration_min: number;
  status: number;
  paid_amount: number | string;
  user?: {
    first_name?: string;
    last_name?: string;
    email?: string;
  };
  consultant?: {
    consultant?: {
      first_name?: string;
      last_name?: string;
      email?: string;
    };
  };
  service?: {
    service?: string;
    title?: string;
  };
}

interface TimelineItem {
  key: string;
  label: string;
  timestamp: string;
  description: string;
}

interface RefundRequestRecord {
  id: number;
  case_id: string;
  status: RequestStatus;
  status_code: number;
  refund_type: string;
  refund_reason: string;
  requested_on: string;
  updated_on: string;
  consultation: {
    id: number;
    scheduled_at: string;
    duration_min: number;
    status: number;
    paid_amount: number;
    service?: {
      id: number;
      title: string;
    };
  } | null;
  student: {
    name: string;
    email: string | null;
  };
  consultant: {
    profile_id: number;
    name: string;
    current_position: string | null;
  };
  timeline: TimelineItem[];
}

interface ApiCollectionResponse<T> {
  data?: T[];
}

interface SlotItem {
  id: string;
  start_time: string;
  end_time: string;
}

const SESSION_STATUS_LABELS: Record<number, string> = {
  1: 'Pending',
  2: 'Scheduled',
  3: 'Rejected',
  4: 'Cancelled',
  5: 'Rescheduled',
  6: 'Completed',
  7: 'Refund Requested',
  8: 'Reschedule Requested',
};

const sessionStatusChip = (status: number) => {
  if (status === 6) return 'bg-emerald-50 text-emerald-700 border border-emerald-100';
  if (status === 2 || status === 5) return 'bg-sky-50 text-sky-700 border border-sky-100';
  if (status === 4 || status === 3) return 'bg-rose-50 text-rose-700 border border-rose-100';
  if (status === 7 || status === 8 || status === 1) {
    return 'bg-amber-50 text-amber-700 border border-amber-100';
  }
  return 'bg-slate-100 text-slate-700 border border-slate-200';
};

const requestStatusChip = (status: RequestStatus) => {
  if (status === 'APPROVED') return 'bg-emerald-50 text-emerald-700 border border-emerald-100';
  if (status === 'REJECTED') return 'bg-rose-50 text-rose-700 border border-rose-100';
  if (status === 'RESCHEDULED') return 'bg-sky-50 text-sky-700 border border-sky-100';
  return 'bg-amber-50 text-amber-700 border border-amber-100';
};

const asDateKey = (iso: string) => {
  const parsed = parseUtcTimestamp(iso)?.toDate();
  if (!parsed) return '';
  const y = parsed.getFullYear();
  const m = String(parsed.getMonth() + 1).padStart(2, '0');
  const d = String(parsed.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

const getStudentName = (session: AdminSession) => {
  const first = session.user?.first_name || '';
  const last = session.user?.last_name || '';
  const full = `${first} ${last}`.trim();
  return full || 'Student';
};

const getConsultantName = (session: AdminSession) => {
  const first = session.consultant?.consultant?.first_name || '';
  const last = session.consultant?.consultant?.last_name || '';
  const full = `${first} ${last}`.trim();
  return full || 'Consultant';
};

const getServiceName = (session: AdminSession) => {
  return session.service?.service || session.service?.title || 'Consultation';
};

export default function Approvals() {
  const { getToken } = useAuth();
  const { showToast } = useToast();

  const [activeTab, setActiveTab] = useState<ApprovalTab>('all');
  const [loading, setLoading] = useState(true);
  const [searchValue, setSearchValue] = useState('');

  const [sessions, setSessions] = useState<AdminSession[]>([]);
  const [pendingRequests, setPendingRequests] = useState<RefundRequestRecord[]>([]);
  const [historyRequests, setHistoryRequests] = useState<RefundRequestRecord[]>([]);

  const [historyStatus, setHistoryStatus] = useState<HistoryStatusFilter>('ALL');
  const [historyDate, setHistoryDate] = useState('');

  const [selectedSession, setSelectedSession] = useState<AdminSession | null>(null);
  const [selectedRequest, setSelectedRequest] = useState<RefundRequestRecord | null>(null);

  const [rescheduleRequest, setRescheduleRequest] = useState<RefundRequestRecord | null>(null);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [availableSlots, setAvailableSlots] = useState<SlotItem[]>([]);
  const [selectedSlotDate, setSelectedSlotDate] = useState('');
  const [selectedSlot, setSelectedSlot] = useState('');

  const [actionLoading, setActionLoading] = useState<ActionLoading>(null);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const token = await getToken();
      const headers = { Authorization: `Bearer ${token}` };

      const [sessionsRes, pendingRes, historyRes] = await Promise.all([
        axios.get<ApiCollectionResponse<AdminSession>>(
          getApiUrl(API_ENDPOINTS.consultations.adminSessions),
          {
            headers,
            params: {
              search: searchValue.trim() || undefined,
              limit: 200,
              page: 1,
            },
          },
        ),
        axios.get<ApiCollectionResponse<RefundRequestRecord>>(
          getApiUrl(API_ENDPOINTS.consultations.adminRefundRequests),
          {
            headers,
            params: {
              status: 'pending',
              search: searchValue.trim() || undefined,
              limit: 200,
              page: 1,
            },
          },
        ),
        axios.get<ApiCollectionResponse<RefundRequestRecord>>(
          getApiUrl(API_ENDPOINTS.consultations.adminRefundRequests),
          {
            headers,
            params: {
              status: historyStatus === 'ALL' ? undefined : historyStatus.toLowerCase(),
              date: historyDate || undefined,
              search: searchValue.trim() || undefined,
              limit: 200,
              page: 1,
            },
          },
        ),
      ]);

      setSessions(Array.isArray(sessionsRes.data?.data) ? sessionsRes.data.data : []);
      setPendingRequests(Array.isArray(pendingRes.data?.data) ? pendingRes.data.data : []);
      setHistoryRequests(Array.isArray(historyRes.data?.data) ? historyRes.data.data : []);
    } catch (error) {
      console.error('[AdminApprovals] failed to load consultation approval data', error);
      showToast('Failed to load approval data.', 'error');
    } finally {
      setLoading(false);
    }
  }, [getToken, historyDate, historyStatus, searchValue, showToast]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const tabs = [
    { key: 'all' as const, label: 'All Sessions', count: sessions.length },
    { key: 'pending' as const, label: 'Pending Requests', count: pendingRequests.length },
    { key: 'history' as const, label: 'Approval History', count: historyRequests.length },
  ];

  const groupedSlots = useMemo(() => {
    const map = new Map<string, SlotItem[]>();

    availableSlots.forEach((slot) => {
      const key = asDateKey(slot.start_time);
      if (!key) return;
      const prev = map.get(key) || [];
      prev.push(slot);
      map.set(key, prev);
    });

    return map;
  }, [availableSlots]);

  const slotDates = useMemo(() => Array.from(groupedSlots.keys()).sort(), [groupedSlots]);
  const slotsForActiveDate = selectedSlotDate ? groupedSlots.get(selectedSlotDate) || [] : [];

  const openReschedulePicker = async (request: RefundRequestRecord) => {
    if (!request.consultation?.id) {
      showToast('Consultation details are missing for this request.', 'error');
      return;
    }

    const consultantProfileId = Number(request.consultant?.profile_id || 0);
    const serviceId = Number(request.consultation?.service?.id || 0);

    if (!consultantProfileId || !serviceId) {
      showToast('Unable to load slots for this request.', 'error');
      return;
    }

    setRescheduleRequest(request);
    setLoadingSlots(true);
    setAvailableSlots([]);
    setSelectedSlot('');
    setSelectedSlotDate('');

    try {
      const response = await axios.get(
        getApiUrl(
          `/api/consultations/consultants/${consultantProfileId}/services/${serviceId}/available-slots`,
        ),
        {
          params: {
            excludeBookingId: request.consultation.id,
          },
        },
      );

      const slots = Array.isArray(response.data?.slots) ? (response.data.slots as SlotItem[]) : [];
      setAvailableSlots(slots);

      if (slots.length > 0) {
        const firstDate = asDateKey(slots[0].start_time);
        setSelectedSlotDate(firstDate);
        setSelectedSlot(slots[0].start_time);
      }
    } catch (error) {
      console.error('[AdminApprovals] failed to load available slots', error);
      showToast('Failed to load slots.', 'error');
    } finally {
      setLoadingSlots(false);
    }
  };

  const closeReschedulePicker = () => {
    if (actionLoading === 'reschedule') return;
    setRescheduleRequest(null);
    setAvailableSlots([]);
    setSelectedSlotDate('');
    setSelectedSlot('');
  };

  const handleApprove = async () => {
    if (!selectedRequest) return;

    setActionLoading('approve');
    try {
      const token = await getToken();
      await axios.post(
        getApiUrl(API_ENDPOINTS.consultations.adminRefundApprove),
        { request_id: selectedRequest.id },
        { headers: { Authorization: `Bearer ${token}` } },
      );

      showToast('Refund approved', 'success');
      setSelectedRequest(null);
      await fetchData();
    } catch (error) {
      console.error('[AdminApprovals] failed to approve refund', error);
      showToast('Failed to approve refund.', 'error');
    } finally {
      setActionLoading(null);
    }
  };

  const handleDeny = async () => {
    if (!selectedRequest) return;

    setActionLoading('deny');
    try {
      const token = await getToken();
      await axios.post(
        getApiUrl(API_ENDPOINTS.consultations.adminRefundDeny),
        { request_id: selectedRequest.id },
        { headers: { Authorization: `Bearer ${token}` } },
      );

      showToast('Request denied', 'success');
      setSelectedRequest(null);
      await fetchData();
    } catch (error) {
      console.error('[AdminApprovals] failed to deny request', error);
      showToast('Failed to deny request.', 'error');
    } finally {
      setActionLoading(null);
    }
  };

  const handleConfirmReschedule = async () => {
    if (!rescheduleRequest?.id || !selectedSlot) return;

    setActionLoading('reschedule');
    try {
      const token = await getToken();
      await axios.post(
        getApiUrl(API_ENDPOINTS.consultations.adminRefundReschedule),
        {
          request_id: rescheduleRequest.id,
          scheduled_at: selectedSlot,
        },
        { headers: { Authorization: `Bearer ${token}` } },
      );

      showToast('Session rescheduled', 'success');
      closeReschedulePicker();
      setSelectedRequest(null);
      await fetchData();
    } catch (error) {
      console.error('[AdminApprovals] failed to reschedule request', error);
      showToast('Failed to reschedule request.', 'error');
    } finally {
      setActionLoading(null);
    }
  };

  return (
    <div className="min-h-screen bg-[#F3F1E4]">
      <DashboardNavbar />

      <main className="max-w-330 mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <section className="mb-6">
          <h1 className="text-[42px] leading-tight font-bold text-[#1F2937] font-jakarta">Verification Center</h1>
          <p className="text-sm text-slate-500 mt-1 font-jakarta">Manage consultation approvals and refund quality.</p>
        </section>

        <section className="mb-5 flex flex-wrap items-center gap-2 rounded-xl bg-white p-1 shadow-sm border border-[#EBECF0] max-w-145">
          {tabs.map((tab) => (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              className={`px-4 py-2 rounded-lg text-sm font-semibold transition-colors font-jakarta ${
                activeTab === tab.key ? 'bg-[#00A16A] text-white' : 'text-slate-500 hover:text-slate-700'
              }`}
            >
              {tab.label}
              <span
                className={`ml-2 px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
                  activeTab === tab.key ? 'bg-white/20 text-white' : 'bg-[#E8F7F0] text-[#00A16A]'
                }`}
              >
                {tab.count}
              </span>
            </button>
          ))}
        </section>

        <section className="mb-6 grid grid-cols-1 lg:grid-cols-[1fr_auto] gap-3 items-center">
          <div className="relative max-w-105">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 w-4 h-4" />
            <input
              value={searchValue}
              onChange={(event) => setSearchValue(event.target.value)}
              placeholder="Search students, consultants, or tags..."
              className="w-full h-10 rounded-lg border border-slate-200 bg-white pl-9 pr-3 text-sm outline-none focus:border-[#00A16A]"
            />
          </div>

          <div className="flex items-center gap-2 flex-wrap justify-start lg:justify-end">
            {activeTab === 'history' && (
              <>
                <div className="relative">
                  <select
                    value={historyStatus}
                    onChange={(event) => setHistoryStatus(event.target.value as HistoryStatusFilter)}
                    className="h-10 rounded-lg border border-slate-200 bg-white px-3 pr-8 text-sm text-slate-700 appearance-none"
                  >
                    <option value="ALL">All Status</option>
                    <option value="APPROVED">Approved</option>
                    <option value="REJECTED">Denied</option>
                    <option value="RESCHEDULED">Rescheduled</option>
                  </select>
                  <ChevronDown className="w-4 h-4 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>

                <input
                  type="date"
                  value={historyDate}
                  onChange={(event) => setHistoryDate(event.target.value)}
                  className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-700"
                />
              </>
            )}

            <button
              onClick={fetchData}
              className="h-10 px-4 rounded-lg border border-slate-200 bg-white text-sm font-semibold text-slate-600 inline-flex items-center gap-2"
            >
              <Filter className="w-4 h-4" />
              Refresh
            </button>
          </div>
        </section>

        <section className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
          {loading ? (
            <div className="h-72 flex items-center justify-center">
              <Loader2 className="w-8 h-8 animate-spin text-[#00A16A]" />
            </div>
          ) : (
            <>
              {activeTab === 'all' && (
                <div className="overflow-x-auto">
                  <table className="min-w-full text-sm">
                    <thead className="bg-slate-50 text-slate-500 uppercase text-[11px] tracking-wide">
                      <tr>
                        <th className="text-left px-5 py-3">Student Name</th>
                        <th className="text-left px-5 py-3">Consultant</th>
                        <th className="text-left px-5 py-3">Date & Time</th>
                        <th className="text-left px-5 py-3">Status</th>
                        <th className="text-right px-5 py-3">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {sessions.length === 0 && (
                        <tr>
                          <td colSpan={5} className="px-5 py-10 text-center text-slate-400">
                            No sessions found.
                          </td>
                        </tr>
                      )}

                      {sessions.map((session) => (
                        <tr key={session.id} className="hover:bg-slate-50/70">
                          <td className="px-5 py-3 font-semibold text-slate-900">{getStudentName(session)}</td>
                          <td className="px-5 py-3 text-slate-700">{getConsultantName(session)}</td>
                          <td className="px-5 py-3 text-slate-700">
                            {formatUtcToLocal(session.scheduled_at, {
                              format: 'MMM D, YYYY, hh:mm A',
                              fallback: '-',
                            })}
                          </td>
                          <td className="px-5 py-3">
                            <span
                              className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wide ${sessionStatusChip(
                                Number(session.status || 0),
                              )}`}
                            >
                              {SESSION_STATUS_LABELS[Number(session.status || 0)] || 'Unknown'}
                            </span>
                          </td>
                          <td className="px-5 py-3 text-right">
                            <button
                              onClick={() => setSelectedSession(session)}
                              className="inline-flex items-center gap-1.5 text-[#00A16A] font-semibold hover:underline"
                            >
                              <Eye className="w-4 h-4" />
                              View Details
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {activeTab === 'pending' && (
                <div className="overflow-x-auto">
                  <table className="min-w-full text-sm">
                    <thead className="bg-slate-50 text-slate-500 uppercase text-[11px] tracking-wide">
                      <tr>
                        <th className="text-left px-5 py-3">Case ID</th>
                        <th className="text-left px-5 py-3">Student</th>
                        <th className="text-left px-5 py-3">Consultant</th>
                        <th className="text-left px-5 py-3">Requested On</th>
                        <th className="text-left px-5 py-3">Type</th>
                        <th className="text-left px-5 py-3">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {pendingRequests.length === 0 && (
                        <tr>
                          <td colSpan={6} className="px-5 py-10 text-center text-slate-400">
                            No pending requests.
                          </td>
                        </tr>
                      )}

                      {pendingRequests.map((request) => (
                        <tr
                          key={request.id}
                          className="hover:bg-slate-50/70 cursor-pointer"
                          onClick={() => setSelectedRequest(request)}
                        >
                          <td className="px-5 py-3 font-semibold text-slate-900">{request.case_id}</td>
                          <td className="px-5 py-3 text-slate-700">{request.student.name}</td>
                          <td className="px-5 py-3 text-slate-700">{request.consultant.name}</td>
                          <td className="px-5 py-3 text-slate-700">
                            {formatUtcToLocal(request.requested_on, {
                              format: 'MMM D, YYYY, hh:mm A',
                              fallback: '-',
                            })}
                          </td>
                          <td className="px-5 py-3 text-slate-700">{request.refund_type}</td>
                          <td className="px-5 py-3">
                            <span
                              className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wide ${requestStatusChip(
                                request.status,
                              )}`}
                            >
                              {request.status}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {activeTab === 'history' && (
                <div className="overflow-x-auto">
                  <table className="min-w-full text-sm">
                    <thead className="bg-slate-50 text-slate-500 uppercase text-[11px] tracking-wide">
                      <tr>
                        <th className="text-left px-5 py-3">Case ID</th>
                        <th className="text-left px-5 py-3">Student</th>
                        <th className="text-left px-5 py-3">Action Date</th>
                        <th className="text-left px-5 py-3">Type</th>
                        <th className="text-left px-5 py-3">Status</th>
                        <th className="text-right px-5 py-3">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {historyRequests.length === 0 && (
                        <tr>
                          <td colSpan={6} className="px-5 py-10 text-center text-slate-400">
                            No approval history found.
                          </td>
                        </tr>
                      )}

                      {historyRequests.map((request) => (
                        <tr key={request.id} className="hover:bg-slate-50/70">
                          <td className="px-5 py-3 font-semibold text-slate-900">{request.case_id}</td>
                          <td className="px-5 py-3 text-slate-700">{request.student.name}</td>
                          <td className="px-5 py-3 text-slate-700">
                            {formatUtcToLocal(request.updated_on || request.requested_on, {
                              format: 'MMM D, YYYY, hh:mm A',
                              fallback: '-',
                            })}
                          </td>
                          <td className="px-5 py-3 text-slate-700">{request.refund_type}</td>
                          <td className="px-5 py-3">
                            <span
                              className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wide ${requestStatusChip(
                                request.status,
                              )}`}
                            >
                              {request.status}
                            </span>
                          </td>
                          <td className="px-5 py-3 text-right">
                            <button
                              onClick={() => setSelectedRequest(request)}
                              className="inline-flex items-center gap-1.5 text-[#00A16A] font-semibold hover:underline"
                            >
                              <Eye className="w-4 h-4" />
                              View Details
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          )}
        </section>
      </main>

      {selectedSession && (
        <div className="fixed inset-0 z-50 bg-black/45 backdrop-blur-[1px] p-4 flex items-center justify-center">
          <div className="w-full max-w-xl rounded-2xl bg-white shadow-2xl border border-slate-100 p-6 relative">
            <button
              onClick={() => setSelectedSession(null)}
              className="absolute right-4 top-4 text-slate-400 hover:text-slate-600"
            >
              <X className="w-5 h-5" />
            </button>

            <h3 className="text-xl font-bold text-slate-900 mb-4">Session Details</h3>

            <div className="space-y-3 text-sm text-slate-700">
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Student</span>
                <span className="font-semibold">{getStudentName(selectedSession)}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Consultant</span>
                <span className="font-semibold">{getConsultantName(selectedSession)}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Service</span>
                <span className="font-semibold">{getServiceName(selectedSession)}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Date & Time</span>
                <span className="font-semibold">
                  {formatUtcToLocal(selectedSession.scheduled_at, {
                    format: 'MMM D, YYYY, hh:mm A',
                    fallback: '-',
                  })}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Duration</span>
                <span className="font-semibold">{selectedSession.duration_min} mins</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Status</span>
                <span className="font-semibold">
                  {SESSION_STATUS_LABELS[Number(selectedSession.status || 0)] || 'Unknown'}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {selectedRequest && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[1px] p-4 flex items-center justify-center">
          <div className="w-full max-w-5xl rounded-3xl bg-white shadow-2xl border border-slate-100 p-6 md:p-7 relative transition-all duration-200">
            <button
              onClick={() => setSelectedRequest(null)}
              className="absolute right-5 top-5 text-slate-400 hover:text-slate-600"
            >
              <X className="w-5 h-5" />
            </button>

            <h2 className="text-2xl font-bold text-slate-900 mb-1">Requests for Reschedule or Refund</h2>
            <p className="text-sm text-slate-500 mb-6">Manage pending disputes and session modifications with clear oversight.</p>

            <div className="rounded-xl border border-dashed border-[#3B82F6] p-4 mb-6">
              <div className="flex items-start justify-between gap-3 flex-wrap">
                <div>
                  <p className="text-xs text-slate-500 font-semibold uppercase tracking-wide mb-1">Case ID</p>
                  <p className="text-lg font-bold text-slate-900">{selectedRequest.case_id}</p>
                  <p className="text-xs text-slate-500 mt-1">
                    Requested by {selectedRequest.student.name} -{' '}
                    {formatUtcToLocal(selectedRequest.requested_on, {
                      format: 'MMM D, YYYY, hh:mm A',
                      fallback: '-',
                    })}
                  </p>
                </div>
                <span
                  className={`px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wide ${requestStatusChip(
                    selectedRequest.status,
                  )}`}
                >
                  {selectedRequest.status}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-5 mb-6">
              <div className="rounded-2xl border border-slate-100 p-4 bg-[#FAFBFC]">
                <p className="text-xs font-bold uppercase tracking-wide text-slate-400 mb-2">Chat / Reason</p>
                <p className="text-sm text-slate-700 leading-relaxed">{selectedRequest.refund_reason || 'No additional reason shared.'}</p>
              </div>

              <div className="rounded-2xl border border-slate-100 p-4 bg-white">
                <p className="text-xs font-bold uppercase tracking-wide text-slate-400 mb-3">Session Info</p>
                <div className="space-y-2 text-sm text-slate-700">
                  <p>
                    <span className="text-slate-500">Student:</span> {selectedRequest.student.name}
                  </p>
                  <p>
                    <span className="text-slate-500">Consultant:</span> {selectedRequest.consultant.name}
                  </p>
                  <p>
                    <span className="text-slate-500">Service:</span> {selectedRequest.consultation?.service?.title || 'Consultation'}
                  </p>
                  <p>
                    <span className="text-slate-500">Date:</span>{' '}
                    {selectedRequest.consultation
                      ? formatUtcToLocal(selectedRequest.consultation.scheduled_at, {
                          format: 'MMM D, YYYY, hh:mm A',
                          fallback: '-',
                        })
                      : '-'}
                  </p>
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-100 p-4 mb-6 bg-white">
              <p className="text-xs font-bold uppercase tracking-wide text-slate-400 mb-3">System Activity Timeline</p>
              <div className="space-y-3">
                {selectedRequest.timeline?.length ? (
                  selectedRequest.timeline.map((item) => (
                    <div key={item.key} className="flex items-start gap-3">
                      <div className="w-7 h-7 rounded-full bg-[#E8F7F0] text-[#00A16A] flex items-center justify-center shrink-0 mt-0.5">
                        <Clock3 className="w-4 h-4" />
                      </div>
                      <div>
                        <p className="text-sm font-semibold text-slate-800">{item.label}</p>
                        <p className="text-xs text-slate-500">
                          {formatUtcToLocal(item.timestamp, {
                            format: 'MMM D, YYYY, hh:mm A',
                            fallback: '-',
                          })}
                        </p>
                        <p className="text-xs text-slate-600 mt-0.5">{item.description}</p>
                      </div>
                    </div>
                  ))
                ) : (
                  <p className="text-sm text-slate-400">No timeline entries available.</p>
                )}
              </div>
            </div>

            {selectedRequest.status === 'PENDING' && (
              <div className="flex flex-wrap items-center gap-3 justify-end">
                <button
                  onClick={handleDeny}
                  disabled={Boolean(actionLoading)}
                  className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-rose-700 disabled:opacity-60"
                >
                  {actionLoading === 'deny' ? <Loader2 className="w-4 h-4 animate-spin" /> : <Ban className="w-4 h-4" />}
                  Deny
                </button>

                <button
                  onClick={() => openReschedulePicker(selectedRequest)}
                  disabled={Boolean(actionLoading)}
                  className="inline-flex items-center gap-2 rounded-xl bg-amber-500 px-4 py-2.5 text-sm font-semibold text-white hover:bg-amber-600 disabled:opacity-60"
                >
                  <RefreshCcw className="w-4 h-4" />
                  Reschedule
                </button>

                <button
                  onClick={handleApprove}
                  disabled={Boolean(actionLoading)}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#00A16A] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#008A59] disabled:opacity-60"
                >
                  {actionLoading === 'approve' ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
                  Approve Refund
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {rescheduleRequest && (
        <div className="fixed inset-0 z-60 bg-black/45 backdrop-blur-[1px] p-4 flex items-center justify-center">
          <div className="w-full max-w-3xl rounded-3xl bg-white shadow-2xl border border-slate-100 p-6 md:p-7 transition-all duration-200">
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-xl font-bold text-slate-900">Reschedule Session</h3>
              <button
                onClick={closeReschedulePicker}
                className="text-slate-400 hover:text-slate-600"
                disabled={actionLoading === 'reschedule'}
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-sm text-slate-500 mb-5">Select a new slot for {rescheduleRequest.student.name}. Already booked slots are unavailable.</p>

            {loadingSlots ? (
              <div className="h-52 flex items-center justify-center">
                <Loader2 className="w-7 h-7 animate-spin text-[#00A16A]" />
              </div>
            ) : slotDates.length === 0 ? (
              <div className="rounded-xl bg-slate-50 border border-slate-100 p-5 text-sm text-slate-500">
                No available slots found for this consultant.
              </div>
            ) : (
              <>
                <div className="mb-5">
                  <p className="text-[11px] font-bold uppercase tracking-wide text-slate-400 mb-2">Available Dates</p>
                  <div className="flex flex-wrap gap-2">
                    {slotDates.map((dateKey) => (
                      <button
                        key={dateKey}
                        onClick={() => {
                          setSelectedSlotDate(dateKey);
                          const firstSlot = (groupedSlots.get(dateKey) || [])[0];
                          if (firstSlot) {
                            setSelectedSlot(firstSlot.start_time);
                          }
                        }}
                        className={`px-3 py-2 rounded-lg text-sm border transition-colors ${
                          selectedSlotDate === dateKey
                            ? 'bg-[#00A16A] text-white border-[#00A16A]'
                            : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        {formatUtcToLocal(`${dateKey}T00:00:00Z`, {
                          format: 'ddd, MMM D',
                          fallback: dateKey,
                        })}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="mb-6">
                  <p className="text-[11px] font-bold uppercase tracking-wide text-slate-400 mb-2">Available Times</p>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    {slotsForActiveDate.map((slot) => {
                      const isPast = (parseUtcTimestamp(slot.start_time)?.valueOf() || 0) <= Date.now();
                      const active = selectedSlot === slot.start_time;

                      return (
                        <button
                          key={slot.id}
                          onClick={() => !isPast && setSelectedSlot(slot.start_time)}
                          disabled={isPast}
                          className={`rounded-lg px-3 py-2 text-sm font-semibold border transition-colors ${
                            isPast
                              ? 'bg-slate-100 text-slate-300 border-slate-200 cursor-not-allowed'
                              : active
                                ? 'bg-[#E8F7F0] text-[#00A16A] border-[#00A16A]'
                                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                          }`}
                        >
                          {formatUtcToLocal(slot.start_time, {
                            format: 'hh:mm A',
                            fallback: '--',
                          })}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </>
            )}

            <div className="flex items-center justify-end gap-3">
              <button
                onClick={closeReschedulePicker}
                disabled={actionLoading === 'reschedule'}
                className="px-5 py-2.5 rounded-xl border border-slate-200 text-slate-600 font-semibold hover:bg-slate-50 disabled:opacity-60"
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmReschedule}
                disabled={
                  actionLoading === 'reschedule' ||
                  loadingSlots ||
                  slotDates.length === 0 ||
                  !selectedSlot
                }
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#00A16A] text-white font-semibold hover:bg-[#008A59] disabled:opacity-60"
              >
                {actionLoading === 'reschedule' && <Loader2 className="w-4 h-4 animate-spin" />}
                Confirm Reschedule
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
