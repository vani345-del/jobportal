import { Navigate } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { useOnboarding } from '../../context/OnboardingContext';
import { useUser, useAuth } from '@clerk/clerk-react';
import type { RootState } from '../../store';

/**
 * Guard for post-onboarding routes (dashboard, jobs, etc.)
 * Redirects to onboarding step-1 if onboarding is not completed.
 * Users with profile request statuses bypass onboarding.
 */
const RequireOnboardingGuard = ({ children }: { children: React.ReactNode }) => {
    const { loading, isOnboardingCompleted } = useOnboarding();
    const { user, isLoaded: userLoaded } = useUser();
    const { isLoaded: authLoaded } = useAuth();
    const applicationStatus = useSelector(
        (state: RootState) => state.user.profile?.applicationStatus,
    );
    const userProfile = useSelector((state: RootState) => state.user.profile);

    // Check if UserSync is still syncing (prevents flash of dashboard before redirect)
    const isUserSyncing = typeof document !== 'undefined' && document.body.dataset.userSyncing === 'true';

    // Pending/rejected/approved profile requests skip onboarding.
    const hasProfileRequest =
        applicationStatus === 'PENDING'
        || applicationStatus === 'REJECTED'
        || applicationStatus === 'APPROVED';

    // Fast-path: if localStorage already says onboarding is NOT done and user is signed in,
    // redirect immediately without waiting for UserSync — eliminates the dashboard flash.
    const localOnboardingDone = localStorage.getItem('onboardingCompleted');
    if (
        userLoaded &&
        authLoaded &&
        user &&
        localOnboardingDone === 'false' &&
        !hasProfileRequest
    ) {
        return <Navigate to="/onboarding/step-1" replace />;
    }

    // Enhanced loading conditions to prevent dashboard flash
    const isStillLoading = 
        loading || 
        isUserSyncing || 
        !userLoaded || 
        !authLoaded || 
        (user && !userProfile?.id); // User is authenticated but profile not yet loaded

    // Show loading while checking onboarding status OR while UserSync is processing
    if (isStillLoading && !hasProfileRequest) {
        return (
            <div className="fixed inset-0 z-[9999] flex flex-col items-center justify-center bg-gradient-to-br from-[#F3F1E4] to-[#DDFFF4]">
                <div className="w-8 h-8 border-2 border-[#059669] border-t-transparent rounded-full animate-spin mb-3"></div>
                <p className="text-gray-700 font-medium text-sm">Setting up your dashboard...</p>
            </div>
        );
    }

    if (!isOnboardingCompleted && !hasProfileRequest) {
        return <Navigate to="/onboarding/step-1" replace />;
    }

    return children;
};

export default RequireOnboardingGuard;
