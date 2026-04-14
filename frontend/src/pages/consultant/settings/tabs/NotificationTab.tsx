import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { useAuth } from '@clerk/clerk-react';
import { Loader2 } from 'lucide-react';
import { getApiUrl } from '../../../../config/api';
import { useToast } from '../../../../context/ToastContext';

interface Prefs {
  email_notifications: boolean;
  weekly_reports: boolean;
  consultation_alerts: boolean;
  marketing_emails: boolean;
}

const NotificationTab: React.FC = () => {
  const { getToken } = useAuth();
  const { showToast } = useToast();
  const [prefs, setPrefs] = useState<Prefs>({
    email_notifications: true,
    weekly_reports: true,
    consultation_alerts: true,
    marketing_emails: true,
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const token = await getToken();
        const res = await axios.get(getApiUrl('/api/users/notification-preferences'), {
          headers: { Authorization: `Bearer ${token}` },
        });
        setPrefs(res.data);
      } catch (err) {
        console.error('[NotificationTab] load error', err);
      } finally {
        setLoading(false);
      }
    })();
  }, [getToken]);

  const handleToggle = (key: keyof Prefs) => {
    setPrefs((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleSave = async () => {
    try {
      setSaving(true);
      const token = await getToken();
      await axios.patch(getApiUrl('/api/users/notification-preferences'), prefs, {
        headers: { Authorization: `Bearer ${token}` },
      });
      showToast('Notification preferences saved.', 'success');
    } catch (err) {
      console.error('[NotificationTab] save error', err);
      showToast('Unable to save preferences.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const items: { key: keyof Prefs; label: string; description: string }[] = [
    { key: 'email_notifications', label: 'Email Notifications', description: 'Receive emails for session bookings, messages, and account activity.' },
    { key: 'weekly_reports', label: 'Weekly Reports', description: 'Get a weekly summary of your earnings, sessions, and profile performance.' },
    { key: 'consultation_alerts', label: 'Consultation Alerts', description: 'Instant alerts for upcoming sessions, cancellations, and reminders.' },
    { key: 'marketing_emails', label: 'Marketing & Promotions', description: 'Product updates, platform announcements, and promotional offers.' },
  ];

  if (loading) {
    return (
      <div className="flex items-center justify-center h-40 text-slate-400">
        <Loader2 className="w-5 h-5 animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm divide-y divide-gray-100">
        {items.map(({ key, label, description }) => (
          <div key={key} className="flex items-center justify-between px-5 py-4">
            <div>
              <p className="text-sm font-semibold text-gray-900">{label}</p>
              <p className="text-xs text-gray-500 mt-0.5">{description}</p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={prefs[key]}
              onClick={() => handleToggle(key)}
              className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors shrink-0 ${prefs[key] ? 'bg-emerald-600' : 'bg-gray-300'}`}
            >
              <span
                className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${prefs[key] ? 'translate-x-6' : 'translate-x-1'}`}
              />
            </button>
          </div>
        ))}
      </div>

      <div className="flex justify-end">
        <button
          type="button"
          onClick={handleSave}
          disabled={saving}
          className="px-6 h-10 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold disabled:opacity-50 inline-flex items-center gap-2"
        >
          {saving && <Loader2 className="w-4 h-4 animate-spin" />}
          Save Preferences
        </button>
      </div>
    </div>
  );
};

export default NotificationTab;
