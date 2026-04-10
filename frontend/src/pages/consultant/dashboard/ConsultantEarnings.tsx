import { useAuth } from '@clerk/clerk-react';
import axios from 'axios';
import { useEffect, useMemo, useState } from 'react';
import {
    ArrowUpRight,
    CircleDollarSign,
    Copy,
    Gift,
    Loader2,
    Share2,
    Wallet,
    X,
} from 'lucide-react';
import DashboardNavbar from '../../../components/layout/DashboardNavbar';
import { getApiUrl } from '../../../config/api';
import { formatUtcToLocal } from '../../../lib/dateTime';
import { useToast } from '../../../context/ToastContext';

type ConsultationStatus = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;

type WithdrawalStatus = 1 | 2 | 3;

type WithdrawalType = 1 | 2;

interface ConsultantSession {
    id: number;
    scheduled_at: string;
    status: ConsultationStatus;
    paid_amount: number;
    consultant_payout_amount?: number;
    service?: {
        title?: string;
        service?: string;
    };
    user?: {
        first_name?: string;
        last_name?: string;
    };
}

interface ReferralHistoryRow {
    id: number;
    created_on: string;
    status: string;
    commission_amount: number;
    referred_user?: {
        first_name?: string;
        last_name?: string;
        email?: string;
    };
}

interface WithdrawalRow {
    id: number;
    withdrawal_type: WithdrawalType;
    status: WithdrawalStatus;
    current_amount: number;
    withdrawal_amount: number;
    currency?: string;
    timezone?: string;
    created_on: string;
}

interface ReferralAnalytics {
    totalEarnings: number;
    activeReferrals: number;
    conversionRate: number;
}

const SESSION_COMPLETED = 6;

const WITHDRAWAL_STATUS = {
    PENDING: 1,
    APPROVED: 2,
    REJECTED: 3,
} as const;

