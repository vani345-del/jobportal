import { useEffect } from 'react';
import { Outlet, useParams } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { setDelegation, clearDelegation } from '../../store/slices/delegationSlice';
import type { RootState, AppDispatch } from '../../store';

/**
 * AgentLayout — wraps all /agent/* routes.
 *
 * When on /agent/acting-as/:userId/* routes:
 *   - Sets the delegation context in Redux
 *   - ActingAsBanner is rendered by DashboardNavbar (no duplicate needed here)
 *   - The axios interceptor in main.tsx picks up the delegation userId
 *     and injects X-Acting-As-User-Id on every outbound request.
 */
export default function AgentLayout() {
    const { userId } = useParams<{ userId?: string }>();
    const dispatch = useDispatch<AppDispatch>();
    const delegation = useSelector((state: RootState) => state.delegation);

    useEffect(() => {
        if (userId) {
            // Delegation context will be enriched with name once profile loads
            dispatch(setDelegation({
                userId: parseInt(userId, 10),
                userName: delegation.userName,
                userAvatar: delegation.userAvatar,
                scopes: delegation.scopes,
                assignmentId: delegation.assignmentId,
            }));
        } else {
            dispatch(clearDelegation());
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [userId]);

    return (
        <div className="min-h-screen bg-[#F3F1E4]">
            <Outlet />
        </div>
    );
}
