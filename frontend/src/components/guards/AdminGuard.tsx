import { Navigate } from 'react-router-dom';
import { useSelector } from 'react-redux';
import type { RootState } from '../../store';
import { useAuth } from '@clerk/clerk-react';

/**
 * Guard for admin-only routes.
 * Redirects to /dashboard if the user is not an admin or super admin.
 */
const AdminGuard = ({ children }: { children: React.ReactNode }) => {
    const { isLoaded: authLoaded, isSignedIn } = useAuth();
    const { profile, status } = useSelector((state: RootState) => state.user);

    if (!authLoaded || status === 'loading' || status === 'idle') {
        return (
            <div className="w-screen h-screen flex items-center justify-center bg-gradient-to-br from-[#FDFBF2] to-[#E7F6F1]">
                <div className="text-center">
                    <div className="w-16 h-16 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
                    <p className="text-gray-600 font-medium">Verifying admin access...</p>
                </div>
            </div>
        );
    }

    if (!isSignedIn) {
        return <Navigate to="/login" replace />;
    }

    // Role check - role should be 'admin' or 'super admin'
    const isAdmin = profile?.role === 'admin' || profile?.role === 'super admin';

    if (!isAdmin) {
        console.warn('[AdminGuard] Unauthorized access attempt. User role:', profile?.role);
        return <Navigate to="/error/403" replace />;
    }

    return <>{children}</>;
};

export default AdminGuard;
