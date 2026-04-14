import React, { useState } from 'react';
import { useUser } from '@clerk/clerk-react';
import { Loader2, Eye, EyeOff, Shield } from 'lucide-react';
import { useToast } from '../../../../context/ToastContext';

const SecurityTab: React.FC = () => {
  const { user } = useUser();
  const { showToast } = useToast();

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [saving, setSaving] = useState(false);

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();

    if (newPassword.length < 8) {
      showToast('New password must be at least 8 characters.', 'error');
      return;
    }

    if (newPassword !== confirmPassword) {
      showToast('Passwords do not match.', 'error');
      return;
    }

    try {
      setSaving(true);
      await user?.updatePassword?.({ currentPassword, newPassword });
      showToast('Password updated successfully.', 'success');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err: any) {
      console.error('[SecurityTab] password update error', err);
      const msg = err?.errors?.[0]?.message || err?.message || 'Unable to update password.';
      showToast(msg, 'error');
    } finally {
      setSaving(false);
    }
  };

  const integrations = user?.externalAccounts ?? [];

  return (
    <div className="space-y-6">
      {/* Password Change */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
        <div className="flex items-center gap-2 mb-4">
          <Shield className="w-5 h-5 text-emerald-600" />
          <h3 className="text-base font-semibold text-gray-900">Change Password</h3>
        </div>

        <form onSubmit={handleChangePassword} className="space-y-4">
          {[
            { label: 'Current Password', value: currentPassword, setter: setCurrentPassword, show: showCurrent, toggleShow: () => setShowCurrent((p) => !p) },
            { label: 'New Password', value: newPassword, setter: setNewPassword, show: showNew, toggleShow: () => setShowNew((p) => !p) },
            { label: 'Confirm New Password', value: confirmPassword, setter: setConfirmPassword, show: showConfirm, toggleShow: () => setShowConfirm((p) => !p) },
          ].map(({ label, value, setter, show, toggleShow }) => (
            <div key={label}>
              <label className="block text-sm font-medium text-gray-700 mb-1">{label}</label>
              <div className="relative">
                <input
                  type={show ? 'text' : 'password'}
                  value={value}
                  onChange={(e) => setter(e.target.value)}
                  required
                  className="w-full h-11 rounded-xl border border-gray-300 px-4 pr-11 text-gray-800 outline-none focus:ring-2 focus:ring-emerald-200 focus:border-emerald-400 text-sm"
                />
                <button
                  type="button"
                  onClick={toggleShow}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                >
                  {show ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
          ))}

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="px-6 h-10 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold disabled:opacity-50 inline-flex items-center gap-2"
            >
              {saving && <Loader2 className="w-4 h-4 animate-spin" />}
              Update Password
            </button>
          </div>
        </form>
      </div>

      {/* Connected Accounts */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
        <h3 className="text-base font-semibold text-gray-900 mb-4">Connected Accounts</h3>
        {integrations.length === 0 ? (
          <p className="text-sm text-gray-400">No external accounts connected.</p>
        ) : (
          <div className="space-y-3">
            {integrations.map((acct) => (
              <div key={acct.id} className="flex items-center justify-between p-3 rounded-xl bg-gray-50 border border-gray-200">
                <div>
                  <p className="text-sm font-medium text-gray-800 capitalize">{acct.provider}</p>
                  <p className="text-xs text-gray-500">{acct.emailAddress || acct.username || acct.externalId}</p>
                </div>
                <span className="text-xs px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 font-medium">Connected</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default SecurityTab;
