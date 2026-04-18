import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '@clerk/clerk-react';
import axios from 'axios';
import DashboardNavbar from '../../components/layout/DashboardNavbar';
import { API_BASE_URL, API_ENDPOINTS } from '../../config/api';
import { CheckCircle2, Loader2, XCircle, ArrowRight } from 'lucide-react';

type Stage = 'verifying' | 'success' | 'error';

export default function SelfMarketingSuccess() {
    const { getToken } = useAuth();
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    const [stage, setStage] = useState<Stage>('verifying');
    const [errorMsg, setErrorMsg] = useState('');

    useEffect(() => {
        const verify = async () => {
            const sessionId = searchParams.get('session_id');
            const raw = sessionStorage.getItem('sm_verifyPayload');

            if (!sessionId || !raw) {
                setErrorMsg('Missing payment session information. Please try again.');
                setStage('error');
                return;
            }

            let payload: Record<string, unknown>;
            try {
                payload = JSON.parse(raw);
            } catch {
                setErrorMsg('Corrupted checkout data. Please try again.');
                setStage('error');
                return;
            }

            try {
                const token = await getToken();
                await axios.post(
                    `${API_BASE_URL}${API_ENDPOINTS.selfMarketing.verifyPayment}`,
                    { ...payload, stripe_payment_id: sessionId },
                    { headers: { Authorization: `Bearer ${token}` }, withCredentials: true },
                );
                sessionStorage.removeItem('sm_verifyPayload');
                setStage('success');
            } catch (err: any) {
                const msg = err?.response?.data?.message ?? 'Payment verification failed.';
                setErrorMsg(Array.isArray(msg) ? msg.join('. ') : msg);
                setStage('error');
            }
        };

        verify();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    return (
        <div className="min-h-screen bg-[#F3F1E4]">
            <DashboardNavbar />

            <div className="max-w-[560px] mx-auto px-4 py-24 text-center">
                {stage === 'verifying' && (
                    <>
                        <Loader2 size={56} className="animate-spin text-emerald-500 mx-auto mb-6" />
                        <h2 className="text-2xl font-bold text-slate-800 mb-2">Verifying your payment…</h2>
                        <p className="text-slate-500">Please wait a moment while we confirm your order.</p>
                    </>
                )}

                {stage === 'success' && (
                    <>
                        <img
                            src="https://res.cloudinary.com/dinjlr7se/image/upload/v1775284249/Adobe_Express_-_file_45_1_bursjy.png"
                            alt="CareerPanda"
                            className="w-32 mx-auto mb-6"
                        />
                        <div className="w-16 h-16 bg-emerald-100 rounded-full flex items-center justify-center mx-auto mb-6">
                            <CheckCircle2 size={36} className="text-emerald-500" />
                        </div>
                        <h2 className="text-3xl font-extrabold text-slate-800 mb-3">You're all set! 🎉</h2>
                        <p className="text-slate-500 mb-8 leading-relaxed">
                            Your self-marketing plan is now active. Our team is assigning your dedicated agent
                            — you'll see updates in your dashboard. This usually takes less than 24 hours.
                        </p>
                        <div className="space-y-3">
                            <button
                                onClick={() => navigate('/self-marketing/dashboard')}
                                className="w-full flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-3.5 rounded-2xl transition-colors"
                            >
                                Go to My Dashboard
                                <ArrowRight size={18} />
                            </button>
                            <button
                                onClick={() => navigate('/dashboard')}
                                className="w-full text-slate-500 hover:text-slate-700 font-medium py-2 text-sm"
                            >
                                Back to CareerPanda Dashboard
                            </button>
                        </div>
                    </>
                )}

                {stage === 'error' && (
                    <>
                        <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-6">
                            <XCircle size={36} className="text-red-500" />
                        </div>
                        <h2 className="text-2xl font-bold text-slate-800 mb-3">Something went wrong</h2>
                        <p className="text-slate-500 mb-8">{errorMsg}</p>
                        <div className="space-y-3">
                            <button
                                onClick={() => navigate('/self-marketing/checkout')}
                                className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-3.5 rounded-2xl transition-colors"
                            >
                                Try Again
                            </button>
                            <button
                                onClick={() => navigate('/dashboard')}
                                className="w-full text-slate-500 hover:text-slate-700 font-medium py-2 text-sm"
                            >
                                Back to Dashboard
                            </button>
                        </div>
                    </>
                )}
            </div>
        </div>
    );
}
