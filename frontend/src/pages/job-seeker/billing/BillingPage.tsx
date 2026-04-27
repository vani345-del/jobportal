import { useEffect, useRef } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useAuth } from '@clerk/clerk-react';
import type { RootState } from '../../../store';
import { fetchCurrentPlan, fetchInvoices, fetchUsage, resetBilling } from '../../../store/slices/billingSlice';
import DashboardNavbar from '../../../components/layout/DashboardNavbar';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { Download, ChevronLeft } from 'lucide-react';
import { formatUtcToLocal } from '../../../lib/dateTime';
import SubscriptionOverview from '../dashboard/components/SubscriptionOverview';
import AddonManagement from '../../../components/subscription/AddonManagement';

export default function BillingPage() {
    const dispatch = useDispatch();
    const navigate = useNavigate();
    const location = useLocation();
    const { getToken } = useAuth();
    const { currentPlan, invoices, usage, loading } = useSelector((state: RootState) => state.billing);
    const retryRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const retryCountRef = useRef(0);

    useEffect(() => {
        const fromPayment = (location.state as any)?.fromPayment === true;
        retryCountRef.current = 0;

        // Persist fromPayment in sessionStorage so it survives re-renders
        if (fromPayment) {
            sessionStorage.setItem('billingFromPayment', '1');
        }
        const isFromPayment = fromPayment || sessionStorage.getItem('billingFromPayment') === '1';

        const loadData = async () => {
            try {
                const token = await getToken();
                if (!token) return;

                const [planResult] = await Promise.all([
                    dispatch(fetchCurrentPlan(token) as any),
                    dispatch(fetchInvoices(token) as any),
                    dispatch(fetchUsage(token) as any),
                ]);

                // If coming from payment and plan is still null/free, retry up to 5 times
                const planPayload = planResult?.payload;
                const planIsStale = !planPayload || planPayload?.name?.toLowerCase() === 'free';

                if (isFromPayment && planIsStale && retryCountRef.current < 5) {
                    retryCountRef.current += 1;
                    const delay = retryCountRef.current * 2000; // 2s, 4s, 6s, 8s, 10s
                    console.log(`[BillingPage] Plan still stale after payment, retry ${retryCountRef.current}/5 in ${delay}ms`);
                    retryRef.current = setTimeout(loadData, delay);
                } else if (!planIsStale) {
                    // Plan loaded successfully — clear the flag
                    sessionStorage.removeItem('billingFromPayment');
                }
            } catch (error) {
                console.error('[BillingPage] Error fetching billing data:', error);
            }
        };

        // On first load after payment, clear stale state immediately
        if (fromPayment) {
            dispatch(resetBilling());
        }

        loadData();

        return () => {
            if (retryRef.current) clearTimeout(retryRef.current);
        };
    }, [dispatch, getToken, location.key]); // location.key changes on navigation, forcing refresh

    const planName = currentPlan?.name || 'Free';
    const planPrice = currentPlan?.price || '0';
    const isPremium = planName.toLowerCase() === 'premium';
    const isBasic = planName.toLowerCase() === 'basic';
    const isRetrying = sessionStorage.getItem('billingFromPayment') === '1' && (!currentPlan || currentPlan?.name?.toLowerCase() === 'free');

    // Credit calculation
    const usedResumes = usage?.resumes?.current || 0;
    const maxResumes = usage?.resumes?.max || 3; // Default free max is 3
    const resumePercent = Math.min(100, Math.round((usedResumes / maxResumes) * 100));

    if (loading && !currentPlan) {
        return (
            <div className="min-h-screen bg-[#F3F1E4] font-[Inter,sans-serif]">
                <DashboardNavbar />
                <div className="flex flex-col items-center justify-center py-20 gap-3">
                    <div className="h-12 w-12 animate-spin rounded-full border-4 border-[#009A6C] border-t-transparent"></div>
                    {isRetrying && <p className="text-sm text-gray-500">Confirming your subscription...</p>}
                </div>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-[#F3F1E4] font-[Inter,sans-serif]">
            <DashboardNavbar />

            <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-4 pb-8">
                <Link to="/profile" className="flex items-center text-sm font-medium text-gray-700 hover:text-gray-900 mb-4">
                    <ChevronLeft className="w-4 h-4 mr-1" />
                    Back to Profile
                </Link>

                <div className="mb-8">
                    <h1 className="text-3xl font-bold text-gray-900 mb-2">Billing</h1>
                    <p className="text-gray-600">Manage your Billing and payment details</p>
                </div>

                {/* Subscription Overview and Add-on Management */}
                <div className="space-y-6 mb-8">
                    <SubscriptionOverview />
                    <AddonManagement />
                </div>

                {/* Invoices Table */}
                <div>
                    <div className="flex justify-between items-center mb-6">
                        <div>
                            <h2 className="text-xl font-semibold text-gray-900">Billing History</h2>
                            <p className="text-gray-500 text-sm">View and download your past invoices</p>
                        </div>
                    </div>

                    <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
                        <table className="w-full text-left text-sm">
                            <thead className="bg-gray-50 text-gray-500 font-medium">
                                <tr>
                                    <th className="px-6 py-4">PLAN</th>
                                    <th className="px-6 py-4">BILL DATE</th>
                                    <th className="px-6 py-4">STATUS</th>
                                    <th className="px-6 py-4">AMOUNT</th>
                                    <th className="px-6 py-4 text-right">ACTION</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100">
                                {invoices.length === 0 ? (
                                    <tr>
                                        <td colSpan={5} className="px-6 py-10 text-center text-gray-500 italic">
                                            No billing history found.
                                        </td>
                                    </tr>
                                ) : (
                                    invoices.map((inv: any, idx: number) => (
                                        <tr key={idx} className="hover:bg-gray-50">
                                            <td className="px-6 py-4">
                                                <div className="flex items-center gap-3">
                                                    <div className="w-8 h-8 bg-blue-50 rounded flex items-center justify-center text-blue-600">
                                                        📄
                                                    </div>
                                                    <span className="font-medium text-gray-900 capitalize">{inv.subscription?.name || 'Plan'}</span>
                                                </div>
                                            </td>
                                            <td className="px-6 py-4 text-gray-500">{formatUtcToLocal(inv.created_at, { format: 'MMM D, YYYY', fallback: '' })}</td>
                                            <td className="px-6 py-4 transition-all">
                                                <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${inv.status === 'active' ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-800'
                                                    }`}>
                                                    {inv.status === 'active' ? 'Paid' : inv.status}
                                                </span>
                                            </td>
                                            <td className="px-6 py-4 text-gray-900 font-medium">${inv.paid_amount || inv.subscription?.price || '0.00'}</td>
                                            <td className="px-6 py-4 text-right">
                                                {inv.invoice_url ? (
                                                    <a href={inv.invoice_url} target="_blank" rel="noopener noreferrer" className="text-[#009A6C] hover:text-[#00825c] font-medium text-sm flex items-center justify-end">
                                                        Download <Download className="w-4 h-4 ml-1" />
                                                    </a>
                                                ) : (
                                                    <span className="text-gray-400 text-xs">No link available</span>
                                                )}
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            </main>
        </div>
    );
}
