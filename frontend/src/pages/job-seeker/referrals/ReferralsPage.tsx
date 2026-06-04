import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useAuth } from '@clerk/clerk-react';
import type { RootState } from '../../../store';
import { fetchReferralAnalytics, generateReferralLink, fetchReferralHistory } from '../../../store/slices/referralSlice';
import DashboardNavbar from '../../../components/layout/DashboardNavbar';
import { Copy, Download, Share2, Wallet, Users, BarChart3, Clock, Loader2 } from 'lucide-react';
import { useToast } from '../../../context/ToastContext';
import { formatUtcToLocal } from '../../../lib/dateTime';

export default function ReferralsPage() {
    const dispatch = useDispatch();
    const { getToken } = useAuth();
    const { showToast } = useToast();
    const { totalEarnings, activeReferrals, conversionRate, bonusTierProgress, referralLink, recentReferrals, linkError, linkLoading } = useSelector((state: RootState) => state.referrals) || { totalEarnings: 0, activeReferrals: 0, conversionRate: 0, bonusTierProgress: 0, referralLink: '', recentReferrals: [], linkError: null, linkLoading: false };
    const [isInitialLoading, setIsInitialLoading] = useState(true);

    useEffect(() => {
        const loadData = async () => {
            try {
                const token = await getToken();
                if (token) {
                    await Promise.all([
                        dispatch(fetchReferralAnalytics(token) as any),
                        dispatch(generateReferralLink(token) as any),
                        dispatch(fetchReferralHistory(token) as any)
                    ]);
                }
            } catch (error) {
                console.error('Error loading referral data:', error);
            } finally {
                setIsInitialLoading(false);
            }
        };

        loadData();
    }, [dispatch, getToken]);

    const handleCopyLink = async () => {
        if (!referralLink) {
            showToast('Referral link is not available yet.', 'error');
            return;
        }

        try {
            await navigator.clipboard.writeText(referralLink);
            showToast('Referral link copied successfully!', 'success');
        } catch {
            showToast('Failed to copy referral link. Please try again.', 'error');
        }
    };

    if (isInitialLoading) {
        return (
            <div className="min-h-screen bg-[#F3F1E4] flex items-center justify-center">
                <div className="text-center">
                    <Loader2 className="w-10 h-10 text-[#009A6C] animate-spin mx-auto mb-4" />
                    <p className="text-gray-600 font-medium tracking-tight">Loading referral dashboard...</p>
                </div>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-[#F3F1E4] font-jakarta">
            <DashboardNavbar />

            <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-4 pb-8">

                <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-8 gap-4 md:gap-0">
                    <div>
                        <h1 className="text-3xl font-bold text-gray-900 mb-2">Referral Analytics</h1>
                        <p className="text-gray-600">Track your impact and manage your rewards.</p>
                    </div>
                    <div className="flex flex-wrap gap-3">
                        <button className="flex items-center px-4 py-2 bg-white border border-gray-200 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50 shadow-sm">
                            <Download className="w-4 h-4 mr-2" />
                            Export
                        </button>
                        <button className="flex items-center px-4 py-2 bg-[#009A6C] text-white rounded-lg text-sm font-medium hover:bg-[#00825c] shadow-sm">
                            <Share2 className="w-4 h-4 mr-2" />
                            Invite Friends
                        </button>
                    </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    {/* Left Column - Stats & Tables */}
                    <div className="lg:col-span-2 space-y-6">

                        {/* Summary Cards */}
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                            <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
                                <div className="flex justify-between items-start mb-4">
                                    <div className="w-10 h-10 bg-purple-50 rounded-lg flex items-center justify-center text-purple-600">
                                        <Wallet className="w-5 h-5" />
                                    </div>
                                    <span className="flex items-center text-xs font-medium text-green-600 bg-green-50 px-2.5 py-1 rounded-full">
                                        +12%
                                    </span>
                                </div>
                                <p className="text-sm font-medium text-gray-500 mb-1">Total Earnings</p>
                                <h3 className="text-3xl font-bold text-gray-900">${totalEarnings.toFixed(2)}</h3>
                            </div>

                            <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
                                <div className="flex justify-between items-start mb-4">
                                    <div className="w-10 h-10 bg-blue-50 rounded-lg flex items-center justify-center text-blue-600">
                                        <Users className="w-5 h-5" />
                                    </div>
                                    <span className="flex items-center text-xs font-medium text-blue-600 bg-blue-50 px-2.5 py-1 rounded-full">
                                        New
                                    </span>
                                </div>
                                <p className="text-sm font-medium text-gray-500 mb-1">Active Referrals</p>
                                <h3 className="text-3xl font-bold text-gray-900">{activeReferrals}</h3>
                            </div>

                            <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
                                <div className="flex justify-between items-start mb-4">
                                    <div className="w-10 h-10 bg-orange-50 rounded-lg flex items-center justify-center text-orange-600">
                                        <BarChart3 className="w-5 h-5" />
                                    </div>
                                    <span className="text-xs font-medium text-gray-500">Last 30 days</span>
                                </div>
                                <p className="text-sm font-medium text-gray-500 mb-1">Conversion Rate</p>
                                <h3 className="text-3xl font-bold text-gray-900">{Number(conversionRate).toFixed(1)}%</h3>
                            </div>
                        </div>

                        {/* Bonus Tier Progress */}
                        <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
                            <div className="flex justify-between items-start mb-6">
                                <div>
                                    <h2 className="text-lg font-bold text-gray-900 mb-1">Bonus Tier Progress</h2>
                                    <p className="text-sm text-gray-500">Reach 50 conversions to unlock the Super Affiliate status and 5% extra commission.</p>
                                </div>
                                <span className="px-3 py-1 bg-purple-50 text-purple-700 text-xs font-semibold rounded-full border border-purple-100">
                                    Current: Level {
                                        bonusTierProgress >= 50 ? 4 :
                                            bonusTierProgress >= 25 ? 3 :
                                                bonusTierProgress >= 10 ? 2 : 1
                                    }
                                </span>
                            </div>

                            <div className="relative pt-6 pb-2">
                                <div className="flex justify-between text-xs text-gray-500 mb-2 px-1">
                                    <span>0</span>
                                    <span>10</span>
                                    <div className="flex flex-col items-center -mt-6" style={{ marginLeft: `${Math.min((bonusTierProgress / 50) * 100, 100)}%`, transform: 'translateX(-50%)' }}>
                                        <div className="bg-gray-900 text-white px-3 py-1 rounded shadow-md text-xs mb-2 whitespace-nowrap">
                                            You are here<br />({bonusTierProgress})
                                        </div>
                                        <div className="w-0 h-0 border-l-[6px] border-l-transparent border-r-[6px] border-r-transparent border-t-[6px] border-t-gray-900 mb-1"></div>
                                    </div>
                                    <span>50 (Target)</span>
                                </div>
                                <div className="w-full bg-gray-100 rounded-full h-3 mb-2 flex overflow-hidden">
                                    {/* Progress bar based on actual referrals */}
                                    <div className="bg-[#009A6C] h-full transition-all duration-500" style={{ width: `${Math.min((bonusTierProgress / 50) * 100, 100)}%` }}></div>
                                </div>
                                <div className="flex justify-between text-xs px-1">
                                    <div className="text-center">
                                        <span className="font-medium text-gray-900 block">Starter</span>
                                        <span className={bonusTierProgress >= 0 ? "text-green-600" : "text-gray-400"}>
                                            {bonusTierProgress >= 0 ? 'Unlocked' : 'Locked'}
                                        </span>
                                    </div>
                                    <div className="text-center">
                                        <span className="font-medium text-gray-900 block">Pro</span>
                                        <span className={bonusTierProgress >= 10 ? "text-green-600" : "text-gray-400"}>
                                            {bonusTierProgress >= 10 ? 'Unlocked' : bonusTierProgress > 0 ? 'In Progress' : 'Locked'}
                                        </span>
                                    </div>
                                    <div className="text-center">
                                        <span className="font-medium text-gray-900 block">Expert</span>
                                        <span className={bonusTierProgress >= 25 ? "text-green-600" : bonusTierProgress >= 10 ? "text-gray-500" : "text-gray-400"}>
                                            {bonusTierProgress >= 25 ? 'Unlocked' : bonusTierProgress >= 10 ? 'In Progress' : 'Locked'}
                                        </span>
                                    </div>
                                    <div className="text-center">
                                        <span className={`font-medium block flex items-center justify-center gap-1 ${bonusTierProgress >= 50 ? 'text-gray-900' : 'text-gray-400'}`}>
                                            {bonusTierProgress < 50 && '🔒'} Legend
                                        </span>
                                        <span className={bonusTierProgress >= 50 ? "text-green-600" : bonusTierProgress >= 25 ? "text-gray-500" : "text-gray-400"}>
                                            {bonusTierProgress >= 50 ? 'Unlocked' : bonusTierProgress >= 25 ? 'In Progress' : 'Locked'}
                                        </span>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Recent Referrals */}
                        <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
                            <div className="flex justify-between items-center mb-6">
                                <h2 className="text-lg font-bold text-gray-900">Recent Referrals</h2>
                                <div className="relative">
                                    <input type="text" placeholder="Search by name or email..." className="pl-9 pr-4 py-2 border border-gray-200 rounded-lg text-sm focus:ring-[#009A6C] focus:border-[#009A6C] w-64" />
                                    <svg className="w-4 h-4 text-gray-400 absolute left-3 top-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"></path></svg>
                                </div>
                            </div>

                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-sm min-w-[700px]">
                                    <thead className="text-xs text-gray-500 uppercase tracking-wider border-b border-gray-100">
                                        <tr>
                                            <th className="px-4 py-3 font-medium">CANDIDATE</th>
                                            <th className="px-4 py-3 font-medium">STATUS</th>
                                            <th className="px-4 py-3 font-medium">DATE</th>
                                            <th className="px-4 py-3 font-medium">ESTIMATED EARNING</th>
                                            <th className="px-4 py-3"></th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-gray-100">
                                        {recentReferrals.length === 0 ? (
                                            <tr><td colSpan={5} className="py-4 text-center text-gray-500">No referrals yet.</td></tr>
                                        ) : (
                                            recentReferrals.map((ref: any, idx: number) => (
                                                <tr key={idx} className="hover:bg-gray-50">
                                                    <td className="px-4 py-3">
                                                        <div className="flex items-center gap-3">
                                                            <div className="w-8 h-8 rounded-full bg-blue-100 text-blue-700 flex items-center justify-center font-bold text-xs">
                                                                {ref.referred_user?.first_name?.charAt(0) || 'U'}
                                                            </div>
                                                            <div>
                                                                <p className="font-medium text-gray-900">{ref.referred_user?.first_name || 'User'} {ref.referred_user?.last_name || ''}</p>
                                                                <p className="text-xs text-gray-500">{ref.referred_user?.email || 'email@example.com'}</p>
                                                            </div>
                                                        </div>
                                                    </td>
                                                    <td className="px-4 py-3">
                                                        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${ref.status === 'Subscribed' ? 'bg-green-100 text-green-800' :
                                                            ref.status === 'Trialing' ? 'bg-blue-100 text-blue-800' :
                                                                ref.status === 'Pending' ? 'bg-yellow-100 text-yellow-800' :
                                                                    'bg-gray-100 text-gray-800'
                                                            }`}>
                                                            {ref.status}
                                                        </span>
                                                    </td>
                                                    <td className="px-4 py-3 text-gray-500">{formatUtcToLocal(ref.created_on, { format: 'MMM D, YYYY', fallback: '' })}</td>
                                                    <td className="px-4 py-3 font-medium text-gray-900">
                                                        {ref.status === 'Subscribed' ? `$${Number(ref.commission_amount).toFixed(2)}` : '--'}
                                                    </td>
                                                    <td className="px-4 py-3 text-right">
                                                        <button className="text-gray-400 hover:text-gray-600">⋮</button>
                                                    </td>
                                                </tr>
                                            ))
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    </div>

                    {/* Right Column - Balance & Invites */}
                    <div className="space-y-6">
                        {/* Available Balance Card */}
                        <div className="bg-[#009A6C] rounded-2xl p-6 text-white shadow-lg relative overflow-hidden">
                            <div className="absolute top-0 right-0 p-4 opacity-20">
                                <Wallet className="w-24 h-24" />
                            </div>
                            <div className="relative z-10">
                                <p className="text-green-100 text-sm font-medium mb-1">Available Balance</p>
                                <h2 className="text-4xl font-bold mb-6">${totalEarnings.toFixed(2)}</h2>
                                <button className="w-full bg-white text-[#009A6C] font-semibold py-3 rounded-xl shadow-md hover:bg-gray-50 transition-colors mb-3">
                                    Withdraw Funds
                                </button>
                                <button className="w-full bg-[#00825c] border border-[#00b37e] text-white font-semibold py-3 rounded-xl shadow-sm hover:bg-[#007351] transition-colors flex justify-center items-center">
                                    <Clock className="w-4 h-4 mr-2" />
                                    Transaction History
                                </button>
                            </div>
                        </div>

                        {/* Recent Payouts */}
                        <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
                            <h3 className="font-bold text-gray-900 mb-4">Recent Payouts</h3>
                            <div className="space-y-4">
                                {/* Dummy payouts for visual accuracy based on design */}
                                <div className="flex justify-between items-center">
                                    <div className="flex items-center gap-3">
                                        <div className="w-8 h-8 rounded-full bg-green-50 text-green-600 flex items-center justify-center">↓</div>
                                        <div>
                                            <p className="font-medium text-sm text-gray-900">Bank Transfer</p>
                                            <p className="text-xs text-gray-500">Oct 15, 2023</p>
                                        </div>
                                    </div>
                                    <div className="text-right">
                                        <p className="font-medium text-sm text-gray-900">-$120.00</p>
                                        <p className="text-xs text-green-600 font-medium">Completed</p>
                                    </div>
                                </div>
                                <div className="flex justify-between items-center">
                                    <div className="flex items-center gap-3">
                                        <div className="w-8 h-8 rounded-full bg-green-50 text-green-600 flex items-center justify-center">↓</div>
                                        <div>
                                            <p className="font-medium text-sm text-gray-900">PayPal Withdrawal</p>
                                            <p className="text-xs text-gray-500">Sep 28, 2023</p>
                                        </div>
                                    </div>
                                    <div className="text-right">
                                        <p className="font-medium text-sm text-gray-900">-$85.50</p>
                                        <p className="text-xs text-green-600 font-medium">Completed</p>
                                    </div>
                                </div>
                                <button className="w-full text-center text-sm font-medium text-[#295FF6] hover:text-blue-800 mt-2">
                                    View All Transactions
                                </button>
                            </div>
                        </div>

                        {/* Invite Friends Widget */}
                        <div className="bg-[#00C58A] rounded-2xl p-6 text-white shadow-sm">
                            <h3 className="text-xl font-bold mb-2">Invite friends & earn</h3>
                            <p className="text-green-50 text-sm mb-6 leading-relaxed">
                                Get 10% commission for every friend who subscribes to a pro plan.
                            </p>

                            {linkError ? (
                                <div className="bg-red-500 rounded-lg p-4 mb-4">
                                    <p className="text-white text-sm font-medium">{linkError}</p>
                                    <p className="text-red-100 text-xs mt-2">Upgrade to a paid plan to start earning commissions!</p>
                                </div>
                            ) : (
                                <>
                                    <div className="bg-[#00A170] rounded-lg p-1 flex items-center mb-4 border border-[#13db9e]">
                                        <input
                                            type="text"
                                            readOnly
                                            value={linkLoading ? 'Loading...' : referralLink || 'Unable to load referral link'}
                                            className="bg-transparent text-white px-3 py-2 w-full text-xs outline-none placeholder-green-200 overflow-x-auto"
                                            style={{ minWidth: 0 }}
                                        />
                                        <button onClick={handleCopyLink} disabled={!referralLink} className="p-2 hover:bg-[#008f63] rounded transition-colors flex-shrink-0 disabled:opacity-50" title="Copy link">
                                            <Copy className="w-4 h-4 text-white" />
                                        </button>
                                    </div>

                                    <button onClick={handleCopyLink} disabled={!referralLink} className="w-full bg-white text-[#009A6C] font-bold py-3 rounded-lg shadow-sm hover:bg-gray-50 transition-colors disabled:opacity-50">
                                        Copy Link
                                    </button>
                                </>
                            )}
                        </div>
                    </div>
                </div>
            </main>
        </div>
    );
}
