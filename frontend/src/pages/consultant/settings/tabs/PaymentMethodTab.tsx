import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { useAuth } from '@clerk/clerk-react';
import { useSearchParams } from 'react-router-dom';
import { Loader2, CreditCard, CheckCircle2, ExternalLink, AlertCircle } from 'lucide-react';
import { getApiUrl } from '../../../../config/api';
import { useToast } from '../../../../context/ToastContext';
import { formatUtcToLocal } from '../../../../lib/dateTime';

interface StripeStatus {
  stripe_account_id: string | null;
  stripe_account_status: string;
  bank_account: {
    bank_name: string;
    last4: string;
    account_type: string;
  } | null;
}

interface WithdrawalRow {
  id: number;
  status: number;
  withdrawal_amount: number;
  created_on: string;
}

const STATUS_MAP: Record<number, { label: string; cls: string }> = {
  1: { label: 'Pending', cls: 'bg-amber-100 text-amber-700' },
  2: { label: 'Approved', cls: 'bg-blue-100 text-blue-700' },
  3: { label: 'Rejected', cls: 'bg-red-100 text-red-700' },
  4: { label: 'Processing', cls: 'bg-purple-100 text-purple-700' },
  5: { label: 'Paid', cls: 'bg-emerald-100 text-emerald-700' },
  6: { label: 'Failed', cls: 'bg-red-100 text-red-700' },
};

const PaymentMethodTab: React.FC = () => {
  const { getToken } = useAuth();
  const { showToast } = useToast();

  const [stripeStatus, setStripeStatus] = useState<StripeStatus | null>(null);
  const [withdrawals, setWithdrawals] = useState<WithdrawalRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [linking, setLinking] = useState(false);
  const [searchParams, setSearchParams] = useSearchParams();

  const fetchData = async () => {
    try {
      const token = await getToken();
      const headers = { Authorization: `Bearer ${token}` };
      const [stripeRes, wdRes] = await Promise.all([
        axios.get(getApiUrl('/api/consultations/stripe-connect/status'), { headers }),
        axios.get(getApiUrl('/api/consultations/consultant/withdrawals'), { headers }),
      ]);
      setStripeStatus(stripeRes.data);
      setWithdrawals(Array.isArray(wdRes.data) ? wdRes.data : []);
    } catch (err) {
      console.error('[PaymentMethodTab] load error', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [getToken]);

  // Detect return from Stripe onboarding
  useEffect(() => {
    if (searchParams.get('stripe_return') === '1') {
      fetchData();
      showToast('Bank account linked! Verification may take a moment.', 'success');
      setSearchParams((prev) => { prev.delete('stripe_return'); return prev; });
    } else if (searchParams.get('stripe_refresh') === '1') {
      fetchData();
      showToast('Onboarding was interrupted. Please try linking again.', 'error');
      setSearchParams((prev) => { prev.delete('stripe_refresh'); return prev; });
    }
  }, []);

  const handleLinkBank = () => {
    showToast('Bank account linking coming soon.', 'info');
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-40 text-slate-400">
        <Loader2 className="w-5 h-5 animate-spin" />
      </div>
    );
  }

  const isVerified = stripeStatus?.stripe_account_status === 'verified';
  const isPending = stripeStatus?.stripe_account_status === 'pending';
  const bank = stripeStatus?.bank_account;

  return (
    <div className="space-y-6">
      {/* Bank Account Card */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
        <div className="flex items-center gap-2 mb-4">
          <CreditCard className="w-5 h-5 text-emerald-600" />
          <h3 className="text-base font-semibold text-gray-900">Bank Account</h3>
        </div>

        {isVerified && bank ? (
          <div className="flex items-center justify-between p-4 rounded-xl bg-emerald-50 border border-emerald-200">
            <div>
              <p className="text-sm font-semibold text-gray-900">{bank.bank_name || 'Bank Account'}</p>
              <p className="text-xs text-gray-500 mt-0.5">•••• {bank.last4} · {bank.account_type}</p>
            </div>
            <CheckCircle2 className="w-5 h-5 text-emerald-500" />
          </div>
        ) : isPending ? (
          <div className="rounded-xl bg-amber-50 border border-amber-200 p-4 flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-amber-500 mt-0.5 shrink-0" />
            <div>
              <p className="text-sm font-semibold text-amber-800">Verification in Progress</p>
              <p className="text-xs text-amber-700 mt-0.5">Stripe is verifying your account. This usually takes 1-2 business days.</p>
              <button
                type="button"
                onClick={handleLinkBank}
                disabled={linking}
                className="mt-3 inline-flex items-center gap-2 text-xs font-medium text-amber-700 hover:text-amber-900 underline"
              >
                {linking ? <Loader2 className="w-3 h-3 animate-spin" /> : <ExternalLink className="w-3 h-3" />}
                Continue Onboarding
              </button>
            </div>
          </div>
        ) : (
          <div className="text-center py-6">
            <p className="text-sm text-gray-500 mb-4">No bank account linked. Connect your bank to receive payouts.</p>
            <button
              type="button"
              onClick={handleLinkBank}
              disabled={linking}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold disabled:opacity-50"
            >
              {linking ? <Loader2 className="w-4 h-4 animate-spin" /> : <CreditCard className="w-4 h-4" />}
              Add Bank Account
            </button>
          </div>
        )}
      </div>

      {/* Transaction History */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-gray-100">
          <h3 className="text-base font-semibold text-gray-900">Withdrawal History</h3>
        </div>
        <div className="divide-y divide-gray-100">
          {withdrawals.length === 0 ? (
            <p className="px-5 py-8 text-center text-sm text-gray-400">No withdrawal requests yet.</p>
          ) : (
            withdrawals.map((wd) => {
              const info = STATUS_MAP[wd.status] ?? { label: 'Unknown', cls: 'bg-gray-100 text-gray-600' };
              return (
                <div key={wd.id} className="flex items-center justify-between px-5 py-3">
                  <div>
                    <p className="text-sm font-semibold text-gray-900">${Number(wd.withdrawal_amount).toFixed(2)}</p>
                    <p className="text-xs text-gray-400">
                      {formatUtcToLocal(wd.created_on, { format: 'MMM D, YYYY', fallback: '-' })}
                    </p>
                  </div>
                  <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${info.cls}`}>{info.label}</span>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};

export default PaymentMethodTab;
