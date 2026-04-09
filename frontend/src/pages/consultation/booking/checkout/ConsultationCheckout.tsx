import { useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { useAuth } from '@clerk/clerk-react';
import { ArrowLeft, CreditCard, Loader2, Shield } from 'lucide-react';
import DashboardNavbar from '../../../../components/layout/DashboardNavbar';
import { getApiUrl } from '../../../../config/api';
import { formatUtcToLocal } from '../../../../lib/dateTime';

interface CheckoutState {
  consultantId: number;
  consultantServiceId: number;
  consultantName: string;
  consultantRole: string;
  consultantAvatar?: string;
  serviceTitle: string;
  amount: number;
  currency: string;
  durationMin: number;
  scheduledAt: string;
  timeZone: string;
}

export default function ConsultationCheckout() {
  const navigate = useNavigate();
  const location = useLocation();
  const { getToken } = useAuth();

  const checkoutState = (location.state || null) as CheckoutState | null;

  const [processing, setProcessing] = useState(false);

  const [cardName, setCardName] = useState('');
  const [cardNumber, setCardNumber] = useState('');
  const [expiry, setExpiry] = useState('');
  const [cvc, setCvc] = useState('');

  const formattedDateTime = useMemo(() => {
    if (!checkoutState) {
      return '';
    }

    return formatUtcToLocal(checkoutState.scheduledAt, {
      format: 'ddd, MMM D, YYYY, hh:mm A',
      fallback: '',
    });
  }, [checkoutState]);

  const handlePayNow = async () => {
    if (!checkoutState) {
      return;
    }

    if (!cardName || !cardNumber || !expiry || !cvc) {
      alert('Please complete all payment fields before continuing.');
      return;
    }

    try {
      setProcessing(true);
      const token = await getToken();

      const response = await axios.post(
        getApiUrl('/api/consultations/book/checkout-session'),
        {
          consultant_service_id: checkoutState.consultantServiceId,
          scheduled_at: checkoutState.scheduledAt,
          duration_min: checkoutState.durationMin,
          paid_amount: checkoutState.amount,
          currency: checkoutState.currency || 'USD',
          time_zone: checkoutState.timeZone,
        },
        {
          headers: { Authorization: `Bearer ${token}` },
        },
      );

      if (response.data?.url) {
        window.location.href = response.data.url;
        return;
      }

      throw new Error('Missing checkout URL');
    } catch (error: any) {
      console.error('Failed to create checkout session:', error);
      alert(
        error?.response?.data?.message ||
          'Unable to initialize payment right now. Please try again.',
      );
    } finally {
      setProcessing(false);
    }
  };

  if (!checkoutState) {
    return (
      <div className="min-h-screen bg-[#F9F8F4] text-gray-800 font-sans">
        <DashboardNavbar />
        <main className="max-w-[980px] mx-auto px-6 py-10">
          <div className="bg-white border border-gray-100 rounded-2xl p-8 text-center">
            <h1 className="text-2xl font-bold text-gray-900 mb-3">Checkout details missing</h1>
            <p className="text-sm text-gray-600 mb-6">Please return to the consultant profile, choose a service and time slot, then continue to checkout.</p>
            <Link
              to="/consultation"
              className="inline-flex items-center gap-2 bg-[#00A859] hover:bg-[#00904C] text-white px-5 py-2.5 rounded-lg font-semibold"
            >
              <ArrowLeft size={16} />
              Return to Consultation Hub
            </Link>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F9F8F4] text-gray-800 font-sans">
      <DashboardNavbar />

      <main className="max-w-[1240px] mx-auto px-6 py-8">
        <button
          onClick={() => navigate(-1)}
          className="inline-flex items-center gap-2 text-[#00A859] font-semibold text-sm hover:underline mb-5"
        >
          <ArrowLeft size={16} />
          Back
        </button>

        <div className="grid grid-cols-1 lg:grid-cols-[1fr_360px] gap-6 items-start">
          <section className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6">
            <h1 className="text-3xl font-bold text-gray-900 mb-2">Secure Checkout</h1>
            <p className="text-sm text-gray-600 mb-6">Complete your payment to confirm this consultation slot.</p>

            <div className="border border-[#00A859]/20 rounded-xl overflow-hidden mb-4">
              <div className="bg-[#F4FDF7] px-4 py-3 border-b border-[#00A859]/20 flex items-center gap-2 text-[#0F5132]">
                <CreditCard size={16} />
                <span className="text-sm font-bold">Card / Debit Card</span>
              </div>

              <div className="p-4 space-y-3">
                <input
                  value={cardName}
                  onChange={(event) => setCardName(event.target.value)}
                  className="w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm outline-none focus:border-[#00A859]"
                  placeholder="Cardholder Name"
                />
                <input
                  value={cardNumber}
                  onChange={(event) => setCardNumber(event.target.value)}
                  className="w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm outline-none focus:border-[#00A859]"
                  placeholder="Card Number"
                />
                <div className="grid grid-cols-2 gap-3">
                  <input
                    value={expiry}
                    onChange={(event) => setExpiry(event.target.value)}
                    className="w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm outline-none focus:border-[#00A859]"
                    placeholder="Expiry Date"
                  />
                  <input
                    value={cvc}
                    onChange={(event) => setCvc(event.target.value)}
                    className="w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm outline-none focus:border-[#00A859]"
                    placeholder="CVV"
                  />
                </div>
              </div>
            </div>

            <div className="space-y-3 mb-6">
              <button className="w-full text-left rounded-lg border border-gray-200 bg-white px-4 py-3 text-sm font-medium text-gray-600">
                Net Banking
              </button>
              <button className="w-full text-left rounded-lg border border-gray-200 bg-white px-4 py-3 text-sm font-medium text-gray-600">
                Digital Wallets
              </button>
            </div>

            <div className="rounded-lg bg-[#E6F7ED] border border-[#00A859]/20 px-4 py-3 text-xs text-[#0F5132] flex items-center gap-2">
              <Shield size={14} />
              Your transaction is encrypted and PCI-DSS compliant.
            </div>
          </section>

          <aside className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
            <div className="flex items-start gap-3 pb-4 border-b border-gray-100">
              <img
                src={checkoutState.consultantAvatar || `https://ui-avatars.com/api/?name=${encodeURIComponent(checkoutState.consultantName)}&background=random`}
                alt={checkoutState.consultantName}
                className="w-12 h-12 rounded-full object-cover border border-gray-100"
              />
              <div>
                <h2 className="font-bold text-gray-900">{checkoutState.consultantName}</h2>
                <p className="text-xs text-[#00A859] font-semibold">{checkoutState.consultantRole}</p>
              </div>
            </div>

            <dl className="space-y-3 text-sm py-4 border-b border-gray-100">
              <div className="flex items-center justify-between gap-3">
                <dt className="text-gray-500">Service</dt>
                <dd className="text-gray-900 font-semibold text-right">{checkoutState.serviceTitle}</dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-gray-500">Date & Time</dt>
                <dd className="text-gray-900 font-semibold text-right">{formattedDateTime}</dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-gray-500">Duration</dt>
                <dd className="text-gray-900 font-semibold">{checkoutState.durationMin} mins</dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-gray-500">Time Zone</dt>
                <dd className="text-gray-900 font-semibold">{checkoutState.timeZone}</dd>
              </div>
            </dl>

            <div className="pt-4 mb-4 flex items-center justify-between">
              <span className="text-gray-500">Total Cost</span>
              <strong className="text-2xl font-extrabold text-gray-900">
                {checkoutState.currency || 'USD'} {Number(checkoutState.amount || 0).toFixed(2)}
              </strong>
            </div>

            <button
              onClick={handlePayNow}
              disabled={processing}
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#00A859] hover:bg-[#00904C] text-white py-3 font-bold transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {processing ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Redirecting to Secure Payment...
                </>
              ) : (
                `Pay ${checkoutState.currency || 'USD'} ${Number(checkoutState.amount || 0).toFixed(2)} Now`
              )}
            </button>
          </aside>
        </div>
      </main>
    </div>
  );
}
