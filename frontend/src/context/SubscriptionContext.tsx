import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { useAuth } from '@clerk/clerk-react';
import { useSelector } from 'react-redux';
import type { RootState } from '../store';

interface TrialStatus {
  isTrialActive: boolean;
  daysRemaining: number;
  trialEndDate: string | null;
  message: string;
}

interface SubscriptionContextType {
  trialStatus: TrialStatus | null;
  usageStats: any | null;
  loading: boolean;
  error: string | null;
  refreshTrialStatus: () => Promise<void>;
  refreshUsageStats: () => Promise<void>;
  canPerformAction: (action: string) => boolean;
  getRemainingUsage: (feature: string) => { current: number; max: number };
}

const SubscriptionContext = createContext<SubscriptionContextType | undefined>(undefined);

export const SubscriptionProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { isSignedIn, getToken, isLoaded } = useAuth();
  const profileId = useSelector((state: RootState) => state.user.profile?.id);
  const [trialStatus, setTrialStatus] = useState<TrialStatus | null>(null);
  const [usageStats, setUsageStats] = useState<any | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';

  const refreshTrialStatus = useCallback(async () => {
    if (!isSignedIn || !isLoaded || !profileId) return;

    try {
      setLoading(true);
      const token = await getToken();
      const res = await fetch(`${API_URL}/api/subscriptions/trial-status`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (res.ok) {
        const text = await res.text();
        const data = text ? JSON.parse(text) : null;
        setTrialStatus(data);
      } else {
        console.warn('Failed to fetch trial status');
      }
    } catch (err) {
      console.error('Trial status fetch error:', err);
      setError('Failed to fetch trial status');
    } finally {
      setLoading(false);
    }
  }, [isSignedIn, isLoaded, getToken, API_URL]);

  const refreshUsageStats = useCallback(async () => {
    if (!isSignedIn || !isLoaded || !profileId) return;

    try {
      const token = await getToken();
      const res = await fetch(`${API_URL}/api/subscriptions/usage`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (res.ok) {
        const text = await res.text();
        const data = text ? JSON.parse(text) : null;
        setUsageStats(data);
      } else {
        console.warn('Failed to fetch usage stats');
      }
    } catch (err) {
      console.error('Usage stats fetch error:', err);
    }
  }, [isSignedIn, isLoaded, getToken, API_URL]);

  useEffect(() => {
    if (isSignedIn && isLoaded && profileId) {
      refreshTrialStatus();
      refreshUsageStats();
    }
  }, [isSignedIn, isLoaded, profileId, refreshTrialStatus, refreshUsageStats]);

  const canPerformAction = (action: string): boolean => {
    if (!usageStats) return false;

    const feature = action.toLowerCase();
    const stats = usageStats[feature];

    if (!stats) return true;

    return stats.current < stats.max;
  };

  const getRemainingUsage = (feature: string) => {
    if (!usageStats || !usageStats[feature]) {
      return { current: 0, max: 0 };
    }
    return usageStats[feature];
  };

  const value: SubscriptionContextType = {
    trialStatus,
    usageStats,
    loading,
    error,
    refreshTrialStatus,
    refreshUsageStats,
    canPerformAction,
    getRemainingUsage,
  };

  return (
    <SubscriptionContext.Provider value={value}>
      {children}
    </SubscriptionContext.Provider>
  );
};

export const useSubscription = () => {
  const context = useContext(SubscriptionContext);
  if (!context) {
    throw new Error('useSubscription must be used within SubscriptionProvider');
  }
  return context;
};