export default function ConsultantEarnings() {
    const { getToken } = useAuth();
    const { showToast } = useToast();

    const [loading, setLoading] = useState(true);
    const [submitting, setSubmitting] = useState(false);
    const [sessions, setSessions] = useState<ConsultantSession[]>([]);
    const [withdrawals, setWithdrawals] = useState<WithdrawalRow[]>([]);
    const [referralHistory, setReferralHistory] = useState<ReferralHistoryRow[]>([]);
    const [referralCode, setReferralCode] = useState('');
    const [referralAnalytics, setReferralAnalytics] = useState<ReferralAnalytics>({
        totalEarnings: 0,
        activeReferrals: 0,
        conversionRate: 0,
    });

    const [modalOpen, setModalOpen] = useState(false);
    const [withdrawAmount, setWithdrawAmount] = useState('');
    const [activityLimit, setActivityLimit] = useState(6);

    const fetchData = async () => {
        try {
            setLoading(true);
            const token = await getToken();
            if (!token) {
                setLoading(false);
                return;
            }

            const authHeaders = { Authorization: `Bearer ${token}` };

            const [
                sessionsRes,
                withdrawalsRes,
                referralAnalyticsRes,
                referralLinkRes,
                referralHistoryRes,
            ] = await Promise.all([
                axios.get(getApiUrl('/api/consultations/consultant/sessions'), { headers: authHeaders }),
                axios.get(getApiUrl('/api/consultations/consultant/withdrawals'), { headers: authHeaders }),
                axios.get(getApiUrl('/api/referrals/analytics'), { headers: authHeaders }),
                axios.get(getApiUrl('/api/referrals/link'), { headers: authHeaders }),
                axios.get(getApiUrl('/api/referrals/history'), { headers: authHeaders }),
            ]);

            setSessions(Array.isArray(sessionsRes.data) ? sessionsRes.data : []);
            setWithdrawals(Array.isArray(withdrawalsRes.data) ? withdrawalsRes.data : []);
            setReferralHistory(Array.isArray(referralHistoryRes.data) ? referralHistoryRes.data : []);

            const analyticsPayload = referralAnalyticsRes.data?.data || referralAnalyticsRes.data || {};
            setReferralAnalytics({
                totalEarnings: Number(analyticsPayload.totalEarnings || 0),
                activeReferrals: Number(analyticsPayload.activeReferrals || 0),
                conversionRate: Number(analyticsPayload.conversionRate || 0),
            });

            const linkPayload = referralLinkRes.data?.data || referralLinkRes.data || {};
            const codeFromResponse = String(linkPayload.code || '').trim();
            if (codeFromResponse) {
                setReferralCode(codeFromResponse);
            } else {
                try {
                    const parsed = new URL(String(linkPayload.link || ''));
                    const fromQuery = parsed.searchParams.get('ref') || '';
                    setReferralCode(fromQuery);
                } catch {
                    setReferralCode('');
                }
            }
        } catch (error) {
            console.error('[ConsultantEarnings] failed to load dashboard data', error);
            showToast('Unable to load earnings data right now.', 'error');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchData();
    }, []);

    const completedSessions = useMemo(() => {
        return sessions.filter((session) => Number(session.status) === SESSION_COMPLETED);
    }, [sessions]);

    const sessionEarnings = useMemo(() => {
        return completedSessions.reduce((sum, session) => {
            const payout = Number(session.consultant_payout_amount ?? session.paid_amount ?? 0);
            return sum + payout;
        }, 0);
    }, [completedSessions]);

    const totalEarned = sessionEarnings + Number(referralAnalytics.totalEarnings || 0);

    const approvedWithdrawalsAmount = useMemo(() => {
        return withdrawals
            .filter((row) => Number(row.status) === WITHDRAWAL_STATUS.APPROVED)
            .reduce((sum, row) => sum + Number(row.withdrawal_amount || 0), 0);
    }, [withdrawals]);

    const pendingPayoutAmount = useMemo(() => {
        return withdrawals
            .filter((row) => Number(row.status) === WITHDRAWAL_STATUS.PENDING)
            .reduce((sum, row) => sum + Number(row.withdrawal_amount || 0), 0);
    }, [withdrawals]);

    const availableBalance = Math.max(totalEarned - approvedWithdrawalsAmount - pendingPayoutAmount, 0);

    const hasPendingWithdrawal = withdrawals.some(
        (row) => Number(row.status) === WITHDRAWAL_STATUS.PENDING,
    );

    const activityRows = useMemo(() => {
        const sessionRows = completedSessions.map((session) => ({
            id: `session-${session.id}`,
            title: session.service?.title || session.service?.service || 'Consultation Session',
            subtitle: `${session.user?.first_name || ''} ${session.user?.last_name || ''}`.trim() || 'Student Session',
            postedOn: session.scheduled_at,
            topic: 'Session',
            amount: Number(session.consultant_payout_amount ?? session.paid_amount ?? 0),
        }));

        const referralRows = referralHistory
            .filter((ref) => Number(ref.commission_amount || 0) > 0)
            .map((ref) => ({
                id: `ref-${ref.id}`,
                title: 'Referral Program',
                subtitle:
                    `${ref.referred_user?.first_name || ''} ${ref.referred_user?.last_name || ''}`.trim() ||
                    ref.referred_user?.email ||
                    'Referral',
                postedOn: ref.created_on,
                topic: 'Referral',
                amount: Number(ref.commission_amount || 0),
            }));

        return [...sessionRows, ...referralRows]
            .sort((a, b) => new Date(b.postedOn).getTime() - new Date(a.postedOn).getTime())
            .slice(0, 24);
    }, [completedSessions, referralHistory]);

    const requestWithdrawal = async () => {
        const amount = Number(withdrawAmount);

        if (!Number.isFinite(amount) || amount <= 0) {
            showToast('Please enter a valid withdrawal amount.', 'error');
            return;
        }

        if (amount > availableBalance) {
            showToast('Withdrawal amount exceeds available balance.', 'error');
            return;
        }

        try {
            setSubmitting(true);
            const token = await getToken();
            if (!token) {
                showToast('Authentication required. Please sign in again.', 'error');
                setSubmitting(false);
                return;
            }

            await axios.post(
                getApiUrl('/api/consultations/withdrawals'),
                {
                    withdrawal_type: 1,
                    withdrawal_amount: amount,
                    current_amount: availableBalance,
                    currency: 'USD',
                    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
                },
                { headers: { Authorization: `Bearer ${token}` } },
            );

            showToast('Withdrawal request submitted successfully.', 'success');
            setWithdrawAmount('');
            setModalOpen(false);
            await fetchData();
        } catch (error: any) {
            console.error('[ConsultantEarnings] failed to create withdrawal request', error);
            showToast(error?.response?.data?.message || 'Unable to submit withdrawal request.', 'error');
        } finally {
            setSubmitting(false);
        }
    };

    const copyReferralCode = async () => {
        if (!referralCode) {
            showToast('Referral code is not available yet.', 'error');
            return;
        }

        try {
            await navigator.clipboard.writeText(referralCode);
            showToast('Referral code copied.', 'success');
        } catch {
            showToast('Unable to copy referral code.', 'error');
        }
    };

    const copyReferralLink = async () => {
        if (!referralCode) {
            showToast('Referral link is not available yet.', 'error');
            return;
        }

        try {
            const link = `${window.location.origin}/register?ref=${referralCode}`;
            await navigator.clipboard.writeText(link);
            showToast('Referral link copied.', 'success');
        } catch {
            showToast('Unable to copy referral link.', 'error');
        }
    };

    const referralProgress = Math.min((Number(referralAnalytics.activeReferrals || 0) / 10) * 100, 100);

    if (loading) {
        return (
            <div className="min-h-screen bg-[#EEF4ED]">
                <DashboardNavbar />
                <main className="mx-auto w-full max-w-300 px-4 py-6 sm:px-6 lg:px-8">
                    <div className="h-40 rounded-xl border border-[#E6EADF] bg-white shadow-sm flex items-center justify-center text-slate-500">
                        Loading earnings...
                    </div>
                </main>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-[#EEF4ED]">
            <DashboardNavbar />
            <main className="mx-auto w-full max-w-300 px-4 py-6 sm:px-6 lg:px-8">
                <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3.5 mb-5">
                    <div className="bg-white rounded-xl p-4 border border-[#E8ECE4] shadow-sm min-h-29.5">
                        <div className="flex items-center justify-between h-full">
                            <div>
                                <p className="text-sm text-emerald-600 font-semibold">Available Balance</p>
                                <p className="text-[40px] leading-none font-bold text-slate-800 mt-1">${availableBalance.toFixed(0)}</p>
                                <p className="text-[11px] text-slate-500 mt-1">Ready to withdraw</p>
                            </div>
                            <div className="w-11 h-11 rounded-full bg-emerald-600 text-white inline-flex items-center justify-center shrink-0">
                                <Wallet className="w-5 h-5" />
                            </div>
                        </div>
                    </div>

                    <div className="bg-white rounded-xl p-4 border border-[#E8ECE4] shadow-sm min-h-29.5">
                        <div className="flex items-center justify-between h-full">
                            <div>
                                <p className="text-sm text-sky-600 font-semibold">Total Earned</p>
                                <p className="text-[40px] leading-none font-bold text-slate-800 mt-1">${totalEarned.toFixed(0)}</p>
                                <p className="text-[11px] text-slate-500 mt-1">For All Time</p>
                            </div>
                            <div className="w-11 h-11 rounded-full bg-emerald-600 text-white inline-flex items-center justify-center shrink-0">
                                <ArrowUpRight className="w-5 h-5" />
                            </div>
                        </div>
                    </div>

                    <div className="bg-white rounded-xl p-4 border border-[#E8ECE4] shadow-sm min-h-29.5">
                        <div className="flex items-center justify-between h-full">
                            <div>
                                <p className="text-sm text-orange-500 font-semibold">Referral Earnings</p>
                                <p className="text-[40px] leading-none font-bold text-slate-800 mt-1">${Number(referralAnalytics.totalEarnings || 0).toFixed(0)}</p>
                                <p className="text-[11px] text-slate-500 mt-1">{Number(referralAnalytics.activeReferrals || 0)} referrals</p>
                            </div>
                            <div className="w-11 h-11 rounded-full bg-emerald-600 text-white inline-flex items-center justify-center shrink-0">
                                <Gift className="w-5 h-5" />
                            </div>
                        </div>
                    </div>

                    <div className="bg-white rounded-xl p-4 border border-[#E8ECE4] shadow-sm min-h-29.5">
                        <div className="flex items-center justify-between h-full">
                            <div>
                                <p className="text-sm text-red-500 font-semibold">Pending Payout</p>
                                <p className="text-[40px] leading-none font-bold text-slate-800 mt-1">${pendingPayoutAmount.toFixed(0)}</p>
                                <p className="text-[11px] text-slate-500 mt-1">Processing</p>
                            </div>
                            <div className="w-11 h-11 rounded-full bg-emerald-600 text-white inline-flex items-center justify-center shrink-0">
                                <CircleDollarSign className="w-5 h-5" />
                            </div>
                        </div>
                    </div>
                </section>

                <section className="grid grid-cols-1 lg:grid-cols-12 gap-3.5">
                    <div className="lg:col-span-8 space-y-3.5">
                        <div className="h-26 rounded-xl border border-[#C7EAD8] px-6 py-2.5 flex items-center" style={{ background: 'linear-gradient(180deg, #FFFFFF 0%, #CCFFEF 100%)' }}>
                            <div className="w-full flex items-center justify-between gap-4">
                                <div>
                                    <h2 className="text-2xl leading-tight font-bold text-slate-800">Ready to withdraw?</h2>
                                    <p className="text-base text-slate-700 mt-1 leading-tight">You have ${availableBalance.toFixed(0)} available for withdrawal</p>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setModalOpen(true)}
                                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold shadow-sm shrink-0"
                                >
                                    <Wallet className="w-4 h-4" /> Withdraw Now
                                </button>
                            </div>
                        </div>

                        <div className="bg-white rounded-xl border border-[#E6EADF] shadow-sm overflow-hidden">
                            <div className="overflow-x-auto">
                                <table className="w-full text-sm">
                                    <thead className="bg-[#F8FAF7] text-[10px] uppercase tracking-wide text-slate-400">
                                        <tr>
                                            <th className="px-5 py-3 text-left">Job Details</th>
                                            <th className="px-5 py-3 text-left">Posted</th>
                                            <th className="px-5 py-3 text-left">Topic Consulted</th>
                                            <th className="px-5 py-3 text-right">Activity</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-[#EEF1EA]">
                                        {activityRows.slice(0, activityLimit).length === 0 ? (
                                            <tr>
                                                <td colSpan={4} className="px-5 py-10 text-center text-slate-400">
                                                    No activity to show yet.
                                                </td>
                                            </tr>
                                        ) : (
                                            activityRows.slice(0, activityLimit).map((row) => (
                                                <tr key={row.id}>
                                                    <td className="px-5 py-3">
                                                        <p className="font-semibold text-slate-800">{row.title}</p>
                                                        <p className="text-xs text-slate-500">{row.subtitle}</p>
                                                    </td>
                                                    <td className="px-5 py-3 text-slate-600">
                                                        {formatUtcToLocal(row.postedOn, { format: 'MMM D, YY', fallback: '-' })}
                                                    </td>
                                                    <td className="px-5 py-3">
                                                        <span className={`inline-flex px-3 py-1 rounded-full text-[11px] font-medium ${row.topic === 'Referral' ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-700'}`}>
                                                            {row.topic}
                                                        </span>
                                                    </td>
                                                    <td className="px-5 py-3 text-right font-semibold text-emerald-600">
                                                        ${Number(row.amount || 0).toFixed(2)}
                                                    </td>
                                                </tr>
                                            ))
                                        )}
                                    </tbody>
                                </table>
                            </div>

                            {activityRows.length > activityLimit && (
                                <div className="px-5 py-4 border-t border-[#EEF1EA] flex justify-center">
                                    <button
                                        type="button"
                                        onClick={() => setActivityLimit((prev) => prev + 6)}
                                        className="px-8 h-11 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold"
                                    >
                                        Load More
                                    </button>
                                </div>
                            )}
                        </div>
                    </div>

                    <div className="lg:col-span-4 space-y-4">
                        <aside className="rounded-xl border border-[#C7EAD8] p-4" style={{ background: 'linear-gradient(180deg, #FFFFFF 0%, #CCFFEF 100%)' }}>
                            <div className="flex items-start gap-3">
                                <div className="w-11 h-11 rounded-xl bg-white border border-emerald-200 inline-flex items-center justify-center shrink-0 overflow-hidden">
                                    <img
                                        src="https://res.cloudinary.com/dinjlr7se/image/upload/v1775816249/present_17284188_1_szx92t.png"
                                        alt="Referral gift"
                                        className="w-8 h-8 object-contain"
                                    />
                                </div>
                                <div>
                                    <h3 className="text-2xl font-bold text-slate-800">Your Referral Code</h3>
                                    <p className="text-xs text-slate-500 mt-1">Share & earn $75 per referral</p>
                                </div>
                            </div>

                            <div className="mt-3 rounded-lg bg-white border border-emerald-300 px-3 py-2 flex items-center justify-between">
                                <span className="font-semibold text-sm text-slate-700">{referralCode || 'Generating...'}</span>
                                <button type="button" onClick={copyReferralCode} className="text-slate-500 hover:text-slate-700">
                                    <Copy className="w-4 h-4" />
                                </button>
                            </div>

                            <button
                                type="button"
                                onClick={copyReferralLink}
                                className="mt-2 w-full rounded-lg bg-white border border-emerald-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-emerald-50 inline-flex items-center justify-center gap-2"
                            >
                                Copy Referral Link <Share2 className="w-4 h-4" />
                            </button>
                        </aside>

                        <aside className="space-y-4">
                            <div className="bg-white rounded-xl border border-[#E6EADF] shadow-sm p-4">
                                <div className="flex items-center justify-between mb-1">
                                    <h3 className="text-xl font-bold text-slate-800">Your Referrals</h3>
                                    <span className="text-3xl leading-none font-bold text-emerald-600">{referralProgress.toFixed(0)}%</span>
                                </div>
                                <p className="text-xs text-slate-500 mb-3">{Number(referralAnalytics.activeReferrals || 0)} of 10 referrals</p>
                                <div className="w-full h-2 rounded-full bg-slate-200 overflow-hidden mb-2">
                                    <div className="h-full bg-emerald-500" style={{ width: `${referralProgress}%` }} />
                                </div>
                                <p className="text-[11px] text-slate-500">Reach 10 referrals to unlock consultant bonus status.</p>

                                <div className="mt-3 space-y-3">
                                    {referralHistory.slice(0, 3).map((item) => {
                                        const fullName = `${item.referred_user?.first_name || ''} ${item.referred_user?.last_name || ''}`.trim() || item.referred_user?.email || 'Referral';
                                        return (
                                            <div key={item.id} className="flex items-start justify-between border-t border-[#EEF1EA] pt-3">
                                                <div>
                                                    <p className="font-medium text-slate-800">{fullName}</p>
                                                    <p className="text-xs text-slate-500">
                                                        {formatUtcToLocal(item.created_on, { format: 'MMM D, YYYY', fallback: '-' })}
                                                    </p>
                                                </div>
                                                <div className="text-right">
                                                    <span className={`inline-flex px-2 py-0.5 text-[10px] rounded-full ${item.status === 'active' || item.status === 'Subscribed' ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}>
                                                        {item.status === 'Subscribed' ? 'Active' : item.status}
                                                    </span>
                                                    <p className="text-sm font-semibold text-slate-700 mt-1">${Number(item.commission_amount || 0).toFixed(2)}</p>
                                                </div>
                                            </div>
                                        );
                                    })}
                                    {referralHistory.length === 0 && (
                                        <p className="text-sm text-slate-500">No referral activity yet.</p>
                                    )}
                                </div>
                            </div>
                        </aside>
                    </div>
                </section>
            </main>

            {modalOpen && (
                <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
                    <div className="bg-white rounded-3xl w-full max-w-2xl border border-slate-200 shadow-2xl overflow-hidden">
                        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
                            <div>
                                <h3 className="text-2xl font-bold text-slate-900">Withdraw Funds</h3>
                                <p className="text-sm text-slate-500">Transfer your earnings to your bank account.</p>
                            </div>
                            <button type="button" onClick={() => setModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        {hasPendingWithdrawal ? (
                            <div className="p-6">
                                <div className="rounded-2xl border border-emerald-100 bg-emerald-50 p-5 text-center">
                                    <h4 className="text-3xl font-bold text-slate-800 mb-2">Verification is underway</h4>
                                    <p className="text-slate-600 text-sm">
                                        Your withdrawal request is being reviewed by admin and will be processed soon.
                                    </p>
                                    <div className="mt-4 inline-flex items-center rounded-full px-3 py-1 text-xs font-medium bg-white border border-emerald-200 text-emerald-700">
                                        Estimated Time: 24 - 48 hrs
                                    </div>
                                </div>
                            </div>
                        ) : (
                            <div className="p-6 space-y-4">
                                <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                                    <p className="text-xs uppercase tracking-wide text-slate-500">Available to withdraw</p>
                                    <p className="text-3xl font-bold text-slate-900 mt-1">${availableBalance.toFixed(2)}</p>
                                </div>

                                <div>
                                    <label className="block text-sm font-semibold text-slate-700 mb-2">Withdrawal Amount</label>
                                    <input
                                        type="number"
                                        min="1"
                                        step="0.01"
                                        value={withdrawAmount}
                                        onChange={(e) => setWithdrawAmount(e.target.value)}
                                        placeholder="Enter amount"
                                        className="w-full h-12 rounded-xl border border-slate-300 px-4 text-slate-800 outline-none focus:ring-2 focus:ring-emerald-200 focus:border-emerald-400"
                                    />
                                </div>

                                <div className="flex items-center justify-between text-xs text-slate-500">
                                    <span>Requests are reviewed by admin.</span>
                                    <span>Currency: USD</span>
                                </div>

                                <button
                                    type="button"
                                    onClick={requestWithdrawal}
                                    disabled={submitting}
                                    className="w-full h-12 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-semibold disabled:opacity-50 inline-flex items-center justify-center gap-2"
                                >
                                    {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                                    Submit Withdrawal Request
                                </button>
                            </div>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}
