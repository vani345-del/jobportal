import { Navigate } from 'react-router-dom';
import { useSelector } from 'react-redux';
import type { RootState } from '../../store';
import { useAuth } from '@clerk/clerk-react';

/**
 * Guard for author-only routes.
 * Allows access only if the user has role 'author'.
 * Redirects to the appropriate dashboard when unauthorized.
 */
const AuthorGuard = ({ children }: { children: React.ReactNode }) => {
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

    const normalizedRole = String(profile?.role || '').trim().toLowerCase();
    if (normalizedRole !== 'author') {
        const redirectMap: Record<string, string> = {
            consultant: '/consultant/profile/dashboard',
            recruiter: '/recruiter/dashboard',
            agent: '/agent/dashboard',
            admin: '/admin/dashboard',
            'super admin': '/admin/dashboard',
            superadmin: '/admin/dashboard',
            'job seeker': '/dashboard',
        };
        const redirectPath = redirectMap[normalizedRole] || '/dashboard';
        return <Navigate to={redirectPath} replace />;
    }

    return <>{children}</>;
};

export default AuthorGuard;
