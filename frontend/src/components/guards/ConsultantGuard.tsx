import { Navigate } from 'react-router-dom';
import { useSelector } from 'react-redux';
import type { RootState } from '../../store';
import { useAuth } from '@clerk/clerk-react';

/**
 * Guard for consultant-only routes.
 * Allows access only if the user has role 'consultant'.
 * Redirects to /dashboard if unauthorised.
 */
const ConsultantGuard = ({ children }: { children: React.ReactNode }) => {
    const { isLoaded: authLoaded, isSignedIn } = useAuth();
    const { profile, status } = useSelector((state: RootState) => state.user);

    if (!authLoaded || status === 'loading' || status === 'idle') {
        return (
            <div className="w-screen h-screen flex items-center justify-center bg-gradient-to-br from-[#FDFBF2] to-[#E7F6F1]">
                <div className="text-center">
                    <div className="w-16 h-16 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
                    <p className="text-gray-600 font-medium">Verifying access...</p>
                </div>
            </div>
        );
    }

    if (!isSignedIn) {
        return <Navigate to="/login" replace />;
    }

    if (profile?.role !== 'consultant') {
        console.warn('[ConsultantGuard] Unauthorized access. User role:', profile?.role);
        return <Navigate to="/error/403" replace />;
    }

    const consultantAccountEnabled =
        profile?.consultantAccountEnabled ?? profile?.consultant_account_enabled;

    if (consultantAccountEnabled === false) {
        console.warn('[ConsultantGuard] Consultant account disabled by admin. Blocking consultant routes.');
        return <Navigate to="/error/403" replace />;
    }

    return <>{children}</>;
};

export default ConsultantGuard;
