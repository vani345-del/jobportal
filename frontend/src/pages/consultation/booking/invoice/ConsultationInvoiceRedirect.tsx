import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '@clerk/clerk-react';
import axios from 'axios';
import { Loader2, AlertCircle } from 'lucide-react';
import DashboardNavbar from '../../../../components/layout/DashboardNavbar';
import { getApiUrl } from '../../../../config/api';

export default function ConsultationInvoiceRedirect() {
  const { id } = useParams<{ id: string }>();
  const { getToken } = useAuth();
  const navigate = useNavigate();

  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;

    const resolveInvoice = async () => {
      if (!id) {
        if (mounted) {
          setError('Invalid consultation invoice link.');
        }
        return;
      }

      try {
        const token = await getToken();
        const response = await axios.get(
          getApiUrl(`/api/consultations/my-sessions/${id}/invoice-link`),
          {
            headers: { Authorization: `Bearer ${token}` },
          },
        );

        const invoiceUrl = response.data?.invoice_url;
        if (!invoiceUrl) {
          throw new Error('Invoice URL is not available.');
        }

        window.location.replace(invoiceUrl);
      } catch (err: any) {
        if (!mounted) return;
        setError(
          err?.response?.data?.message ||
            err?.message ||
            'Unable to open invoice right now. Please try again in a minute.',
        );
      }
    };

    void resolveInvoice();

    return () => {
      mounted = false;
    };
  }, [getToken, id]);

  return (
    <div className="min-h-screen bg-[#F9F8F4] text-gray-800 font-sans">
      <DashboardNavbar />

      <main className="max-w-215 mx-auto px-6 py-16">
        <div className="bg-white border border-gray-100 rounded-2xl shadow-sm p-8 text-center">
          {error ? (
            <>
              <AlertCircle className="w-12 h-12 text-red-500 mx-auto mb-4" />
              <h1 className="text-2xl font-bold text-gray-900 mb-2">Invoice unavailable</h1>
              <p className="text-sm text-gray-600 mb-6">{error}</p>
              <button
                onClick={() => navigate(`/consultation/session/${id}`)}
                className="inline-flex items-center justify-center rounded-lg bg-[#00A859] hover:bg-[#00904C] text-white px-5 py-2.5 font-semibold"
              >
                Back to Session
              </button>
            </>
          ) : (
            <>
              <Loader2 className="w-10 h-10 text-[#00A859] animate-spin mx-auto mb-4" />
              <h1 className="text-2xl font-bold text-gray-900 mb-2">Opening your Stripe invoice</h1>
              <p className="text-sm text-gray-600">Please wait while we redirect you to the payment receipt.</p>
            </>
          )}
        </div>
      </main>
    </div>
  );
}
