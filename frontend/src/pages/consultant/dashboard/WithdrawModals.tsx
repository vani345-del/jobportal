import React, { useState } from 'react';
import axios from 'axios';
import { useAuth } from '@clerk/clerk-react';
import { X, Loader2, CreditCard, ExternalLink, CheckCircle2, Clock, Rocket } from 'lucide-react';
import { getApiUrl } from '../../../config/api';
import { useToast } from '../../../context/ToastContext';

/* ─────────────────────────────────────────────────────────
   COMING SOON – Withdrawal feature not yet available
───────────────────────────────────────────────────────── */
interface WithdrawalComingSoonProps {
  onClose: () => void;
  availableBalance: number;
}

export function WithdrawalComingSoonModal({ onClose, availableBalance }: WithdrawalComingSoonProps) {
  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl w-full max-w-md border border-slate-200 shadow-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
          <h3 className="text-xl font-bold text-slate-900">Withdrawal</h3>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-slate-600">
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="p-6 space-y-4">
          <div className="rounded-2xl bg-gradient-to-br from-emerald-50 to-sky-50 border border-emerald-200 p-6 text-center">
            <div className="w-16 h-16 rounded-full bg-emerald-100 mx-auto mb-4 flex items-center justify-center">
              <Rocket className="w-8 h-8 text-emerald-600" />
            </div>
            <h4 className="text-xl font-bold text-slate-800 mb-2">Coming Soon!</h4>
            <p className="text-sm text-slate-600 mb-4">
              We're working hard to bring you seamless withdrawals. This feature will be available very soon.
            </p>
            <div className="rounded-xl bg-white border border-emerald-200 p-4 mb-4">
              <p className="text-xs uppercase tracking-wide text-slate-500 mb-1">Your Available Balance</p>
              <p className="text-3xl font-bold text-emerald-600">${availableBalance.toFixed(2)}</p>
              <p className="text-xs text-slate-400 mt-1">Your earnings are safe and will be ready for withdrawal soon</p>
            </div>
            <div className="inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-medium bg-amber-100 border border-amber-200 text-amber-700">
              <Clock className="w-4 h-4" />
              Feature launching soon
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-full h-11 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold inline-flex items-center justify-center gap-2"
          >
            Got it, thanks!
          </button>
        </div>
      </div>
    </div>
  );
}

/* ─────────────────────────────────────────────────────────
   CASE A – No bank account linked at all
───────────────────────────────────────────────────────── */
interface NoWithdrawalMethodProps {
  onClose: () => void;
  onLinkBank: () => void;
  linking: boolean;
}

export function NoWithdrawalMethodModal({ onClose, onLinkBank, linking }: NoWithdrawalMethodProps) {
  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl w-full max-w-md border border-slate-200 shadow-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
          <h3 className="text-xl font-bold text-slate-900">No Payment Method</h3>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-slate-600">
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="p-6 space-y-4">
          <div className="rounded-2xl bg-amber-50 border border-amber-200 p-5 text-center">
            <CreditCard className="w-10 h-10 text-amber-500 mx-auto mb-3" />
            <h4 className="text-lg font-bold text-slate-800 mb-2">Link a Bank Account First</h4>
            <p className="text-sm text-slate-600">
              You need to connect a bank account via Stripe before you can request a withdrawal.
            </p>
          </div>
          <button
            type="button"
            onClick={onLinkBank}
            disabled={linking}
            className="w-full h-11 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold disabled:opacity-50 inline-flex items-center justify-center gap-2"
          >
            {linking ? <Loader2 className="w-4 h-4 animate-spin" /> : <ExternalLink className="w-4 h-4" />}
            Connect Bank Account
          </button>
        </div>
      </div>
    </div>
  );
}

/* ─────────────────────────────────────────────────────────
   CASE B – Bank linked but verification still pending
───────────────────────────────────────────────────────── */
interface VerificationUnderwayProps {
  onClose: () => void;
  onContinueOnboarding: () => void;
  resuming: boolean;
}

