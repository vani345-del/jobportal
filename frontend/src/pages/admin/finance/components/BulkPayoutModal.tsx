import React, { useState } from 'react';
import axios from 'axios';
import { useAuth } from '@clerk/clerk-react';
import { X, CreditCard, CheckCircle2, Loader2 } from 'lucide-react';
import { getApiUrl } from '../../../../config/api';
import { useToast } from '../../../../context/ToastContext';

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

interface Props {
  rows: PayoutRow[];
  onClose: () => void;
  onSuccess: () => void;
}

const PROCESSING_FEE_RATE = 0.025; // 2.5%

export default function BulkPayoutModal({ rows, onClose, onSuccess }: Props) {
  const { getToken } = useAuth();
  const { showToast } = useToast();
  const [confirmed, setConfirmed] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const grossPayout = rows.reduce((s, r) => s + Number(r.withdrawal_amount || 0), 0);
  const totalAdminCut = rows.reduce((s, r) => s + Number(r.admin_cut || 0), 0);
  const processingFee = grossPayout * PROCESSING_FEE_RATE;
  const netTotal = grossPayout - processingFee;

  const handleRelease = async () => {
    if (!confirmed) {
      showToast('Please confirm the payout before proceeding.', 'error');
      return;
    }
    try {
      setSubmitting(true);
      const token = await getToken();
      await axios.post(
        getApiUrl('/api/consultations/admin/finance/bulk-payout'),
        { withdrawal_ids: rows.map((r) => r.id) },
        { headers: { Authorization: `Bearer ${token}` } },
      );
      showToast('Payout released successfully.', 'success');
      onSuccess();
      onClose();
    } catch (err: any) {
      showToast(err?.response?.data?.message || 'Bulk payout failed.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl w-full max-w-md shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
          <div className="flex items-center gap-2">
            <CreditCard className="w-5 h-5 text-emerald-600" />
            <h3 className="text-lg font-bold text-gray-900">Confirm Bulk Payout</h3>
          </div>
          <button type="button" onClick={onClose} className="text-gray-400 hover:text-gray-600">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {/* Breakdown */}
          <div className="rounded-xl bg-gray-50 border border-gray-200 p-4 space-y-2 text-sm">
            <p className="text-[11px] font-bold uppercase text-gray-400 mb-3">Payout Breakdown</p>
            <div className="flex justify-between">
              <span className="text-gray-600">Gross Payout ({rows.length} recipients)</span>
              <span className="font-medium text-gray-900">${grossPayout.toLocaleString('en-US', { minimumFractionDigits: 2 })}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-600">Admin Cut</span>
              <span className="font-medium text-gray-900">${totalAdminCut.toLocaleString('en-US', { minimumFractionDigits: 2 })}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-600">Processing Fee</span>
              <span className="font-medium text-gray-900">${processingFee.toLocaleString('en-US', { minimumFractionDigits: 2 })}</span>
            </div>
            <div className="border-t border-gray-200 pt-2 flex justify-between">
              <span className="font-bold text-gray-900">Net Total Amount</span>
              <span className="font-bold text-emerald-600 text-base">${netTotal.toLocaleString('en-US', { minimumFractionDigits: 2 })}</span>
            </div>
          </div>

          {/* Recipients */}
          <div>
            <p className="text-[11px] font-bold uppercase text-gray-400 mb-3">
              Recipients Verification ({rows.length})
            </p>
            <div className="space-y-3 max-h-48 overflow-y-auto pr-1">
              {rows.map((row) => (
                <div key={row.id} className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-full bg-gray-200 overflow-hidden shrink-0">
                    {row.consultant.avatar
                      ? <img src={row.consultant.avatar} alt="" className="w-full h-full object-cover" />
                      : <div className="w-full h-full bg-emerald-100 flex items-center justify-center text-xs font-bold text-emerald-700">
                          {row.consultant.first_name[0] || '?'}
                        </div>}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-gray-900 text-sm truncate">
                      {row.consultant.first_name} {row.consultant.last_name}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="font-semibold text-sm text-gray-800">
                      ${Number(row.withdrawal_amount || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                    </p>
                    {row.consultant.stripe_account_status === 'verified' ? (
                      <p className="text-[10px] text-green-600 flex items-center gap-0.5 justify-end">
                        <CheckCircle2 className="w-3 h-3" /> Verified
                      </p>
                    ) : (
                      <p className="text-[10px] text-amber-500">Unverified</p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Confirmation checkbox */}
          <label className="flex items-start gap-3 cursor-pointer">
            <input
              type="checkbox"
              className="mt-0.5 w-4 h-4 accent-emerald-600"
              checked={confirmed}
              onChange={(e) => setConfirmed(e.target.checked)}
            />
            <span className="text-xs text-gray-500">
              I have reviewed the payout details, verified recipients' banking information, and confirm that
              all amounts are correct. I understand this action is irreversible.
            </span>
          </label>

          {/* Actions */}
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 h-11 rounded-xl border border-gray-300 text-sm font-semibold text-gray-700 hover:bg-gray-50"
            >
              Cancel & Review
            </button>
            <button
              type="button"
              onClick={handleRelease}
              disabled={!confirmed || submitting}
              className="flex-1 h-11 rounded-xl bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 disabled:opacity-50 inline-flex items-center justify-center gap-2"
            >
              {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
              <CreditCard className="w-4 h-4" />
              Release the payment
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
