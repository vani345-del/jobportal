import { Navigate } from 'react-router-dom';
import { useSelector } from 'react-redux';
import type { RootState } from '../../store';
import { useAuth } from '@clerk/clerk-react';

/**
 * BlockAgentGuard — blocks sensitive pages only while an agent is actively
 * acting as an assigned user. Outside delegation, agents can access their
 * own account pages normally.
 */
const BlockAgentGuard = ({ children }: { children: React.ReactNode }) => {
    const { isLoaded: authLoaded } = useAuth();
    const profile = useSelector((state: RootState) => state.user.profile);
    const status = useSelector((state: RootState) => state.user.status);
    const delegation = useSelector((state: RootState) => state.delegation);

    if (!authLoaded || status === 'loading' || status === 'idle') {
        return <>{children}</>;
    }

    if (profile?.role === 'agent' && Boolean(delegation.userId)) {
        return <Navigate to="/jobs" replace />;
    }

    return <>{children}</>;
};

export default BlockAgentGuard;
