import { AuthenticateWithRedirectCallback } from '@clerk/clerk-react';
import { useNavigate } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { useAuth } from '@clerk/clerk-react';
import { useSSO } from '../context/SSOContext';
import axios from 'axios';

export default function SSOCallback() {
    const navigate = useNavigate();
    const { getToken, isLoaded, isSignedIn } = useAuth();
    const { setIsProcessingSSO } = useSSO();
    const [isProcessing, setIsProcessing] = useState(true);

    useEffect(() => {
        // Mark SSO processing as active to block other routes
        setIsProcessingSSO(true);

        const checkOnboardingStatus = async () => {
            if (isLoaded && isSignedIn) {
                try {
                    const token = await getToken({ template: 'careerpanda' });
                    const baseUrl = (import.meta.env.VITE_API_URL || 'http://localhost:3000').replace(/\/$/, '');

                    const response = await axios.post(
                        `${baseUrl}/api/auth/sync`,
                        {},
                        {
                            headers: {
                                Authorization: `Bearer ${token}`,
                            },
                        }
                    );

                    const { isNewUser, user } = response.data;

                    // Store onboarding status
                    localStorage.setItem('onboardingCompleted', String(user.onboardingCompleted));

                    // Redirect based on onboarding status - use replace to prevent back button issues
                    if (isNewUser || !user.onboardingCompleted) {
                        // New user OR first time syncing -> Onboarding
                        navigate('/onboarding/step-1', { replace: true });
                    } else {
                        // Existing user with completed onboarding -> Dashboard
                        navigate('/dashboard', { replace: true });
                    }
                } catch (error) {
                    console.error('Error checking onboarding status:', error);
                    // Default to dashboard on error
                    navigate('/dashboard', { replace: true });
                } finally {
                    setIsProcessing(false);
                    setIsProcessingSSO(false);
                }
            }
        };

        // Check onboarding status immediately when auth is loaded and user is signed in
        checkOnboardingStatus();
    }, [isLoaded, isSignedIn, getToken, navigate, setIsProcessingSSO]);

    // Don't render anything visible while processing
    return (
        <>
            <AuthenticateWithRedirectCallback />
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
