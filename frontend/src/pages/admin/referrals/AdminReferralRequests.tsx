import { useCallback, useEffect, useMemo, useState } from 'react';
import { useAuth } from '@clerk/clerk-react';
import {
  BriefcaseBusiness,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Globe,
  Linkedin,
  Loader2,
  Search,
  UserRound,
} from 'lucide-react';
import DashboardNavbar from '../../../components/layout/DashboardNavbar';
import { useToast } from '../../../context/ToastContext';
import {
  fetchAdminReferralRequests,
  markAdminReferralRequestEligible,
  markAdminReferralRequestShortlisted,
  updateAdminReferralRequest,
  type AdminReferralRequestRecord,
  type ReferralRequestStatus,
} from '../../../services/referralRequestApi';

type DraftState = {
  placed_company: string;
  refered_by: string;
  placed_salary: string;
};

const statusLabels: Record<ReferralRequestStatus, string> = {
  pending: 'Pending',
  eligible: 'Eligible',
  shortlisted: 'Shortlisted',
  rejected: 'Rejected',
};

const statusClassNames: Record<ReferralRequestStatus, string> = {
  pending: 'bg-[#FEF3C7] text-[#B54708] border-[#FDE68A]',
  eligible: 'bg-[#E8F7F0] text-[#067647] border-[#A6F4C5]',
  shortlisted: 'bg-[#E0EAFF] text-[#1849A9] border-[#B2CCFF]',
  rejected: 'bg-[#FEE4E2] text-[#B42318] border-[#FECDCA]',
};

function getErrorMessage(error: unknown, fallback: string): string {
  if (!error || typeof error !== 'object') {
    return fallback;
  }

  const maybeResponse = (error as { response?: { data?: { message?: string } } }).response;
  return maybeResponse?.data?.message || fallback;
}

function toExternalUrl(value?: string | null): string | null {
  const normalized = String(value || '').trim();
  if (!normalized) return null;
  if (/^https?:\/\//i.test(normalized)) {
    return normalized;
  }
  return `https://${normalized}`;
}

function formatCurrency(value?: number | null): string {
  if (value == null || !Number.isFinite(Number(value))) {
    return 'Not provided';
  }

  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(Number(value));
}

