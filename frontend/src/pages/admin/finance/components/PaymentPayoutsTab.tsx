import React, { useEffect, useState, useCallback } from 'react';
import axios from 'axios';
import { useAuth } from '@clerk/clerk-react';
import { Search, CreditCard, ChevronDown, CheckCircle2, XCircle } from 'lucide-react';
import { getApiUrl } from '../../../../config/api';
import { useNavigate } from 'react-router-dom';

interface PayoutRow {
  id: number;
  status: number; // 1=PENDING, 2=APPROVED, 3=REJECTED, 4=PROCESSING, 5=PAID, 6=FAILED
  withdrawal_amount: number;
  currency: string;
  created_on: string;
  stripe_transfer_id: string | null;
  failure_reason: string | null;
  consultant: {
    user_id: number;
    first_name: string;
    last_name: string;
    avatar: string | null;
    stripe_account_status: string;
    consultant_profile_id: number | null;
  };
  total_revenue: number;
  commission_percentage: number;
  admin_cut: number;
  net_payable: number;
}

const STATUS_LABEL: Record<number, string> = {
  1: 'Pending',
  2: 'Approved',
  3: 'Rejected',
  4: 'Processing',
  5: 'Paid',
  6: 'Failed',
};

const STATUS_STYLE: Record<number, string> = {
  1: 'bg-amber-100 text-amber-700',
  2: 'bg-blue-100 text-blue-700',
  3: 'bg-red-100 text-red-700',
  4: 'bg-purple-100 text-purple-700',
  5: 'bg-green-100 text-green-700',
  6: 'bg-red-100 text-red-700',
};

interface Props {
  onOpenBulkModal: (ids: number[]) => void;
}

