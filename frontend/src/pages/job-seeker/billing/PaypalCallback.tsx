import { useEffect, useState, useRef } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { useAuth } from '@clerk/clerk-react';
import DashboardNavbar from '../../../components/layout/DashboardNavbar';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';

export default function PaypalCallback() {
    const [searchParams] = useSearchParams();
    const navigate = useNavigate();
    const { getToken, isLoaded } = useAuth();
    const [status, setStatus] = useState<'loading' | 'success' | 'error'>('loading');
    const [error, setError] = useState('');
    const [purchaseDetails, setPurchaseDetails] = useState<{ planName: string, amount: string } | null>(null);

    // Guard against React StrictMode double-invocation
    const hasFiredRef = useRef(false);

    useEffect(() => {
        const verifyPayment = async () => {
            // Prevent duplicate calls from React StrictMode or re-renders
            if (hasFiredRef.current) {
                console.log('[PaypalCallback] Already processed, skipping duplicate call');
                return;
            }
            hasFiredRef.current = true;
            const token = searchParams.get('token'); // PayPal Order ID
            const payerId = searchParams.get('PayerID');
            const planId = searchParams.get('planId') || '2'; // Fallback to 2 if not present

            if (!token) {
                setStatus('error');
                setError('No payment token found');
                return;
            }

            try {
                const authToken = await getToken();
                const res = await fetch(`${API_URL}/api/subscriptions/verify-payment`, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'Authorization': `Bearer ${authToken}`
                    },
                    body: JSON.stringify({
                        planId: parseInt(planId),
                        paymentDetails: { orderID: token, payerID: payerId }
                    })
                });

                if (!res.ok) throw new Error('Payment verification failed');

                const data = await res.json();
                setPurchaseDetails({
                    planName: data.planName || 'Pro Plan',
                    amount: data.amount || '0.00'
                });
                setStatus('success');
                setTimeout(() => navigate('/dashboard'), 5000);
            } catch (err: any) {
                setStatus('error');
                setError(err.message);
            }
        };

        if (isLoaded) {
            verifyPayment();
        }
    }, [isLoaded, searchParams, getToken, navigate]);

    return (
        <div className="min-h-screen bg-[#F3F1E4]">
            <DashboardNavbar />
            <main className="max-w-4xl mx-auto px-4 py-20 text-center">
                {status === 'loading' && (
                    <div className="flex flex-col items-center">
                        <div className="h-12 w-12 animate-spin rounded-full border-4 border-[#2563EB] border-t-transparent mb-4"></div>
                        <h1 className="text-2xl font-bold text-gray-900">Verifying your payment...</h1>
                        <p className="text-gray-600 mt-2">Please do not close this window.</p>
                    </div>
                )}

                {status === 'success' && (
                    <div className="bg-white p-10 rounded-3xl shadow-lg max-w-md mx-auto">
                        <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-6">
                            <span className="text-green-500 text-4xl">✓</span>
                        </div>
                        <h1 className="text-2xl font-bold text-gray-900 mb-2">Payment Successful!</h1>
                        {purchaseDetails && (
                            <div className="bg-gray-50 rounded-xl p-4 mb-6 text-left">
                                <div className="flex justify-between mb-1">
                                    <span className="text-gray-500 text-sm">Plan</span>
                                    <span className="font-semibold text-gray-900">{purchaseDetails.planName}</span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-gray-500 text-sm">Amount Paid</span>
                                    <span className="font-semibold text-gray-900">${purchaseDetails.amount}</span>
                                </div>
                            </div>
                        )}
                        <p className="text-gray-600">Your subscription has been activated. Redirecting you to dashboard...</p>
                    </div>
                )}

                {status === 'error' && (
                    <div className="bg-white p-8 rounded-2xl shadow-sm">
                        <div className="text-red-500 text-6xl mb-4">✕</div>
                        <h1 className="text-2xl font-bold text-gray-900">Payment Failed</h1>
                        <p className="text-gray-600 mt-2">{error}</p>
                        <button
                            onClick={() => navigate('/pricing')}
                            className="mt-6 bg-[#2563EB] text-white px-6 py-2 rounded-lg font-medium"
                        >
                            Try Again
                        </button>
                    </div>
                )}
            </main>
        </div>
    );
}
