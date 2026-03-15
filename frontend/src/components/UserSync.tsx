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

                    console.log('[UserSync] Sync response:', response.data);

                    // Defensive extraction
                    const payload = (response.data as any)?.data || response.data;
                    const { isNewUser, user: userData } = payload;

                    console.log('[UserSync] Extracted data:', { isNewUser, userData });
                    
                    if (!userData && !isNewUser) {
                        console.error('[UserSync] User data missing from sync response');
                        throw new Error('User data missing from sync response');
                    }

                    setSynced(true);

                    // Update local storage
                    if (userData) {
                        localStorage.setItem('onboardingCompleted', String(userData.onboardingCompleted));
                        if (userData.role) localStorage.setItem('userRole', userData.role); // Conditional set for role
                    } else if (isNewUser) { // Handle case where isNewUser is true but userData might be null/undefined
                        localStorage.setItem('onboardingCompleted', 'false');
                    }


                    // Check if we should redirect to onboarding
                    const isOnboardingRoute = location.pathname.startsWith('/onboarding');

                    if ((isNewUser || (userData && !userData.onboardingCompleted)) && !isOnboardingRoute) {
                        console.log('[UserSync] Redirecting to onboarding step 1');
                        navigate('/onboarding/step-1', { replace: true });
                    }
                } catch (error) {
                    console.error('[UserSync] Sync error:', error);
                    // If sync fails, we don't necessarily redirect, 
                    // but we stop trying for this session
                    setSynced(true); // Stop further sync attempts for this session
                }
            }
        };

        if (userLoaded && authLoaded && user && !synced && !isProcessingSSO) {
            syncUser();
        }
    }, [user, userLoaded, authLoaded, synced, isProcessingSSO]);

    return null;
}

