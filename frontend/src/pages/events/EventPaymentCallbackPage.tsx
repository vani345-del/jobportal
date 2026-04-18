import { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '@clerk/clerk-react';
import { CheckCircle, Loader2, XCircle } from 'lucide-react';
import DashboardNavbar from '../../components/layout/DashboardNavbar';
import { verifyEventTicketPayment } from '../../services/eventsApi';
import { getErrorMessage } from './utils';

export default function EventPaymentCallbackPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { getToken } = useAuth();

  const [status, setStatus] = useState<'processing' | 'success' | 'error'>('processing');
  const [message, setMessage] = useState('Verifying your payment...');

  const hasProcessedRef = useRef(false);

  useEffect(() => {
    const verifyPayment = async () => {
      if (hasProcessedRef.current) {
        return;
      }
      hasProcessedRef.current = true;

      const sessionId = searchParams.get('session_id');
      const eventId = Number(searchParams.get('event_id') || 0);

      if (!sessionId || !Number.isInteger(eventId) || eventId <= 0) {
        setStatus('error');
        setMessage('Invalid payment callback. Missing required parameters.');
        return;
      }

      try {
        const token = await getToken();
        if (!token) {
          throw new Error('Authentication required.');
        }

        const response = await verifyEventTicketPayment(token, {
          eventId,
          sessionId,
        });

        setStatus('success');
        setMessage('Payment successful. Redirecting to your event details...');

        setTimeout(() => {
          const resolvedEventId = Number(response.event_id || eventId);
          navigate(`/events/success?event_id=${resolvedEventId}`, {
            state: {
              booking: response,
            },
          });
        }, 1800);
      } catch (verifyError) {
        setStatus('error');
        setMessage(getErrorMessage(verifyError, 'Payment verification failed.'));
      }
    };

    void verifyPayment();
  }, [getToken, navigate, searchParams]);

  const eventId = Number(searchParams.get('event_id') || 0);

  return (
    <div className="min-h-screen bg-[#F3F1E4]">
      <DashboardNavbar />

      <main className="mx-auto max-w-2xl px-4 py-20">
        <div className="rounded-2xl border border-[#E4E7EC] bg-white p-8 text-center shadow-sm">
          {status === 'processing' && (
            <div className="flex flex-col items-center">
              <Loader2 className="mb-5 h-14 w-14 animate-spin text-[#059669]" />
              <h1 className="text-2xl font-black text-[#111827]">Processing Payment</h1>
              <p className="mt-2 text-sm text-[#667085]">{message}</p>
            </div>
          )}

          {status === 'success' && (
            <div className="flex flex-col items-center">
              <CheckCircle className="mb-5 h-14 w-14 text-[#059669]" />
              <h1 className="text-2xl font-black text-[#111827]">Payment Confirmed</h1>
              <p className="mt-2 text-sm text-[#667085]">{message}</p>
            </div>
          )}

          {status === 'error' && (
            <div className="flex flex-col items-center">
              <XCircle className="mb-5 h-14 w-14 text-rose-500" />
              <h1 className="text-2xl font-black text-[#111827]">Payment Verification Failed</h1>
              <p className="mt-2 text-sm text-[#667085]">{message}</p>

              <button
                type="button"
                onClick={() => navigate(eventId > 0 ? `/events/${eventId}` : '/events')}
                className="mt-6 rounded-xl bg-[#111827] px-5 py-2.5 text-sm font-bold text-white hover:bg-black"
              >
                Return to Events
              </button>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
