import { Navigate } from 'react-router-dom';
import { useSelector } from 'react-redux';
import type { RootState } from '../../store';
import { useAuth } from '@clerk/clerk-react';

/**
 * BlockAgentGuard — wraps pages that agents must NOT access.
 * If the signed-in user has role 'agent', they are redirected to /agent/dashboard.
 * All other roles pass through normally.
 */
const BlockAgentGuard = ({ children }: { children: React.ReactNode }) => {
    const { isLoaded: authLoaded } = useAuth();
    const { profile, status } = useSelector((state: RootState) => state.user);

    if (!authLoaded || status === 'loading' || status === 'idle') {
        return <>{children}</>;
    }

    if (profile?.role === 'agent') {
        return <Navigate to="/agent/dashboard" replace />;
    }

    return <>{children}</>;
};

export default BlockAgentGuard;
