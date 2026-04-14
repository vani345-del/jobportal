import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import axios from 'axios';
import { useAuth } from '@clerk/clerk-react';
import {
  ArrowRight,
  Calendar,
  Check,
  ChevronLeft,
  Circle,
  Loader2,
  Mail,
  User,
} from 'lucide-react';
import DashboardNavbar from '../../../../components/layout/DashboardNavbar';
import { getApiUrl } from '../../../../config/api';
import { formatUtcToLocal } from '../../../../lib/dateTime';

interface CancellationSessionData {
  id: number;
  scheduled_at: string;
  paid_amount?: number;
  currency?: string | null;
  consultant?: {
    consultant?: {
      first_name?: string;
      last_name?: string;
    } | null;
  } | null;
}

export default function CancellationSuccess() {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const { getToken } = useAuth();

  const [loading, setLoading] = useState(true);
  const [session, setSession] = useState<CancellationSessionData | null>(null);

  useEffect(() => {
    let active = true;

    const fetchSession = async () => {
      try {
        setLoading(true);
        const token = await getToken();
        const response = await axios.get(
          getApiUrl(`/api/consultations/my-sessions/${id}`),
          { headers: { Authorization: `Bearer ${token}` } },
        );
        if (!active) return;
        setSession(response.data || null);
      } catch (error) {
        if (!active) return;
        console.error('Failed to load cancellation session details', error);
        setSession(null);
      } finally {
        if (active) setLoading(false);
      }
    };

    fetchSession();
    return () => {
      active = false;
    };
  }, [getToken, id]);

  const consultantName = useMemo(() => {
    const first = session?.consultant?.consultant?.first_name || '';
    const last = session?.consultant?.consultant?.last_name || '';
    const full = `${first} ${last}`.trim();
    return full ? `Dr. ${full}` : 'Consultant';
  }, [session]);

  const cancelledDateLabel = formatUtcToLocal(session?.scheduled_at, {
    format: 'MMMM D, YYYY - HH:mm [GMT]',
    fallback: '-',
  });

  const refundAmount = Number(session?.paid_amount || 0);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F3F1E4]">
        <DashboardNavbar />
        <main className="max-w-[1220px] mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
          <div className="h-[70vh] flex items-center justify-center">
            <Loader2 className="w-8 h-8 text-[#008459] animate-spin" />
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F3F1E4]">
      <DashboardNavbar />

      <main className="max-w-[1220px] mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
        <button
          onClick={() => navigate('/consultation')}
          className="flex items-center gap-1 text-[#6B6F66] font-semibold text-sm mb-6 hover:text-[#4D5049] transition-colors"
        >
          <ChevronLeft className="w-4 h-4" />
          Back to Consultation
        </button>

        <section className="max-w-[760px] mx-auto rounded-[16px] border border-[#E4E7E1] bg-white px-5 py-8 sm:px-10 sm:py-10 shadow-[0_2px_0_rgba(15,23,42,0.03)]">
          <div className="w-[86px] h-[86px] rounded-full bg-[#007D52] shadow-[0_12px_30px_rgba(0,125,82,0.24)] flex items-center justify-center mx-auto">
            <Check className="w-11 h-11 text-white" strokeWidth={3} />
          </div>

          <h1 className="mt-7 text-center text-[28px] sm:text-[32px] leading-[1.1] font-bold tracking-tight text-[#1E2328]">
            Cancellation Successful
          </h1>

          <p className="mt-3.5 text-center text-[14px] sm:text-[16px] leading-relaxed text-[#5D645D] max-w-[620px] mx-auto">
            Your consultation has been cancelled. Your payment refund is being processed and will be reviewed by our admin team within{' '}
            <span className="font-bold text-[#0C8F5D]">24-48 hours.</span>
          </p>

          <div className="mt-8 rounded-[12px] border border-[#D7E2DD] bg-[#E8F2EE] p-4 sm:p-5">
            <div className="grid grid-cols-1 md:grid-cols-[minmax(0,1fr)_250px] gap-4">
              <div>
                <p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-[#6A756F] mb-3">
                  Session Summary
                </p>

                <div className="space-y-3">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-white border border-[#DDE8E3] flex items-center justify-center">
                      <User className="w-4 h-4 text-[#0E8D5F]" />
                    </div>
                    <div>
                      <p className="text-[10px] font-extrabold uppercase tracking-[0.12em] text-[#6C746D]">Consultant</p>
                      <p className="text-[16px] leading-tight font-bold text-[#202525] mt-1">{consultantName}</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-white border border-[#DDE8E3] flex items-center justify-center">
                      <Calendar className="w-4 h-4 text-[#0E8D5F]" />
                    </div>
                    <div>
                      <p className="text-[10px] font-extrabold uppercase tracking-[0.12em] text-[#6C746D]">Cancelled Date</p>
                      <p className="text-[16px] leading-tight font-bold text-[#202525] mt-1">{cancelledDateLabel}</p>
                    </div>
                  </div>
                </div>
              </div>

              <div className="rounded-[12px] border border-[#E1E9E4] bg-white px-4 py-4">
                <p className="text-[16px] leading-none font-bold text-[#222826] mb-3">Refund Status</p>

                <div className="space-y-2 text-[13px]">
                  <div className="flex items-center gap-2 text-[#2E4236]">
                    <Circle className="w-2.5 h-2.5 fill-[#0A8F61] text-[#0A8F61]" />
                    <span>Admin Review Pending</span>
                  </div>
                  <div className="flex items-center gap-2 text-[#9BA6A0]">
                    <Circle className="w-2.5 h-2.5 fill-[#BFC8C2] text-[#BFC8C2]" />
                    <span>Bank Processing</span>
                  </div>
                </div>

                <div className="mt-6 flex items-end justify-between">
                  <span className="text-[13px] text-[#5B645E]">Refund Amount</span>
                  <span className="text-[24px] leading-none font-bold text-[#222826]">${refundAmount.toFixed(2)}</span>
                </div>
              </div>
            </div>
          </div>

          <button
            onClick={() => navigate('/dashboard')}
            className="mt-8 h-11 px-7 rounded-xl bg-[#007D52] hover:bg-[#006a45] text-white font-bold text-[15px] inline-flex items-center justify-center gap-2 mx-auto w-full sm:w-auto sm:min-w-[280px]"
          >
            Return to Dashboard
            <ArrowRight className="w-4 h-4" />
          </button>

          <p className="mt-5 flex items-center justify-center gap-2 text-[13px] text-[#5F6861]">
            <Mail className="w-3.5 h-3.5" />
            A confirmation email has been sent to your inbox.
          </p>
        </section>

        <p className="mt-8 text-center text-[14px] text-[#5F6660]">
          Need help with your refund?{' '}
          <Link to="/resources" className="text-[#008459] font-semibold hover:underline">
            Contact Editorial Support
          </Link>
        </p>
      </main>
    </div>
  );
}
