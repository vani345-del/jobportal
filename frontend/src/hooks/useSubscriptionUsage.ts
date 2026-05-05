import { useState, useEffect } from 'react';
import { useAuth } from '@clerk/clerk-react';

interface UsageStats {
    resumes: { current: number; max: number };
    coverLetters: { current: number; max: number };
    atsRuns: { current: number; max: number };
    jobMatches: { current: number; max: number };
    jobApplies: { current: number; max: number };
    planName: string;
    planDurationDays: number;
    startDate: string;
    endDate: string;
}

interface SubscriptionLimitCheck {
    allowed: boolean;
    message?: string;
    current?: number;
    max?: number;
    planName?: string;
}

export const useSubscriptionUsage = () => {
    const { getToken } = useAuth();
    const [usage, setUsage] = useState<UsageStats | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const fetchUsage = async () => {
        try {
            setLoading(true);
            const token = await getToken();
            if (!token) return;

            const baseUrl = (import.meta.env.VITE_API_URL || 'http://localhost:3000').replace(/\/$/, '');
            const response = await fetch(`${baseUrl}/api/subscriptions/usage`, {
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json',
                },
            });

            if (!response.ok) {
                throw new Error('Failed to fetch usage stats');
            }

            const data = await response.json();
            console.log('[useSubscriptionUsage] Fetched usage stats:', data);
            setUsage(data);
            setError(null);
        } catch (err) {
            console.error('Error fetching usage stats:', err);
            setError(err instanceof Error ? err.message : 'Failed to fetch usage stats');
        } finally {
            setLoading(false);
        }
    };

    const checkLimit = async (action: 'ats' | 'resume' | 'cover_letter' | 'match' | 'apply'): Promise<SubscriptionLimitCheck> => {
        try {
            const token = await getToken();
            if (!token) {
                return { allowed: false, message: 'Authentication required' };
            }

            const baseUrl = (import.meta.env.VITE_API_URL || 'http://localhost:3000').replace(/\/$/, '');
            const response = await fetch(`${baseUrl}/api/subscriptions/check-restriction?action=${action}`, {
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json',
                },
            });

            if (!response.ok) {
                throw new Error('Failed to check subscription limit');
            }

            return await response.json();
        } catch (err) {
            console.error('Error checking subscription limit:', err);
            return {
                allowed: false,
                message: err instanceof Error ? err.message : 'Failed to check subscription limit'
            };
        }
    };

    useEffect(() => {
        fetchUsage();
    }, [getToken]);

    return {
        usage,
        usageStats: usage,
        loading,
        error,
        refetch: fetchUsage,
        checkLimit,
    };
};