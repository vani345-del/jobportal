import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import axios from 'axios';
import { useAuth } from '@clerk/clerk-react';
import { ArrowLeft, TrendingUp, Star, CreditCard, DollarSign, CheckCircle2, XCircle, Clock } from 'lucide-react';
import DashboardNavbar from '../../../components/layout/DashboardNavbar';
import { getApiUrl } from '../../../config/api';

interface ConsultantProfile {
  user_id: number;
  first_name: string;
  last_name: string;
  avatar: string | null;
  email: string;
  stripe_account_status: string;
}

interface FinancialStats {
  total_earned: number;
  total_sessions: number;
  avg_rating: number;
  total_withdrawn: number;
}

interface TransactionRow {
  id: number;
  transaction_type: string;
  amount: number;
  created_on: string;
  description: string;
}

interface WithdrawalRow {
  id: number;
  status: number;
  withdrawal_amount: number;
  created_on: string;
  stripe_transfer_id: string | null;
  failure_reason: string | null;
}

interface PaymentMethod {
  bank_name: string;
  last4: string;
  account_type: string;
}

interface HistoryData {
  profile: ConsultantProfile;
  stats: FinancialStats;
  transactions: TransactionRow[];
  withdrawals: WithdrawalRow[];
  payment_methods: PaymentMethod[];
}

const WITHDRAWAL_STATUS_MAP: Record<number, { label: string; cls: string }> = {
  1: { label: 'Pending', cls: 'bg-amber-100 text-amber-700' },
  2: { label: 'Approved', cls: 'bg-blue-100 text-blue-700' },
  3: { label: 'Rejected', cls: 'bg-red-100 text-red-700' },
  4: { label: 'Processing', cls: 'bg-purple-100 text-purple-700' },
  5: { label: 'Paid', cls: 'bg-emerald-100 text-emerald-700' },
  6: { label: 'Failed', cls: 'bg-red-100 text-red-700' },
};

function StatusIcon({ status }: { status: number }) {
  if (status === 5) return <CheckCircle2 className="w-4 h-4 text-emerald-500" />;
  if (status === 3 || status === 6) return <XCircle className="w-4 h-4 text-red-500" />;
  return <Clock className="w-4 h-4 text-amber-500" />;
}

