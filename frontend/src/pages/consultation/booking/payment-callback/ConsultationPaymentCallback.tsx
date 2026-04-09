import { useEffect, useState, useRef } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '@clerk/clerk-react';
import axios from 'axios';
import { getApiUrl } from '../../../../config/api';
import DashboardNavbar from '../../../../components/layout/DashboardNavbar';
import { CheckCircle, XCircle, Loader2 } from 'lucide-react';

export default function ConsultationPaymentCallback() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { getToken } = useAuth();
  const [status, setStatus] = useState<'processing' | 'success' | 'error'>('processing');
  const [message, setMessage] = useState('Verifying your booking payment...');
  const hasFiredRef = useRef(false);

  useEffect(() => {
    const verifyPayment = async () => {
      if (hasFiredRef.current) return;
      hasFiredRef.current = true;

      const sessionId = searchParams.get('session_id');
      const bookingIdStr = searchParams.get('booking_id');

      if (!sessionId || !bookingIdStr) {
        setStatus('error');
        setMessage('Invalid payment callback. Missing required parameters.');
        return;
      }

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

      } catch (error: any) {
        console.error('Payment verification error:', error);
        setStatus('error');
        setMessage(error.response?.data?.message || 'Failed to verify payment. Please contact support.');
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
              <h1 className="text-2xl font-bold text-gray-900 mb-2">Processing Payment</h1>
              <p className="text-gray-600">{message}</p>
            </div>
          )}

          {status === 'success' && (
            <div className="flex flex-col items-center">
              <CheckCircle className="w-16 h-16 text-[#00A859] mb-6" />
              <h1 className="text-2xl font-bold text-gray-900 mb-2">Booking Confirmed!</h1>
              <p className="text-gray-600 mb-6">{message}</p>
              <p className="text-sm text-gray-500">Redirecting to booking confirmation...</p>
            </div>
          )}

          {status === 'error' && (
             <div className="flex flex-col items-center">
               <XCircle className="w-16 h-16 text-red-500 mb-6" />
               <h1 className="text-2xl font-bold text-gray-900 mb-2">Payment Failed</h1>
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
