import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '@clerk/clerk-react';
import DashboardNavbar from '../../../../components/layout/DashboardNavbar';
import { fetchStudentHub, fetchApplicationHistory } from '../../services/analyticsService';
import { Users, Briefcase, TrendingUp, Activity } from 'lucide-react';
import { formatUtcToLocal } from '../../../../lib/dateTime';

type Tab = 'students' | 'applications';

interface Metrics {
  activeStudents: number;
  totalApplications: number;
  offersReceived: number;
  activeInterviews: number;
}

interface StudentRow {
  userId: string;
  displayName: string;
  avatarUrl?: string;
  toolsUsed: string[];
  applicationCount: number;
  lastSeen: string;
}

interface ApplicationRow {
  userId: string;
  displayName: string;
  avatarUrl?: string;
  companyName: string;
  companyLogoUrl?: string;
  position: string;
  status: 'applied' | 'interviewed' | 'offered' | 'rejected' | 'saved';
  appliedDate: string;
}

const STATUS_COLORS: Record<string, string> = {
  applied: 'bg-green-100 text-green-700',
  interviewed: 'bg-yellow-100 text-yellow-700',
  offered: 'bg-blue-100 text-blue-700',
  rejected: 'bg-red-100 text-red-700',
  saved: 'bg-gray-100 text-gray-500',
};

