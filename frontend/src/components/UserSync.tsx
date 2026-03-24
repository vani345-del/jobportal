import { useEffect, useState, useRef } from 'react';
import { useUser, useAuth } from '@clerk/clerk-react';
import { useSSO } from '../context/SSOContext';
import { useNavigate, useLocation } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import axios from 'axios';
import { API_BASE_URL } from '../config/api';
import { setProfile } from '../store/slices/profile/userSlice';
import type { AppDispatch } from '../store';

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
    const location = useLocation();
    const dispatch = useDispatch<AppDispatch>();
    const { isProcessingSSO } = useSSO();
    const [synced, setSynced] = useState(false);
    const [syncing, setSyncing] = useState(false);
    const [checkingOnboarding, setCheckingOnboarding] = useState(false);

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
                    setSyncing(true);
                    setCheckingOnboarding(true);

                    const token = await getToken();

                    // Read referral code from localStorage (set by ReferralTracker)
                    let referralCode: string | null = null;
                    try {
                        referralCode = localStorage.getItem('careerpanda_ref');
                    } catch { /* ignore */ }

                    const response = await axios.post<SyncResponse>(
                        `${API_BASE_URL}/api/auth/sync`,
                        { referralCode }, // Pass referral code in body as fallback to cookie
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

                    // Populate Redux profile so SP-backed endpoints get a valid user id
                    if (userData?.id) {
                        dispatch(setProfile({
                            id: userData.id,
                            role: userData.role,
                            subscription: userData.subscription,
                            onboardingCompleted: userData.onboardingCompleted,
                        }));
                    }

                    // Update local storage
                    if (userData) {
                        localStorage.setItem('onboardingCompleted', String(userData.onboardingCompleted));
                        if (userData.role) localStorage.setItem('userRole', userData.role); // Conditional set for role
                    } else if (isNewUser) { // Handle case where isNewUser is true but userData might be null/undefined
                        localStorage.setItem('onboardingCompleted', 'false');
                    }

                    // Check if we should redirect to onboarding
                    const isOnboardingRoute = location.pathname.startsWith('/onboarding');
                    const needsOnboarding = userData
                        ? userData.onboardingCompleted !== true
                        : Boolean(isNewUser);

                    console.log('[UserSync] Onboarding check:', { needsOnboarding, isOnboardingRoute, currentPath: location.pathname });

                    // Small delay to ensure OnboardingContext has updated
                    await new Promise(resolve => setTimeout(resolve, 100));

                    if (needsOnboarding && !isOnboardingRoute) {
                        console.log('[UserSync] Redirecting to onboarding step 1');
                        navigate('/onboarding/step-1', { replace: true });
                    }

                    setSynced(true);
                    setSyncing(false);
                    setCheckingOnboarding(false);
                } catch (error) {
                    console.error('[UserSync] Sync error:', error);
                    // If sync fails, we don't necessarily redirect, 
                    // but we stop trying for this session
                    setSynced(true); // Stop further sync attempts for this session
                    setSyncing(false);
                    setCheckingOnboarding(false);
                }
            }
        };

        if (userLoaded && authLoaded && user && !synced && !isProcessingSSO) {
            syncUser();
        }
    }, [user, userLoaded, authLoaded, synced, isProcessingSSO, location.pathname, navigate, dispatch, getToken]);

    // Show loading overlay while syncing OR checking onboarding to prevent flash of dashboard
    if ((syncing || checkingOnboarding) && !synced) {
        return (
            <div className="fixed inset-0 z-[9999] flex flex-col items-center justify-center bg-gradient-to-br from-[#F3F1E4] to-[#DDFFF4]">
                <div className="w-16 h-16 border-4 border-[#008459] border-t-transparent rounded-full animate-spin mb-4"></div>
                <p className="text-gray-700 font-medium text-lg">Setting up your account...</p>
            </div>
        );
    }

    return null;
}