export function VerificationUnderwayModal({ onClose, onContinueOnboarding, resuming }: VerificationUnderwayProps) {
  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl w-full max-w-md border border-slate-200 shadow-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
          <h3 className="text-xl font-bold text-slate-900">Verification Underway</h3>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-slate-600">
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="p-6 space-y-4">
          <div className="rounded-2xl border border-emerald-100 bg-emerald-50 p-5 text-center">
            <h4 className="text-2xl font-bold text-slate-800 mb-2">Verification is underway</h4>
            <p className="text-slate-600 text-sm">
              Your bank account is being verified by Stripe. Withdrawals will be enabled once verification is complete.
            </p>
            <div className="mt-4 inline-flex items-center rounded-full px-3 py-1 text-xs font-medium bg-white border border-emerald-200 text-emerald-700">
              Estimated Time: 24 – 48 hrs
            </div>
          </div>
          <button
            type="button"
            onClick={onContinueOnboarding}
            disabled={resuming}
            className="w-full h-11 rounded-xl border border-emerald-300 text-emerald-700 font-medium hover:bg-emerald-50 disabled:opacity-50 inline-flex items-center justify-center gap-2"
          >
            {resuming ? <Loader2 className="w-4 h-4 animate-spin" /> : <ExternalLink className="w-4 h-4" />}
            Continue Onboarding
          </button>
        </div>
      </div>
    </div>
  );
}

/* ─────────────────────────────────────────────────────────
   CASE C – Verified: show full balance + confirm
───────────────────────────────────────────────────────── */
interface WithdrawConfirmProps {
  onClose: () => void;
  availableBalance: number;
  onSuccess: () => void;
}

export function WithdrawConfirmModal({ onClose, availableBalance, onSuccess }: WithdrawConfirmProps) {
  const { getToken } = useAuth();
  const { showToast } = useToast();
  const [confirmed, setConfirmed] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async () => {
    if (!confirmed) {
      showToast('Please confirm the withdrawal.', 'error');
      return;
    }
    try {
      setSubmitting(true);
      const token = await getToken();
      await axios.post(
        getApiUrl('/api/consultations/withdrawals/v2'),
        {
          withdrawal_amount: availableBalance,
          currency: 'USD',
          timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
        },
        { headers: { Authorization: `Bearer ${token}` } },
      );
      showToast('Withdrawal request submitted successfully.', 'success');
      onSuccess();
      onClose();
    } catch (err: any) {
      console.error('[WithdrawConfirmModal] error', err);
      showToast(err?.response?.data?.message || 'Unable to submit withdrawal.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl w-full max-w-md border border-slate-200 shadow-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
          <div>
            <h3 className="text-xl font-bold text-slate-900">Confirm Withdrawal</h3>
            <p className="text-sm text-slate-500">Your full available balance will be transferred.</p>
          </div>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-slate-600">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5 text-center">
            <p className="text-xs uppercase tracking-wide text-slate-500 mb-1">Withdrawal Amount</p>
            <p className="text-4xl font-bold text-slate-900">${availableBalance.toFixed(2)}</p>
            <p className="text-xs text-slate-400 mt-1">Full available consultation balance</p>
          </div>

          <div className="flex items-start gap-3">
            <button
              type="button"
              role="checkbox"
              aria-checked={confirmed}
              onClick={() => setConfirmed((p) => !p)}
              className={`mt-0.5 w-5 h-5 rounded border-2 shrink-0 flex items-center justify-center transition-colors ${confirmed ? 'bg-emerald-600 border-emerald-600' : 'border-gray-300'}`}
            >
              {confirmed && <CheckCircle2 className="w-3.5 h-3.5 text-white" />}
            </button>
            <p className="text-sm text-slate-600">
              I confirm that I want to withdraw my full available balance of{' '}
              <span className="font-semibold">${availableBalance.toFixed(2)}</span> to my linked bank account.
            </p>
          </div>

          <button
            type="button"
            onClick={handleSubmit}
            disabled={submitting || !confirmed}
            className="w-full h-11 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold disabled:opacity-50 inline-flex items-center justify-center gap-2"
          >
            {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
            Withdraw ${availableBalance.toFixed(2)}
          </button>
        </div>
      </div>
    </div>
  );
}
