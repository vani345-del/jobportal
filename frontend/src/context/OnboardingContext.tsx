import React, { createContext, useContext, useState, useEffect } from 'react';
import { useAuth } from '@clerk/clerk-react';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';
import { API_BASE_URL } from '../config/api';

// Task 1.1: New interfaces for extended onboarding data
interface LocationData {
    formatted: string;
    city?: string;
    state?: string;
    country?: string;
}

interface VisaData {
    statuses: string[];
    startDate: string;
    expiryDate: string;
    requiresH1bSponsorship: boolean;
}

interface PreferencesData {
    roles: Array<{ id: number | null; name: string }>;
    companies: Array<{ id: number | null; name: string }>;
}

interface OnboardingData {
    jobIntent: string | null;
    location: LocationData | null;
    visa: VisaData | null;
    resume: File | null;
    preferences: PreferencesData;
}

interface OnboardingContextType {
    onboardingData: OnboardingData;
    updateOnboardingData: (field: string, value: any) => void;
    isOnboardingCompleted: boolean;
    completeOnboarding: () => Promise<boolean>;
    skipOnboarding: () => Promise<void>;
    loading: boolean;
}

const OnboardingContext = createContext<OnboardingContextType | undefined>(undefined);

/**
 * Custom hook to use onboarding context
 */
export const useOnboarding = () => {
    const context = useContext(OnboardingContext);
    if (!context) {
        throw new Error('useOnboarding must be used within OnboardingProvider');
    }
    return context;
};

/**
 * OnboardingProvider - Manages onboarding state and API interactions
 * Ensures onboarding is shown only once per user
 */
export const OnboardingProvider = ({ children }: { children: React.ReactNode }) => {
    const { getToken, isLoaded, isSignedIn } = useAuth();
    const navigate = useNavigate();
    const [onboardingData, setOnboardingData] = useState<OnboardingData>({
        jobIntent: null,
        location: null,
        visa: null,
        resume: null,
        preferences: {
            roles: [],
            companies: [],
        },
    });

    const [isOnboardingCompleted, setIsOnboardingCompleted] = useState(false);
    const [loading, setLoading] = useState(true);

    // Safety net: never leave loading=true for more than 5 seconds
    useEffect(() => {
        const timeout = setTimeout(() => {
            setLoading(prev => {
                if (prev) {
                    console.warn('[OnboardingContext] Loading timeout hit — forcing loading=false');
                    // Fall back to localStorage value
                    const localStatus = localStorage.getItem('onboardingCompleted');
                    setIsOnboardingCompleted(localStatus === 'true');
                }
                return false;
            });
        }, 5000);
        return () => clearTimeout(timeout);
    }, []);

    // Check if onboarding is completed on mount
    useEffect(() => {
        checkOnboardingStatus();
    }, [isLoaded, isSignedIn]);

    /**
     * Task 1.4: Sync onboarding status with backend.
     * Trusts backend over localStorage when they conflict.
     */
    const syncWithBackend = async () => {
        if (!isLoaded || !isSignedIn) return;
        try {
            const token = await getToken();
            if (!token) {
                console.warn('No auth token available during onboarding sync. Keeping current onboarding state.');
                return;
            }
            const response = await axios.post(
                `${API_BASE_URL}/api/auth/sync`,
                {},
                {
                    headers: { Authorization: `Bearer ${token}` },
                }
            );
            const payload = response.data?.data || response.data;
            const appStatus = payload?.user?.applicationStatus;
            // Profile request applicants (PENDING/APPROVED) don't need onboarding.
            const hasProfileRequest =
                appStatus === 'PENDING'
                || appStatus === 'APPROVED'
                || appStatus === 'REJECTED';
            const backendCompleted = hasProfileRequest || payload?.user?.onboardingCompleted === true;
            // Trust backend over localStorage — update both directions
            localStorage.setItem('onboardingCompleted', String(backendCompleted));
            setIsOnboardingCompleted(backendCompleted);
        } catch (error) {
            console.error('Failed to sync onboarding status with backend:', error);
            // Keep local fallback if backend sync fails (network/auth transient issue).
            const localCompleted = localStorage.getItem('onboardingCompleted') === 'true';
            setIsOnboardingCompleted(localCompleted);
        }
    };

    /**
     * Task 1.4: Check onboarding status from localStorage first, then sync with backend
     * only when necessary (no cached value exists).
     * UserSync already calls /api/auth/sync on login and writes to localStorage,
     * so we trust that value and avoid a duplicate network call.
     */
    const checkOnboardingStatus = async () => {
        try {
            const localStatus = localStorage.getItem('onboardingCompleted');

            if (localStatus !== null) {
                // localStorage already has a value written by UserSync — trust it immediately.
                setIsOnboardingCompleted(localStatus === 'true');
                setLoading(false);
                return;
            }

            // No cached value yet (e.g. first ever load before UserSync has run).
            // Fall back to a backend sync to get the authoritative value.
            if (isLoaded && isSignedIn) {
                await syncWithBackend();
            }

            setLoading(false);
        } catch (error) {
            console.error('Error checking onboarding status:', error);
            setLoading(false);
        }
    };

    /**
     * Complete onboarding - Save to both localStorage and backend
     */
    const completeOnboarding = async () => {
        try {
            // Store in localStorage immediately
            localStorage.setItem('onboardingCompleted', 'true');
            setIsOnboardingCompleted(true);

            // Sync with backend if signed in
            if (isLoaded && isSignedIn) {
                try {
                    const token = await getToken();
                    const referralCode = localStorage.getItem('careerpanda_ref');

                    await axios.patch(
                        `${API_BASE_URL}/api/auth/onboarding/complete`,
                        { referralCode },
                        {
                            headers: {
                                Authorization: `Bearer ${token}`,
                            },
                        }
                    );
                    console.log('Onboarding status synced with backend');
                } catch (backendError) {
                    console.error('Failed to sync onboarding with backend:', backendError);
                    // Continue anyway - localStorage is updated
                }
            }

            return true;
        } catch (error) {
            console.error('Error completing onboarding:', error);
            return false;
        }
    };

    /**
     * Task 1.2: Permanently skip onboarding.
     * Calls PATCH /api/auth/onboarding/complete, sets localStorage, and navigates to /dashboard.
     * Logs (but does not throw) on backend failure.
     */
    const skipOnboarding = async () => {
        try {
            const token = await getToken();
            const referralCode = localStorage.getItem('careerpanda_ref');
            await axios.patch(
                `${API_BASE_URL}/api/auth/onboarding/complete`,
                { referralCode },
                {
                    headers: { Authorization: `Bearer ${token}` },
                }
            );
        } catch (err) {
            console.error('Failed to mark onboarding complete on backend:', err);
        }
        localStorage.setItem('onboardingCompleted', 'true');
        setIsOnboardingCompleted(true);
        navigate('/dashboard');
    };

    /**
     * Update onboarding data
     */
    const updateOnboardingData = (field: string, value: any) => {
        setOnboardingData((prev) => ({
            ...prev,
            [field]: value,
        }));
    };

    const value = {
        onboardingData,
        updateOnboardingData,
        isOnboardingCompleted,
        completeOnboarding,
        skipOnboarding,
        loading,
    };

    return (
        <OnboardingContext.Provider value={value}>
            {children}
        </OnboardingContext.Provider>
    );
};
