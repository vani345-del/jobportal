import { useState, useEffect, useCallback, useMemo } from 'react';
import { useAuth } from '@clerk/clerk-react';
import axios from 'axios';
import { API_BASE_URL } from '../../../config/api';
import DashboardNavbar from '../../../components/layout/DashboardNavbar';
import { useToast } from '../../../context/ToastContext';
import { parseUtcTimestamp } from '../../../lib/dateTime';

type AppStatus = 'PENDING' | 'APPROVED' | 'REJECTED';
type PriorityFilter = 'High' | 'Medium' | 'Low';

const LINKEDIN_ICON_URL =
  'https://res.cloudinary.com/dinjlr7se/image/upload/v1775629200/Group_wfhtxi.png';
const WEBSITE_ICON_URL =
  'https://res.cloudinary.com/dinjlr7se/image/upload/v1775629200/Frame_3545_gdhrwj.png';

interface ApplicationUser {
  id: number;
  first_name: string;
  last_name: string;
  email: string;
  avatar: string | null;
  linkedin_url: string | null;
  current_position?: string | null;
  current_company?: string | null;
}

interface ConsultantApp {
  id: number;
  status: AppStatus;
  experience: string | null;
  credentials: string | null;
  linkedin_url: string | null;
  portfolio_url: string | null;
  admin_remarks: string | null;
  admin_notes?: string | null;
  created_at: string;
  updated_at?: string;
  user: ApplicationUser | null;
}

function timeAgo(value: string | number | null | undefined): string {
  const parsed = parseUtcTimestamp(value);
  if (!parsed) return 'Just now';

  const diffMs = Date.now() - parsed.valueOf();
  if (diffMs <= 0) return 'Just now';

  const seconds = Math.floor(diffMs / 1000);
  if (seconds < 60) {
    return `${seconds} sec${seconds === 1 ? '' : 's'} ago`;
  }

  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) {
    return `${minutes} min${minutes === 1 ? '' : 's'} ago`;
  }

  const hours = Math.floor(minutes / 60);
  if (hours < 24) {
    return `${hours} hour${hours === 1 ? '' : 's'} ago`;
  }

  const days = Math.floor(hours / 24);
  if (days < 7) {
    return `${days} day${days === 1 ? '' : 's'} ago`;
  }

  const weeks = Math.floor(days / 7);
  if (weeks < 4) {
    return `${weeks} week${weeks === 1 ? '' : 's'} ago`;
  }

  const months = Math.floor(days / 30);
  if (months < 12) {
    return `${months} month${months === 1 ? '' : 's'} ago`;
  }

  const years = Math.floor(days / 365);
  return `${years} year${years === 1 ? '' : 's'} ago`;
}

function getPriorityForApplication(app: ConsultantApp): PriorityFilter {
  if (app.status === 'PENDING') return 'High';
  if (app.status === 'REJECTED') return 'Medium';
  return 'Low';
}

function getPriorityChipClass(priority: PriorityFilter): string {
  if (priority === 'High') return 'bg-red-50 text-red-600 border border-red-100';
  if (priority === 'Medium') return 'bg-amber-50 text-amber-600 border border-amber-100';
  return 'bg-emerald-50 text-emerald-700 border border-emerald-100';
}

function getStatusChipClass(status: AppStatus): string {
  if (status === 'PENDING') return 'bg-yellow-50 text-yellow-700 border border-yellow-100';
  if (status === 'APPROVED') return 'bg-green-50 text-green-700 border border-green-100';
  return 'bg-red-50 text-red-700 border border-red-100';
}

function deriveRoleLabel(app: ConsultantApp): string {
  const explicitRole = app.user?.current_position?.trim();
  if (explicitRole) return explicitRole;

  const exp = (app.experience || '').toLowerCase();
  if (exp.includes('recruit')) return 'Recruiter';
  if (exp.includes('engineer')) return 'Engineer';
  if (exp.includes('manager')) return 'Manager';
  return 'Consultant';
}

function getExperienceText(app: ConsultantApp): string {
  const value = app.experience?.trim();
  if (value) return value;
  return 'No experience details submitted yet.';
}