export default function AdminReferralRequests() {
  const { getToken } = useAuth();
  const { showToast } = useToast();

  const [requests, setRequests] = useState<AdminReferralRequestRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<ReferralRequestStatus | 'all'>('all');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [drafts, setDrafts] = useState<Record<number, DraftState>>({});
  const [actionLoading, setActionLoading] = useState<Record<number, string | null>>({});
  const [expandedRequestId, setExpandedRequestId] = useState<number | null>(null);

  const loadReferralRequests = useCallback(
    async (opts?: { silent?: boolean }) => {
      const silent = Boolean(opts?.silent);
      if (!silent) {
        setIsLoading(true);
      } else {
        setIsRefreshing(true);
      }

      try {
        const token = await getToken();
        if (!token) {
          showToast('Please login again to continue.', 'error');
          return;
        }

        const response = await fetchAdminReferralRequests(token, {
          page,
          limit: 10,
          search,
          status: statusFilter,
        });

        setRequests(response.data || []);
        setTotalPages(response.meta?.totalPages || 1);
        setTotalCount(response.meta?.total || 0);

        setDrafts((prev) => {
          const next = { ...prev };
          for (const request of response.data || []) {
            if (!next[request.id]) {
              next[request.id] = {
                placed_company: request.placed_company || '',
                refered_by: request.refered_by || '',
                placed_salary:
                  request.placed_salary != null && Number.isFinite(request.placed_salary)
                    ? String(request.placed_salary)
                    : '',
              };
            }
          }
          return next;
        });
      } catch (error) {
        showToast(getErrorMessage(error, 'Failed to load referral requests.'), 'error');
      } finally {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    },
    [getToken, page, search, showToast, statusFilter],
  );

  useEffect(() => {
    loadReferralRequests();
  }, [loadReferralRequests]);

  const summary = useMemo(() => {
    const counts: Record<ReferralRequestStatus, number> = {
      pending: 0,
      eligible: 0,
      shortlisted: 0,
      rejected: 0,
    };

    for (const request of requests) {
      counts[request.status] += 1;
    }

    return counts;
  }, [requests]);

  const setDraftField = (id: number, key: keyof DraftState, value: string) => {
    setDrafts((prev) => ({
      ...prev,
      [id]: {
        placed_company: prev[id]?.placed_company || '',
        refered_by: prev[id]?.refered_by || '',
        placed_salary: prev[id]?.placed_salary || '',
        [key]: value,
      },
    }));
  };

  const setLoadingState = (id: number, value: string | null) => {
    setActionLoading((prev) => ({ ...prev, [id]: value }));
  };

  const handleMarkEligible = async (requestId: number) => {
    setLoadingState(requestId, 'eligible');
    try {
      const token = await getToken();
      if (!token) {
        showToast('Please login again to continue.', 'error');
        return;
      }
      await markAdminReferralRequestEligible(token, requestId);
      showToast('Marked as eligible.', 'success');
      await loadReferralRequests({ silent: true });
    } catch (error) {
      showToast(getErrorMessage(error, 'Failed to mark eligible.'), 'error');
    } finally {
      setLoadingState(requestId, null);
    }
  };

  const handleMarkShortlisted = async (requestId: number) => {
    const draft = drafts[requestId] || {
      placed_company: '',
      refered_by: '',
      placed_salary: '',
    };

    if (!draft.placed_company.trim()) {
      showToast('Please enter shortlisted company before marking shortlisted.', 'info');
      return;
    }

    setLoadingState(requestId, 'shortlisted');
    try {
      const token = await getToken();
      if (!token) {
        showToast('Please login again to continue.', 'error');
        return;
      }

      await markAdminReferralRequestShortlisted(token, requestId, {
        placed_company: draft.placed_company.trim(),
        refered_by: draft.refered_by.trim() || undefined,
        placed_salary: Number.isFinite(Number(draft.placed_salary))
          ? Number(draft.placed_salary)
          : undefined,
      });

      showToast('Marked as shortlisted.', 'success');
      await loadReferralRequests({ silent: true });
    } catch (error) {
      showToast(getErrorMessage(error, 'Failed to mark shortlisted.'), 'error');
    } finally {
      setLoadingState(requestId, null);
    }
  };

  const handleReject = async (requestId: number) => {
    setLoadingState(requestId, 'reject');
    try {
      const token = await getToken();
      if (!token) {
        showToast('Please login again to continue.', 'error');
        return;
      }

      await updateAdminReferralRequest(token, requestId, {
        status: 'rejected',
      });
      showToast('Marked as rejected.', 'success');
      await loadReferralRequests({ silent: true });
    } catch (error) {
      showToast(getErrorMessage(error, 'Failed to reject request.'), 'error');
    } finally {
      setLoadingState(requestId, null);
    }
  };

  const handleSaveTrackingDetails = async (requestId: number) => {
    const draft = drafts[requestId] || {
      placed_company: '',
      refered_by: '',
      placed_salary: '',
    };

    setLoadingState(requestId, 'save');
    try {
      const token = await getToken();
      if (!token) {
        showToast('Please login again to continue.', 'error');
        return;
      }

      await updateAdminReferralRequest(token, requestId, {
        placed_company: draft.placed_company.trim() || undefined,
        refered_by: draft.refered_by.trim() || undefined,
        placed_salary: Number.isFinite(Number(draft.placed_salary))
          ? Number(draft.placed_salary)
          : undefined,
      });

      showToast('Tracking details updated.', 'success');
      await loadReferralRequests({ silent: true });
    } catch (error) {
      showToast(getErrorMessage(error, 'Failed to update tracking details.'), 'error');
    } finally {
      setLoadingState(requestId, null);
    }
  };

  return (
    <div className="min-h-screen bg-[#F3F1E4]">
      <DashboardNavbar />

      <main className="max-w-[1420px] mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <section className="mb-6">
          <h1 className="text-[40px] leading-tight font-bold text-[#1F2937]">Referral Requests</h1>
          <p className="text-sm text-slate-500 mt-1">
            Manage candidate referral requests and move them through pending, eligible, and shortlisted stages.
          </p>
        </section>

        <section className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
          {([
            { key: 'pending', label: 'Pending', value: summary.pending },
            { key: 'eligible', label: 'Eligible', value: summary.eligible },
            { key: 'shortlisted', label: 'Shortlisted', value: summary.shortlisted },
            { key: 'rejected', label: 'Rejected', value: summary.rejected },
          ] as const).map((item) => (
            <div key={item.key} className="rounded-xl border border-[#E4E7EC] bg-white px-4 py-3">
              <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[#667085]">{item.label}</p>
              <p className="mt-1 text-2xl font-bold text-[#101828]">{item.value}</p>
            </div>
          ))}
        </section>

        <section className="rounded-xl border border-[#E4E7EC] bg-white p-4 sm:p-5 mb-6">
          <div className="grid grid-cols-1 md:grid-cols-[1fr_220px_auto] gap-3">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#667085]" />
              <input
                value={search}
                onChange={(event) => {
                  setPage(1);
                  setSearch(event.target.value);
                }}
                className="h-10 w-full rounded-lg border border-[#D0D5DD] pl-9 pr-3 text-sm outline-none focus:border-[#00A16A] focus:ring-2 focus:ring-[#00A16A]/20"
                placeholder="Search by name, email, mobile, role"
              />
            </div>

            <select
              value={statusFilter}
              onChange={(event) => {
                setPage(1);
                setStatusFilter(event.target.value as ReferralRequestStatus | 'all');
              }}
              className="h-10 rounded-lg border border-[#D0D5DD] px-3 text-sm outline-none focus:border-[#00A16A] focus:ring-2 focus:ring-[#00A16A]/20"
            >
              <option value="all">All statuses</option>
              <option value="pending">Pending</option>
              <option value="eligible">Eligible</option>
              <option value="shortlisted">Shortlisted</option>
              <option value="rejected">Rejected</option>
            </select>

            <button
              type="button"
              onClick={() => loadReferralRequests({ silent: true })}
              className="inline-flex h-10 items-center justify-center rounded-lg border border-[#D0D5DD] px-4 text-sm font-semibold text-[#344054] hover:bg-[#F9FAFB]"
            >
              {isRefreshing ? (
                <span className="inline-flex items-center gap-2"><Loader2 className="w-4 h-4 animate-spin" />Refreshing</span>
              ) : (
                'Refresh'
              )}
            </button>
          </div>
        </section>

        {isLoading ? (
          <div className="rounded-xl border border-[#E4E7EC] bg-white p-12 text-center">
            <Loader2 className="w-7 h-7 animate-spin text-[#00A16A] mx-auto" />
            <p className="mt-2 text-sm text-[#667085]">Loading referral requests...</p>
          </div>
        ) : requests.length === 0 ? (
          <div className="rounded-xl border border-[#E4E7EC] bg-white p-12 text-center text-[#667085]">
            No referral requests found for this filter.
          </div>
        ) : (
          <section className="space-y-3">
            {requests.map((request) => {
              const draft = drafts[request.id] || {
                placed_company: request.placed_company || '',
                refered_by: request.refered_by || '',
                placed_salary:
                  request.placed_salary != null && Number.isFinite(request.placed_salary)
                    ? String(request.placed_salary)
                    : '',
              };

              const loadingKey = actionLoading[request.id];
              const isExpanded = expandedRequestId === request.id;
              const canMarkEligible = request.status === 'pending';
              const canMarkShortlisted =
                request.status === 'pending' || request.status === 'eligible';
              const canReject = request.status !== 'rejected';
              const locationLine = [request.city, request.state, request.country].filter(Boolean).join(', ');
              const jobLinkUrl = toExternalUrl(request.job_link);
              const linkedInUrl = toExternalUrl(request.linkedin_url);
              const portfolioUrl = toExternalUrl(request.git_hub_url);
              const resumeUrl = toExternalUrl(request.resume);

              return (
                <article
                  key={request.id}
                  className="rounded-xl border border-[#E4E7EC] bg-white shadow-sm"
                >
                  <button
                    type="button"
                    onClick={() =>
                      setExpandedRequestId((prev) => (prev === request.id ? null : request.id))
                    }
                    className="w-full p-4 text-left flex items-start justify-between gap-3 hover:bg-[#F9FAFB] transition-colors"
                  >
                    <div className="min-w-0">
                      <h2 className="text-base font-bold text-[#101828] truncate">
                        {request.name || 'Unnamed Candidate'}
                      </h2>
                      <p className="text-sm text-[#475467] truncate">{request.email || 'No email provided'}</p>
                      <p className="text-xs text-[#667085] mt-1">
                        {request.appling_position || 'Role not provided'}
                        {' • '}
                        {new Date(request.created_at).toLocaleDateString()}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span
                        className={`inline-flex items-center rounded-full border px-2.5 py-1 text-[11px] font-semibold ${statusClassNames[request.status]}`}
                      >
                        {statusLabels[request.status]}
                      </span>
                      {isExpanded ? (
                        <ChevronUp className="w-4 h-4 text-[#667085]" />
                      ) : (
                        <ChevronDown className="w-4 h-4 text-[#667085]" />
                      )}
                    </div>
                  </button>

                  {isExpanded ? (
                    <div className="px-4 pb-4 border-t border-[#EAECF0]">
                      <div className="pt-4 flex flex-col gap-4">
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3 text-sm">
                          <div className="rounded-lg bg-[#F9FAFB] p-3">
                            <p className="text-xs text-[#667085]">Mobile</p>
                            <p className="mt-1 font-semibold text-[#101828]">{request.mobile_no || 'No mobile number'}</p>
                          </div>
                          <div className="rounded-lg bg-[#F9FAFB] p-3">
                            <p className="text-xs text-[#667085]">Location</p>
                            <p className="mt-1 font-semibold text-[#101828]">{locationLine || 'Location not provided'}</p>
                          </div>
                          <div className="rounded-lg bg-[#F9FAFB] p-3">
                            <p className="text-xs text-[#667085]">Target Companies</p>
                            <p className="mt-1 font-semibold text-[#101828]">{request.target_companies || 'N/A'}</p>
                          </div>
                          <div className="rounded-lg bg-[#F9FAFB] p-3">
                            <p className="text-xs text-[#667085]">Submitted</p>
                            <p className="mt-1 font-semibold text-[#101828]">{new Date(request.created_at).toLocaleString()}</p>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3 text-sm">
                          <div className="rounded-lg bg-[#F9FAFB] p-3">
                            <p className="text-xs text-[#667085]">Current Profile</p>
                            <p className="mt-1 font-semibold text-[#101828]">{request.current_role_name || 'Role not provided'}</p>
                            <p className="text-xs text-[#667085]">{request.current_company || 'Company not provided'}</p>
                          </div>
                          <div className="rounded-lg bg-[#F9FAFB] p-3">
                            <p className="text-xs text-[#667085]">Salary Snapshot</p>
                            <p className="mt-1 font-semibold text-[#101828]">Current: {formatCurrency(request.current_salary)}</p>
                            <p className="text-xs text-[#667085]">Expected: {formatCurrency(request.expected_salary)}</p>
                          </div>
                          <div className="rounded-lg bg-[#F9FAFB] p-3">
                            <p className="text-xs text-[#667085]">Notice Period</p>
                            <p className="mt-1 font-semibold text-[#101828]">
                              {request.notice_period != null ? `${request.notice_period} days` : 'Not provided'}
                            </p>
                          </div>
                          <div className="rounded-lg bg-[#F9FAFB] p-3">
                            <p className="text-xs text-[#667085]">Handled By</p>
                            <p className="mt-1 font-semibold text-[#101828]">{request.handled_by || 'Not assigned'}</p>
                          </div>
                        </div>

                        <div className="rounded-xl border border-[#E4E7EC] bg-[#FCFCFD] p-4">
                          <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[#667085]">Candidate Links</p>
                          <div className="mt-3 grid grid-cols-1 md:grid-cols-2 gap-2">
                            <a
                              href={jobLinkUrl || '#'}
                              target="_blank"
                              rel="noreferrer"
                              className={`inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-semibold ${jobLinkUrl ? 'border-[#D0D5DD] text-[#344054] hover:bg-[#F2F4F7]' : 'border-[#EAECF0] text-[#98A2B3] pointer-events-none'}`}
                            >
                              <BriefcaseBusiness className="w-3.5 h-3.5" />
                              Job Link
                              {jobLinkUrl ? <ExternalLink className="w-3.5 h-3.5" /> : null}
                            </a>

                            <a
                              href={linkedInUrl || '#'}
                              target="_blank"
                              rel="noreferrer"
                              className={`inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-semibold ${linkedInUrl ? 'border-[#D0D5DD] text-[#344054] hover:bg-[#F2F4F7]' : 'border-[#EAECF0] text-[#98A2B3] pointer-events-none'}`}
                            >
                              <Linkedin className="w-3.5 h-3.5" />
                              LinkedIn URL
                              {linkedInUrl ? <ExternalLink className="w-3.5 h-3.5" /> : null}
                            </a>

                            <a
                              href={portfolioUrl || '#'}
                              target="_blank"
                              rel="noreferrer"
                              className={`inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-semibold ${portfolioUrl ? 'border-[#D0D5DD] text-[#344054] hover:bg-[#F2F4F7]' : 'border-[#EAECF0] text-[#98A2B3] pointer-events-none'}`}
                            >
                              <Globe className="w-3.5 h-3.5" />
                              Portfolio / GitHub
                              {portfolioUrl ? <ExternalLink className="w-3.5 h-3.5" /> : null}
                            </a>

                            <a
                              href={resumeUrl || '#'}
                              target="_blank"
                              rel="noreferrer"
                              className={`inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-semibold ${resumeUrl ? 'border-[#D0D5DD] text-[#344054] hover:bg-[#F2F4F7]' : 'border-[#EAECF0] text-[#98A2B3] pointer-events-none'}`}
                            >
                              <UserRound className="w-3.5 h-3.5" />
                              Resume
                              {resumeUrl ? <ExternalLink className="w-3.5 h-3.5" /> : null}
                            </a>
                          </div>
                        </div>

                        {(request.skills.length > 0 || request.extra_details) ? (
                          <div className="rounded-xl border border-[#E4E7EC] bg-white p-4">
                            {request.skills.length > 0 ? (
                              <div>
                                <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[#667085]">Skills</p>
                                <div className="mt-2 flex flex-wrap gap-2">
                                  {request.skills.map((skill) => (
                                    <span
                                      key={skill}
                                      className="inline-flex items-center rounded-full bg-[#EEF4FF] px-2.5 py-1 text-xs font-medium text-[#1849A9]"
                                    >
                                      {skill}
                                    </span>
                                  ))}
                                </div>
                              </div>
                            ) : null}

                            {request.extra_details ? (
                              <div className={request.skills.length > 0 ? 'mt-4' : ''}>
                                <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[#667085]">Candidate Notes</p>
                                <p className="mt-1 text-sm text-[#344054] whitespace-pre-wrap">{request.extra_details}</p>
                              </div>
                            ) : null}
                          </div>
                        ) : null}

                        <div className="rounded-xl border border-[#E4E7EC] bg-[#FCFCFD] p-4">
                          <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[#667085] mb-3">Finalization Details</p>
                          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                            <div>
                              <label className="text-xs font-medium text-[#344054]">Shortlisted company</label>
                              <input
                                value={draft.placed_company}
                                onChange={(event) => setDraftField(request.id, 'placed_company', event.target.value)}
                                className="mt-1 h-10 w-full rounded-lg border border-[#D0D5DD] px-3 text-sm outline-none focus:border-[#00A16A] focus:ring-2 focus:ring-[#00A16A]/20"
                                placeholder="Company name"
                              />
                            </div>

                            <div>
                              <label className="text-xs font-medium text-[#344054]">Referral user name</label>
                              <input
                                value={draft.refered_by}
                                onChange={(event) => setDraftField(request.id, 'refered_by', event.target.value)}
                                className="mt-1 h-10 w-full rounded-lg border border-[#D0D5DD] px-3 text-sm outline-none focus:border-[#00A16A] focus:ring-2 focus:ring-[#00A16A]/20"
                                placeholder="Referred by"
                              />
                            </div>

                            <div>
                              <label className="text-xs font-medium text-[#344054]">Placed salary</label>
                              <input
                                type="number"
                                min={0}
                                value={draft.placed_salary}
                                onChange={(event) => setDraftField(request.id, 'placed_salary', event.target.value)}
                                className="mt-1 h-10 w-full rounded-lg border border-[#D0D5DD] px-3 text-sm outline-none focus:border-[#00A16A] focus:ring-2 focus:ring-[#00A16A]/20"
                                placeholder="Optional"
                              />
                            </div>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          {canMarkEligible ? (
                            <button
                              type="button"
                              onClick={() => handleMarkEligible(request.id)}
                              disabled={Boolean(loadingKey)}
                              className="inline-flex h-9 items-center rounded-lg bg-[#00A16A] px-4 text-xs font-semibold text-white hover:bg-[#008A59] disabled:opacity-60"
                            >
                              {loadingKey === 'eligible' ? (
                                <span className="inline-flex items-center gap-2"><Loader2 className="w-3.5 h-3.5 animate-spin" />Saving</span>
                              ) : (
                                'Eligible'
                              )}
                            </button>
                          ) : null}

                          {canMarkShortlisted ? (
                            <button
                              type="button"
                              onClick={() => handleMarkShortlisted(request.id)}
                              disabled={Boolean(loadingKey)}
                              className="inline-flex h-9 items-center rounded-lg bg-[#1849A9] px-4 text-xs font-semibold text-white hover:bg-[#123A87] disabled:opacity-60"
                            >
                              {loadingKey === 'shortlisted' ? (
                                <span className="inline-flex items-center gap-2"><Loader2 className="w-3.5 h-3.5 animate-spin" />Saving</span>
                              ) : (
                                'Shortlisted'
                              )}
                            </button>
                          ) : null}

                          {canReject ? (
                            <button
                              type="button"
                              onClick={() => handleReject(request.id)}
                              disabled={Boolean(loadingKey)}
                              className="inline-flex h-9 items-center rounded-lg bg-[#B42318] px-4 text-xs font-semibold text-white hover:bg-[#912018] disabled:opacity-60"
                            >
                              {loadingKey === 'reject' ? (
                                <span className="inline-flex items-center gap-2"><Loader2 className="w-3.5 h-3.5 animate-spin" />Saving</span>
                              ) : (
                                'Reject'
                              )}
                            </button>
                          ) : null}

                          <button
                            type="button"
                            onClick={() => handleSaveTrackingDetails(request.id)}
                            disabled={Boolean(loadingKey)}
                            className="inline-flex h-9 items-center rounded-lg border border-[#D0D5DD] bg-white px-4 text-xs font-semibold text-[#344054] hover:bg-[#F9FAFB] disabled:opacity-60"
                          >
                            {loadingKey === 'save' ? (
                              <span className="inline-flex items-center gap-2"><Loader2 className="w-3.5 h-3.5 animate-spin" />Saving</span>
                            ) : (
                              'Save tracking fields'
                            )}
                          </button>
                        </div>
                      </div>
                    </div>
                  ) : null}
                </article>
              );
            })}
          </section>
        )}

        <section className="mt-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-xl border border-[#E4E7EC] bg-white px-4 py-3">
          <p className="text-sm text-[#667085]">
            Showing page {page} of {Math.max(totalPages, 1)} • Total {totalCount} requests
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setPage((prev) => Math.max(1, prev - 1))}
              disabled={page <= 1}
              className="inline-flex h-9 items-center rounded-lg border border-[#D0D5DD] px-3 text-sm font-medium text-[#344054] hover:bg-[#F9FAFB] disabled:opacity-50"
            >
              Previous
            </button>
            <button
              type="button"
              onClick={() => setPage((prev) => (prev >= totalPages ? prev : prev + 1))}
              disabled={page >= totalPages}
              className="inline-flex h-9 items-center rounded-lg border border-[#D0D5DD] px-3 text-sm font-medium text-[#344054] hover:bg-[#F9FAFB] disabled:opacity-50"
            >
              Next
            </button>
          </div>
        </section>
      </main>
    </div>
  );
}
