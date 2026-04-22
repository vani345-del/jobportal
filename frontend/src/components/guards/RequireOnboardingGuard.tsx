import { Navigate } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { useOnboarding } from '../../context/OnboardingContext';
import type { RootState } from '../../store';

/**
 * Guard for post-onboarding routes (dashboard, jobs, etc.)
 * Redirects to onboarding step-1 if onboarding is not completed.
 * Users with profile request statuses bypass onboarding.
 */
const RequireOnboardingGuard = ({ children }: { children: React.ReactNode }) => {
    const { loading, isOnboardingCompleted } = useOnboarding();
    const applicationStatus = useSelector(
        (state: RootState) => state.user.profile?.applicationStatus,
    );

    // Check if UserSync is still syncing (prevents flash of dashboard before redirect)
    const isUserSyncing = typeof document !== 'undefined' && document.body.dataset.userSyncing === 'true';

    // Pending/rejected/approved profile requests skip onboarding.
    const hasProfileRequest =
        applicationStatus === 'PENDING'
        || applicationStatus === 'REJECTED'
        || applicationStatus === 'APPROVED';

    // Show loading while checking onboarding status OR while UserSync is processing
    if ((loading || isUserSyncing) && !hasProfileRequest) {
        return (
            <div className="w-screen h-screen flex items-center justify-center bg-gradient-to-br from-cyan-50 to-teal-50">
                <div className="text-center">
                    <div className="w-16 h-16 border-4 border-teal-500 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
                    <p className="text-gray-600">Loading...</p>
                </div>
            </div>
        );
    }

    if (!isOnboardingCompleted && !hasProfileRequest) {
        return <Navigate to="/onboarding/step-1" replace />;
    }

    return children;
};

export default RequireOnboardingGuard;
