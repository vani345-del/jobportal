import { useEffect, useMemo, useState } from 'react';
import { useAuth } from '@clerk/clerk-react';
import { useSearchParams } from 'react-router-dom';
import axios from 'axios';
import { AlertCircle, CheckCircle2, Link2, Link2Off, Loader2, Shield } from 'lucide-react';
import DashboardNavbar from '../../../components/layout/DashboardNavbar';
import { getApiUrl } from '../../../config/api';

type StatusState = 'idle' | 'success' | 'error';

export default function AdminMeetings() {
  const { getToken } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [connected, setConnected] = useState(false);
  const [needsReconnect, setNeedsReconnect] = useState(false);
  const [tokenState, setTokenState] = useState('missing');
  const [lastTokenError, setLastTokenError] = useState('');
  const [status, setStatus] = useState<StatusState>('idle');
  const [statusMessage, setStatusMessage] = useState('');

  useEffect(() => {
    void fetchStatus();
  }, []);

  useEffect(() => {
    const gcalParam = searchParams.get('google_calendar');
    const reason = searchParams.get('reason');

    if (gcalParam === 'connected') {
      setStatus('success');
      setStatusMessage('Admin Google Calendar connected successfully.');
      const next = new URLSearchParams(searchParams);
      next.delete('google_calendar');
      next.delete('reason');
      setSearchParams(next, { replace: true });
      void fetchStatus();
      return;
    }

    if (gcalParam === 'error') {
      setStatus('error');
      setStatusMessage(
        reason
          ? decodeURIComponent(reason)
          : 'Failed to connect admin Google Calendar. Please try again.',
      );
      const next = new URLSearchParams(searchParams);
      next.delete('google_calendar');
      next.delete('reason');
      setSearchParams(next, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  const statusPill = useMemo(() => {
    return connected
      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
      : 'bg-gray-100 text-gray-600 border border-gray-200';
  }, [connected]);

  const fetchStatus = async () => {
    try {
      setLoading(true);
      const token = await getToken();
      const res = await axios.get(getApiUrl('/api/google-calendar/admin/status'), {
        headers: { Authorization: `Bearer ${token}` },
      });
      const connectedValue = Boolean(res.data?.connected);
      const needsReconnectValue = Boolean(res.data?.needsReconnect);
      const tokenStateValue = String(res.data?.state || (connectedValue ? 'connected' : 'missing'));
      const tokenErrorValue = String(res.data?.lastError || '');

      setConnected(connectedValue);
      setNeedsReconnect(needsReconnectValue);
      setTokenState(tokenStateValue);
      setLastTokenError(tokenErrorValue);

      if (needsReconnectValue) {
        setStatus('error');
        setStatusMessage(
          tokenErrorValue
            ? `Google Calendar needs reconnect: ${tokenErrorValue}`
            : 'Google Calendar token is missing or invalid. Please reconnect.',
        );
      }
    } catch (err: any) {
      setConnected(false);
      setNeedsReconnect(true);
      setTokenState('missing');
      setStatus('error');
      setStatusMessage(err?.response?.data?.message || 'Unable to read admin meeting status.');
    } finally {
      setLoading(false);
    }
  };

  const handleConnect = async () => {
    try {
      setActionLoading(true);
      setStatus('idle');
      const token = await getToken();
      const res = await axios.get(getApiUrl('/api/google-calendar/admin/connect-url'), {
        headers: { Authorization: `Bearer ${token}` },
      });

      const url = res.data?.url;
      if (!url) {
        throw new Error('No redirect URL returned from server.');
      }

      window.location.href = url;
    } catch (err: any) {
      setStatus('error');
      setStatusMessage(
        err?.response?.data?.message ||
          err?.message ||
          'Could not initiate admin Google Calendar connection.',
      );
      setActionLoading(false);
    }
  };

  const handleDisconnect = async () => {
    if (!window.confirm('Disconnect admin Google Calendar? New bookings will not auto-create Meet links.')) {
      return;
    }

    try {
      setActionLoading(true);
      setStatus('idle');
      const token = await getToken();
      await axios.post(
        getApiUrl('/api/google-calendar/admin/disconnect'),
        {},
        { headers: { Authorization: `Bearer ${token}` } },
      );

      setConnected(false);
      setStatus('success');
      setStatusMessage('Admin Google Calendar disconnected.');
    } catch (err: any) {
      setStatus('error');
      setStatusMessage(err?.response?.data?.message || 'Failed to disconnect admin Google Calendar.');
    } finally {
      setActionLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F5F6EF]">
      <DashboardNavbar />
      <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900">Admin Meetings Control</h1>
          <p className="mt-2 text-sm text-gray-600">
            Admin-managed Google Meet orchestration for all paid consultation bookings.
          </p>
        </div>

        <section className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6">
          <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-6">
            <div className="flex items-start gap-4">
              <div className="w-12 h-12 rounded-xl bg-emerald-50 flex items-center justify-center border border-emerald-100">
                <Shield className="w-6 h-6 text-emerald-700" />
              </div>
              <div>
                <h2 className="text-xl font-bold text-gray-900">Google Calendar Ownership</h2>
                <p className="text-sm text-gray-600 mt-1">
                  In admin mode, meeting links are created only from the admin calendar after payment verification.
                </p>
                <div className={`inline-flex mt-4 items-center gap-2 px-3 py-1.5 rounded-full text-sm font-semibold ${statusPill}`}>
                  <span className={`w-2 h-2 rounded-full ${connected ? 'bg-emerald-600' : 'bg-gray-400'}`} />
                  {connected ? 'Connected' : 'Not connected'}
                </div>
                {needsReconnect && (
                  <p className="mt-3 text-sm font-medium text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                    Reconnect required. Token state: {tokenState}
                    {lastTokenError ? ` (${lastTokenError})` : ''}
                  </p>
                )}
              </div>
            </div>

            <div className="flex gap-3">
              {connected ? (
                <button
                  type="button"
                  onClick={handleDisconnect}
                  disabled={actionLoading || loading}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl border border-red-200 text-red-600 font-semibold hover:bg-red-50 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {actionLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Link2Off className="w-4 h-4" />}
                  Disconnect
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleConnect}
                  disabled={actionLoading || loading}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 text-white font-semibold hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {actionLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Link2 className="w-4 h-4" />}
                  Connect Google Calendar
                </button>
              )}
            </div>
          </div>

          {loading && (
            <div className="mt-5 inline-flex items-center gap-2 text-sm text-gray-500">
              <Loader2 className="w-4 h-4 animate-spin" />
              Loading calendar status...
            </div>
          )}

          {status === 'success' && (
            <div className="mt-5 flex items-center gap-2 bg-emerald-50 border border-emerald-100 text-emerald-700 px-4 py-3 rounded-xl text-sm font-medium">
              <CheckCircle2 className="w-4 h-4" />
              {statusMessage}
            </div>
          )}

          {status === 'error' && (
            <div className="mt-5 flex items-center gap-2 bg-red-50 border border-red-100 text-red-700 px-4 py-3 rounded-xl text-sm font-medium">
              <AlertCircle className="w-4 h-4" />
              {statusMessage}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
