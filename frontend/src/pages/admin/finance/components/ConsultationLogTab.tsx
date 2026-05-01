import React, { useEffect, useState, useCallback } from 'react';
import axios from 'axios';
import { useAuth } from '@clerk/clerk-react';
import { Star, ChevronDown, ChevronRight, Search, Calendar, Download } from 'lucide-react';
import { getApiUrl } from '../../../../config/api';

interface ConsultationLogRow {
  id: number;
  student: { id: number; name: string; avatar: string | null; email: string | null };
  consultant: { id: number; name: string; avatar: string | null; current_position: string | null };
  scheduled_at: string;
  duration_min: number;
  paid_amount: number;
  currency: string;
  status: number;
  rating: number | null;
  feedback_text: string | null;
  payout_status: 'Pending' | 'Paid';
}

interface Pagination {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

const STATUS_COLORS: Record<string, string> = {
  Paid: 'bg-green-100 text-green-700',
  Pending: 'bg-amber-100 text-amber-700',
};

function StarRating({ rating }: { rating: number | null }) {
  const val = Number(rating || 0);
  return (
    <span className="flex items-center gap-0.5">
      {[1, 2, 3, 4, 5].map((i) => (
        <Star
          key={i}
          className={`w-3.5 h-3.5 ${i <= val ? 'text-amber-400 fill-amber-400' : 'text-gray-300'}`}
        />
      ))}
    </span>
  );
}

export default function ConsultationLogTab() {
  const { getToken } = useAuth();
  const [rows, setRows] = useState<ConsultationLogRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [search, setSearch] = useState('');
  const [pagination, setPagination] = useState<Pagination>({ total: 0, page: 1, limit: 10, totalPages: 1 });

  const fetchSessions = useCallback(async (page = 1) => {
    try {
      setLoading(true);
      const token = await getToken();
      const res = await axios.get(getApiUrl('/api/consultations/admin/sessions'), {
        headers: { Authorization: `Bearer ${token}` },
        params: { page, limit: 10, search: search || undefined },
      });
      const data = res.data?.data || res.data || [];
      const meta = res.data?.meta || {};
      // Map admin sessions to log rows
      const mapped: ConsultationLogRow[] = (Array.isArray(data) ? data : []).map((s: any) => ({
        id: s.id,
        student: s.student || { id: 0, name: 'Student', avatar: null, email: null },
        consultant: s.consultant || { id: 0, name: 'Consultant', avatar: null, current_position: null },
        scheduled_at: s.scheduled_at,
        duration_min: s.duration_min || 50,
        paid_amount: Number(s.paid_amount || 0),
        currency: s.currency || 'USD',
        status: Number(s.status),
        rating: s.feedback?.rating ?? null,
        feedback_text: s.feedback?.text ?? s.feedback?.comment ?? null,
        payout_status:
          [5, 6].includes(Number(s.status)) && s.has_paid_withdrawal ? 'Paid' : 'Pending',
      }));
      setRows(mapped);
      setPagination({ total: meta.total || mapped.length, page: meta.page || page, limit: meta.limit || 10, totalPages: meta.totalPages || 1 });
    } catch (err) {
      console.error('[ConsultationLogTab]', err);
    } finally {
      setLoading(false);
    }
  }, [getToken, search]);

  useEffect(() => {
    fetchSessions(1);
  }, [fetchSessions]);

  const formatDate = (d: string) => {
    if (!d) return '-';
    return new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  };

  const getDisplayName = (name: string | null | undefined, fallback: string) => {
    const trimmed = (name || '').trim();
    return trimmed || fallback;
  };

  const getInitial = (name: string | null | undefined, fallback: string) => {
    const safeName = getDisplayName(name, fallback);
    return safeName.charAt(0);
  };

  return (
    <div className="bg-white rounded-2xl border border-gray-200 shadow-sm">
      {/* Table header / controls */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-3 px-5 py-4 border-b border-gray-100">
        <h3 className="text-lg font-bold text-gray-900 flex-1">Recent Consultation</h3>
        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search Student or consultation"
              className="pl-9 pr-3 h-9 w-56 text-sm border border-gray-300 rounded-lg outline-none focus:ring-2 focus:ring-emerald-200"
            />
          </div>
          <button
            type="button"
            onClick={() => fetchSessions(1)}
            className="inline-flex items-center gap-1.5 px-4 h-9 rounded-lg bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700"
          >
            <Download className="w-4 h-4" /> Export
          </button>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 text-[11px] uppercase tracking-wider text-emerald-600">
            <tr>
              <th className="px-4 py-3 text-left w-8"></th>
              <th className="px-4 py-3 text-left">Student</th>
              <th className="px-4 py-3 text-left">Consultant</th>
              <th className="px-4 py-3 text-left">Scheduled</th>
              <th className="px-4 py-3 text-left">Review</th>
              <th className="px-4 py-3 text-left">Status</th>
              <th className="px-4 py-3 text-right">Amount</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {loading ? (
              <tr>
                <td colSpan={7} className="px-4 py-12 text-center text-gray-400">
                  Loading sessions...
                </td>
              </tr>
            ) : rows.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-12 text-center text-gray-400">
                  No consultation sessions found.
                </td>
              </tr>
            ) : rows.map((row) => (
              <React.Fragment key={row.id}>
                <tr
                  className="hover:bg-gray-50 cursor-pointer"
                  onClick={() => setExpandedId(expandedId === row.id ? null : row.id)}
                >
                  <td className="px-4 py-3 text-gray-400">
                    {expandedId === row.id
                      ? <ChevronDown className="w-4 h-4" />
                      : <ChevronRight className="w-4 h-4" />}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded-full bg-gray-200 overflow-hidden shrink-0">
                        {row.student.avatar
                          ? <img src={row.student.avatar} alt="" className="w-full h-full object-cover" />
                          : (
                            <div className="w-full h-full bg-emerald-100 flex items-center justify-center text-xs font-bold text-emerald-700">
                              {getInitial(row.student.name, 'Student')}
                            </div>
                          )}
                      </div>
                      <div>
                        <p className="font-medium text-gray-900">{getDisplayName(row.student.name, 'Student')}</p>
                        <p className="text-xs text-gray-500">ID: #{row.student.id}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded-full bg-gray-200 overflow-hidden shrink-0">
                        {row.consultant.avatar
                          ? <img src={row.consultant.avatar} alt="" className="w-full h-full object-cover" />
                          : (
                            <div className="w-full h-full bg-blue-100 flex items-center justify-center text-xs font-bold text-blue-700">
                              {getInitial(row.consultant.name, 'Consultant')}
                            </div>
                          )}
                      </div>
                      <p className="font-medium text-gray-900">{getDisplayName(row.consultant.name, 'Consultant')}</p>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-gray-600">
                    <p>{formatDate(row.scheduled_at)}</p>
                    <p className="text-xs text-gray-400">⏱ {row.duration_min} mins</p>
                  </td>
                  <td className="px-4 py-3">
                    <StarRating rating={row.rating} />
                  </td>
                  <td className="px-4 py-3">
                    <span className={`inline-flex px-3 py-1 rounded-full text-[11px] font-semibold ${STATUS_COLORS[row.payout_status] || 'bg-gray-100 text-gray-600'}`}>
                      {row.payout_status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right font-semibold text-gray-900">
                    ${Number(row.paid_amount || 0).toFixed(0)}
                  </td>
                </tr>
                {expandedId === row.id && (
                  <tr>
                    <td colSpan={7} className="px-6 py-4 bg-gray-50 border-l-4 border-emerald-500">
                      <div className="flex items-start gap-4">
                        <div className="flex-1">
                          <p className="text-[11px] font-semibold uppercase text-gray-400 mb-1">Student Feedback</p>
                          <p className="text-sm text-gray-700 italic">
                            "{row.feedback_text || 'No feedback provided.'}"
                          </p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <button className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700">
                            ↩ Reply to Student
                          </button>
                          <button className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-gray-300 text-gray-600 text-xs font-semibold hover:bg-gray-100">
                            Flag Review
                          </button>
                        </div>
                      </div>
                    </td>
                  </tr>
                )}
              </React.Fragment>
            ))}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      <div className="flex items-center justify-between px-5 py-3 border-t border-gray-100 text-sm text-gray-500">
        <span>
          Showing {Math.min((pagination.page - 1) * pagination.limit + 1, pagination.total)} to{' '}
          {Math.min(pagination.page * pagination.limit, pagination.total)} of {pagination.total} results
        </span>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => fetchSessions(pagination.page - 1)}
            disabled={pagination.page <= 1}
            className="px-3 py-1.5 rounded-lg border border-gray-200 text-sm font-medium disabled:opacity-40 hover:bg-gray-50"
          >
            Previous
          </button>
          <button
            type="button"
            onClick={() => fetchSessions(pagination.page + 1)}
            disabled={pagination.page >= pagination.totalPages}
            className="px-3 py-1.5 rounded-lg border border-gray-200 text-sm font-medium disabled:opacity-40 hover:bg-gray-50"
          >
            Next
          </button>
        </div>
      </div>
    </div>
  );
}