export default function ConsultantFinancialHistory() {
  const { userId } = useParams<{ userId: string }>();
  const { getToken } = useAuth();
  const [data, setData] = useState<HistoryData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const token = await getToken();
        const res = await axios.get(
          getApiUrl(`/api/consultations/admin/finance/consultant/${userId}`),
          { headers: { Authorization: `Bearer ${token}` } },
        );
        setData(res.data);
      } catch (err) {
        console.error('[ConsultantFinancialHistory] load error', err);
      } finally {
        setLoading(false);
      }
    })();
  }, [userId, getToken]);

  if (loading) {
    return (
      <div className="min-h-screen" style={{ background: '#F3F1E4' }}>
        <DashboardNavbar />
        <div className="flex items-center justify-center h-64 text-slate-400">Loading...</div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="min-h-screen" style={{ background: '#F3F1E4' }}>
        <DashboardNavbar />
        <div className="flex items-center justify-center h-64 text-slate-400">Consultant not found.</div>
      </div>
    );
  }

  const { profile, stats, transactions, withdrawals, payment_methods } = data;
  const fullName = `${profile.first_name} ${profile.last_name}`.trim();
  const isVerified = profile.stripe_account_status === 'verified';

  return (
    <div className="min-h-screen" style={{ background: '#F3F1E4' }}>
      <DashboardNavbar />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="flex items-center gap-3 mb-6">
          <Link
            to="/admin/finance"
            className="p-2 rounded-full hover:bg-white/60 transition-colors"
          >
            <ArrowLeft className="w-5 h-5 text-gray-700" />
          </Link>
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Consultant Financial History</h1>
            <p className="text-sm text-gray-500">Detailed earnings and payout breakdown</p>
          </div>
        </div>

        {/* Profile Header */}
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 mb-6 flex items-center gap-4">
          <div className="w-14 h-14 rounded-full bg-emerald-100 overflow-hidden shrink-0 flex items-center justify-center">
            {profile.avatar ? (
              <img src={profile.avatar} alt={fullName} className="w-full h-full object-cover" />
            ) : (
              <span className="text-xl font-bold text-emerald-600">{profile.first_name?.[0] ?? '?'}</span>
            )}
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-lg font-bold text-gray-900">{fullName}</h2>
              {isVerified && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-emerald-100 text-emerald-700">
                  <CheckCircle2 className="w-3 h-3" /> Verified
                </span>
              )}
            </div>
            <p className="text-sm text-gray-500 truncate">{profile.email}</p>
          </div>
          <div className="hidden sm:block text-right">
            <p className="text-xs text-gray-400">Stripe Status</p>
            <p className="text-sm font-semibold capitalize text-gray-700">{profile.stripe_account_status.replace('_', ' ')}</p>
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
          {[
            { label: 'Total Earned', value: `$${Number(stats.total_earned).toLocaleString()}`, icon: <TrendingUp className="w-5 h-5" /> },
            { label: 'Total Sessions', value: String(stats.total_sessions), icon: <Star className="w-5 h-5" /> },
            { label: 'Avg Rating', value: `${Number(stats.avg_rating).toFixed(1)}/5`, icon: <Star className="w-5 h-5" /> },
            { label: 'Total Withdrawn', value: `$${Number(stats.total_withdrawn).toLocaleString()}`, icon: <DollarSign className="w-5 h-5" /> },
          ].map((card) => (
            <div key={card.label} className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4">
              <p className="text-sm text-gray-500">{card.label}</p>
              <p className="text-2xl font-bold text-gray-900 mt-1">{card.value}</p>
              <div className="mt-2 w-9 h-9 rounded-full bg-emerald-600 text-white flex items-center justify-center ml-auto">
                {card.icon}
              </div>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Transactions Table */}
          <div className="lg:col-span-2 bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
            <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
              <h3 className="font-semibold text-gray-900">Transaction History</h3>
              <span className="text-xs text-gray-400">{transactions.length} records</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-5 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Type</th>
                    <th className="px-5 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Description</th>
                    <th className="px-5 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Amount</th>
                    <th className="px-5 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {transactions.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="px-5 py-10 text-center text-gray-400">No transactions yet.</td>
                    </tr>
                  ) : (
                    transactions.map((tx) => (
                      <tr key={tx.id} className="hover:bg-gray-50">
                        <td className="px-5 py-3">
                          <span className={`inline-flex px-2 py-0.5 rounded-full text-xs font-medium ${tx.transaction_type === 'CREDIT' ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'}`}>
                            {tx.transaction_type}
                          </span>
                        </td>
                        <td className="px-5 py-3 text-gray-700">{tx.description || '-'}</td>
                        <td className="px-5 py-3 text-right font-semibold text-gray-900">
                          {tx.transaction_type === 'DEBIT' ? '-' : '+'}${Number(tx.amount).toFixed(2)}
                        </td>
                        <td className="px-5 py-3 text-right text-gray-500 text-xs">
                          {new Date(tx.created_on).toLocaleDateString()}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Sidebar: Withdrawals + Payment Methods */}
          <div className="space-y-4">
            {/* Payment Methods */}
            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4">
              <h3 className="font-semibold text-gray-900 mb-3 flex items-center gap-2">
                <CreditCard className="w-4 h-4 text-gray-500" />
                Payment Methods
              </h3>
              {payment_methods.length === 0 ? (
                <p className="text-sm text-gray-400">No bank account linked.</p>
              ) : (
                <div className="space-y-2">
                  {payment_methods.map((pm, idx) => (
                    <div key={idx} className="flex items-center justify-between p-3 rounded-xl bg-gray-50 border border-gray-200">
                      <div>
                        <p className="text-sm font-medium text-gray-800">{pm.bank_name || 'Bank'}</p>
                        <p className="text-xs text-gray-500">•••• {pm.last4} · {pm.account_type}</p>
                      </div>
                      <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Withdrawal History */}
            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
              <div className="px-4 py-3 border-b border-gray-100">
                <h3 className="font-semibold text-gray-900">Withdrawal Requests</h3>
              </div>
              <div className="divide-y divide-gray-100">
                {withdrawals.length === 0 ? (
                  <p className="px-4 py-6 text-sm text-gray-400 text-center">No withdrawals yet.</p>
                ) : (
                  withdrawals.map((wd) => {
                    const info = WITHDRAWAL_STATUS_MAP[wd.status] ?? { label: 'Unknown', cls: 'bg-gray-100 text-gray-600' };
                    return (
                      <div key={wd.id} className="px-4 py-3 flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <StatusIcon status={wd.status} />
                          <div>
                            <p className="text-sm font-semibold text-gray-900">${Number(wd.withdrawal_amount).toFixed(2)}</p>
                            <p className="text-xs text-gray-400">{new Date(wd.created_on).toLocaleDateString()}</p>
                          </div>
                        </div>
                        <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${info.cls}`}>{info.label}</span>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
