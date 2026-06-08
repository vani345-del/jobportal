import { Navigate } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { useOnboarding } from '../../context/OnboardingContext';
import { useUser } from '@clerk/clerk-react';
import type { RootState } from '../../store';

/**
 * Protected Route for Onboarding
 * Redirects to dashboard if onboarding is already completed
 */
const OnboardingGuard = ({ children }: { children: React.ReactNode }) => {
    const { loading } = useOnboarding();
    const { user } = useUser();
    const userProfile = useSelector((state: RootState) => state.user.profile);
    const userStatus = useSelector((state: RootState) => state.user.status);

    const isProfileLoading = user && (!userProfile?.id || userStatus === 'loading' || userStatus === 'idle');

    // Show loading state while checking onboarding status
    if (loading || isProfileLoading) {
        return (
            <div className="w-screen h-screen flex items-center justify-center bg-gradient-to-br from-cyan-50 to-teal-50">
                <div className="text-center">
                    <div className="w-16 h-16 border-4 border-teal-500 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
                    <p className="text-gray-600">Loading...</p>
                </div>
            </div>
        );
    }

    const localOnboardingDone = localStorage.getItem('onboardingCompleted') === 'true';

    // Redirect to dashboard if onboarding is completed
    if (userProfile?.onboardingCompleted === true || localOnboardingDone) {
        return <Navigate to="/dashboard" replace />;
    }

    return children;
};

export default OnboardingGuard;
