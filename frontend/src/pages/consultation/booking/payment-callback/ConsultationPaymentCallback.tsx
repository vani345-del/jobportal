import { useEffect, useState, useRef } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '@clerk/clerk-react';
import axios from 'axios';
import { getApiUrl } from '../../../../config/api';
import DashboardNavbar from '../../../../components/layout/DashboardNavbar';
import { CheckCircle, XCircle, Loader2, Gift } from 'lucide-react';

export default function ConsultationPaymentCallback() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { getToken } = useAuth();
  const [status, setStatus] = useState<'processing' | 'success' | 'error'>('processing');
  const [message, setMessage] = useState('Verifying your booking...');
  const [isFreeConsultation, setIsFreeConsultation] = useState(false);
  const hasFiredRef = useRef(false);

  useEffect(() => {
    const verifyPayment = async () => {
      if (hasFiredRef.current) return;
      hasFiredRef.current = true;

      const sessionId = searchParams.get('session_id');
      const bookingIdStr = searchParams.get('booking_id');
      const isFree = searchParams.get('free') === 'true';

      // Handle free consultation (no Stripe verification needed)
      if (isFree && bookingIdStr) {
        setIsFreeConsultation(true);
        setStatus('success');
        setMessage('Your free consultation has been booked successfully!');

        setTimeout(() => {
          navigate('/consultation/success', { 
            state: { 
              booking: { id: parseInt(bookingIdStr) },
              isFreeConsultation: true 
            } 
          });
        }, 3000);
        return;
      }

      // Handle paid consultation (Stripe verification)
      if (!sessionId || !bookingIdStr) {
        setStatus('error');
        setMessage('Invalid payment callback. Missing required parameters.');
        return;
      }

      // Silent retry logic for transient errors (user sees only "Verifying your booking...")
      const maxRetries = 3;
      let lastError: any;

      for (let attempt = 1; attempt <= maxRetries; attempt++) {
        try {
          const token = await getToken();
          const response = await axios.post(getApiUrl('/api/consultations/book/verify-payment'), {
            bookingId: parseInt(bookingIdStr),
            sessionId
          }, {
            headers: { Authorization: `Bearer ${token}` }
          });

          setStatus('success');
          setMessage('Payment successful! Your consultation is now fully confirmed.');

          setTimeout(() => {
            navigate('/consultation/success', { 
              state: { booking: response.data } 
            });
          }, 3000);
          return; // Success, exit the function

        } catch (error: any) {
          lastError = error;
          const errorMessage = error.response?.data?.message || error.message || '';
          
          // Check if it's a transient error worth retrying (silently)
          const isTransient = 
            errorMessage.toLowerCase().includes('connection') ||
            errorMessage.toLowerCase().includes('timeout') ||
            errorMessage.toLowerCase().includes('network') ||
            error.code === 'ECONNRESET' ||
            error.code === 'ETIMEDOUT' ||
            error.code === 'ERR_NETWORK';

          if (isTransient && attempt < maxRetries) {
            // Silent retry - no message change, no console log in production
            await new Promise(resolve => setTimeout(resolve, 500 * attempt));
            continue;
          }
          
          // Not a transient error or max retries reached
          break;
        }
      }

      // All retries failed - show user-friendly error
      setStatus('error');
      
      // Show user-friendly message, not technical details
      const serverMessage = lastError?.response?.data?.message || '';
      if (serverMessage && !serverMessage.toLowerCase().includes('connection') && !serverMessage.toLowerCase().includes('network')) {
        setMessage(serverMessage);
      } else {
        setMessage('Unable to verify your booking. Please check your email for confirmation or contact support.');
      }
    };

    verifyPayment();
  }, [searchParams, getToken, navigate]);

  return (
    <div className="min-h-screen bg-[#F9F8F4] font-sans text-gray-800">
      <DashboardNavbar />
      <main className="max-w-2xl mx-auto px-4 sm:px-6 lg:px-8 py-20">
        <div className="bg-white rounded-[24px] p-8 shadow-sm border border-gray-100 text-center">
          {status === 'processing' && (
            <div className="flex flex-col items-center">
              <Loader2 className="w-16 h-16 text-[#00A859] animate-spin mb-6" />
              <h1 className="text-2xl font-bold text-gray-900 mb-2">Processing Booking</h1>
              <p className="text-gray-600">{message}</p>
            </div>
          )}

          {status === 'success' && (
            <div className="flex flex-col items-center">
              {isFreeConsultation ? (
                <>
                  <div className="w-16 h-16 bg-gradient-to-br from-green-400 to-emerald-500 rounded-full flex items-center justify-center mb-6">
                    <Gift className="w-8 h-8 text-white" />
                  </div>
                  <h1 className="text-2xl font-bold text-gray-900 mb-2">Free Consultation Booked!</h1>
                  <p className="text-gray-600 mb-2">{message}</p>
                  <p className="text-sm text-green-600 font-medium mb-6">
                    No payment required - this session is on us! 🎉
                  </p>
                </>
              ) : (
                <>
                  <CheckCircle className="w-16 h-16 text-[#00A859] mb-6" />
                  <h1 className="text-2xl font-bold text-gray-900 mb-2">Booking Confirmed!</h1>
                  <p className="text-gray-600 mb-6">{message}</p>
                </>
              )}
              <p className="text-sm text-gray-500">Redirecting to booking confirmation...</p>
            </div>
          )}

          {status === 'error' && (
             <div className="flex flex-col items-center">
               <XCircle className="w-16 h-16 text-red-500 mb-6" />
               <h1 className="text-2xl font-bold text-gray-900 mb-2">Booking Failed</h1>
               <p className="text-gray-600 mb-6">{message}</p>
               <button
                 onClick={() => navigate('/consultation')}
                 className="bg-[#00966D] hover:bg-[#007F5C] text-white px-6 py-3 rounded-xl font-bold transition-colors"
               >
                 Return to Consultants
               </button>
             </div>
          )}
        </div>
      </main>
    </div>
  );
}
