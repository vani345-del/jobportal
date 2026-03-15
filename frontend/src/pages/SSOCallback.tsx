import { AuthenticateWithRedirectCallback } from '@clerk/clerk-react';
import { useNavigate } from 'react-router-dom';
import { useEffect, useState, useRef } from 'react';
import { useAuth } from '@clerk/clerk-react';
import { useSSO } from '../context/SSOContext';
import axios from 'axios';

export default function SSOCallback() {
    const navigate = useNavigate();
    const { getToken, isLoaded, isSignedIn } = useAuth();
    const { setIsProcessingSSO } = useSSO();
    const [isProcessing, setIsProcessing] = useState(true);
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
                        headers: { Authorization: `Bearer ${token}` },
                        withCredentials: true,
                    },
                );
                if (cancelled) return;

                // Defensive extraction to handle cases where the response is wrapped in { success, data }
                const payload = (response.data as any)?.data || response.data;
                const { isNewUser, user } = payload;

                if (!user && !isNewUser) {
                    console.error('User data missing from sync response:', response.data);
                    throw new Error('User data missing from sync response');
                }

                // For new users, force onboardingCompleted to false to clear stale data
                if (isNewUser) {
                    localStorage.setItem('onboardingCompleted', 'false');
                } else if (user) {
                    localStorage.setItem('onboardingCompleted', String(user.onboardingCompleted));
                }

                if (isNewUser || (user && !user.onboardingCompleted)) {
                    navigate('/onboarding/step-1', { replace: true });
                } else {
                    navigate('/dashboard', { replace: true });
                }
            } catch (error) {
                console.error('Error checking onboarding status:', error);
                if (!cancelled) {
                    navigate('/dashboard', { replace: true });
                }
            } finally {
                if (!cancelled) {
                    setIsProcessing(false);
                    setIsProcessingSSO(false);
                }
            }
        };

        syncAndRedirect();

        return () => { cancelled = true; };
    }, [isLoaded, isSignedIn, getToken, navigate, setIsProcessingSSO]);

    // Don't render anything visible while processing
    return (
        <>
            <AuthenticateWithRedirectCallback
                signInForceRedirectUrl={window.location.origin + '/sso-callback'}
                signUpForceRedirectUrl={window.location.origin + '/sso-callback'}
            />
            {isProcessing && (
                <div className="w-screen h-screen fixed inset-0 flex items-center justify-center bg-gradient-to-br from-cyan-50 to-teal-50 z-50">
                    <div className="text-center">
                        <div className="w-16 h-16 border-4 border-teal-500 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
                        <p className="text-gray-600">Signing you in...</p>
                    </div>
                </div>
            )}
        </>
    );
}