export default function PaymentPayoutsTab({ onOpenBulkModal }: Props) {
  const { getToken } = useAuth();
  const navigate = useNavigate();
  const [rows, setRows] = useState<PayoutRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [pagination, setPagination] = useState({ total: 0, page: 1, limit: 10, totalPages: 1 });

  const fetchPayouts = useCallback(async (page = 1) => {
    try {
      setLoading(true);
      const token = await getToken();
      const res = await axios.get(getApiUrl('/api/consultations/admin/finance/payouts'), {
        headers: { Authorization: `Bearer ${token}` },
        params: {
          page,
          limit: 10,
          search: search || undefined,
          status: statusFilter || undefined,
        },
      });
      const data = res.data?.data || [];
      const meta = res.data?.meta || {};
      setRows(data);
      setPagination({ total: meta.total || data.length, page: meta.page || page, limit: meta.limit || 10, totalPages: meta.totalPages || 1 });
    } catch (err) {
      console.error('[PaymentPayoutsTab]', err);
    } finally {
      setLoading(false);
    }
  }, [getToken, search, statusFilter]);

  useEffect(() => {
    fetchPayouts(1);
  }, [fetchPayouts]);

  const toggleSelect = (id: number) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSelectAll = () => {
    if (selected.size === rows.length) {
      setSelected(new Set());
    } else {
      setSelected(new Set(rows.filter((r) => r.status === 1).map((r) => r.id)));
    }
  };

  const pendingSelected = rows
    .filter((r) => selected.has(r.id) && r.status === 1)
    .map((r) => r.id);

  return (
    <div className="bg-white rounded-2xl border border-gray-200 shadow-sm">
      {/* Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-3 px-5 py-4 border-b border-gray-100">
        <h3 className="text-lg font-bold text-gray-900 flex-1">Recent Payouts</h3>
        <div className="flex items-center gap-2 flex-wrap">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search Payouts"
              className="pl-9 pr-3 h-9 w-44 text-sm border border-gray-300 rounded-lg outline-none focus:ring-2 focus:ring-emerald-200"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-9 px-3 text-sm border border-gray-300 rounded-lg outline-none focus:ring-2 focus:ring-emerald-200"
          >
            <option value="">All</option>
            <option value="Pending">Pending</option>
            <option value="Paid">Paid</option>
          </select>
          <button
            type="button"
            onClick={() => onOpenBulkModal(pendingSelected)}
            disabled={pendingSelected.length === 0}
            className="inline-flex items-center gap-2 px-4 h-9 rounded-lg bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 disabled:opacity-40"
          >
            <CreditCard className="w-4 h-4" />
            Release the payment ({pendingSelected.length})
          </button>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 text-[11px] uppercase tracking-wider text-emerald-600">
            <tr>
              <th className="px-4 py-3 text-left w-8">
                <input
                  type="checkbox"
                  className="w-4 h-4 accent-emerald-600"
                  checked={selected.size > 0 && selected.size === rows.filter((r) => r.status === 1).length}
                  onChange={toggleSelectAll}
                />
              </th>
              <th className="px-4 py-3 text-left">Consultant</th>
              <th className="px-4 py-3 text-right">Total Revenue</th>
              <th className="px-4 py-3 text-right">Commission %</th>
              <th className="px-4 py-3 text-right">Admin Cut</th>
              <th className="px-4 py-3 text-right">Net Payable</th>
              <th className="px-4 py-3 text-center">Status</th>
              <th className="px-4 py-3"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {loading ? (
              <tr>
                <td colSpan={8} className="px-4 py-12 text-center text-gray-400">Loading payouts...</td>
              </tr>
            ) : rows.length === 0 ? (
              <tr>
                <td colSpan={8} className="px-4 py-12 text-center text-gray-400">No payout requests found.</td>
              </tr>
            ) : rows.map((row) => (
              <tr key={row.id} className="hover:bg-gray-50">
                <td className="px-4 py-3">
                  {row.status === 1 && (
                    <input
                      type="checkbox"
                      className="w-4 h-4 accent-emerald-600"
                      checked={selected.has(row.id)}
                      onChange={() => toggleSelect(row.id)}
                    />
                  )}
                </td>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-full bg-gray-200 overflow-hidden shrink-0">
                      {row.consultant.avatar
                        ? <img src={row.consultant.avatar} alt="" className="w-full h-full object-cover" />
                        : <div className="w-full h-full bg-emerald-100 flex items-center justify-center text-xs font-bold text-emerald-700">
                            {row.consultant.first_name[0] || '?'}
                          </div>}
                    </div>
                    <div>
                      <p className="font-medium text-gray-900">
                        {row.consultant.first_name} {row.consultant.last_name}
                      </p>
                      {row.consultant.stripe_account_status === 'verified'
                        ? <p className="text-[10px] text-green-600 flex items-center gap-0.5"><CheckCircle2 className="w-3 h-3" /> Verified</p>
                        : <p className="text-[10px] text-amber-600 flex items-center gap-0.5"><XCircle className="w-3 h-3" /> Not verified</p>}
                    </div>
                  </div>
                </td>
                <td className="px-4 py-3 text-right font-medium text-gray-700">
                  ${Number(row.total_revenue || 0).toLocaleString('en-US', { minimumFractionDigits: 0 })}
                </td>
                <td className="px-4 py-3 text-right text-gray-600">
                  {Number(row.commission_percentage || 0).toFixed(0)}%
                </td>
                <td className="px-4 py-3 text-right text-gray-600">
                  ${Number(row.admin_cut || 0).toLocaleString()}
                </td>
                <td className="px-4 py-3 text-right font-semibold text-emerald-600">
                  ${Number(row.net_payable || 0).toLocaleString()}
                </td>
                <td className="px-4 py-3 text-center">
                  <span className={`inline-flex px-3 py-1 rounded-full text-[11px] font-semibold ${STATUS_STYLE[row.status] || 'bg-gray-100 text-gray-600'}`}>
                    {STATUS_LABEL[row.status] || 'Unknown'}
                  </span>
                </td>
                <td className="px-4 py-3 text-right">
                  <button
                    type="button"
                    onClick={() => navigate(`/admin/finance/consultant/${row.consultant.user_id}`)}
                    className="text-emerald-600 text-xs font-semibold hover:underline whitespace-nowrap"
                  >
                    View Details
                  </button>
                </td>
              </tr>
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
            disabled={pagination.page <= 1}
            onClick={() => fetchPayouts(pagination.page - 1)}
            className="px-3 py-1.5 rounded-lg border border-gray-200 text-sm font-medium disabled:opacity-40 hover:bg-gray-50"
          >Previous</button>
          <button
            disabled={pagination.page >= pagination.totalPages}
            onClick={() => fetchPayouts(pagination.page + 1)}
            className="px-3 py-1.5 rounded-lg border border-gray-200 text-sm font-medium disabled:opacity-40 hover:bg-gray-50"
          >Next</button>
        </div>
      </div>
    </div>
  );
}