function getWebsiteLabel(url: string): string {
  return url.replace(/^https?:\/\//i, '').replace(/^www\./i, '').replace(/\/$/, '');
}

function InitialsAvatar({
  firstName,
  lastName,
  size = 'md',
}: {
  firstName: string;
  lastName: string;
  size?: 'sm' | 'md';
}) {
  const initials = `${firstName?.[0] ?? ''}${lastName?.[0] ?? ''}`.toUpperCase() || '?';
  const sz = size === 'sm' ? 'w-8 h-8 text-xs' : 'w-12 h-12 text-sm';
  return (
    <div
      className={`${sz} rounded-full bg-[#008459] flex items-center justify-center text-white font-bold flex-shrink-0`}
    >
      {initials}
    </div>
  );
}

function ExternalLinkIcon() {
  return (
    <svg className="w-3.5 h-3.5 text-[#4B5563]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14 5h5m0 0v5m0-5L10 14" />
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d="M14 10v6a2 2 0 01-2 2H6a2 2 0 01-2-2V8a2 2 0 012-2h6"
      />
    </svg>
  );
}

function AdminNotesPanel({
  app,
  onNoteSaved,
}: {
  app: ConsultantApp;
  onNoteSaved: (id: number, note: string) => void;
}) {
  const { getToken } = useAuth();
  const [noteText, setNoteText] = useState('');
  const [saving, setSaving] = useState(false);
  const storedNote = app.admin_notes ?? app.admin_remarks ?? '';

  const handlePost = async () => {
    const trimmed = noteText.trim();
    if (!trimmed) return;

    setSaving(true);
    try {
      const token = await getToken();
      await axios.patch(
        `${API_BASE_URL}/api/admin/consultant-applications/${app.id}/notes`,
        {
          adminNotes: trimmed,
          adminRemarks: trimmed,
        },
        { headers: { Authorization: `Bearer ${token}` } },
      );
      onNoteSaved(app.id, trimmed);
      setNoteText('');
    } catch (e) {
      console.error('Failed to save note', e);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="w-full md:w-[300px] md:min-w-[300px] md:border-l border-gray-100 md:pl-5 flex flex-col gap-2">
      <div className="flex items-center justify-between">
        <span className="text-[12px] font-bold text-gray-800 font-jakarta">Admin Notes</span>
        <span className="text-[9px] text-gray-400 font-jakarta whitespace-nowrap">Internal Use Only</span>
      </div>

      {storedNote ? (
        <div className="bg-gray-50 rounded-xl px-2.5 py-2 text-[11px] text-gray-600 font-jakarta leading-relaxed border border-gray-100 h-[52px] overflow-y-auto">
          {storedNote}
        </div>
      ) : (
        <p className="text-[10px] text-gray-400 font-jakarta">No previous notes.</p>
      )}

      <textarea
        rows={5}
        placeholder="Add Internal Notes..."
        value={noteText}
        onChange={(e) => setNoteText(e.target.value)}
        className="w-full h-[132px] px-3 py-2 text-[12px] border border-gray-200 rounded-xl resize-none focus:outline-none focus:border-[#008459] font-jakarta text-gray-700 placeholder-gray-300"
      />

      <button
        onClick={handlePost}
        disabled={saving || !noteText.trim()}
        className="w-full py-2 rounded-xl bg-[#008459] text-white text-[12px] font-semibold font-jakarta hover:opacity-90 disabled:opacity-40 transition-all"
      >
        {saving ? 'Saving...' : 'Post Notes'}
      </button>
    </div>
  );
}

export default function Approvals() {
  const { getToken } = useAuth();
  const { showToast } = useToast();
  const [applications, setApplications] = useState<ConsultantApp[]>([]);
  const [loading, setLoading] = useState(true);
  const [priorityFilter, setPriorityFilter] = useState<PriorityFilter | null>(null);
  const [activeTab, setActiveTab] = useState<'profile' | 'article' | 'consultation'>('profile');

  const [rejectModal, setRejectModal] = useState<{ open: boolean; appId: number | null; remarks: string }>({
    open: false,
    appId: null,
    remarks: '',
  });
  const [actionLoading, setActionLoading] = useState<number | null>(null);

  const fetchApplications = useCallback(async () => {
    setLoading(true);
    try {
      const token = await getToken();
      const res = await axios.get<ConsultantApp[]>(`${API_BASE_URL}/api/admin/consultant-applications`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setApplications(res.data);
    } catch (err) {
      console.error('Failed to fetch applications:', err);
    } finally {
      setLoading(false);
    }
  }, [getToken]);

  useEffect(() => {
    fetchApplications();
  }, [fetchApplications]);

  const handleApprove = async (id: number) => {
    setActionLoading(id);
    try {
      const token = await getToken();
      await axios.patch(
        `${API_BASE_URL}/api/admin/consultant-applications/${id}/approve`,
        {},
        { headers: { Authorization: `Bearer ${token}` } },
      );
      setApplications((prev) => prev.map((a) => (a.id === id ? { ...a, status: 'APPROVED' as AppStatus } : a)));
      showToast('Approved successfully.', 'success');
    } catch (err) {
      console.error('Approve failed:', err);
      showToast('Failed to approve application.', 'error');
    } finally {
      setActionLoading(null);
    }
  };

  const handleRejectSubmit = async () => {
    if (!rejectModal.appId) return;

    setActionLoading(rejectModal.appId);
    try {
      const token = await getToken();
      await axios.patch(
        `${API_BASE_URL}/api/admin/consultant-applications/${rejectModal.appId}/reject`,
        {
          adminNotes: rejectModal.remarks,
          adminRemarks: rejectModal.remarks,
        },
        { headers: { Authorization: `Bearer ${token}` } },
      );

      setApplications((prev) =>
        prev.map((a) =>
          a.id === rejectModal.appId
            ? {
                ...a,
                status: 'REJECTED' as AppStatus,
                admin_remarks: rejectModal.remarks,
                admin_notes: rejectModal.remarks,
              }
            : a,
        ),
      );

      setRejectModal({ open: false, appId: null, remarks: '' });
    } catch (err) {
      console.error('Reject failed:', err);
    } finally {
      setActionLoading(null);
    }
  };

  const handleNoteSaved = (id: number, note: string) => {
    setApplications((prev) =>
      prev.map((a) =>
        a.id === id
          ? {
              ...a,
              admin_remarks: note,
              admin_notes: note,
            }
          : a,
      ),
    );
  };

  const pendingCount = applications.filter((a) => a.status === 'PENDING').length;

  const displayed = useMemo(() => {
    return applications.filter((app) => {
      if (!priorityFilter) return true;
      return getPriorityForApplication(app) === priorityFilter;
    });
  }, [applications, priorityFilter]);

  const tabs = [
    { key: 'profile', label: 'Profile Approvals', count: pendingCount },
    { key: 'article', label: 'Article Management', count: 0 },
    { key: 'consultation', label: 'Consultation Manage', count: 0 },
  ] as const;

  const priorities: PriorityFilter[] = ['High', 'Medium', 'Low'];

  const priorityFilterStyles: Record<PriorityFilter, string> = {
    High: 'text-red-600 font-bold',
    Medium: 'text-yellow-600 font-bold',
    Low: 'text-green-600 font-bold',
  };

  return (
    <div className="min-h-screen" style={{ background: '#F3F1E4' }}>
      <DashboardNavbar />

      <div className="max-w-[1340px] mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-6">
          <h1 className="text-[28px] font-bold text-gray-900 font-jakarta">Verification Center</h1>
          <p className="text-[13px] text-gray-500 mt-1 font-jakarta">Manage profile approvals and content quality</p>
        </div>

        <div className="flex items-center justify-between mb-6 flex-wrap gap-3">
          <div className="flex gap-2 bg-white rounded-xl p-1 shadow-sm flex-wrap">
            {tabs.map((tab) => (
              <button
                key={tab.key}
                onClick={() => setActiveTab(tab.key)}
                className={`flex items-center gap-2 px-4 py-2 rounded-lg text-[13px] font-semibold transition-all font-jakarta ${
                  activeTab === tab.key ? 'bg-[#008459] text-white shadow-sm' : 'text-gray-500 hover:text-gray-700'
                }`}
              >
                {tab.label}
                {tab.count > 0 && (
                  <span
                    className={`text-[11px] rounded-full px-1.5 py-0.5 font-bold ${
                      activeTab === tab.key ? 'bg-white/20 text-white' : 'bg-[#008459]/10 text-[#008459]'
                    }`}
                  >
                    {tab.count}
                  </span>
                )}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <span className="text-[13px] text-gray-500 font-jakarta font-medium">Priority Filter :</span>
            {priorities.map((p) => (
              <button
                key={p}
                onClick={() => setPriorityFilter(priorityFilter === p ? null : p)}
                className={`text-[13px] font-semibold font-jakarta px-1 transition-all border-b-2 ${
                  priorityFilter === p ? `${priorityFilterStyles[p]} border-current` : 'text-gray-400 border-transparent hover:text-gray-600'
                }`}
              >
                {p}
              </button>
            ))}
          </div>
        </div>

        {activeTab === 'profile' && (
          <>
            {loading ? (
              <div className="flex justify-center py-20">
                <div className="w-8 h-8 border-2 border-[#008459] border-t-transparent rounded-full animate-spin" />
              </div>
            ) : displayed.length === 0 ? (
              <div className="bg-white rounded-2xl p-12 text-center shadow-sm">
                <p className="text-gray-400 font-jakarta text-sm">No applications found.</p>
              </div>
            ) : (
              <div className="space-y-4">
                {displayed.map((app) => {
                  const priority = getPriorityForApplication(app);
                  const roleLabel = deriveRoleLabel(app);
                  const linkedinUrl = app.linkedin_url || app.user?.linkedin_url;
                  const activityTimestamp = app.updated_at || app.created_at;
                  const activityAgoText = timeAgo(activityTimestamp);
                  const fullName = `${app.user?.first_name || ''} ${app.user?.last_name || ''}`.trim() || 'Consultant';
                  const savedCompanyName = app.user?.current_company?.trim() || '';
                  const rawCredentials = app.credentials?.trim() || '';
                  const companyName = savedCompanyName || rawCredentials || null;
                  const credentialsText =
                    rawCredentials && rawCredentials.toLowerCase() !== (companyName || '').toLowerCase()
                      ? rawCredentials
                      : null;

                  return (
                    <div key={app.id} className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
                      <div className="p-5 xl:p-6 grid grid-cols-1 md:grid-cols-[minmax(0,1fr)_300px] gap-5 items-start">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-start gap-3">
                            {app.user?.avatar ? (
                              <img src={app.user.avatar} alt={fullName} className="w-12 h-12 rounded-full object-cover flex-shrink-0" />
                            ) : (
                              <InitialsAvatar firstName={app.user?.first_name ?? ''} lastName={app.user?.last_name ?? ''} />
                            )}

                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2 flex-wrap md:flex-nowrap">
                                <h3 className="font-bold text-[16px] text-gray-900 font-jakarta">{fullName}</h3>
                                <span className="text-[11px] bg-[#F0FBF6] text-[#008459] border border-[#008459]/20 rounded-full px-2.5 py-0.5 font-jakarta font-semibold whitespace-nowrap">
                                  {roleLabel}
                                </span>
                                <span className="text-[12px] text-gray-400 font-jakarta whitespace-nowrap">
                                  {activityAgoText}
                                </span>
                                <span
                                  className={`text-[11px] font-bold font-jakarta px-2 py-0.5 rounded-full whitespace-nowrap ${getPriorityChipClass(
                                    priority,
                                  )}`}
                                >
                                  {priority} Priority
                                </span>
                                <span
                                  className={`text-[11px] font-bold font-jakarta px-2 py-0.5 rounded-full whitespace-nowrap ${getStatusChipClass(
                                    app.status,
                                  )}`}
                                >
                                  {app.status}
                                </span>
                              </div>

                              {companyName && (
                                <p className="mt-1 text-[12px] text-gray-500 font-jakarta">{companyName}</p>
                              )}

                              <p className="mt-3 text-[15px] text-gray-600 font-jakarta font-medium leading-6">{getExperienceText(app)}</p>

                              {credentialsText && (
                                <div className="mt-3 rounded-xl bg-[#F3F5F8] border border-[#E7ECF2] px-3 py-2.5 flex items-center gap-2">
                                  <div className="w-5 h-5 rounded-full bg-[#E6F7ED] flex items-center justify-center">
                                    <svg className="w-3 h-3 text-[#008459]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                                    </svg>
                                  </div>
                                  <span className="text-[12px] text-gray-600 font-jakarta">{credentialsText}</span>
                                </div>
                              )}

                              <div className="flex gap-3 mt-3 flex-wrap">
                                {linkedinUrl && (
                                  <a
                                    href={linkedinUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="flex items-center gap-2 bg-white border border-[#DFE5EC] rounded-xl px-3 py-2 text-[12px] font-semibold text-gray-700 font-jakarta hover:bg-gray-50 transition-all"
                                  >
                                    <img src={LINKEDIN_ICON_URL} alt="LinkedIn" className="w-5 h-5 object-contain" />
                                    <span className="whitespace-nowrap">LinkedIn Profile</span>
                                    <ExternalLinkIcon />
                                  </a>
                                )}

                                {app.portfolio_url && (
                                  <a
                                    href={app.portfolio_url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="flex items-center gap-2 bg-white border border-[#DFE5EC] rounded-xl px-3 py-2 text-[12px] font-semibold text-gray-700 font-jakarta hover:bg-gray-50 transition-all"
                                  >
                                    <img src={WEBSITE_ICON_URL} alt="Website" className="w-5 h-5 object-contain" />
                                    <span className="whitespace-nowrap">Portfolio Site</span>
                                    <span className="text-[10px] text-gray-400 font-normal max-w-[120px] truncate">
                                      {getWebsiteLabel(app.portfolio_url)}
                                    </span>
                                    <ExternalLinkIcon />
                                  </a>
                                )}
                              </div>

                              <div className="flex gap-3 mt-4 pt-4 border-t border-gray-100">
                                <button
                                  onClick={() => handleApprove(app.id)}
                                  disabled={app.status === 'APPROVED' || actionLoading === app.id}
                                  className="flex-1 flex items-center justify-center gap-1.5 py-2.5 bg-[#008459] text-white text-[13px] font-bold rounded-lg hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed transition-all font-jakarta"
                                >
                                  {actionLoading === app.id ? (
                                    <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                                  ) : (
                                    <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                                    </svg>
                                  )}
                                  {app.status === 'APPROVED' ? 'Approved' : 'Approve'}
                                </button>

                                <button
                                  onClick={() =>
                                    setRejectModal({
                                      open: true,
                                      appId: app.id,
                                      remarks: app.admin_notes ?? app.admin_remarks ?? '',
                                    })
                                  }
                                  disabled={app.status === 'REJECTED' || actionLoading === app.id}
                                  className="flex-1 flex items-center justify-center gap-1.5 py-2.5 border-2 border-red-300 text-red-500 text-[13px] font-bold rounded-lg hover:bg-red-50 disabled:opacity-50 disabled:cursor-not-allowed transition-all font-jakarta"
                                >
                                  <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <circle cx="12" cy="12" r="9" strokeWidth={2.5} />
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M9 9l6 6M15 9l-6 6" />
                                  </svg>
                                  {app.status === 'REJECTED' ? 'Rejected' : 'Reject'}
                                </button>
                              </div>
                            </div>
                          </div>
                        </div>

                        <AdminNotesPanel app={app} onNoteSaved={handleNoteSaved} />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </>
        )}

        {(activeTab === 'article' || activeTab === 'consultation') && (
          <div className="bg-white rounded-2xl p-12 text-center shadow-sm">
            <p className="text-gray-400 font-jakarta text-sm">Coming soon.</p>
          </div>
        )}
      </div>

      {rejectModal.open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="bg-white rounded-2xl p-6 w-full max-w-[420px] shadow-xl">
            <h3 className="text-lg font-bold text-gray-900 mb-1 font-jakarta">Reject Application</h3>
            <p className="text-sm text-gray-500 mb-4 font-jakarta">Optionally provide a reason. The applicant may see this.</p>
            <textarea
              rows={4}
              value={rejectModal.remarks}
              onChange={(e) => setRejectModal((prev) => ({ ...prev, remarks: e.target.value }))}
              placeholder="Enter rejection reason (optional)..."
              className="w-full px-3.5 py-3 border border-gray-200 rounded-xl text-sm text-gray-700 focus:outline-none focus:border-red-400 focus:ring-2 focus:ring-red-400/10 transition-all resize-none font-jakarta"
            />
            <div className="flex gap-2 mt-4">
              <button
                onClick={() => setRejectModal({ open: false, appId: null, remarks: '' })}
                className="flex-1 py-2.5 rounded-xl border border-gray-200 text-sm font-semibold text-gray-600 hover:bg-gray-50 transition-all font-jakarta"
              >
                Cancel
              </button>
              <button
                onClick={handleRejectSubmit}
                disabled={actionLoading !== null}
                className="flex-1 py-2.5 rounded-xl bg-red-500 text-white text-sm font-semibold hover:opacity-90 disabled:opacity-50 transition-all font-jakarta"
              >
                {actionLoading !== null ? 'Rejecting...' : 'Confirm Reject'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
