import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { useAuth } from '@clerk/clerk-react';
import { TrendingUp, Star, CreditCard, Calendar } from 'lucide-react';
import DashboardNavbar from '../../../components/layout/DashboardNavbar';
import { getApiUrl } from '../../../config/api';
import ConsultationLogTab from './components/ConsultationLogTab';
import PaymentPayoutsTab from './components/PaymentPayoutsTab';
import BulkPayoutModal from './components/BulkPayoutModal';

type Tab = 'log' | 'payouts';

interface FinanceStats {
  weekly_revenue: number;
  avg_rating: number;
  pending_payouts: number;
  pending_payouts_count: number;
  total_sessions: number;
}

interface PayoutRow {
  id: number;
  consultant: {
    user_id: number;
    first_name: string;
    last_name: string;
    avatar: string | null;
    stripe_account_status: string;
  };
  withdrawal_amount: number;
  commission_percentage: number;
  admin_cut: number;
  net_payable: number;
}

export default function Finance() {
  const { getToken } = useAuth();
  const [activeTab, setActiveTab] = useState<Tab>('log');
  const [stats, setStats] = useState<FinanceStats | null>(null);
  const [bulkRows, setBulkRows] = useState<PayoutRow[]>([]);
  const [bulkModalOpen, setBulkModalOpen] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    (async () => {
      try {
        const token = await getToken();
        const res = await axios.get(getApiUrl('/api/consultations/admin/finance/stats'), {
          headers: { Authorization: `Bearer ${token}` },
        });
        setStats(res.data);
      } catch (err) {
        console.error('[Finance] failed to load stats', err);
      }
    })();
  }, [getToken, refreshKey]);

  const handleOpenBulkModal = async (ids: number[]) => {
    if (!ids.length) return;
    try {
      const token = await getToken();
      const res = await axios.get(getApiUrl('/api/consultations/admin/finance/payouts'), {
        headers: { Authorization: `Bearer ${token}` },
        params: { limit: 100 },
      });
      const allRows: PayoutRow[] = res.data?.data || [];
      setBulkRows(allRows.filter((r) => ids.includes(r.id)));
      setBulkModalOpen(true);
    } catch (err) {
      console.error('[Finance] fetch payout rows error', err);
    }
  };

  const statCards = [
    {
      label: 'Weekly Revenue',
      value: stats ? `$${Number(stats.weekly_revenue).toLocaleString()}` : '-',
      sub: '+22% vs Last Week',
      icon: <TrendingUp className="w-5 h-5" />,
    },
    {
      label: 'Avg. Rating',
      value: stats ? `${stats.avg_rating}/5` : '-',
      sub: '+22% vs last month',
      icon: <Star className="w-5 h-5" />,
    },
    {
      label: 'Pending Payouts',
      value: stats ? `$${Number(stats.pending_payouts).toLocaleString()}` : '-',
      sub: `${stats?.pending_payouts_count ?? 0} Release Payment`,
      icon: <CreditCard className="w-5 h-5" />,
      highlight: true,
    },
    {
      label: 'Total Session',
      value: stats ? String(stats.total_sessions) : '-',
      sub: '',
      icon: <Calendar className="w-5 h-5" />,
    },
  ];

  return (
    <div className="min-h-screen" style={{ background: '#F3F1E4' }}>
      <DashboardNavbar />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-6">
          <h1 className="text-3xl font-bold text-gray-900">Consultancy & Payments</h1>
          <p className="mt-1 text-sm text-gray-500">
            Manage consultations, feedback, and consultant payments
          </p>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
          {statCards.map((card) => (
            <div
              key={card.label}
              className={`rounded-2xl p-4 bg-white border shadow-sm ${card.highlight ? 'border-amber-200' : 'border-gray-100'}`}
            >
              <p className={`text-sm font-medium ${card.highlight ? 'text-amber-600' : 'text-gray-500'}`}>
                {card.label}
              </p>
              <p className="text-2xl font-bold text-gray-900 mt-1">{card.value}</p>
              {card.sub && (
                <p className={`text-xs mt-1 ${card.highlight ? 'text-amber-500' : 'text-emerald-600'}`}>
                  {card.sub}
                </p>
              )}
              <div className="mt-2 w-9 h-9 rounded-full bg-emerald-600 text-white flex items-center justify-center ml-auto">
                {card.icon}
              </div>
            </div>
          ))}
        </div>

        <div className="flex gap-2 mb-5">
          <button
            type="button"
            onClick={() => setActiveTab('log')}
            className={`px-5 py-2 rounded-lg text-sm font-semibold transition-colors ${activeTab === 'log'
              ? 'bg-emerald-600 text-white'
              : 'bg-white border border-gray-200 text-gray-700 hover:bg-gray-50'}`}
          >
            Consultation Log
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('payouts')}
            className={`px-5 py-2 rounded-lg text-sm font-semibold transition-colors ${activeTab === 'payouts'
              ? 'bg-emerald-600 text-white'
              : 'bg-white border border-gray-200 text-gray-700 hover:bg-gray-50'}`}
          >
            Payment Payouts
          </button>
        </div>

        {activeTab === 'log' ? (
          <ConsultationLogTab />
        ) : (
          <PaymentPayoutsTab
            key={refreshKey}
            onOpenBulkModal={handleOpenBulkModal}
          />
        )}
      </div>

      {bulkModalOpen && (
        <BulkPayoutModal
          rows={bulkRows}
          onClose={() => setBulkModalOpen(false)}
          onSuccess={() => setRefreshKey((k) => k + 1)}
        />
      )}
    </div>
  );
}
