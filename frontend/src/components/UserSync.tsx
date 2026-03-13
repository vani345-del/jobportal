import { useEffect, useState, useRef } from 'react';
import { useUser, useAuth } from '@clerk/clerk-react';
import { useSSO } from '../context/SSOContext';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { API_BASE_URL } from '../config/api';

interface SyncResponse {
    user: {
        id: number;
        role: string;
        subscription: string;
        onboardingCompleted: boolean;
    };
    isNewUser: boolean;
    token: string;
}

export default function UserSync() {
    const { user, isLoaded: userLoaded } = useUser();
    const { getToken, isLoaded: authLoaded } = useAuth();
    const navigate = useNavigate();
    const { isProcessingSSO } = useSSO();
    const [synced, setSynced] = useState(false);

    // Guard against multiple sync attempts
    const hasSyncedRef = useRef(false);

    useEffect(() => {
        const syncUser = async () => {
            // Prevent multiple sync attempts
            if (hasSyncedRef.current) {
                return;
            }

            if (userLoaded && authLoaded && user && !synced && !isProcessingSSO) {
                try {
                    hasSyncedRef.current = true;

                    const token = await getToken();

                    const response = await axios.post<SyncResponse>(
                        `${API_BASE_URL}/api/auth/sync`,
                        {},
                        {
                            headers: {
                                Authorization: `Bearer ${token}`,
                            },
                            withCredentials: true, // Enable sending cookies
                        }
                    );

                    const { isNewUser, user: userData } = response.data;
                    setSynced(true);

                    // Store onboarding status and role in localStorage for quick checks
                    localStorage.setItem('onboardingCompleted', String(userData.onboardingCompleted));
                    localStorage.setItem('userRole', userData.role);

                    // Check if we should redirect to onboarding
                    // Use window.location.pathname to avoid dependency on location hook
                    const isOnboardingRoute = window.location.pathname.startsWith('/onboarding');

                    // Redirect to onboarding if:
                    // 1. User is new OR onboarding not completed
                    // 2. Not already on an onboarding route
                    if ((isNewUser || !userData.onboardingCompleted) && !isOnboardingRoute) {
                        console.log('Redirecting to onboarding - isNewUser:', isNewUser, 'onboardingCompleted:', userData.onboardingCompleted);
                        navigate('/onboarding/step-1', { replace: true });
                    }
                } catch (error) {
                    console.error('Failed to sync user:', error);
                    hasSyncedRef.current = false; // Reset on error to allow retry
                }
            }
        };

        if (userLoaded && authLoaded && user && !synced && !isProcessingSSO) {
            syncUser();
        }
    }, [user, userLoaded, authLoaded, synced, isProcessingSSO]);

    return null;
}

