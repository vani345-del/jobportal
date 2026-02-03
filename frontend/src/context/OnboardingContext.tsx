import React, { createContext, useContext, useState, useEffect } from 'react';
import { useAuth } from '@clerk/clerk-react';
import axios from 'axios';

interface OnboardingPreferences {
    roles: string;
    companies: string;
}

interface OnboardingData {
    jobIntent: string | null;
    resume: File | null;
    preferences: OnboardingPreferences;
}

interface OnboardingContextType {
    onboardingData: OnboardingData;
    updateOnboardingData: (field: string, value: any) => void;
    isOnboardingCompleted: boolean;
    completeOnboarding: () => Promise<boolean>;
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
    const [onboardingData, setOnboardingData] = useState({
        jobIntent: null,
        resume: null,
        preferences: {
            roles: '',
            companies: '',
        },
    });

    const [isOnboardingCompleted, setIsOnboardingCompleted] = useState(false);
    const [loading, setLoading] = useState(true);

    // Check if onboarding is completed on mount
    useEffect(() => {
        checkOnboardingStatus();
    }, [isLoaded, isSignedIn]);

    /**
     * Check onboarding status from localStorage first, then sync with backend
     */
    const checkOnboardingStatus = async () => {
        try {
            // First check localStorage for quick response
            const localStatus = localStorage.getItem('onboardingCompleted');

            if (localStatus === 'true') {
                setIsOnboardingCompleted(true);
                setLoading(false);
                return;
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
                    const token = await getToken({ template: 'careerpanda' });
                    const baseUrl = (import.meta.env.VITE_API_URL || 'http://localhost:3000').replace(/\/$/, '');
                    
                    await axios.patch(
                        `${baseUrl}/api/auth/onboarding/complete`,
                        {},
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
        loading,
    };

    return (
        <OnboardingContext.Provider value={value}>
            {children}
        </OnboardingContext.Provider>
    );
};
