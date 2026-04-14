import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSelector, useDispatch } from 'react-redux';
import { useAuth } from '@clerk/clerk-react';
import axios from 'axios';
import type { RootState, AppDispatch } from '../../../../store';
import { setProfile } from '../../../../store/slices/profile/userSlice';
import { API_BASE_URL } from '../../../../config/api';

const POLL_INTERVAL_MS = 30_000; // 30 seconds

export default function ConsultantStatusBanner() {
    const navigate = useNavigate();
    const dispatch = useDispatch<AppDispatch>();
    const { getToken } = useAuth();

    const applicationStatus = useSelector(
        (state: RootState) => (state.user.profile as any)?.applicationStatus as string | null | undefined,
    );
    const applicationProfileType = useSelector(
        (state: RootState) => Number((state.user.profile as any)?.applicationProfileType || localStorage.getItem('selectedProfileType') || 0),
    );
    const profile = useSelector((state: RootState) => state.user.profile);
    const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

    // Poll auth/sync to detect status change while user is on dashboard
    useEffect(() => {
        if (applicationStatus !== 'PENDING') return;

        const poll = async () => {
            try {
                const token = await getToken();
                if (!token) return;
                const resp = await axios.post(
                    `${API_BASE_URL}/api/auth/sync`,
                    {},
                    { headers: { Authorization: `Bearer ${token}` }, withCredentials: true },
                );
                const payload = (resp.data as any)?.data || resp.data;
                const userData = payload?.user;
                if (!userData) return;

                if (userData.applicationStatus !== applicationStatus) {
                    dispatch(setProfile({
                        ...profile,
                        id: userData.id,
                        role: userData.role,
                        subscription: userData.subscription,
                        onboardingCompleted: userData.onboardingCompleted,
                        applicationStatus: userData.applicationStatus ?? null,
                        applicationProfileType: userData.applicationProfileType ?? null,
                    }));
                }
            } catch {
                /* silent – polling failure shouldn't break dashboard */
            }
        };

        intervalRef.current = setInterval(poll, POLL_INTERVAL_MS);
        return () => {
            if (intervalRef.current) clearInterval(intervalRef.current);
        };
    }, [applicationStatus]);

    // Don't render anything if no pending/rejected application
    if (applicationStatus !== 'PENDING' && applicationStatus !== 'REJECTED') return null;

    const isPending = applicationStatus === 'PENDING';
    const roleLabelMap: Record<number, string> = {
        1: 'Consultant',
        2: 'Author',
        3: 'Recruiter',
    };
    const roleLabel = roleLabelMap[applicationProfileType] || 'Profile';

    return (
        <div
            className={`w-full rounded-2xl overflow-hidden border ${isPending
                ? 'bg-[#FFF8E1] border-[#FFD700]/40'
                : 'bg-[#FFF0F0] border-red-200'
                }`}
        >
            <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4 p-5 md:p-6">
                {/* Panda image */}
                <div className="shrink-0">
                    <img
                        src="https://res.cloudinary.com/dinjlr7se/image/upload/v1775284249/Adobe_Express_-_file_45_1_bursjy.png"
                        alt="Profile request status"
                        className="w-20 h-20 object-contain"
                    />
                </div>

                {/* Text content */}
                <div className="flex-1 min-w-0">
                    {isPending ? (
                        <>
                            <div className="flex items-center gap-2 mb-1">
                                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#FFC107]/20 text-[#B45309] border border-[#FFC107]/40">
                                    <span className="w-1.5 h-1.5 rounded-full bg-[#F59E0B] animate-pulse" />
                                    PENDING REVIEW
                                </span>
                            </div>
                            <h3 className="text-[16px] font-bold text-gray-900 font-jakarta mb-1">
                                🐼 Your {roleLabel} Request is Under Review
                            </h3>
                            <p className="text-[13px] text-gray-600 font-jakarta leading-relaxed">
                                Our team is reviewing your request. This usually takes <strong>1–3 business days</strong>.
                                We'll send you an email as soon as a decision is made — no action needed right now.
                            </p>
                        </>
                    ) : (
                        <>
                            <div className="flex items-center gap-2 mb-1">
                                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-red-100 text-red-700 border border-red-200">
                                    <span className="w-1.5 h-1.5 rounded-full bg-red-500" />
                                    NOT APPROVED
                                </span>
                            </div>
                            <h3 className="text-[16px] font-bold text-gray-900 font-jakarta mb-1">
                                {roleLabel} Request Not Approved
                            </h3>
                            <p className="text-[13px] text-gray-600 font-jakarta leading-relaxed">
                                Unfortunately your request wasn't approved at this time. You can still use CareerPanda as a job seeker.
                                If you believe this is a mistake, please contact our support team.
                            </p>
                        </>
                    )}
                </div>

                {/* Right section */}
                <div className="shrink-0 flex flex-col items-stretch gap-2 w-full sm:w-auto">
                    {isPending ? (
                        <div className="flex flex-col items-center gap-1 text-center">
                            <div className="w-12 h-12 rounded-full bg-[#FFC107]/20 border-2 border-[#FFC107]/40 flex items-center justify-center">
                                <svg className="w-6 h-6 text-[#F59E0B]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                                </svg>
                            </div>
                            <p className="text-[11px] text-gray-400 font-jakarta text-center max-w-[100px]">
                                Auto-updates every 30s
                            </p>
                        </div>
                    ) : (
                        <button
                            onClick={() => navigate('/profile/register')}
                            className="px-4 py-2.5 rounded-xl text-white font-semibold text-[13px] font-jakarta transition-all hover:opacity-90 whitespace-nowrap"
                            style={{ backgroundColor: '#008459' }}
                        >
                            Reapply
                        </button>
                    )}
                </div>
            </div>

            {/* How it works footer strip for PENDING */}
            {isPending && (
                <div className="border-t border-[#FFD700]/30 bg-[#FFFBEB] px-5 md:px-6 py-3 flex flex-wrap gap-4 text-[12px] text-gray-500 font-jakarta">
                    <span className="flex items-center gap-1.5">
                        <span className="w-5 h-5 rounded-full bg-[#008459]/10 text-[#008459] flex items-center justify-center font-bold text-[10px]">1</span>
                        Application submitted ✓
                    </span>
                    <span className="text-gray-300 hidden sm:inline">→</span>
                    <span className="flex items-center gap-1.5 font-semibold text-[#B45309]">
                        <span className="w-5 h-5 rounded-full bg-[#FFC107]/30 text-[#B45309] flex items-center justify-center font-bold text-[10px]">2</span>
                        Admin review (in progress)
                    </span>
                    <span className="text-gray-300 hidden sm:inline">→</span>
                    <span className="flex items-center gap-1.5 text-gray-400">
                        <span className="w-5 h-5 rounded-full bg-gray-100 text-gray-400 flex items-center justify-center font-bold text-[10px]">3</span>
                        Email notification sent
                    </span>
                    <span className="text-gray-300 hidden sm:inline">→</span>
                    <span className="flex items-center gap-1.5 text-gray-400">
                        <span className="w-5 h-5 rounded-full bg-gray-100 text-gray-400 flex items-center justify-center font-bold text-[10px]">4</span>
                        Role access unlocked
                    </span>
                </div>
            )}
        </div>
    );
}
