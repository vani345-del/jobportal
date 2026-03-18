import { Navigate } from 'react-router-dom';
import { useOnboarding } from '../../context/OnboardingContext';

/**
 * Guard for post-onboarding routes (dashboard, jobs, etc.)
 * Redirects to onboarding step-1 if onboarding is not completed.
 */
const RequireOnboardingGuard = ({ children }: { children: React.ReactNode }) => {
    const { loading, isOnboardingCompleted } = useOnboarding();

    if (loading) {
        return (
            <div className="w-screen h-screen flex items-center justify-center bg-gradient-to-br from-cyan-50 to-teal-50">
                <div className="text-center">
                    <div className="w-16 h-16 border-4 border-teal-500 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
                    <p className="text-gray-600">Loading...</p>
                </div>
            </div>
        );
    }

    if (!isOnboardingCompleted) {
        return <Navigate to="/onboarding/step-1" replace />;
    }

    return children;
};

export default RequireOnboardingGuard;
