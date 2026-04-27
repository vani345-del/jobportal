import { useEffect, useState } from 'react';
import { useAuth } from '@clerk/clerk-react';

interface Subscription {
    id: number;
    planName: string;
    isAddon: boolean;
    isTrial: boolean;
    startDate: string;
    endDate: string;
    price: string;
    expiringSoon: boolean;
}

interface UsageStats {
    planName: string;
    subscriptions: Subscription[];
    totalMonthlyCost: number;
    isTrialActive: boolean;
    daysRemaining: number;
    trialEndDate: string | null;
    expiringSoon: boolean;
    resumes: { current: number; max: number; remaining: number };
    coverLetters: { current: number; max: number; remaining: number };
    atsRuns: { current: number; max: number; remaining: number };
    jobMatches: { current: number; max: number; remaining: number };
    jobApplies: { current: number; max: number; remaining: number };
    jobTailor: { current: number; max: number; remaining: number };
    resumesBuild: { current: number; max: number; remaining: number };
}

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';

export default function SubscriptionOverview() {
    const { getToken, isSignedIn } = useAuth();
    const [usageStats, setUsageStats] = useState<UsageStats | null>(null);
    const [loading, setLoading] = useState(true);
    const [trialEligibility, setTrialEligibility] = useState<{
        eligible: boolean;
        reason: string;
        currentPlan: string | null;
        hadTrialBefore: boolean;
    } | null>(null);
    const [availableTrialPlans, setAvailableTrialPlans] = useState<any[]>([]);

    const fetchUsageStats = async () => {
        if (!isSignedIn) return;
        
        try {
            setLoading(true);
            const token = await getToken();
            const res = await fetch(`${API_URL}/api/subscriptions/usage`, {
                headers: { Authorization: `Bearer ${token}` },
                // Add cache-busting to ensure fresh data
                cache: 'no-cache',
            });

            if (res.ok) {
                const data = await res.json();
                setUsageStats(data);
            }

            // Fetch trial eligibility
            const eligibilityRes = await fetch(`${API_URL}/api/subscriptions/trial-eligibility`, {
                headers: { Authorization: `Bearer ${token}` },
            });
            if (eligibilityRes.ok) {
                const eligibilityData = await eligibilityRes.json();
                setTrialEligibility(eligibilityData);
            }

            // Fetch available trial plans
            const trialPlansRes = await fetch(`${API_URL}/api/subscriptions/plans?is_trial=true`);
            if (trialPlansRes.ok) {
                const trialPlansData = await trialPlansRes.json();
                setAvailableTrialPlans(trialPlansData);
            }
        } catch (error) {
            console.error('Failed to fetch usage stats:', error);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchUsageStats();
    }, [isSignedIn, getToken]);

    // Refetch when user returns to the page (e.g., after payment)
    useEffect(() => {
        const handleVisibilityChange = () => {
            if (document.visibilityState === 'visible') {
                fetchUsageStats();
            }
        };

        document.addEventListener('visibilitychange', handleVisibilityChange);
        return () => document.removeEventListener('visibilitychange', handleVisibilityChange);
    }, [isSignedIn, getToken]);

    if (loading) {
        return (
            <div className="bg-white rounded-xl shadow-sm p-6 flex justify-center items-center">
                <div className="h-8 w-8 animate-spin rounded-full border-4 border-[#2563EB] border-t-transparent"></div>
            </div>
        );
    }

    if (!usageStats) return null;

    const mainPlan = usageStats.subscriptions.find(sub => !sub.isAddon);
    const hasTrialPlan = availableTrialPlans.length > 0 && trialEligibility?.eligible;

    return (
        <div className="bg-white rounded-xl shadow-sm p-6 space-y-6">
            {/* Show available trial plans if user is eligible */}
            {hasTrialPlan && !usageStats.isTrialActive && (
                <div className="bg-gradient-to-r from-green-50 to-emerald-50 border-2 border-green-300 rounded-lg p-5">
                    <div className="flex items-start justify-between">
                        <div className="flex-1">
                            <h3 className="text-lg font-bold text-gray-900 flex items-center gap-2">
                                🎁 Free Trial Available!
                            </h3>
                            <p className="text-sm text-gray-700 mt-2">
                                Try premium features FREE for {availableTrialPlans[0]?.trial_duration_days} days - no payment required!
                            </p>
                            <ul className="mt-3 space-y-1">
                                {availableTrialPlans.map((plan) => (
                                    <li key={plan.id} className="text-xs text-gray-600 flex items-center gap-2">
                                        <span className="text-green-600">✓</span>
                                        <span className="font-semibold">{plan.name}</span> - {plan.trial_duration_days} days free, then ${plan.price}/month
                                    </li>
                                ))}
                            </ul>
                        </div>
                        <button
                            onClick={async () => {
                                try {
                                    const token = await getToken();
                                    if (!token) {
                                        window.location.href = '/register';
                                        return;
                                    }
                                    
                                    const trialPlan = availableTrialPlans[0];
                                    const res = await fetch(`${API_URL}/api/subscriptions/create-order`, {
                                        method: 'POST',
                                        headers: {
                                            'Content-Type': 'application/json',
                                            'Authorization': `Bearer ${token}`,
                                        },
                                        body: JSON.stringify({ planId: trialPlan.id }),
                                    });
                                    
                                    if (!res.ok) {
                                        const errorData = await res.json().catch(() => ({}));
                                        alert(errorData.message || `Server error: ${res.status}`);
                                        return;
                                    }
                                    
                                    const result = await res.json();
                                    
                                    if (result.subscription) {
                                        const trialDays = result.subscription.daysRemaining || trialPlan.trial_duration_days || 7;
                                        const trialEndDate = result.subscription.trialEndDate ? new Date(result.subscription.trialEndDate).toLocaleDateString() : '';
                                        
                                        const confirmed = window.confirm(
                                            `🎉 Trial Started Successfully!\n\n` +
                                            `✓ You now have ${trialDays} days of FREE premium access\n` +
                                            `✓ No payment required during trial\n` +
                                            `✓ Trial ends on ${trialEndDate}\n` +
                                            `✓ After trial ends, you can upgrade to continue\n\n` +
                                            `Click OK to refresh and see your new trial subscription!`
                                        );
                                        
                                        if (confirmed) {
                                            window.location.reload();
                                        }
                                    } else {
                                        alert('Trial started! Refreshing page...');
                                        window.location.reload();
                                    }
                                } catch (error: any) {
                                    alert(error.message || 'Failed to start trial');
                                }
                            }}
                            className="px-5 py-2.5 bg-green-600 text-white rounded-lg text-sm font-bold hover:bg-green-700 transition-colors whitespace-nowrap shadow-lg"
                        >
                            Start Free Trial →
                        </button>
                    </div>
                </div>
            )}
            {/* TASK 20.3: Display trial status banner if on trial */}
            {usageStats.isTrialActive && (
                <div className="bg-gradient-to-r from-green-50 to-blue-50 border border-green-200 rounded-lg p-4">
                    <div className="flex items-start justify-between">
                        <div>
                            <h3 className="text-lg font-bold text-gray-900 flex items-center gap-2">
                                🎉 Free Trial Active
                            </h3>
                            <p className="text-sm text-gray-700 mt-1">
                                {usageStats.daysRemaining} days remaining
                            </p>
                            <p className="text-xs text-gray-600 mt-1">
                                Trial ends on {new Date(usageStats.trialEndDate!).toLocaleDateString()}
                            </p>
                            {usageStats.expiringSoon && (
                                <p className="text-xs text-orange-600 font-semibold mt-2">
                                    ⚠️ Your trial is expiring soon! Upgrade to keep your premium features.
                                </p>
                            )}
                        </div>
                        <button
                            onClick={() => window.location.href = '/pricing'}
                            className="px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-semibold hover:bg-blue-700 transition-colors whitespace-nowrap"
                        >
                            Upgrade Now
                        </button>
                    </div>
                </div>
            )}

            {/* TASK 20.1: Display main plan prominently at top */}
            {mainPlan && (
                <div className="border-b pb-4">
                    <div className="flex items-start justify-between">
                        <div className="flex-1">
                            <h3 className="text-xl font-bold text-gray-900">{mainPlan.planName}</h3>
                            <p className="text-sm text-gray-600 mt-1">
                                Active until {new Date(mainPlan.endDate).toLocaleDateString()}
                            </p>
                            {mainPlan.expiringSoon && (
                                <p className="text-xs text-orange-600 font-semibold mt-1">
                                    ⚠️ Expiring within 7 days
                                </p>
                            )}
                        </div>
                        <div className="text-right flex flex-col items-end gap-3">
                            <div>
                                <p className="text-2xl font-bold text-gray-900">${mainPlan.price}</p>
                                <p className="text-xs text-gray-600">per month</p>
                            </div>
                            <button
                                onClick={() => window.location.href = '/pricing'}
                                className="px-6 py-2.5 bg-[#009A6C] text-white rounded-lg text-sm font-semibold hover:bg-[#00825c] transition-colors whitespace-nowrap"
                            >
                                Upgrade Plan →
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* TASK 20.5: Display total monthly cost */}
            <div className="bg-gray-50 rounded-lg p-4">
                <div className="flex items-center justify-between">
                    <p className="text-sm font-semibold text-gray-700">Total Monthly Cost</p>
                    <p className="text-2xl font-bold text-gray-900">${usageStats.totalMonthlyCost.toFixed(2)}</p>
                </div>
            </div>

            {/* TASK 20.6: Show aggregated usage stats */}
            <div>
                <div className="mb-4">
                    <h4 className="text-lg font-semibold text-gray-900">Usage Summary</h4>
                    <p className="text-sm text-gray-600">Overview of your plan's feature usage</p>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <UsageBar label="Resumes" current={usageStats.resumes.current} max={usageStats.resumes.max} />
                    <UsageBar label="Cover Letters" current={usageStats.coverLetters.current} max={usageStats.coverLetters.max} />
                    <UsageBar label="ATS Checks" current={usageStats.atsRuns.current} max={usageStats.atsRuns.max} />
                    <UsageBar label="Job Applications" current={usageStats.jobApplies.current} max={usageStats.jobApplies.max} />
                    <UsageBar label="Job Matches" current={usageStats.jobMatches.current} max={usageStats.jobMatches.max} />
                    <UsageBar label="Job Tailors" current={usageStats.jobTailor.current} max={usageStats.jobTailor.max} />
                </div>
            </div>

            {/* TASK 20.4: Show expiring soon warnings */}
            {usageStats.subscriptions.some(sub => sub.expiringSoon) && (
                <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
                    <p className="text-sm font-semibold text-yellow-800">
                        ⚠️ You have subscriptions expiring within 7 days
                    </p>
                    <button
                        onClick={() => window.location.href = '/pricing'}
                        className="mt-2 text-sm text-yellow-700 hover:text-yellow-800 font-semibold underline"
                    >
                        Renew Now
                    </button>
                </div>
            )}
        </div>
    );
}

function UsageBar({ label, current, max }: { label: string; current: number; max: number }) {
    // Ensure current is never negative (can happen in config mode with merged limits)
    const safeCurrent = Math.max(0, current);
    const safeMax = Math.max(1, max); // Prevent division by zero
    
    const percentage = (safeCurrent / safeMax) * 100;
    const isLimitReached = safeCurrent >= safeMax;

    return (
        <div>
            <div className="flex justify-between text-sm mb-1">
                <span className="text-gray-700 font-medium">{label}</span>
                <span className={isLimitReached ? 'text-red-600 font-semibold' : 'text-gray-600'}>
                    {safeCurrent}/{safeMax}
                </span>
            </div>
            <div className="w-full bg-gray-200 rounded-full h-2.5">
                <div
                    className={`h-2.5 rounded-full transition-all ${
                        percentage >= 80 ? 'bg-red-500' : percentage >= 50 ? 'bg-yellow-500' : 'bg-green-500'
                    }`}
                    style={{ width: `${Math.min(percentage, 100)}%` }}
                />
            </div>
        </div>
    );
}
