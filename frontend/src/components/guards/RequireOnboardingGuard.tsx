import { useEffect, useRef } from 'react';
import { Navigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { useOnboarding } from '../../context/OnboardingContext';
import { useUser, useAuth } from '@clerk/clerk-react';
import { fetchUserProfile } from '../../store/slices/profile/userSlice';
import type { AppDispatch, RootState } from '../../store';

/**
 * Guard for post-onboarding routes (dashboard, jobs, etc.)
 * Redirects to onboarding step-1 if onboarding is not completed.
 * Users with profile request statuses bypass onboarding.
 */
const RequireOnboardingGuard = ({ children }: { children: React.ReactNode }) => {
    const { loading, isOnboardingCompleted } = useOnboarding();
    const { user, isLoaded: userLoaded } = useUser();
    const { isLoaded: authLoaded, getToken } = useAuth();
    const dispatch = useDispatch<AppDispatch>();
    const applicationStatus = useSelector(
        (state: RootState) => state.user.profile?.applicationStatus,
    );
    const userProfile = useSelector((state: RootState) => state.user.profile);
    const userStatus = useSelector((state: RootState) => state.user.status);
    const hasRequestedProfileRef = useRef(false);

    // Check if UserSync is still syncing (prevents flash of dashboard before redirect)
    const isUserSyncing = typeof document !== 'undefined' && document.body.dataset.userSyncing === 'true';

    useEffect(() => {
        const ensureProfile = async () => {
            if (!user || !userLoaded || !authLoaded) return;
            if (userProfile?.id) return;
            if (isUserSyncing) return;
            if (hasRequestedProfileRef.current) return;

            const token = await getToken();
            if (!token) return;

            hasRequestedProfileRef.current = true;
            dispatch(fetchUserProfile({ token }));
        };

        ensureProfile();
    }, [user, userLoaded, authLoaded, userProfile?.id, isUserSyncing, getToken, dispatch]);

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
    // Only block if a profile fetch is actively in-flight AND we have no profile data yet
    const isProfileLoading = user && !userProfile?.id && userStatus === 'loading';
    const isStillLoading = 
        loading || 
        isUserSyncing || 
        !userLoaded || 
        !authLoaded || 
        isProfileLoading;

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
