import { useAuth } from '@clerk/clerk-react';
import axios from 'axios';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Ban,
  CheckCircle2,
  ChevronDown,
  Clock3,
  ExternalLink,
  Eye,
  Filter,
  Linkedin,
  Loader2,
  MessageSquare,
  RefreshCcw,
  Search,
  Star,
  StickyNote,
  UserCheck,
  X,
  XCircle,
} from 'lucide-react';
import DashboardNavbar from '../../../components/layout/DashboardNavbar';
import { API_ENDPOINTS, getApiUrl } from '../../../config/api';
import { useToast } from '../../../context/ToastContext';
import { formatUtcToLocal, parseUtcTimestamp } from '../../../lib/dateTime';
import ArticleManagementTab from './articles/ArticleManagementTab';

// ─── Types ────────────────────────────────────────────────────────────────────

type OuterTab = 'profile' | 'articles' | 'consultation';
type ApprovalTab = 'all' | 'pending' | 'history' | 'services-approvals';
type HistoryStatusFilter = 'ALL' | 'APPROVED' | 'REJECTED' | 'RESCHEDULED';
type RequestStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'RESCHEDULED';
type ActionLoading = 'approve' | 'deny' | 'reschedule' | null;
type AppStatus = 'PENDING' | 'APPROVED' | 'REJECTED';
type PriorityLevel = 'High' | 'Medium' | 'Low';

interface ConsultantApplicationRecord {
  id: number;
  status: AppStatus;
  profile_type: 1 | 2 | 3;
  resume: string | null;
  working_company: string | null;
  current_role_name: string | null;
  previous_works: string[] | null;
  experience: string | null;
  credentials?: string | null;
  linkedin_url: string | null;
  portfolio_url: string | null;
  admin_notes: string | null;
  created_at: string;
  updated_at: string;
  user: {
    id: number;
    first_name: string;
    last_name: string;
    email: string;
    avatar: string | null;
    linkedin_url: string | null;
    current_position: string | null;
    current_company: string | null;
  } | null;
}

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
  cancellation_actor_id?: number | null;
  cancellation_actor_role?: string | null;
  cancellation_actor_name?: string | null;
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

interface AdminFeedback {
  id: number;
  rating: number;
  feedback: string | null;
  response: string | null;
  responded_on: string | null;
  created_on: string;
  user: {
    id: number;
    first_name: string;
    last_name: string;
    avatar: string | null;
  } | null;
  consultant: {
    id: number;
    rating: number;
    consultant: {
      id: number;
      first_name: string;
      last_name: string;
      avatar: string | null;
      current_position: string | null;
    } | null;
  } | null;
}

interface SlotItem {
  id: string;
  start_time: string;
  end_time: string;
}

type ConsultantServiceStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

