import { useEffect, useState, useRef } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '@clerk/clerk-react';
import { useDispatch } from 'react-redux';
import { fetchCurrentPlan, fetchInvoices, fetchUsage } from '../../../store/slices/billingSlice';
import DashboardNavbar from '../../../components/layout/DashboardNavbar';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';

export default function PaymentCallbackPage() {
    const navigate = useNavigate();
    const dispatch = useDispatch();
    const [searchParams] = useSearchParams();
    const { getToken } = useAuth();
    const [status, setStatus] = useState<'processing' | 'success' | 'error'>('processing');
    const [message, setMessage] = useState('Processing your payment...');

    // Guard against React StrictMode double-invocation and prevent duplicate API calls
    const hasFiredRef = useRef(false);

    useEffect(() => {
        const verifyPayment = async () => {
            // Prevent duplicate calls from React StrictMode or re-renders
            if (hasFiredRef.current) {
                console.log('[PaymentCallback] Already processed, skipping duplicate call');
                return;
            }
            hasFiredRef.current = true;

            // Auto-detect provider from URL params
            const sessionId = searchParams.get('session_id');
            const razorpayPaymentId = searchParams.get('razorpay_payment_id');
            const token = searchParams.get('token');

            let planId: string | null = null;
            let paymentDetails: Record<string, any>;

            if (sessionId) {
                // Stripe callback
                planId = searchParams.get('planId');

                // Self-marketing checkout uses planId=0 as sentinel.
                // Detect it early and hand off to the dedicated success page.
                if (planId === '0' && sessionStorage.getItem('sm_verifyPayload')) {
                    navigate(`/self-marketing/success?session_id=${sessionId}`, { replace: true });
                    return;
                }

                paymentDetails = { sessionId };
            } else if (razorpayPaymentId) {
                // Razorpay callback
                planId = searchParams.get('planId');
                paymentDetails = {
                    razorpay_payment_id: razorpayPaymentId,
                    razorpay_order_id: searchParams.get('razorpay_order_id'),
                    razorpay_signature: searchParams.get('razorpay_signature'),
                };
            } else if (token) {
                // PayPal callback (existing behavior)
                planId = searchParams.get('planId');
                paymentDetails = {
                    orderID: token,
                    payerId: searchParams.get('PayerID'),
                };
            } else {
                setStatus('error');
                setMessage('Invalid payment callback. Missing required parameters.');
                return;
            }

            if (!planId) {
                setStatus('error');
                setMessage('Invalid payment callback. Missing required parameters.');
                return;
            }

            try {
                const authToken = await getToken();
                if (!authToken) {
                    throw new Error('Authentication required. Please sign in and try again.');
                }

                const slowMessageTimer = setTimeout(() => {
                    setMessage('Payment confirmed. Finalizing subscription...');
                }, 15000);

                const response = await fetch(`${API_URL}/api/subscriptions/verify-payment`, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'Authorization': `Bearer ${authToken}`,
                    },
                    body: JSON.stringify({
                        planId: parseInt(planId),
                        paymentDetails,
                    }),
                });
                clearTimeout(slowMessageTimer);

                if (!response.ok) {
                    const errorData = await response.json().catch(() => ({}));
                    throw new Error(errorData.message || 'Payment verification failed');
                }

                const result = await response.json();
                setStatus('success');
                setMessage(`Payment successful! You are now subscribed to the ${result.planName} plan.`);

                // Refresh billing data in background; don't block success UI.
                Promise.allSettled([
                    dispatch(fetchCurrentPlan(authToken) as any),
                    dispatch(fetchInvoices(authToken) as any),
                    dispatch(fetchUsage(authToken) as any),
                ]).catch(() => undefined);

                // Redirect to billing page after 3 seconds
                setTimeout(() => {
                    navigate('/billing', { state: { fromPayment: true } });
                }, 3000);
            } catch (error: any) {
                console.error('Payment verification error:', error);
                const isTimeout = error?.name === 'AbortError';

                if (isTimeout) {
                    try {
                        const authToken = await getToken();
                        if (authToken) {
                            const currentPlanResponse = await fetch(`${API_URL}/api/billing/current-plan`, {
                                headers: {
                                    'Authorization': `Bearer ${authToken}`,
                                },
                            });

                            if (currentPlanResponse.ok) {
                                const currentPlan = await currentPlanResponse.json();
                                const returnedPlanId = Number(currentPlan?.subscription_id || currentPlan?.id || 0);
                                const callbackPlanId = Number(planId || 0);

                                if (returnedPlanId > 0 && (callbackPlanId === 0 || returnedPlanId === callbackPlanId)) {
                                    setStatus('success');
                                    setMessage('Payment completed successfully. Finalizing your billing data...');

                                    Promise.allSettled([
                                        dispatch(fetchCurrentPlan(authToken) as any),
                                        dispatch(fetchInvoices(authToken) as any),
                                        dispatch(fetchUsage(authToken) as any),
                                    ]).catch(() => undefined);

                                    setTimeout(() => {
                                        navigate('/billing', { state: { fromPayment: true } });
                                    }, 2000);
                                    return;
                                }
                            }
                        }
                    } catch (postTimeoutError) {
                        console.error('[PaymentCallback] Timeout fallback check failed:', postTimeoutError);
                    }
                }

                setStatus('error');
                setMessage(
                    isTimeout
                        ? 'Payment verification took too long. Please open Billing and refresh once.'
                        : (error.message || 'Failed to verify payment. Please contact support.'),
                );
            }
        };

        verifyPayment();
    }, [searchParams, getToken, navigate, dispatch]);

    return (
        <div className="min-h-screen bg-[#F3F1E4] font-[Inter,sans-serif]">
            <DashboardNavbar />

            <main className="max-w-2xl mx-auto px-4 sm:px-6 lg:px-8 py-20">
                <div className="bg-white rounded-2xl p-8 shadow-sm border border-gray-100 text-center">
                    {status === 'processing' && (
                        <>
                            <div className="flex justify-center mb-6">
                                <div className="h-16 w-16 animate-spin rounded-full border-4 border-[#009A6C] border-t-transparent"></div>
                            </div>
                            <h1 className="text-2xl font-bold text-gray-900 mb-2">Processing Payment</h1>
                            <p className="text-gray-600">{message}</p>
                        </>
                    )}

                    {status === 'success' && (
                        <>
                            <div className="flex justify-center mb-6">
                                <div className="h-16 w-16 bg-green-100 rounded-full flex items-center justify-center">
                                    <svg className="w-8 h-8 text-green-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                                    </svg>
                                </div>
                            </div>
                            <h1 className="text-2xl font-bold text-gray-900 mb-2">Payment Successful!</h1>
                            <p className="text-gray-600 mb-6">{message}</p>
                            <p className="text-sm text-gray-500">Redirecting to billing page...</p>
                        </>
                    )}

                    {status === 'error' && (
                        <>
                            <div className="flex justify-center mb-6">
                                <div className="h-16 w-16 bg-red-100 rounded-full flex items-center justify-center">
                                    <svg className="w-8 h-8 text-red-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                                    </svg>
                                </div>
                            </div>
                            <h1 className="text-2xl font-bold text-gray-900 mb-2">Payment Failed</h1>
                            <p className="text-gray-600 mb-6">{message}</p>
                            <button
                                onClick={() => navigate('/billing')}
                                className="bg-[#009A6C] text-white px-6 py-3 rounded-lg font-medium hover:bg-[#00825c] transition-colors"
                            >
                                Return to Billing
                            </button>
                        </>
                    )}
                </div>
            </main>
        </div>
    );
}
