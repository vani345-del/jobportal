import { useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { clearDelegation } from '../../store/slices/delegationSlice';
import type { RootState, AppDispatch } from '../../store';
import { UserCheck, X } from 'lucide-react';

/**
 * Sticky non-dismissable banner shown when agent is acting on behalf of a user.
 */
export default function ActingAsBanner() {
    const navigate = useNavigate();
    const dispatch = useDispatch<AppDispatch>();
    const { userId, userName, userAvatar } = useSelector((state: RootState) => state.delegation);

    if (!userId) return null;

    const handleExit = () => {
        dispatch(clearDelegation());
        navigate('/agent/dashboard');
    };

    return (
        <div className="sticky top-0 z-[10000] w-full bg-emerald-600 text-white shadow-md">
            <div className="max-w-[1400px] mx-auto px-4 py-2 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                    <div className="flex items-center gap-2">
                        <div className="w-6 h-6 rounded-full bg-emerald-400 flex items-center justify-center flex-shrink-0">
                            <UserCheck size={14} />
                        </div>
                        {userAvatar ? (
                            <img
                                src={userAvatar}
                                alt={userName || 'User'}
                                className="w-7 h-7 rounded-full object-cover border-2 border-white/50"
                            />
                        ) : (
                            <div className="w-7 h-7 rounded-full bg-emerald-500 flex items-center justify-center text-xs font-bold border-2 border-white/50">
                                {userName?.charAt(0)?.toUpperCase() || 'U'}
                            </div>
                        )}
                    </div>
                    <div>
                        <span className="font-semibold text-sm">
                            Acting as {userName || `User #${userId}`}
                        </span>
                        <span className="text-emerald-100 text-xs ml-2">· Self-Marketing Session</span>
                    </div>
                </div>

                <div className="flex items-center gap-3">
                    <span className="hidden sm:inline text-xs text-emerald-100 bg-emerald-700 px-2 py-1 rounded-full">
                        AGENT SESSION ACTIVE
                    </span>
                    <button
                        onClick={handleExit}
                        className="flex items-center gap-1.5 text-sm bg-emerald-700 hover:bg-emerald-800 transition-colors px-3 py-1.5 rounded-lg font-medium"
                    >
                        <X size={14} />
                        Exit Session
                    </button>
                </div>
            </div>
        </div>
    );
}