interface ServiceApprovalItem {
  consultant_service_id: number;
  service_id: number;
  service_name: string;
  category_name: string | null;
  consultant_name: string;
  consultant_email: string | null;
  consultant_position: string | null;
  requested_on: string;
  status: ConsultantServiceStatus;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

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

const pendingRequestStatusMeta = (request: RefundRequestRecord) => {
  if (request.status === 'APPROVED') {
    return {
      label: 'Processed',
      cls: 'bg-emerald-50 text-emerald-700 border border-emerald-100',
    };
  }

  if (request.status === 'REJECTED') {
    return {
      label: 'Rejected',
      cls: 'bg-rose-50 text-rose-700 border border-rose-100',
    };
  }

  if (request.status === 'RESCHEDULED') {
    return {
      label: 'Rescheduled',
      cls: 'bg-sky-50 text-sky-700 border border-sky-100',
    };
  }

  const type = (request.refund_type || '').toLowerCase();
  if (type.includes('reschedule')) {
    return {
      label: 'Reschedule Requested',
      cls: 'bg-indigo-50 text-indigo-700 border border-indigo-100',
    };
  }

  return {
    label: 'Pending Refund',
    cls: 'bg-amber-50 text-amber-700 border border-amber-100',
  };
};

const getCancellationActorMeta = (request: RefundRequestRecord) => {
  const role = String(request.cancellation_actor_role || 'UNKNOWN').toUpperCase();

  if (role === 'USER') {
    return {
      roleLabel: 'User',
      name: request.cancellation_actor_name || request.student.name || 'User',
      badgeClass: 'bg-sky-50 text-sky-700 border border-sky-100',
      messageLabel: 'User Message',
    };
  }

  if (role === 'CONSULTANT') {
    return {
      roleLabel: 'Consultant',
      name: request.cancellation_actor_name || request.consultant.name || 'Consultant',
      badgeClass: 'bg-indigo-50 text-indigo-700 border border-indigo-100',
      messageLabel: 'Consultant Message',
    };
  }

  if (role === 'ADMIN') {
    return {
      roleLabel: 'Admin',
      name: request.cancellation_actor_name || 'Admin',
      badgeClass: 'bg-violet-50 text-violet-700 border border-violet-100',
      messageLabel: 'Admin Message',
    };
  }

  return {
    roleLabel: 'Unknown',
    name: request.cancellation_actor_name || 'Not recorded',
    badgeClass: 'bg-slate-100 text-slate-600 border border-slate-200',
    messageLabel: 'Cancellation Message',
  };
};

const getShortReasonPreview = (reason?: string | null, maxWords = 4) => {
  const normalized = String(reason || '').trim();
  if (!normalized) return 'No reason provided.';

  const words = normalized.split(/\s+/).filter(Boolean);
  if (words.length <= maxWords) return normalized;

  return `${words.slice(0, maxWords).join(' ')}...`;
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

const timeAgoShort = (iso: string): string => {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60_000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
};

const getPriorityLevel = (createdAt: string): PriorityLevel => {
  const created = new Date(createdAt).getTime();
  const now = Date.now();
  const hoursAgo = (now - created) / (1000 * 60 * 60);
  if (hoursAgo < 24) return 'High';
  if (hoursAgo < 72) return 'Medium';
  return 'Low';
};

const priorityChipClass = (p: PriorityLevel) => {
  if (p === 'High') return 'bg-rose-50 text-rose-600 border border-rose-200';
  if (p === 'Medium') return 'bg-amber-50 text-amber-600 border border-amber-200';
  return 'bg-slate-100 text-slate-500 border border-slate-200';
};

const getAvatarInitials = (firstName?: string | null, lastName?: string | null) => {
  return `${(firstName || '')[0] || ''}${(lastName || '')[0] || ''}`.toUpperCase() || '??';
};

const getRoleBadge = (profileType: number | null | undefined) => {
  if (profileType === 2) return { label: 'Author', cls: 'bg-emerald-100 text-emerald-700' };
  if (profileType === 3) return { label: 'Recruiter', cls: 'bg-blue-100 text-blue-700' };
  return { label: 'Consultant', cls: 'bg-indigo-100 text-indigo-700' };
};

// ─── Component ────────────────────────────────────────────────────────────────

export default function Approvals() {
  const navigate = useNavigate();
  const { getToken } = useAuth();
  const { showToast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const resolveConsultationTabFromQuery = (tabValue: string | null): ApprovalTab => {
    if (
      tabValue === 'all' ||
      tabValue === 'pending' ||
      tabValue === 'history' ||
      tabValue === 'services-approvals'
    ) {
      return tabValue;
    }
    return 'all';
  };

  // ── Outer tab ──────────────────────────────────────────────────────────────
  const [outerTab, setOuterTab] = useState<OuterTab>(() => {
    const tab = searchParams.get('tab');
    if (
      tab === 'articles' ||
      tab === 'consultation' ||
      tab === 'profile'
    ) {
      return tab;
    }
    return 'profile';
  });

  const [activeTab, setActiveTab] = useState<ApprovalTab>(() =>
    resolveConsultationTabFromQuery(searchParams.get('consultationTab')),
  );

  useEffect(() => {
    if (searchParams.get('tab') !== 'consultation') return;

    const nextConsultationTab = resolveConsultationTabFromQuery(
      searchParams.get('consultationTab'),
    );
    setActiveTab((prev) => (prev === nextConsultationTab ? prev : nextConsultationTab));
  }, [searchParams]);

  useEffect(() => {
    const next = new URLSearchParams(searchParams);
    if (next.get('tab') !== outerTab) {
      next.set('tab', outerTab);
    }

    if (outerTab === 'consultation') {
      if (next.get('consultationTab') !== activeTab) {
        next.set('consultationTab', activeTab);
      }
    } else {
      next.delete('consultationTab');
    }

    setSearchParams(next, { replace: true });
  }, [outerTab, activeTab, searchParams, setSearchParams]);

  // ── Profile Approvals state ────────────────────────────────────────────────
  const [applications, setApplications] = useState<ConsultantApplicationRecord[]>([]);
  const [profileLoading, setProfileLoading] = useState(false);
  const [priorityFilter, setPriorityFilter] = useState<PriorityLevel | null>(null);
  const [appNoteInputs, setAppNoteInputs] = useState<Record<number, string>>({});
  const [appNoteLoading, setAppNoteLoading] = useState<Record<number, boolean>>({});
  const [appActionLoading, setAppActionLoading] = useState<Record<number, 'approve' | 'reject' | null>>({});

  // ── Consultation Manage state ──────────────────────────────────────────────
  const [loading, setLoading] = useState(false);
  const [searchValue, setSearchValue] = useState('');

  const [sessions, setSessions] = useState<AdminSession[]>([]);
  const [pendingRequests, setPendingRequests] = useState<RefundRequestRecord[]>([]);
  const [historyRequests, setHistoryRequests] = useState<RefundRequestRecord[]>([]);

  const [historyStatus, setHistoryStatus] = useState<HistoryStatusFilter>('ALL');
  const [historyDate, setHistoryDate] = useState('');
  const [selectedHistoryRequest, setSelectedHistoryRequest] = useState<RefundRequestRecord | null>(null);

  const [selectedSession, setSelectedSession] = useState<AdminSession | null>(null);
  const [selectedRequest, setSelectedRequest] = useState<RefundRequestRecord | null>(null);

  const [rescheduleRequest, setRescheduleRequest] = useState<RefundRequestRecord | null>(null);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [availableSlots, setAvailableSlots] = useState<SlotItem[]>([]);
  const [selectedSlotDate, setSelectedSlotDate] = useState('');
  const [selectedSlot, setSelectedSlot] = useState('');

  const [actionLoading, setActionLoading] = useState<ActionLoading>(null);
  const [pendingInlineLoading, setPendingInlineLoading] = useState<Record<number, 'approve' | null>>({});
  const [serviceApprovalsLoading, setServiceApprovalsLoading] = useState(false);
  const [serviceApprovals, setServiceApprovals] = useState<ServiceApprovalItem[]>([]);

  // ── Feedback Section state ─────────────────────────────────────────────────
  const [allFeedbacks, setAllFeedbacks] = useState<AdminFeedback[]>([]);
  const [feedbackLoading, setFeedbackLoading] = useState(false);
  const [selectedFeedbackConsultantId, setSelectedFeedbackConsultantId] = useState<number | null>(null);
  const [feedbackDisplayCount, setFeedbackDisplayCount] = useState(5);
  const [feedbackRatingFilter, setFeedbackRatingFilter] = useState<number | null>(null);

  // ── Data Fetching ──────────────────────────────────────────────────────────

  const fetchApplications = useCallback(async () => {
    setProfileLoading(true);
    try {
      const token = await getToken();
      const res = await axios.get<ConsultantApplicationRecord[]>(
        getApiUrl(API_ENDPOINTS.admin.consultantApplications),
        { headers: { Authorization: `Bearer ${token}` } },
      );
      setApplications(Array.isArray(res.data) ? res.data : []);
    } catch (error) {
      console.error('[AdminApprovals] failed to load profile requests', error);
      showToast('Failed to load profile requests.', 'error');
    } finally {
      setProfileLoading(false);
    }
  }, [getToken, showToast]);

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

  const fetchServiceApprovalRequests = useCallback(async () => {
    setServiceApprovalsLoading(true);
    try {
      const token = await getToken();
      const headers = token ? { Authorization: `Bearer ${token}` } : undefined;

      const servicesResponse = await axios.get(getApiUrl(API_ENDPOINTS.admin.consultationServices), {
        headers,
      });

      const services = Array.isArray(servicesResponse.data) ? servicesResponse.data : [];
      if (services.length === 0) {
        setServiceApprovals([]);
        return;
      }

      const requestsByService = await Promise.allSettled(
        services.map((service: any) =>
          axios.get(
            getApiUrl(
              API_ENDPOINTS.consultations.adminEnrolledConsultants.replace(
                ':serviceId',
                String(service.id),
              ),
            ),
            { headers },
          ),
        ),
      );

      const pendingRows: ServiceApprovalItem[] = [];

      requestsByService.forEach((result, index) => {
        if (result.status !== 'fulfilled') return;

        const service = services[index];
        const serviceRows = Array.isArray(result.value.data) ? result.value.data : [];

        serviceRows.forEach((row: any) => {
          const normalizedStatus = String(row?.status || '').trim().toUpperCase();
          const fallbackStatus = row?.is_active ? 'APPROVED' : 'PENDING';
          const status =
            normalizedStatus === 'PENDING' ||
            normalizedStatus === 'APPROVED' ||
            normalizedStatus === 'REJECTED'
              ? (normalizedStatus as ConsultantServiceStatus)
              : (fallbackStatus as ConsultantServiceStatus);

          if (status !== 'PENDING') return;

          const consultantProfile = row?.consultant || {};
          const consultantUser = consultantProfile?.consultant || consultantProfile;
          const consultantName =
            `${consultantUser?.first_name || ''} ${consultantUser?.last_name || ''}`.trim() ||
            consultantUser?.email ||
            'Unknown Consultant';

          pendingRows.push({
            consultant_service_id: Number(row?.id || 0),
            service_id: Number(service?.id || row?.service_id || 0),
            service_name: String(service?.service || row?.service?.service || row?.title || 'Service'),
            category_name: service?.category?.category || null,
            consultant_name: consultantName,
            consultant_email: consultantUser?.email || null,
            consultant_position: consultantUser?.current_position || null,
            requested_on: row?.created_on || '',
            status,
          });
        });
      });

      pendingRows.sort((a, b) => new Date(b.requested_on).getTime() - new Date(a.requested_on).getTime());
      setServiceApprovals(pendingRows);
    } catch (error) {
      console.error('[AdminApprovals] failed to load service approval requests', error);
      showToast('Failed to load services approvals.', 'error');
      setServiceApprovals([]);
    } finally {
      setServiceApprovalsLoading(false);
    }
  }, [getToken, showToast]);

  useEffect(() => {
    fetchApplications();
  }, [fetchApplications]);

  useEffect(() => {
    if (outerTab === 'consultation') {
      fetchData();
      fetchFeedbacks();
      fetchServiceApprovalRequests();
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [outerTab, fetchData, fetchServiceApprovalRequests]);

  const fetchFeedbacks = useCallback(async () => {
    setFeedbackLoading(true);
    try {
      const token = await getToken();
      const res = await axios.get<AdminFeedback[]>(
        getApiUrl(API_ENDPOINTS.consultations.adminFeedbacks),
        { headers: { Authorization: `Bearer ${token}` } },
      );
      const list = Array.isArray(res.data) ? res.data : [];
      setAllFeedbacks(list);
      if (list.length > 0 && !selectedFeedbackConsultantId) {
        const firstConsultantId = list[0]?.consultant?.id ?? null;
        setSelectedFeedbackConsultantId(firstConsultantId);
      }
    } catch (error) {
      console.error('[AdminApprovals] failed to load feedbacks', error);
    } finally {
      setFeedbackLoading(false);
    }
  }, [getToken, selectedFeedbackConsultantId]);

  // ── Profile Approval Actions ───────────────────────────────────────────────

  const handleAppApprove = async (appId: number) => {
    setAppActionLoading((prev) => ({ ...prev, [appId]: 'approve' }));
    try {
      const token = await getToken();
      await axios.patch(
        getApiUrl(API_ENDPOINTS.admin.consultantApplicationApprove.replace(':id', String(appId))),
        {},
        { headers: { Authorization: `Bearer ${token}` } },
      );
      showToast('Application approved successfully.', 'success');
      await fetchApplications();
    } catch (error) {
      console.error('[AdminApprovals] failed to approve application', error);
      showToast('Failed to approve application.', 'error');
    } finally {
      setAppActionLoading((prev) => ({ ...prev, [appId]: null }));
    }
  };

  const handleAppReject = async (appId: number) => {
    setAppActionLoading((prev) => ({ ...prev, [appId]: 'reject' }));
    try {
      const token = await getToken();
      await axios.patch(
        getApiUrl(API_ENDPOINTS.admin.consultantApplicationReject.replace(':id', String(appId))),
        {},
        { headers: { Authorization: `Bearer ${token}` } },
      );
      showToast('Application rejected.', 'success');
      await fetchApplications();
    } catch (error) {
      console.error('[AdminApprovals] failed to reject application', error);
      showToast('Failed to reject application.', 'error');
    } finally {
      setAppActionLoading((prev) => ({ ...prev, [appId]: null }));
    }
  };

  const handlePostNote = async (appId: number) => {
    const note = (appNoteInputs[appId] || '').trim();
    if (!note) return;

    setAppNoteLoading((prev) => ({ ...prev, [appId]: true }));
    try {
      const token = await getToken();
      await axios.patch(
        getApiUrl(API_ENDPOINTS.admin.consultantApplicationNotes.replace(':id', String(appId))),
        { adminNotes: note },
        { headers: { Authorization: `Bearer ${token}` } },
      );
      showToast('Note saved.', 'success');
      setAppNoteInputs((prev) => {
        const next = { ...prev };
        delete next[appId];
        return next;
      });
      await fetchApplications();
    } catch (error) {
      console.error('[AdminApprovals] failed to post note', error);
      showToast('Failed to save note.', 'error');
    } finally {
      setAppNoteLoading((prev) => ({ ...prev, [appId]: false }));
    }
  };

  // ── Consultation Actions ───────────────────────────────────────────────────

  const consultationTabs = [
    { key: 'all' as const, label: 'All Sessions', count: sessions.length },
    { key: 'pending' as const, label: 'Pending Requests', count: pendingRequests.length },
    { key: 'services-approvals' as const, label: 'Services Approvals', count: serviceApprovals.length },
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

  const handleInlineApprove = async (request: RefundRequestRecord) => {
    setPendingInlineLoading((prev) => ({ ...prev, [request.id]: 'approve' }));
    try {
      const token = await getToken();
      await axios.post(
        getApiUrl(API_ENDPOINTS.consultations.adminRefundApprove),
        { request_id: request.id },
        { headers: { Authorization: `Bearer ${token}` } },
      );
      showToast('Refund approved', 'success');
      await fetchData();
    } catch (error) {
      console.error('[AdminApprovals] failed to approve refund inline', error);
      showToast('Failed to approve refund.', 'error');
    } finally {
      setPendingInlineLoading((prev) => ({ ...prev, [request.id]: null }));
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

  // ── Derived data ──────────────────────────────────────────────────────────

  const filteredApplications = useMemo(() => {
    if (!priorityFilter) return applications;
    return applications.filter((app) => getPriorityLevel(app.created_at) === priorityFilter);
  }, [applications, priorityFilter]);

  const pendingAppsCount = applications.filter((a) => a.status === 'PENDING').length;

  const filteredServiceApprovals = useMemo(() => {
    const keyword = searchValue.trim().toLowerCase();
    if (!keyword) return serviceApprovals;

    return serviceApprovals.filter((item) => {
      const haystack = [
        item.service_name,
        item.category_name || '',
        item.consultant_name,
        item.consultant_email || '',
        item.consultant_position || '',
      ]
        .join(' ')
        .toLowerCase();

      return haystack.includes(keyword);
    });
  }, [searchValue, serviceApprovals]);

  const handleOpenServiceDetails = (serviceId: number) => {
    if (!serviceId) return;
    navigate(`/admin/services/details/${serviceId}?from=consultation-approvals`);
  };
  const feedbackConsultants = useMemo(() => {
    const seen = new Set<number>();
    const list: NonNullable<AdminFeedback['consultant']>[] = [];
    for (const fb of allFeedbacks) {
      if (fb.consultant && !seen.has(fb.consultant.id)) {
        seen.add(fb.consultant.id);
        list.push(fb.consultant);
      }
    }
    return list;
  }, [allFeedbacks]);

  const feedbacksForSelected = useMemo(() => {
    if (!selectedFeedbackConsultantId) return [];
    return allFeedbacks.filter((fb) => fb.consultant?.id === selectedFeedbackConsultantId);
  }, [allFeedbacks, selectedFeedbackConsultantId]);

  const filteredFeedbacksForSelected = useMemo(() => {
    if (!feedbackRatingFilter) return feedbacksForSelected;
    return feedbacksForSelected.filter((fb) => Math.round(Number(fb.rating)) === feedbackRatingFilter);
  }, [feedbacksForSelected, feedbackRatingFilter]);

  const selectedFeedbackConsultant = feedbackConsultants.find(
    (c) => c.id === selectedFeedbackConsultantId,
  ) ?? null;

  const selectedRequestActor = useMemo(() => {
    if (!selectedRequest) return null;
    return getCancellationActorMeta(selectedRequest);
  }, [selectedRequest]);

  // ─────────────────────────────────────────────────────────────────────────────
  //  RENDER
  // ─────────────────────────────────────────────────────────────────────────────

  return (
    <div className="min-h-screen bg-[#F3F1E4]">
      <DashboardNavbar />

      <main className="max-w-330 mx-auto px-4 sm:px-6 lg:px-8 py-8">

        {/* ── Header ────────────────────────────────────────────────────────────── */}
        <section className="mb-8">
          <h1 className="text-2xl md:text-3xl font-bold text-slate-900 tracking-tight font-jakarta flex items-center gap-3">
            <UserCheck className="w-7 h-7 md:w-8 md:h-8 text-[#00A16A] shrink-0" />
            Verification Center
          </h1>
          <p className="text-sm text-slate-500 mt-1 font-jakarta">
            Manage profile approvals and content quality
          </p>
        </section>

        {/* ── Outer Tabs ────────────────────────────────────────────────────────── */}
        <section className="mb-6 flex overflow-x-auto items-center gap-2 rounded-xl bg-white p-1 shadow-sm border border-[#EBECF0] w-full">
          {([
            { key: 'profile' as OuterTab, label: 'Profile Approvals', count: pendingAppsCount },
            { key: 'articles' as OuterTab, label: 'Article Management', count: null },
            { key: 'consultation' as OuterTab, label: 'Consultation Manage', count: pendingRequests.length },
          ] as const).map((tab) => (
            <button
              key={tab.key}
              onClick={() => setOuterTab(tab.key)}
              className={`px-4 py-2 rounded-lg text-sm font-semibold transition-colors font-jakarta flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                outerTab === tab.key ? 'bg-[#00A16A] text-white' : 'text-slate-500 hover:text-slate-700'
              }`}
            >
              {tab.label}
              {tab.count !== null && (
                <span
                  className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
                    outerTab === tab.key ? 'bg-white/20 text-white' : 'bg-[#E8F7F0] text-[#00A16A]'
                  }`}
                >
                  {tab.count}
                </span>
              )}
            </button>
          ))}
        </section>

        {/* ══ PROFILE APPROVALS TAB ═══════════════════════════════════════════ */}
        {outerTab === 'profile' && (
          <div>
            {/* Priority filter */}
            <div className="flex overflow-x-auto hide-scrollbar items-center gap-2 mb-5 w-full pb-2">
              <span className="text-sm font-semibold text-slate-600 font-jakarta whitespace-nowrap shrink-0">Priority Filter:</span>
              {(['High', 'Medium', 'Low'] as PriorityLevel[]).map((level) => (
                <button
                  key={level}
                  onClick={() => setPriorityFilter(priorityFilter === level ? null : level)}
                  className={`px-4 py-1.5 rounded-lg text-sm font-semibold border transition-colors font-jakarta whitespace-nowrap shrink-0 ${
                    priorityFilter === level
                      ? level === 'High'
                        ? 'bg-rose-500 text-white border-rose-500'
                        : level === 'Medium'
                        ? 'bg-amber-500 text-white border-amber-500'
                        : 'bg-slate-500 text-white border-slate-500'
                      : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {level}
                </button>
              ))}
              <div className="flex-1 min-w-[20px]"></div>
              <button
                onClick={fetchApplications}
                disabled={profileLoading}
                className="h-9 px-4 rounded-lg border border-slate-200 bg-white text-sm font-semibold text-slate-600 inline-flex items-center gap-2 hover:bg-slate-50 whitespace-nowrap shrink-0"
              >
                {profileLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <RefreshCcw className="w-4 h-4" />
                )}
                Refresh
              </button>
            </div>

            {/* Application cards */}
            {profileLoading ? (
              <div className="h-72 flex items-center justify-center">
                <Loader2 className="w-8 h-8 animate-spin text-[#00A16A]" />
              </div>
            ) : filteredApplications.length === 0 ? (
              <div className="rounded-2xl bg-white border border-slate-100 shadow-sm p-12 text-center text-slate-400">
                <UserCheck className="w-12 h-12 mx-auto mb-3 text-slate-200" />
                <p className="text-base font-semibold">No applications found</p>
                <p className="text-sm mt-1">
                  {priorityFilter ? `No ${priorityFilter} priority requests` : 'No profile requests yet'}
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {filteredApplications.map((app) => {
                  const priority = getPriorityLevel(app.created_at);
                  const roleBadge = getRoleBadge(app.profile_type);
                  const timeAgo = formatUtcToLocal(app.created_at, {
                    format: 'MMM D, YYYY',
                    fallback: '',
                  });
                  const isActionLoading = appActionLoading[app.id];
                  const fullName = `${app.user?.first_name || ''} ${app.user?.last_name || ''}`.trim() || 'Unknown User';
                  const linkedinUrl = app.linkedin_url || app.user?.linkedin_url;
                  const companyName = app.working_company || app.user?.current_company;
                  const hasNoteDraft = Object.prototype.hasOwnProperty.call(appNoteInputs, app.id);
                  const noteValue = hasNoteDraft ? appNoteInputs[app.id] : app.admin_notes || '';
                  const normalizedCurrentNote = noteValue.trim();
                  const normalizedSavedNote = (app.admin_notes || '').trim();
                  const canPostNote = Boolean(normalizedCurrentNote) && normalizedCurrentNote !== normalizedSavedNote;

                  return (
                    <div
                      key={app.id}
                      className="rounded-2xl bg-white border border-slate-100 shadow-sm overflow-hidden"
                    >
                      <div className="grid grid-cols-1 lg:grid-cols-[1fr_360px]">
                        {/* ─── Profile Card ─────────────────────────────────── */}
                        <div className="p-5 border-r-0 lg:border-r border-slate-100 min-w-0">
                          {/* Header row */}
                          <div className="flex flex-wrap items-start justify-between gap-3 mb-3">
                            <div className="flex items-center gap-3">
                              {app.user?.avatar ? (
                                <img
                                  src={app.user.avatar}
                                  alt={fullName}
                                  className="w-12 h-12 rounded-full object-cover border-2 border-slate-100"
                                />
                              ) : (
                                <div className="w-12 h-12 rounded-full bg-gradient-to-br from-[#00A16A] to-[#007A50] flex items-center justify-center text-white text-sm font-bold shrink-0">
                                  {getAvatarInitials(app.user?.first_name, app.user?.last_name)}
                                </div>
                              )}
                              <div>
                                <div className="flex flex-wrap items-center gap-2">
                                  <h3 className="text-lg font-bold text-slate-900 font-jakarta">{fullName}</h3>
                                  <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${roleBadge.cls}`}>
                                    {roleBadge.label}
                                  </span>
                                </div>
                                <div className="flex items-center gap-1.5 mt-0.5">
                                  <span className="text-xs text-slate-400">{timeAgo}</span>
                                  {companyName && (
                                    <>
                                      <span className="text-slate-300">·</span>
                                      <span className="text-xs text-slate-500">{companyName}</span>
                                    </>
                                  )}
                                </div>
                              </div>
                            </div>
                            <span className={`px-2.5 py-1 rounded-lg text-[11px] font-bold ${priorityChipClass(priority)}`}>
                              {priority} Priority
                            </span>
                          </div>

                          {/* Experience */}
                          {app.experience && (
                            <p className="text-sm text-slate-600 mb-3 leading-relaxed line-clamp-3">
                              {app.experience}
                            </p>
                          )}

                          {/* Current Role */}
                          {app.current_role_name && (
                            <div className="flex items-center gap-2 mb-3">
                              <div className="flex items-center gap-1.5 bg-[#E8F7F0] text-[#00A16A] px-3 py-1.5 rounded-lg text-xs font-semibold">
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                Current Role
                              </div>
                              <span className="text-sm text-slate-700">{app.current_role_name}</span>
                            </div>
                          )}

                          {/* Previous Works */}
                          {Array.isArray(app.previous_works) && app.previous_works.length > 0 && (
                            <div className="mb-3">
                              <p className="text-[11px] font-bold uppercase tracking-wide text-slate-400 mb-1.5">
                                Previous Works
                              </p>
                              <div className="flex flex-wrap gap-1.5">
                                {app.previous_works.slice(0, 4).map((work) => (
                                  <span
                                    key={`${app.id}-${work}`}
                                    className="text-[11px] bg-slate-100 border border-slate-200 text-slate-600 rounded-full px-2.5 py-0.5"
                                  >
                                    {work}
                                  </span>
                                ))}
                              </div>
                            </div>
                          )}

                          {/* Resume */}
                          {app.resume ? (
                            <div className="flex-auto min-w-[140px] rounded-lg border border-slate-200 bg-slate-50 p-3 flex flex-col justify-between">
                              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-2">
                                Resume
                              </p>
                              <a
                                href={app.resume}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-2 text-sm font-semibold text-[#00A16A] hover:text-[#008A59] hover:underline"
                              >
                                <Eye className="w-4 h-4" />
                                View Resume
                                <ExternalLink className="w-3.5 h-3.5" />
                              </a>
                            </div>
                          ) : (
                            <div className="mb-3 rounded-lg border border-dashed border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-400">
                              Resume not uploaded
                            </div>
                          )}

                          {/* Links */}
                          <div className="flex flex-wrap gap-3 mb-4">
                            <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 w-full sm:w-auto grow">
                              <Linkedin className="w-4 h-4 text-[#0077B5]" />
                              LinkedIn Profile
                              {linkedinUrl ? (
                                <a
                                  href={linkedinUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-[#00A16A] hover:underline inline-flex items-center gap-1"
                                >
                                  <ExternalLink className="w-3 h-3" />
                                </a>
                              ) : (
                                <span className="text-slate-400 text-[10px]">Not filled in Yet</span>
                              )}
                            </div>

                            <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700">
                              <StickyNote className="w-4 h-4 text-slate-400" />
                              Portfolio Site
                              {app.portfolio_url ? (
                                <a
                                  href={app.portfolio_url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-[#00A16A] hover:underline inline-flex items-center gap-1 max-w-[120px] truncate"
                                >
                                  <ExternalLink className="w-3 h-3 shrink-0" />
                                  <span className="truncate">{app.portfolio_url.replace(/^https?:\/\//, '')}</span>
                                </a>
                              ) : (
                                <span className="text-slate-400 text-[10px]">Not provided</span>
                              )}
                            </div>
                          </div>

                          {/* Status badge or Action buttons */}
                          {app.status === 'APPROVED' ? (
                            <div className="flex items-center gap-2">
                              <span className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200 text-sm font-semibold">
                                <CheckCircle2 className="w-4 h-4" />
                                Approved
                              </span>
                            </div>
                          ) : app.status === 'REJECTED' ? (
                            <div className="flex flex-wrap items-center gap-3">
                              <span className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-50 text-rose-600 border border-rose-200 text-sm font-semibold">
                                <XCircle className="w-4 h-4" />
                                Rejected
                              </span>
                              <button
                                onClick={() => handleAppApprove(app.id)}
                                disabled={Boolean(isActionLoading)}
                                className="inline-flex min-w-[220px] items-center justify-center gap-2 rounded-xl bg-[#00A16A] px-5 py-3 text-sm font-semibold text-white hover:bg-[#008A59] disabled:opacity-60 transition-colors"
                              >
                                {isActionLoading === 'approve' ? (
                                  <Loader2 className="w-4 h-4 animate-spin" />
                                ) : (
                                  <CheckCircle2 className="w-4 h-4" />
                                )}
                                Re-Approve
                              </button>
                            </div>
                          ) : (
                            /* PENDING */
                            <div className="grid w-full max-w-[520px] grid-cols-1 gap-3 sm:grid-cols-2">
                              <button
                                onClick={() => handleAppApprove(app.id)}
                                disabled={Boolean(isActionLoading)}
                                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#00A16A] px-5 py-3 text-sm font-semibold text-white hover:bg-[#008A59] disabled:opacity-60 transition-colors"
                              >
                                {isActionLoading === 'approve' ? (
                                  <Loader2 className="w-4 h-4 animate-spin" />
                                ) : (
                                  <CheckCircle2 className="w-4 h-4" />
                                )}
                                Approve
                              </button>
                              <button
                                onClick={() => handleAppReject(app.id)}
                                disabled={Boolean(isActionLoading)}
                                className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-rose-300 text-rose-600 bg-white px-5 py-3 text-sm font-semibold hover:bg-rose-50 disabled:opacity-60 transition-colors"
                              >
                                {isActionLoading === 'reject' ? (
                                  <Loader2 className="w-4 h-4 animate-spin" />
                                ) : (
                                  <XCircle className="w-4 h-4" />
                                )}
                                Reject
                              </button>
                            </div>
                          )}
                        </div>

                        {/* ─── Admin Notes Panel ─────────────────────────────── */}
                        <div className="p-5 bg-[#FAFBFC] border-t lg:border-t-0 border-slate-100 flex flex-col min-h-full min-w-0">
                          <div className="flex items-center gap-2 mb-3">
                            <StickyNote className="w-4 h-4 text-slate-400" />
                            <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
                              Admin Notes
                            </p>
                            <span className="text-[10px] text-slate-400 ml-auto">Internal Use Only</span>
                          </div>

                          <p className="text-xs text-slate-500 mb-3 leading-relaxed">
                            Add or update internal review notes for this profile request.
                          </p>

                          <textarea
                            value={noteValue}
                            onChange={(e) =>
                              setAppNoteInputs((prev) => ({ ...prev, [app.id]: e.target.value }))
                            }
                            placeholder="Write internal notes for this applicant..."
                            rows={8}
                            className="w-full flex-1 min-h-[220px] rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm text-slate-700 resize-none outline-none focus:border-[#00A16A]"
                          />

                          <button
                            onClick={() => handlePostNote(app.id)}
                            disabled={appNoteLoading[app.id] || !canPostNote}
                            className="w-full mt-3 rounded-lg bg-[#00A16A] text-white text-sm font-semibold py-2 hover:bg-[#008A59] disabled:opacity-50 disabled:cursor-not-allowed transition-colors inline-flex items-center justify-center gap-2"
                          >
                            {appNoteLoading[app.id] ? (
                              <Loader2 className="w-4 h-4 animate-spin" />
                            ) : null}
                            Post Notes
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ══ ARTICLE MANAGEMENT TAB ══════════════════════════════════════════ */}
        {outerTab === 'articles' && (
          <ArticleManagementTab />
        )}

        {/* ══ CONSULTATION MANAGE TAB ═════════════════════════════════════════ */}
        {outerTab === 'consultation' && (
          <div>
            {/* Inner sub-tabs */}
            <section className="mb-5 flex flex-wrap items-center gap-2 rounded-xl bg-white p-1 shadow-sm border border-[#EBECF0] w-fit">
              {consultationTabs.map((tab) => (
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

            {/* Search + Filters bar */}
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
                  onClick={() => {
                    fetchData();
                    if (activeTab === 'services-approvals') {
                      fetchServiceApprovalRequests();
                    }
                  }}
                  className="h-10 px-4 rounded-lg border border-slate-200 bg-white text-sm font-semibold text-slate-600 inline-flex items-center gap-2"
                >
                  <Filter className="w-4 h-4" />
                  Refresh
                </button>
              </div>
            </section>

            {/* Tab content */}
            <section className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
              {loading ? (
                <div className="h-72 flex items-center justify-center">
                  <Loader2 className="w-8 h-8 animate-spin text-[#00A16A]" />
                </div>
              ) : (
                <>
                  {/* ── All Sessions ─────────────────────────────────────── */}
                  {activeTab === 'all' && (
                    <div className="overflow-x-auto">
                      <table className="min-w-full text-sm">
                        <thead className="bg-slate-50 text-slate-500 uppercase text-[11px] tracking-wide">
                          <tr>
                            <th className="text-left px-5 py-3">Student Name</th>
                            <th className="text-left px-5 py-3">Consultant</th>
                            <th className="text-left px-5 py-3">Date &amp; Time</th>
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

                  {/* ── Pending Requests ─────────────────────────────────── */}
                  {activeTab === 'pending' && (
                    <div className="overflow-x-auto">
                      <table className="min-w-full text-sm">
                        <thead className="bg-slate-50 text-slate-500 uppercase text-[11px] tracking-wide">
                          <tr>
                            <th className="text-left px-5 py-3">Student Name</th>
                            <th className="text-left px-5 py-3">Consultant</th>
                            <th className="text-left px-5 py-3">Requested By</th>
                            <th className="text-left px-5 py-3">Original Date/Time</th>
                            <th className="text-left px-5 py-3">Cancellation Reason</th>
                            <th className="text-left px-5 py-3">Status</th>
                            <th className="text-right px-5 py-3">Actions</th>
                          </tr>
                        </thead>

                        <tbody className="divide-y divide-slate-100">
                          {pendingRequests.length === 0 && (
                            <tr>
                              <td colSpan={7} className="px-5 py-10 text-center text-slate-400">
                                No pending requests.
                              </td>
                            </tr>
                          )}

                          {pendingRequests.map((request) => {
                            const inlineLoading = pendingInlineLoading[request.id];
                            const initials = request.student.name
                              .split(' ')
                              .map((n) => n[0] ?? '')
                              .join('')
                              .slice(0, 2)
                              .toUpperCase();
                            const statusMeta = pendingRequestStatusMeta(request);
                            const actorMeta = getCancellationActorMeta(request);
                            const approveLabel = (request.refund_type || '')
                              .toLowerCase()
                              .includes('reschedule')
                              ? 'Approve'
                              : 'Refund';

                            return (
                              <tr key={request.id} className="hover:bg-slate-50/70">
                                <td className="px-5 py-3">
                                  <div className="flex items-center gap-2.5">
                                    <div className="w-8 h-8 rounded-full bg-gradient-to-br from-[#00A16A] to-[#007A50] flex items-center justify-center text-white text-[11px] font-bold shrink-0">
                                      {initials}
                                    </div>
                                    <div>
                                      <p className="font-semibold text-slate-900 leading-tight">{request.student.name}</p>
                                      {request.student.email && (
                                        <p className="text-[11px] text-slate-400 mt-0.5">{request.student.email}</p>
                                      )}
                                    </div>
                                  </div>
                                </td>

                                <td className="px-5 py-3 text-slate-700">
                                  <p className="font-semibold text-slate-800 leading-tight">{request.consultant.name}</p>
                                  {request.consultant.current_position && (
                                    <p className="text-[11px] text-[#00A16A] mt-0.5">{request.consultant.current_position}</p>
                                  )}
                                </td>

                                <td className="px-5 py-3">
                                  <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wide ${actorMeta.badgeClass}`}>
                                    {actorMeta.roleLabel}
                                  </span>
                                  <p className="text-[12px] text-slate-600 mt-1 line-clamp-1">{actorMeta.name}</p>
                                </td>

                                <td className="px-5 py-3 text-slate-700">
                                  {request.consultation?.scheduled_at ? (
                                    <>
                                      <p className="font-semibold leading-tight">
                                        {formatUtcToLocal(request.consultation.scheduled_at, {
                                          format: 'MMM D, YYYY',
                                          fallback: '-',
                                        })}
                                      </p>
                                      <p className="text-[12px] text-slate-500 mt-0.5">
                                        {formatUtcToLocal(request.consultation.scheduled_at, {
                                          format: 'hh:mm A',
                                          fallback: '-',
                                        })}
                                      </p>
                                    </>
                                  ) : (
                                    <span className="text-slate-400">-</span>
                                  )}
                                </td>

                                <td className="px-5 py-3 text-slate-600 max-w-[320px]">
                                  <p
                                    className="truncate"
                                    title={request.refund_reason || 'No reason provided.'}
                                  >
                                    {getShortReasonPreview(request.refund_reason, 4)}
                                  </p>
                                </td>

                                <td className="px-5 py-3">
                                  <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wide ${statusMeta.cls}`}>
                                    {statusMeta.label}
                                  </span>
                                </td>

                                <td className="px-5 py-3 text-right">
                                  <div className="inline-flex items-center gap-2">
                                    <button
                                      onClick={() => handleInlineApprove(request)}
                                      disabled={Boolean(inlineLoading)}
                                      className="inline-flex items-center justify-center rounded-lg bg-[#00A16A] text-white px-3 py-1.5 text-xs font-semibold hover:bg-[#008A59] disabled:opacity-60 transition-colors"
                                    >
                                      {inlineLoading === 'approve' ? (
                                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                      ) : (
                                        approveLabel
                                      )}
                                    </button>

                                    <button
                                      onClick={() => setSelectedRequest(request)}
                                      className="inline-flex items-center justify-center rounded-lg border border-emerald-200 bg-emerald-50 text-[#008A59] px-3 py-1.5 text-xs font-semibold hover:bg-emerald-100 transition-colors"
                                    >
                                      View Details
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}

                  {/* ── Services Approvals ───────────────────────────────── */}
                  {activeTab === 'services-approvals' && (
                    <div className="overflow-x-auto">
                      {serviceApprovalsLoading ? (
                        <div className="h-64 flex items-center justify-center">
                          <Loader2 className="w-7 h-7 animate-spin text-[#00A16A]" />
                        </div>
                      ) : (
                        <table className="min-w-full text-sm">
                          <thead className="bg-slate-50 text-slate-500 uppercase text-[11px] tracking-wide">
                            <tr>
                              <th className="text-left px-5 py-3">Consultant</th>
                              <th className="text-left px-5 py-3">Service</th>
                              <th className="text-left px-5 py-3">Category</th>
                              <th className="text-left px-5 py-3">Requested On</th>
                              <th className="text-left px-5 py-3">Status</th>
                              <th className="text-right px-5 py-3">Actions</th>
                            </tr>
                          </thead>

                          <tbody className="divide-y divide-slate-100">
                            {filteredServiceApprovals.length === 0 && (
                              <tr>
                                <td colSpan={6} className="px-5 py-10 text-center text-slate-400">
                                  No pending service approvals found.
                                </td>
                              </tr>
                            )}

                            {filteredServiceApprovals.map((item) => (
                              <tr key={item.consultant_service_id} className="hover:bg-slate-50/70">
                                <td className="px-5 py-3 text-slate-700">
                                  <p className="font-semibold text-slate-900 leading-tight">{item.consultant_name}</p>
                                  {item.consultant_email && (
                                    <p className="text-[11px] text-slate-500 mt-0.5">{item.consultant_email}</p>
                                  )}
                                </td>
                                <td className="px-5 py-3 text-slate-800 font-semibold">{item.service_name}</td>
                                <td className="px-5 py-3 text-slate-600">{item.category_name || '-'}</td>
                                <td className="px-5 py-3 text-slate-600">
                                  {formatUtcToLocal(item.requested_on, {
                                    format: 'MMM D, YYYY · hh:mm A',
                                    fallback: '-',
                                  })}
                                </td>
                                <td className="px-5 py-3">
                                  <span className="px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wide bg-amber-50 text-amber-700 border border-amber-200">
                                    Pending
                                  </span>
                                </td>
                                <td className="px-5 py-3 text-right">
                                  <button
                                    onClick={() => handleOpenServiceDetails(item.service_id)}
                                    className="inline-flex items-center justify-center rounded-lg border border-[#00A16A]/30 bg-[#E8F7F0] text-[#008A59] px-3 py-1.5 text-xs font-semibold hover:bg-[#D8F2E5] transition-colors"
                                  >
                                    View Request
                                  </button>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      )}
                    </div>
                  )}

                  {/* ── Approval History ─────────────────────────────────── */}
                  {activeTab === 'history' && (
                    <div className="grid grid-cols-1 lg:grid-cols-[340px_1fr] min-h-[400px]">
                      {/* Left: request list */}
                      <div className="border-r border-slate-100 overflow-y-auto max-h-[600px]">
                        {historyRequests.length === 0 ? (
                          <div className="p-8 text-center text-slate-400 text-sm">
                            No approval history found.
                          </div>
                        ) : (
                          historyRequests.map((request) => (
                            <button
                              key={request.id}
                              onClick={() => setSelectedHistoryRequest(request)}
                              className={`w-full text-left px-4 py-3 border-b border-slate-100 hover:bg-slate-50 transition-colors ${
                                selectedHistoryRequest?.id === request.id ? 'bg-[#E8F7F0]' : ''
                              }`}
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div>
                                  <p className="text-sm font-semibold text-slate-900">{request.student.name}</p>
                                  <p className="text-xs text-slate-500 mt-0.5">{request.consultant.name}</p>
                                </div>
                                <span
                                  className={`shrink-0 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wide ${requestStatusChip(
                                    request.status,
                                  )}`}
                                >
                                  {request.status}
                                </span>
                              </div>
                              <div className="flex items-center gap-2 mt-1.5">
                                <span className="text-[10px] text-slate-400">{request.refund_type}</span>
                                <span className="text-slate-300 text-[10px]">·</span>
                                <span className="text-[10px] text-slate-400">
                                  {formatUtcToLocal(request.requested_on, {
                                    format: 'MMM D, YYYY',
                                    fallback: '-',
                                  })}
                                </span>
                              </div>
                            </button>
                          ))
                        )}
                      </div>

                      {/* Right: detail panel */}
                      <div className="p-6">
                        {!selectedHistoryRequest ? (
                          <div className="h-full flex flex-col items-center justify-center text-slate-400">
                            <Eye className="w-10 h-10 mb-3 text-slate-200" />
                            <p className="text-sm">Select a request to view details</p>
                          </div>
                        ) : (
                          <div>
                            <div className="flex items-start justify-between gap-3 mb-4">
                              <div>
                                <h3 className="text-lg font-bold text-slate-900">
                                  Refund Request Details
                                </h3>
                                <div className="flex items-center gap-2 mt-1">
                                  <p className="text-sm text-slate-500">{selectedHistoryRequest.case_id}</p>
                                  <span
                                    className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wide ${requestStatusChip(
                                      selectedHistoryRequest.status,
                                    )}`}
                                  >
                                    {selectedHistoryRequest.status}
                                  </span>
                                </div>
                              </div>
                            </div>

                            <div className="grid grid-cols-2 gap-4 mb-4">
                              <div className="rounded-xl border border-slate-100 p-3 bg-slate-50">
                                <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400 mb-1">Student</p>
                                <p className="text-sm font-semibold text-slate-800">{selectedHistoryRequest.student.name}</p>
                                {selectedHistoryRequest.student.email && (
                                  <p className="text-xs text-slate-500 mt-0.5">{selectedHistoryRequest.student.email}</p>
                                )}
                              </div>
                              <div className="rounded-xl border border-slate-100 p-3 bg-slate-50">
                                <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400 mb-1">Consultant</p>
                                <p className="text-sm font-semibold text-slate-800">{selectedHistoryRequest.consultant.name}</p>
                                {selectedHistoryRequest.consultant.current_position && (
                                  <p className="text-xs text-slate-500 mt-0.5">{selectedHistoryRequest.consultant.current_position}</p>
                                )}
                              </div>
                            </div>

                            {selectedHistoryRequest.consultation && (
                              <div className="rounded-xl border border-slate-100 p-3 bg-white mb-4">
                                <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400 mb-2">
                                  Cancellation Details
                                </p>
                                <div className="grid grid-cols-2 gap-3 text-sm">
                                  <div>
                                    <p className="text-slate-500 text-xs">Date &amp; Time</p>
                                    <p className="font-semibold text-slate-800 mt-0.5">
                                      {formatUtcToLocal(selectedHistoryRequest.consultation.scheduled_at, {
                                        format: 'MMM D, YYYY · hh:mm A',
                                        fallback: '-',
                                      })}
                                    </p>
                                  </div>
                                  <div>
                                    <p className="text-slate-500 text-xs">Session Fee</p>
                                    <p className="font-semibold text-slate-800 mt-0.5">
                                      ${Number(selectedHistoryRequest.consultation.paid_amount || 0).toFixed(2)}
                                    </p>
                                  </div>
                                  <div>
                                    <p className="text-slate-500 text-xs">Duration</p>
                                    <p className="font-semibold text-slate-800 mt-0.5">
                                      {selectedHistoryRequest.consultation.duration_min} mins
                                    </p>
                                  </div>
                                  <div>
                                    <p className="text-slate-500 text-xs">Service</p>
                                    <p className="font-semibold text-slate-800 mt-0.5">
                                      {selectedHistoryRequest.consultation.service?.title || 'Consultation'}
                                    </p>
                                  </div>
                                </div>
                              </div>
                            )}

                            {selectedHistoryRequest.refund_reason && (
                              <div className="rounded-xl border border-slate-100 p-3 bg-[#FAFBFC] mb-4">
                                <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400 mb-1">
                                  Consultation Reason
                                </p>
                                <p className="text-sm text-slate-700 leading-relaxed">
                                  {selectedHistoryRequest.refund_reason}
                                </p>
                              </div>
                            )}

                            {selectedHistoryRequest.timeline?.length > 0 && (
                              <div className="rounded-xl border border-slate-100 p-3 bg-white">
                                <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400 mb-2">
                                  Timeline
                                </p>
                                <div className="space-y-2">
                                  {selectedHistoryRequest.timeline.map((item) => (
                                    <div key={item.key} className="flex items-start gap-2">
                                      <div className="w-6 h-6 rounded-full bg-[#E8F7F0] text-[#00A16A] flex items-center justify-center shrink-0 mt-0.5">
                                        <Clock3 className="w-3 h-3" />
                                      </div>
                                      <div>
                                        <p className="text-xs font-semibold text-slate-800">{item.label}</p>
                                        <p className="text-[10px] text-slate-500">
                                          {formatUtcToLocal(item.timestamp, {
                                            format: 'MMM D, YYYY, hh:mm A',
                                            fallback: '-',
                                          })}
                                        </p>
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </>
              )}
            </section>

            {/* ══ Consultant Feedback ══════════════════════════════════════ */}
            <section className="mt-8 bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
              {/* Section header */}
              <div className="px-6 py-5 border-b border-slate-100 flex items-center justify-between">
                <div>
                  <h2 className="text-[20px] font-bold text-slate-900 font-jakarta">Consultant Feedback</h2>
                  <p className="text-xs text-slate-400 mt-0.5">
                    View all consultant feedback from students.
                  </p>
                </div>
                <button
                  onClick={fetchFeedbacks}
                  disabled={feedbackLoading}
                  className="h-9 px-4 rounded-lg border border-slate-200 bg-[#F3F1E4] text-sm font-semibold text-slate-600 inline-flex items-center gap-2 hover:bg-slate-100 transition-colors"
                >
                  {feedbackLoading ? (
                    <Loader2 className="w-4 h-4 animate-spin text-[#00A16A]" />
                  ) : (
                    <RefreshCcw className="w-4 h-4" />
                  )}
                  Refresh
                </button>
              </div>

              {feedbackLoading && allFeedbacks.length === 0 ? (
                <div className="h-72 flex items-center justify-center">
                  <Loader2 className="w-8 h-8 animate-spin text-[#00A16A]" />
                </div>
              ) : feedbackConsultants.length === 0 ? (
                <div className="py-16 text-center text-slate-400">
                  <MessageSquare className="w-10 h-10 mx-auto mb-3 text-slate-200" />
                  <p className="text-sm font-semibold">No feedback yet</p>
                  <p className="text-xs mt-1 text-slate-400">Student feedback will appear here once submitted.</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-[280px_1fr] min-h-[500px]">

                  {/* ── Left: Consultant list ────────────────────────── */}
                  <div className="border-r border-slate-100 overflow-y-auto max-h-[620px]">
                    {feedbackConsultants.map((ct) => {
                      const isActive = selectedFeedbackConsultantId === ct.id;
                      const name = `${ct.consultant?.first_name || ''} ${ct.consultant?.last_name || ''}`.trim() || 'Consultant';
                      const initials = getAvatarInitials(ct.consultant?.first_name, ct.consultant?.last_name);
                      const count = allFeedbacks.filter((f) => f.consultant?.id === ct.id).length;
                      return (
                        <button
                          key={ct.id}
                          onClick={() => {
                            setSelectedFeedbackConsultantId(ct.id);
                            setFeedbackDisplayCount(5);
                            setFeedbackRatingFilter(null);
                          }}
                          className={`w-full text-left px-4 py-3.5 border-b border-slate-100 hover:bg-slate-50 transition-colors border-l-[3px] ${
                            isActive ? 'bg-[#F0FDF9] border-l-[#00A16A]' : 'border-l-transparent'
                          }`}
                        >
                          <div className="flex items-center gap-3">
                            {ct.consultant?.avatar ? (
                              <img
                                src={ct.consultant.avatar}
                                alt={name}
                                className="w-9 h-9 rounded-full object-cover border border-slate-100 shrink-0"
                              />
                            ) : (
                              <div className="w-9 h-9 rounded-full bg-gradient-to-br from-[#00A16A] to-[#007A50] flex items-center justify-center text-white text-xs font-bold shrink-0">
                                {initials}
                              </div>
                            )}
                            <div className="flex-1 min-w-0">
                              <p className={`text-[13px] font-semibold truncate font-jakarta ${isActive ? 'text-[#00A16A]' : 'text-slate-900'}`}>
                                {name}
                              </p>
                              {ct.consultant?.current_position && (
                                <p className="text-[11px] text-slate-400 truncate mt-0.5">
                                  {ct.consultant.current_position}
                                </p>
                              )}
                            </div>
                            <span className="shrink-0 text-[10px] font-bold text-slate-400 bg-slate-100 px-2 py-0.5 rounded-full">
                              {count}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {/* ── Right: Student feedbacks panel ───────────────── */}
                  <div className="flex flex-col overflow-y-auto max-h-[620px]">
                    {!selectedFeedbackConsultantId ? (
                      <div className="flex-1 flex flex-col items-center justify-center text-slate-400 py-16">
                        <MessageSquare className="w-10 h-10 mb-3 text-slate-200" />
                        <p className="text-sm">Select a consultant to view feedback</p>
                      </div>
                    ) : (
                      <>
                        {/* Consultant mini-header */}
                        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between gap-3 shrink-0">
                          <div className="flex items-center gap-3">
                            {selectedFeedbackConsultant?.consultant?.avatar ? (
                              <img
                                src={selectedFeedbackConsultant.consultant.avatar}
                                alt=""
                                className="w-11 h-11 rounded-full object-cover border border-slate-200 shrink-0"
                              />
                            ) : (
                              <div className="w-11 h-11 rounded-full bg-gradient-to-br from-[#00A16A] to-[#007A50] flex items-center justify-center text-white text-sm font-bold shrink-0">
                                {getAvatarInitials(
                                  selectedFeedbackConsultant?.consultant?.first_name,
                                  selectedFeedbackConsultant?.consultant?.last_name,
                                )}
                              </div>
                            )}
                            <div>
                              <p className="text-sm font-bold text-slate-900 font-jakarta">
                                {`${selectedFeedbackConsultant?.consultant?.first_name || ''} ${selectedFeedbackConsultant?.consultant?.last_name || ''}`.trim()}
                              </p>
                              {selectedFeedbackConsultant?.consultant?.current_position && (
                                <p className="text-xs text-slate-400 mt-0.5">
                                  {selectedFeedbackConsultant.consultant.current_position}
                                </p>
                              )}
                            </div>
                          </div>

                          {/* Rating filter */}
                          <div className="relative shrink-0">
                            <select
                              value={feedbackRatingFilter ?? ''}
                              onChange={(e) => {
                                const v = e.target.value;
                                setFeedbackRatingFilter(v === '' ? null : Number(v));
                                setFeedbackDisplayCount(5);
                              }}
                              className="h-9 rounded-lg border border-slate-200 bg-white pl-3 pr-8 text-xs text-slate-600 appearance-none font-semibold"
                            >
                              <option value="">All Ratings</option>
                              <option value="5">5 Stars</option>
                              <option value="4">4 Stars</option>
                              <option value="3">3 Stars</option>
                              <option value="2">2 Stars</option>
                              <option value="1">1 Star</option>
                            </select>
                            <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                          </div>
                        </div>

                        {/* Feedback header row */}
                        <div className="px-6 pt-4 pb-2 shrink-0">
                          <p className="text-[11px] font-bold uppercase tracking-widest text-slate-400">
                            Student Feedbacks
                            <span className="ml-2 font-normal normal-case text-[10px]">
                              ({filteredFeedbacksForSelected.length})
                            </span>
                          </p>
                        </div>

                        {/* Feedback list */}
                        <div className="flex-1 px-6 pb-6 space-y-4">
                          {filteredFeedbacksForSelected.length === 0 ? (
                            <div className="py-10 text-center text-slate-400 text-sm">
                              No feedback matches the selected filter.
                            </div>
                          ) : (
                            <>
                              {filteredFeedbacksForSelected.slice(0, feedbackDisplayCount).map((fb) => {
                                const studentName = `${fb.user?.first_name || ''} ${fb.user?.last_name || ''}`.trim() || 'Student';
                                const studentInitials = getAvatarInitials(fb.user?.first_name, fb.user?.last_name);
                                const stars = Math.round(Number(fb.rating || 0));
                                const feedbackDate = formatUtcToLocal(fb.created_on, {
                                  format: 'MMM D, YYYY',
                                  fallback: '',
                                });

                                return (
                                  <div key={fb.id} className="rounded-2xl border border-slate-100 bg-[#FAFBFC] p-4">
                                    {/* Student info row */}
                                    <div className="flex items-start justify-between gap-3 mb-3">
                                      <div className="flex items-center gap-3">
                                        {fb.user?.avatar ? (
                                          <img
                                            src={fb.user.avatar}
                                            alt={studentName}
                                            className="w-9 h-9 rounded-full object-cover border border-slate-200 shrink-0"
                                          />
                                        ) : (
                                          <div className="w-9 h-9 rounded-full bg-gradient-to-br from-slate-400 to-slate-600 flex items-center justify-center text-white text-xs font-bold shrink-0">
                                            {studentInitials}
                                          </div>
                                        )}
                                        <div>
                                          <p className="text-[13px] font-bold text-slate-900 font-jakarta">{studentName}</p>
                                          <p className="text-[10px] text-slate-400 mt-0.5">{feedbackDate}</p>
                                        </div>
                                      </div>
                                      {/* Stars */}
                                      <div className="flex items-center gap-0.5 shrink-0">
                                        {Array.from({ length: 5 }).map((_, i) => (
                                          <Star
                                            key={i}
                                            className={`w-3.5 h-3.5 ${i < stars ? 'fill-amber-400 text-amber-400' : 'fill-slate-200 text-slate-200'}`}
                                          />
                                        ))}
                                        <span className="ml-1 text-[11px] font-semibold text-slate-500">
                                          {Number(fb.rating).toFixed(1)}
                                        </span>
                                      </div>
                                    </div>

                                    {/* Feedback text */}
                                    {fb.feedback && (
                                      <p className="text-sm text-slate-700 leading-relaxed mb-3">
                                        {fb.feedback}
                                      </p>
                                    )}
                                  </div>
                                );
                              })}

                              {/* Load more */}
                              {feedbackDisplayCount < filteredFeedbacksForSelected.length && (
                                <div className="pt-2 flex justify-center">
                                  <button
                                    onClick={() => setFeedbackDisplayCount((n) => n + 5)}
                                    className="px-6 py-2.5 rounded-xl border border-slate-200 bg-white text-sm font-semibold text-slate-600 hover:bg-slate-50 transition-colors inline-flex items-center gap-2"
                                  >
                                    Load More Feedback
                                    <ChevronDown className="w-4 h-4" />
                                  </button>
                                </div>
                              )}
                            </>
                          )}
                        </div>
                      </>
                    )}
                  </div>
                </div>
              )}
            </section>
          </div>
        )}


      </main>

      {/* ══ Session Detail Modal ════════════════════════════════════════════ */}
      {selectedSession && (
        <div className="fixed inset-0 z-[10000] bg-black/50 backdrop-blur-[1px] flex items-center justify-center p-4">
          <div className="w-full max-w-2xl rounded-3xl bg-white shadow-2xl border border-slate-100 overflow-hidden">

            {/* Header */}
            <div className="flex items-start justify-between gap-4 px-7 pt-6 pb-4 border-b border-slate-100">
              <div>
                <h2 className="text-xl font-bold text-slate-900 font-jakarta">Session Details</h2>
                <p className="text-sm text-slate-400 mt-0.5">Full overview of this consultation session.</p>
              </div>
              <button onClick={() => setSelectedSession(null)} className="shrink-0 text-slate-400 hover:text-slate-600 mt-0.5">
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Case header */}
            <div className="px-7 pt-5 pb-4 border-b border-slate-100">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 mb-1.5">
                    <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Session ID</span>
                    <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wide ${sessionStatusChip(Number(selectedSession.status || 0))}`}>
                      {SESSION_STATUS_LABELS[Number(selectedSession.status || 0)] || 'Unknown'}
                    </span>
                  </div>
                  <h3 className="text-[17px] font-bold text-slate-900 leading-snug font-jakarta">
                    #{selectedSession.id} — {getServiceName(selectedSession)}
                  </h3>
                  <p className="text-xs text-slate-400 mt-1">
                    {formatUtcToLocal(selectedSession.scheduled_at, { format: 'MMM D, YYYY · hh:mm A', fallback: '-' })}
                  </p>
                </div>
                <span className="shrink-0 text-[13px] font-bold text-slate-800 mt-1">
                  ${Number(selectedSession.paid_amount || 0).toFixed(2)}
                </span>
              </div>
            </div>

            {/* Participants row */}
            <div className="px-7 py-4 border-b border-slate-100 flex items-center gap-4 flex-wrap">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-full bg-[#E8F7F0] text-[#00A16A] flex items-center justify-center text-[10px] font-bold shrink-0">
                  {getStudentName(selectedSession).split(' ').map((n) => n[0] ?? '').join('').slice(0, 2).toUpperCase()}
                </div>
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">Student</p>
                  <p className="text-xs font-semibold text-slate-800">{getStudentName(selectedSession)}</p>
                  {selectedSession.user?.email && (
                    <p className="text-[10px] text-slate-400">{selectedSession.user.email}</p>
                  )}
                </div>
              </div>
              <span className="text-slate-200 text-lg">|</span>
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-full bg-slate-100 text-slate-500 flex items-center justify-center text-[10px] font-bold shrink-0">
                  {getConsultantName(selectedSession).split(' ').map((n) => n[0] ?? '').join('').slice(0, 2).toUpperCase()}
                </div>
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">Consultant</p>
                  <p className="text-xs font-semibold text-slate-800">{getConsultantName(selectedSession)}</p>
                  {selectedSession.consultant?.consultant?.email && (
                    <p className="text-[10px] text-slate-400">{selectedSession.consultant.consultant.email}</p>
                  )}
                </div>
              </div>
            </div>

            {/* Session details grid */}
            <div className="px-7 py-5">
              <p className="text-[11px] font-bold uppercase tracking-widest text-slate-400 mb-3">Session Info</p>
              <div className="grid grid-cols-2 gap-4">
                <div className="rounded-xl border border-slate-100 p-3 bg-slate-50">
                  <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400 mb-1">Date &amp; Time</p>
                  <p className="text-sm font-semibold text-slate-800">
                    {formatUtcToLocal(selectedSession.scheduled_at, { format: 'MMM D, YYYY', fallback: '-' })}
                  </p>
                  <p className="text-xs text-slate-500">
                    {formatUtcToLocal(selectedSession.scheduled_at, { format: 'hh:mm A', fallback: '-' })}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-100 p-3 bg-slate-50">
                  <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400 mb-1">Duration</p>
                  <p className="text-sm font-semibold text-slate-800">{selectedSession.duration_min} mins</p>
                </div>
                <div className="rounded-xl border border-slate-100 p-3 bg-slate-50">
                  <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400 mb-1">Service</p>
                  <p className="text-sm font-semibold text-slate-800">{getServiceName(selectedSession)}</p>
                </div>
                <div className="rounded-xl border border-slate-100 p-3 bg-slate-50">
                  <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400 mb-1">Session Fee</p>
                  <p className="text-sm font-semibold text-slate-800">${Number(selectedSession.paid_amount || 0).toFixed(2)}</p>
                </div>
              </div>
            </div>

          </div>
        </div>
      )}

      {/* ══ Refund Request Detail Modal — Figma Design ═══════════════════════ */}
      {selectedRequest && (
        <div
          className="fixed inset-0 z-[10000] bg-black/50 backdrop-blur-[1px] flex items-center justify-center p-4"
          onClick={() => setSelectedRequest(null)}
        >
          <div
            className="w-full max-w-3xl max-h-[92vh] rounded-[20px] bg-white shadow-2xl border border-emerald-200 overflow-hidden flex flex-col"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 px-6 pt-5 pb-4 border-b border-slate-100">
              <div>
                <h2 className="text-[32px] leading-[1.05] font-bold text-slate-900 font-jakarta">
                  Requests for Reschedule or Refund
                </h2>
                <p className="text-sm text-slate-500 mt-1">
                  Manage pending disputes and session modifications with high-trust oversight.
                </p>
              </div>
              <button
                onClick={() => setSelectedRequest(null)}
                className="shrink-0 text-slate-400 hover:text-slate-600 mt-1"
              >
                <X className="w-6 h-6" />
              </button>
            </div>

            <div className="px-6 py-5 overflow-y-auto">
              <div className="rounded-2xl border border-[#47B98E] bg-[#FBFCFB] p-5">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                  <div className="flex items-center gap-2">
                    <span className="px-2.5 py-1 rounded-full bg-rose-50 text-rose-600 text-[10px] font-bold uppercase tracking-wide">
                      {selectedRequest.refund_type || 'Request'}
                    </span>
                    <span className="text-[11px] text-slate-500">Transaction: {selectedRequest.case_id}</span>
                  </div>
                  <span className="text-[11px] text-slate-500">{timeAgoShort(selectedRequest.requested_on)}</span>
                </div>

                <h3 className="text-[26px] leading-[1.1] font-bold text-slate-900 mb-3 font-jakarta">
                  Case #{selectedRequest.case_id}
                  {selectedRequest.consultation?.service?.title
                    ? `: ${selectedRequest.consultation.service.title}`
                    : ''}
                </h3>

                <div className="flex flex-wrap items-center gap-3 text-sm mb-4">
                  <div className="inline-flex items-center gap-2">
                    <div className="w-7 h-7 rounded-full bg-[#0A8F61] text-white text-[10px] font-bold flex items-center justify-center">
                      {selectedRequest.student.name
                        .split(' ')
                        .map((n) => n[0] ?? '')
                        .join('')
                        .slice(0, 2)
                        .toUpperCase()}
                    </div>
                    <span className="font-semibold text-slate-800">{selectedRequest.student.name}</span>
                  </div>

                  <span className="text-slate-300">→</span>

                  <div className="inline-flex items-center gap-2">
                    <div className="w-7 h-7 rounded-full bg-slate-200 text-slate-700 text-[10px] font-bold flex items-center justify-center">
                      {selectedRequest.consultant.name
                        .split(' ')
                        .map((n) => n[0] ?? '')
                        .join('')
                        .slice(0, 2)
                        .toUpperCase()}
                    </div>
                    <span className="font-semibold text-slate-800">Dr. {selectedRequest.consultant.name}</span>
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-100 bg-[#F4F5F6] p-4 mb-4">
                  <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500 mb-2">
                    Requested By
                  </p>
                  <div className="rounded-xl bg-white border border-slate-100 p-3 flex items-center gap-2.5">
                    <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wide ${selectedRequestActor?.badgeClass || 'bg-slate-100 text-slate-600 border border-slate-200'}`}>
                      {selectedRequestActor?.roleLabel || 'Unknown'}
                    </span>
                    <p className="text-sm font-semibold text-slate-800">
                      {selectedRequestActor?.name || 'Not recorded'}
                    </p>
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-100 bg-[#F4F5F6] p-4 mb-4">
                  <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500 mb-2">
                    {selectedRequestActor?.messageLabel || 'Cancellation Message'}
                  </p>
                  <div className="rounded-xl bg-white border border-slate-100 p-3">
                    <p className="text-sm leading-relaxed text-slate-700">
                      {selectedRequest.refund_reason || 'No additional reason was provided.'}
                    </p>
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-100 bg-[#F4F5F6] p-4">
                  <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500 mb-3">
                    System Audit &amp; Timeline
                  </p>

                  {selectedRequest.timeline?.length ? (
                    <div className="space-y-3">
                      {selectedRequest.timeline.map((item) => (
                        <div key={item.key} className="flex items-start gap-3">
                          <div className="w-6 h-6 rounded-full bg-[#D1FAE5] text-[#059669] flex items-center justify-center shrink-0 mt-0.5">
                            <Clock3 className="w-3.5 h-3.5" />
                          </div>
                          <div>
                            <p className="text-sm font-semibold text-slate-800">{item.label}</p>
                            <p className="text-[11px] text-slate-500 mt-0.5">
                              {formatUtcToLocal(item.timestamp, {
                                format: 'MMM D, YYYY · hh:mm A',
                                fallback: '-',
                              })}
                            </p>
                            <p className="text-xs text-slate-500 mt-1">{item.description}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-sm text-slate-400">No timeline entries available.</p>
                  )}
                </div>
              </div>
            </div>

            {selectedRequest.status === 'PENDING' && (
              <div className="px-6 py-4 border-t border-slate-100 bg-white flex items-center justify-end gap-3">
                <button
                  onClick={handleDeny}
                  disabled={Boolean(actionLoading)}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#BA3D3D] text-white px-4 py-2 text-sm font-semibold hover:bg-[#9E3030] disabled:opacity-60 transition-colors"
                >
                  {actionLoading === 'deny' ? <Loader2 className="w-4 h-4 animate-spin" /> : <Ban className="w-4 h-4" />}
                  Deny
                </button>
                <button
                  onClick={() => openReschedulePicker(selectedRequest)}
                  disabled={Boolean(actionLoading)}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#CBD5E1] text-slate-700 px-4 py-2 text-sm font-semibold hover:bg-[#BFC9D8] disabled:opacity-60 transition-colors"
                >
                  <RefreshCcw className="w-4 h-4" />
                  Reschedule
                </button>
                <button
                  onClick={handleApprove}
                  disabled={Boolean(actionLoading)}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#007D52] text-white px-4 py-2 text-sm font-semibold hover:bg-[#006845] disabled:opacity-60 transition-colors"
                >
                  {actionLoading === 'approve' ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
                  Approve Refund
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ══ Reschedule Picker Modal ══════════════════════════════════════════ */}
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