export default function StudentHubDashboard() {
  const { getToken } = useAuth();
  const [tab, setTab] = useState<Tab>('students');
  const [metrics, setMetrics] = useState<Metrics>({ activeStudents: 0, totalApplications: 0, offersReceived: 0, activeInterviews: 0 });
  const [students, setStudents] = useState<StudentRow[]>([]);
  const [applications, setApplications] = useState<ApplicationRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const PER_PAGE = 10;

  useEffect(() => {
    (async () => {
      const token = await getToken();
      if (!token) return;
      setLoading(true);
      try {
        const res = await fetchStudentHub(token);
        setMetrics({
          activeStudents: res.metrics?.activeStudents ?? 0,
          totalApplications: res.metrics?.totalApplications ?? 0,
          offersReceived: res.metrics?.offersReceived ?? 0,
          activeInterviews: res.metrics?.activeInterviews ?? 0,
        });
        // Service returns StudentEntry[] as res.data
        setStudents((res.data ?? []).map((s: any) => ({
          userId: String(s.userId),
          displayName: `${s.firstName ?? ''} ${s.lastName ?? ''}`.trim() || s.email,
          avatarUrl: s.avatar ?? undefined,
          toolsUsed: s.toolsUsed ?? [],
          applicationCount: s.applications ?? 0,
          lastSeen: s.lastSeenDate ?? '',
        })));
      } catch {/* no-op */ }
      setLoading(false);
    })();
  }, []);

  useEffect(() => {
    if (tab !== 'applications' || applications.length > 0) return;
    (async () => {
      const token = await getToken();
      if (!token) return;
      try {
        const res = await fetchApplicationHistory(token, 1, 100);
        setApplications((res.data ?? []).map((a: any) => ({
          userId: String(a.userId),
          displayName: `${a.firstName ?? ''} ${a.lastName ?? ''}`.trim() || a.email,
          avatarUrl: a.avatar ?? undefined,
          companyName: a.companyName,
          companyLogoUrl: a.companyLogoUrl ?? undefined,
          position: a.jobTitle ?? '',
          status: a.status,
          appliedDate: a.appliedDate ?? '',
        })));
      } catch {/* no-op */ }
    })();
  }, [tab]);

  const metricCards = [
    { label: 'Active Students', value: String(metrics.activeStudents).padStart(2, '0'), icon: Users, color: 'bg-green-50 text-[#059669]' },
    { label: 'Total Applications', value: String(metrics.totalApplications).padStart(3, '0'), icon: Briefcase, color: 'bg-blue-50 text-blue-600' },
    { label: 'Offers Received', value: String(metrics.offersReceived).padStart(2, '0'), icon: TrendingUp, color: 'bg-purple-50 text-purple-600' },
    { label: 'Active Interview', value: String(metrics.activeInterviews).padStart(2, '0'), icon: Activity, color: 'bg-orange-50 text-orange-600' },
  ];

  /* Pagination */
  const currentSource = tab === 'students' ? students : applications;
  const totalPages = Math.max(1, Math.ceil(currentSource.length / PER_PAGE));
  const sliced = currentSource.slice((page - 1) * PER_PAGE, page * PER_PAGE);

  return (
    <div className="min-h-screen bg-[#F9FAFB]">
      <DashboardNavbar />

      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <h1 className="text-2xl font-bold text-gray-900 mb-6">Student Hub</h1>

        {/* Tabs */}
        <div className="flex gap-2 mb-6">
          <button onClick={() => { setTab('students'); setPage(1); }} className={`px-5 py-2.5 rounded-xl font-medium text-sm transition ${tab === 'students' ? 'bg-[#059669] text-white' : 'bg-white text-gray-600 border border-gray-200 hover:bg-gray-50'}`}>
            Student Pages
          </button>
          <button onClick={() => { setTab('applications'); setPage(1); }} className={`px-5 py-2.5 rounded-xl font-medium text-sm transition ${tab === 'applications' ? 'bg-[#059669] text-white' : 'bg-white text-gray-600 border border-gray-200 hover:bg-gray-50'}`}>
            Application History
          </button>
        </div>

        {/* Metric Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
          {metricCards.map(({ label, value, icon: Icon, color }) => (
            <div key={label} className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100">
              <div className={`w-10 h-10 rounded-xl ${color} flex items-center justify-center mb-3`}>
                <Icon size={18} />
              </div>
              <p className="text-2xl font-bold text-gray-900">{value}</p>
              <p className="text-xs text-gray-500 mt-0.5">{label}</p>
            </div>
          ))}
        </div>

        {/* Table */}
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
          {loading ? (
            <div className="flex items-center justify-center py-16 text-gray-400">Loading...</div>
          ) : tab === 'students' ? (
            <table className="w-full text-sm">
              <thead>
                <tr className="text-xs text-gray-500 border-b border-gray-100 bg-gray-50">
                  <th className="px-5 py-3 text-left font-semibold">Student</th>
                  <th className="px-5 py-3 text-left font-semibold">Tools Used</th>
                  <th className="px-5 py-3 text-left font-semibold">Application</th>
                  <th className="px-5 py-3 text-left font-semibold">Last seen</th>
                  <th className="px-5 py-3 text-left font-semibold">Action</th>
                </tr>
              </thead>
              <tbody>
                {(sliced as StudentRow[]).map((s) => (
                  <tr key={s.userId} className="border-b border-gray-50 hover:bg-gray-50/50">
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-3">
                        {s.avatarUrl ? (
                          <img src={s.avatarUrl} alt={s.displayName} className="w-8 h-8 rounded-full object-cover" />
                        ) : (
                          <div className="w-8 h-8 rounded-full bg-[#ECFDF5] flex items-center justify-center text-[#059669] font-bold text-xs">
                            {s.displayName.slice(0, 1).toUpperCase()}
                          </div>
                        )}
                        <span className="font-medium text-gray-800">{s.displayName}</span>
                      </div>
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex flex-wrap gap-1">
                        {s.toolsUsed.map((t) => (
                          <span key={t} className="text-[11px] px-2 py-0.5 bg-gray-100 text-gray-600 rounded-full">{t}</span>
                        ))}
                      </div>
                    </td>
                    <td className="px-5 py-4 text-gray-700">{s.applicationCount}</td>
                    <td className="px-5 py-4 text-gray-400">{s.lastSeen ? formatUtcToLocal(s.lastSeen, { format: 'MMM D, YYYY', fallback: '—' }) : '—'}</td>
                    <td className="px-5 py-4">
                      <Link to={`/author/resources/student-hub/${s.userId}`} className="text-[#059669] font-medium text-xs hover:underline">View Details</Link>
                    </td>
                  </tr>
                ))}
                {sliced.length === 0 && (
                  <tr><td colSpan={5} className="px-5 py-12 text-center text-gray-400">No students found</td></tr>
                )}
              </tbody>
            </table>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="text-xs text-gray-500 border-b border-gray-100 bg-gray-50">
                  <th className="px-5 py-3 text-left font-semibold">Student</th>
                  <th className="px-5 py-3 text-left font-semibold">Company</th>
                  <th className="px-5 py-3 text-left font-semibold">Position</th>
                  <th className="px-5 py-3 text-left font-semibold">Status</th>
                  <th className="px-5 py-3 text-left font-semibold">Applied Date</th>
                </tr>
              </thead>
              <tbody>
                {(sliced as ApplicationRow[]).map((a, i) => (
                  <tr key={`${a.userId}-${i}`} className="border-b border-gray-50 hover:bg-gray-50/50">
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-3">
                        {a.avatarUrl ? (
                          <img src={a.avatarUrl} alt={a.displayName} className="w-8 h-8 rounded-full object-cover" />
                        ) : (
                          <div className="w-8 h-8 rounded-full bg-[#ECFDF5] flex items-center justify-center text-[#059669] font-bold text-xs">
                            {a.displayName.slice(0, 1).toUpperCase()}
                          </div>
                        )}
                        <span className="font-medium text-gray-800">{a.displayName}</span>
                      </div>
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-2">
                        {a.companyLogoUrl ? (
                          <img src={a.companyLogoUrl} alt={a.companyName} className="w-6 h-6 rounded object-contain" />
                        ) : (
                          <div className="w-6 h-6 rounded bg-gray-100 flex items-center justify-center text-[10px] font-bold text-gray-500">{a.companyName.slice(0, 1)}</div>
                        )}
                        <span className="text-gray-700">{a.companyName}</span>
                      </div>
                    </td>
                    <td className="px-5 py-4 text-gray-700">{a.position || '—'}</td>
                    <td className="px-5 py-4">
                      <span className={`text-[11px] font-semibold px-2.5 py-1 rounded-full ${STATUS_COLORS[a.status] ?? 'bg-gray-100 text-gray-600'}`}>
                        {a.status.charAt(0).toUpperCase() + a.status.slice(1)}
                      </span>
                    </td>
                    <td className="px-5 py-4 text-gray-400">{a.appliedDate ? formatUtcToLocal(a.appliedDate, { format: 'MMM D, YYYY', fallback: '—' }) : '—'}</td>
                  </tr>
                ))}
                {sliced.length === 0 && (
                  <tr><td colSpan={5} className="px-5 py-12 text-center text-gray-400">No application history found</td></tr>
                )}
              </tbody>
            </table>
          )}

          {/* Pagination */}
          {currentSource.length > PER_PAGE && (
            <div className="px-5 py-4 flex items-center justify-between border-t border-gray-100 text-sm text-gray-500">
              <span>Showing {(page - 1) * PER_PAGE + 1} to {Math.min(page * PER_PAGE, currentSource.length)} of {currentSource.length} results</span>
              <div className="flex gap-2">
                <button onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page === 1} className="px-3 py-1.5 rounded-lg border border-gray-200 hover:bg-gray-50 disabled:opacity-40">Previous</button>
                <button onClick={() => setPage((p) => Math.min(totalPages, p + 1))} disabled={page === totalPages} className="px-3 py-1.5 rounded-lg border border-gray-200 hover:bg-gray-50 disabled:opacity-40">Next</button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

