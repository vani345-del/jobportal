import { useEffect } from 'react';
import { Outlet } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import { clearDelegation } from '../../store/slices/delegationSlice';
import type { AppDispatch } from '../../store';

/**
 * AgentLayout — wraps all /agent/* routes.
 * Entering the agent workspace should always be non-delegated.
 * Delegation is activated only via explicit "Enter Session" actions.
 */
export default function AgentLayout() {
    const dispatch = useDispatch<AppDispatch>();

    useEffect(() => {
        dispatch(clearDelegation());
    }, [dispatch]);

    return (
        <div className="min-h-screen bg-[#F3F1E4]">
            <Outlet />
        </div>
    );
}
