import { Navigate } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { useOnboarding } from '../../context/OnboardingContext';
import type { RootState } from '../../store';

/**
 * Guard for post-onboarding routes (dashboard, jobs, etc.)
 * Redirects to onboarding step-1 if onboarding is not completed.
 * Consultant applicants with PENDING status bypass onboarding entirely.
 */
const RequireOnboardingGuard = ({ children }: { children: React.ReactNode }) => {
    const { loading, isOnboardingCompleted } = useOnboarding();
    const applicationStatus = useSelector(
        (state: RootState) => state.user.profile?.applicationStatus,
    );

    // Consultants with a pending/rejected application skip onboarding
    const isConsultantApplicant =
        applicationStatus === 'PENDING'
        || applicationStatus === 'REJECTED'
        || applicationStatus === 'APPROVED';

    if (loading && !isConsultantApplicant) {
        return (
            <div className="w-screen h-screen flex items-center justify-center bg-linear-to-br from-cyan-50 to-teal-50">
                <div className="text-center">
                    <div className="w-16 h-16 border-4 border-teal-500 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
                    <p className="text-gray-600">Loading...</p>
                </div>
            </div>
        );
    }

    if (!isOnboardingCompleted && !isConsultantApplicant) {
        return <Navigate to="/onboarding/step-1" replace />;
    }

    return children;
};

export default RequireOnboardingGuard;
