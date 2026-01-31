import { Navigate } from 'react-router-dom';
import { useOnboarding } from '../../context/OnboardingContext';

/**
 * Protected Route for Onboarding
 * Redirects to dashboard if onboarding is already completed
 */
const OnboardingGuard = ({ children }: { children: React.ReactNode }) => {
    const { isOnboardingCompleted, loading } = useOnboarding();

    // Show loading state while checking onboarding status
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

    // TEMPORARILY DISABLED FOR TESTING - Allow access to onboarding anytime
    // Redirect to dashboard if onboarding is completed
    // if (isOnboardingCompleted) {
    //     return <Navigate to="/dashboard" replace />;
    // }

    return children;
};

export default OnboardingGuard;