import { AuthenticateWithRedirectCallback } from '@clerk/clerk-react';
import { useNavigate } from 'react-router-dom';
import { useEffect, useRef } from 'react';
import { useAuth } from '@clerk/clerk-react';
import { useSSO } from '../context/SSOContext';
import axios from 'axios';

export default function SSOCallback() {
    const navigate = useNavigate();
    const { getToken, isLoaded, isSignedIn } = useAuth();
    const { setIsProcessingSSO } = useSSO();
    const hasSynced = useRef(false);

    // Mark SSO processing as active on mount
    useEffect(() => {
        setIsProcessingSSO(true);
    }, [setIsProcessingSSO]);

    // Once AuthenticateWithRedirectCallback completes the OAuth exchange
    // and Clerk marks the user as signed in, sync with backend and redirect
    useEffect(() => {
        if (!isLoaded || !isSignedIn || hasSynced.current) return;
        hasSynced.current = true;

        let cancelled = false;

        const syncAndRedirect = async () => {
            try {
                const token = await getToken();
                const baseUrl = (
                    import.meta.env.VITE_API_URL || 'http://localhost:3000'
                ).replace(/\/$/, '');

                const response = await axios.post(
                    `${baseUrl}/api/auth/sync`,
                    {},
                    {
                        headers: {
                            Authorization: `Bearer ${token}`,
                        },
                    }
                );
                if (cancelled) return;

                console.log('[SSOCallback] Sync response:', response.data);

                // Defensive extraction to handle cases where the response is wrapped in { success, data }
                const payload = (response.data as any)?.data || response.data;
                const { isNewUser, user } = payload;

                console.log('[SSOCallback] Extracted data:', { isNewUser, user });

                if (!user && !isNewUser) {
                    console.error('[SSOCallback] User data missing from sync response:', response.data);
                    throw new Error('User data missing from sync response');
                }

                hasSynced.current = true;
                setIsProcessingSSO(false);

                // For new users, force onboardingCompleted to false to clear stale data
                if (isNewUser) {
                    localStorage.setItem('onboardingCompleted', 'false');
                } else if (user) {
                    localStorage.setItem('onboardingCompleted', String(user.onboardingCompleted));
                }

                // Explicitly check for onboarding status and navigate to fixed strings
                if (isNewUser || (user && !user.onboardingCompleted)) {
                    console.log('[SSOCallback] Redirecting to onboarding step 1');
                    navigate('/onboarding/step-1', { replace: true });
                } else {
                    console.log('[SSOCallback] Redirecting to dashboard');
                    navigate('/dashboard', { replace: true });
                }
            } catch (error) {
                console.error('[SSOCallback] Error during sync and redirect:', error);
                setIsProcessingSSO(false);
                if (!cancelled) {
                    navigate('/dashboard', { replace: true });
                }
            }
        };

        syncAndRedirect();

        return () => {
            cancelled = true;
        };
    }, [isLoaded, isSignedIn, getToken, navigate, setIsProcessingSSO]);

    return (
        <div className="flex min-h-screen items-center justify-center bg-[#fcfbf7]">
            <div className="text-center">
                <AuthenticateWithRedirectCallback />
                <div className="mt-4 h-8 w-8 animate-spin rounded-full border-4 border-[#059669] border-t-transparent mx-auto"></div>
                <p className="mt-4 text-gray-600 font-medium">Signing you in...</p>
            </div>
        </div>
    );
}
