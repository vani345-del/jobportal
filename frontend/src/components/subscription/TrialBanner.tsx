import { useEffect, useState } from 'react';
import { useAuth } from '@clerk/clerk-react';

interface TrialStatus {
    isTrialActive: boolean;
    daysRemaining: number;
    trialEndDate: string | null;
    expiringSoon: boolean;
}

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';

export default function TrialBanner() {
    const { getToken, isSignedIn } = useAuth();
    const [trialStatus, setTrialStatus] = useState<TrialStatus | null>(null);
    const [timeRemaining, setTimeRemaining] = useState<string>('');

    useEffect(() => {
        const fetchTrialStatus = async () => {
            if (!isSignedIn) return;

            try {
                const token = await getToken();
                const res = await fetch(`${API_URL}/api/subscriptions/usage`, {
                    headers: { Authorization: `Bearer ${token}` },
                });

                if (res.ok) {
                    const data = await res.json();
                    if (data.isTrialActive) {
                        setTrialStatus({
                            isTrialActive: data.isTrialActive,
                            daysRemaining: data.daysRemaining,
                            trialEndDate: data.trialEndDate,
                            expiringSoon: data.expiringSoon,
                        });
                    }
                }
            } catch (error) {
                console.error('Failed to fetch trial status:', error);
            }
        };

        fetchTrialStatus();
    }, [isSignedIn, getToken]);

    // TASK 21.4: Show countdown timer for last 24 hours of trial
    useEffect(() => {
        if (!trialStatus?.trialEndDate || trialStatus.daysRemaining > 1) return;

        const updateCountdown = () => {
            const now = new Date();
            const endDate = new Date(trialStatus.trialEndDate!);
            const diff = endDate.getTime() - now.getTime();

            if (diff <= 0) {
                setTimeRemaining('Trial expired');
                return;
            }

            const hours = Math.floor(diff / (1000 * 60 * 60));
            const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
            const seconds = Math.floor((diff % (1000 * 60)) / 1000);

            setTimeRemaining(`${hours}h ${minutes}m ${seconds}s`);
        };

        updateCountdown();
        const interval = setInterval(updateCountdown, 1000);

        return () => clearInterval(interval);
    }, [trialStatus]);

    if (!trialStatus?.isTrialActive) return null;

    const handleUpgrade = async () => {
        window.location.href = '/pricing';
    };

    // TASK 21.4: Last 24 hours - show countdown timer
    if (trialStatus.daysRemaining <= 1) {
        return (
            <div className="bg-gradient-to-r from-red-500 to-orange-500 text-white rounded-lg shadow-lg p-4 mb-6">
                <div className="flex items-center justify-between">
                    <div className="flex-1">
                        <div className="flex items-center gap-2 mb-2">
                            <span className="text-2xl">⏰</span>
                            <h3 className="text-lg font-bold">Trial Ending Soon!</h3>
                        </div>
                        <p className="text-sm mb-1">
                            Your trial expires in: <span className="font-mono font-bold text-lg">{timeRemaining}</span>
                        </p>
                        {/* TASK 21.2: Display trial end date and auto-charge warning */}
                        <p className="text-xs opacity-90">
                            Trial ends: {new Date(trialStatus.trialEndDate!).toLocaleString()}
                        </p>
                        {/* TASK 21.5: Display payment method reminder */}
                        <p className="text-xs opacity-90 mt-1">
                            💳 Make sure your payment method is up to date to continue using premium features
                        </p>
                    </div>
                    {/* TASK 21.3: Add "Upgrade Now" button */}
                    <button
                        onClick={handleUpgrade}
                        className="ml-4 px-6 py-3 bg-white text-red-600 rounded-lg font-bold hover:bg-gray-100 transition-colors shadow-lg whitespace-nowrap"
                    >
                        Upgrade Now
                    </button>
                </div>
            </div>
        );
    }

    // TASK 21.1: Create TrialBanner component showing days remaining
    return (
        <div className={`rounded-lg shadow-md p-4 mb-6 ${
            trialStatus.expiringSoon 
                ? 'bg-gradient-to-r from-yellow-400 to-orange-400 text-gray-900' 
                : 'bg-gradient-to-r from-blue-500 to-purple-500 text-white'
        }`}>
            <div className="flex items-center justify-between">
                <div className="flex-1">
                    <div className="flex items-center gap-2 mb-1">
                        <span className="text-2xl">{trialStatus.expiringSoon ? '⚠️' : '🎉'}</span>
                        <h3 className="text-lg font-bold">
                            {trialStatus.expiringSoon ? 'Trial Expiring Soon' : 'Free Trial Active'}
                        </h3>
                    </div>
                    {/* TASK 21.1: Display days remaining */}
                    <p className="text-sm mb-1">
                        <span className="font-bold text-xl">{trialStatus.daysRemaining}</span> day{trialStatus.daysRemaining !== 1 ? 's' : ''} remaining
                    </p>
                    {/* TASK 21.2: Display trial end date and auto-charge warning */}
                    <p className="text-xs opacity-90">
                        Trial ends on {new Date(trialStatus.trialEndDate!).toLocaleDateString()}
                    </p>
                    {trialStatus.expiringSoon && (
                        <p className="text-xs font-semibold mt-1">
                            You will be charged automatically when your trial ends
                        </p>
                    )}
                </div>
                {/* TASK 21.3: Add "Upgrade Now" button to convert trial early */}
                <button
                    onClick={handleUpgrade}
                    className={`ml-4 px-6 py-2 rounded-lg font-semibold transition-colors shadow-md whitespace-nowrap ${
                        trialStatus.expiringSoon
                            ? 'bg-gray-900 text-white hover:bg-gray-800'
                            : 'bg-white text-blue-600 hover:bg-gray-100'
                    }`}
                >
                    Upgrade Now
                </button>
            </div>
        </div>
    );
}
