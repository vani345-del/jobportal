import { useEffect, useState, useRef } from 'react';
import { useUser, useAuth } from '@clerk/clerk-react';
import { useSSO } from '../context/SSOContext';
import { useNavigate } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import axios from 'axios';
import { API_BASE_URL } from '../config/api';
import { setProfile } from '../store/slices/profile/userSlice';
import { fetchAgentManagedStatus } from '../store/slices/agentManagedSlice';
import type { AppDispatch } from '../store';

interface SyncResponse {
    user: {
        id: number;
        role: string;
        subscription: string;
        onboardingCompleted: boolean;
        applicationStatus?: 'PENDING' | 'APPROVED' | 'REJECTED' | null;
        applicationProfileType?: 1 | 2 | 3 | null;
        consultantAccountEnabled?: boolean;
    };
    isNewUser: boolean;
    token: string;
}

export default function UserSync() {
    const { user, isLoaded: userLoaded } = useUser();
    const { getToken, isLoaded: authLoaded } = useAuth();
    const navigate = useNavigate();
    const dispatch = useDispatch<AppDispatch>();
    const { isProcessingSSO } = useSSO();
    const [synced, setSynced] = useState(false);
    const [syncing, setSyncing] = useState(false);

    // Guard against multiple sync attempts
    const hasSyncedRef = useRef(false);
    const syncTimeoutRef = useRef<NodeJS.Timeout | null>(null);

    // Safety timeout: if syncing takes more than 10 seconds, force complete
    useEffect(() => {
        if (syncing && !synced) {
            syncTimeoutRef.current = setTimeout(() => {
                console.warn('[UserSync] Sync timeout - forcing completion');
                setSynced(true);
                setSyncing(false);
                hasSyncedRef.current = true;
            }, 10000); // 10 second timeout
        }

        return () => {
            if (syncTimeoutRef.current) {
                clearTimeout(syncTimeoutRef.current);
            }
        };
    }, [syncing, synced]);

    useEffect(() => {
        const syncUser = async () => {
            // Prevent multiple sync attempts
            if (hasSyncedRef.current) {
                return;
            }

            if (userLoaded && authLoaded && user && !synced && !isProcessingSSO) {
                try {
                    hasSyncedRef.current = true;
                    setSyncing(true);

                    const token = await getToken();
                    if (!token) {
                        console.warn('[UserSync] No auth token available yet. Retrying when ready.');
                        hasSyncedRef.current = false;
                        setSyncing(false);
                        return;
                    }

                    const browserTimeZone = (() => {
                        try {
                            return Intl.DateTimeFormat().resolvedOptions().timeZone || '';
                        } catch {
                            return '';
                        }
                    })();

                    // Read referral code from localStorage (set by ReferralTracker)
                    let referralCode: string | null = null;
                    let consultantInviteToken: string | null = null;
                    try {
                        referralCode = localStorage.getItem('careerpanda_ref');
                        consultantInviteToken = localStorage.getItem('consultant_invite_token');
                    } catch { /* ignore */ }

                    const response = await axios.post<SyncResponse>(
                        `${API_BASE_URL}/api/auth/sync`,
                        {
                            referralCode,
                            timeZone: browserTimeZone,
                            consultantInviteToken,
                        }, // Pass referral + timezone in body (timezone used for both email and social registration sync)
                        {
                            headers: {
                                Authorization: `Bearer ${token}`,
                            },
                            withCredentials: true, // Enable sending cookies
                        }
                    );

                    console.log('[UserSync] Sync response:', response.data);

                    // Defensive extraction
                    const payload = (response.data as any)?.data || response.data;
                    const { isNewUser, user: userData } = payload;

                    console.log('[UserSync] Extracted data:', { isNewUser, userData });

                    if (!userData && !isNewUser) {
                        console.error('[UserSync] User data missing from sync response');
                        throw new Error('User data missing from sync response');
                    }

                    // Populate Redux profile so SP-backed endpoints get a valid user id
                    if (userData?.id) {
                        dispatch(setProfile({
                            id: userData.id,
                            role: userData.role,
                            subscription: userData.subscription,
                            onboardingCompleted: userData.onboardingCompleted,
                            applicationStatus: userData.applicationStatus ?? null,
                            applicationProfileType: userData.applicationProfileType ?? null,
                            consultantAccountEnabled: userData.consultantAccountEnabled !== false,
                        }));

                        // Fetch agent-managed status for job seekers
                        const roleStr = String(userData.role || '').toLowerCase();
                        if (roleStr === 'user' || roleStr === 'job_seeker' || roleStr === 'job-seeker' || roleStr === 'job seeker' || roleStr === 'student' || !userData.role) {
                            console.log('[UserSync] Dispatching fetchAgentManagedStatus for role:', roleStr);
                            dispatch(fetchAgentManagedStatus());
                        } else {
                            console.log('[UserSync] Skipping fetchAgentManagedStatus. Role:', roleStr);
                        }
                    }

                    // Update local storage
                    if (userData) {
                        localStorage.setItem('onboardingCompleted', String(userData.onboardingCompleted));
                        if (userData.role) localStorage.setItem('userRole', userData.role); // Conditional set for role
                        if (userData.applicationProfileType) {
                            localStorage.setItem('selectedProfileType', String(userData.applicationProfileType));
                        }
                    } else if (isNewUser) { // Handle case where isNewUser is true but userData might be null/undefined
                        localStorage.setItem('onboardingCompleted', 'false');
                    }

                    // Clear any stored post-auth redirect for new users or users who haven't completed onboarding
                    // This ensures they go through the onboarding flow instead of being redirected to pricing/other pages
                    const POST_AUTH_REDIRECT_KEY = 'cp_post_auth_redirect';
                    if (isNewUser || (userData && !userData.onboardingCompleted)) {
                        localStorage.removeItem(POST_AUTH_REDIRECT_KEY);
                        console.log('[UserSync] Cleared post-auth redirect for new/incomplete onboarding user');
                    }

                    // Small delay to ensure Redux state is updated before navigation
                    await new Promise(resolve => setTimeout(resolve, 100));

                    setSynced(true);
                    setSyncing(false); // Clear syncing state after successful sync

                    // Clear the timeout
                    if (syncTimeoutRef.current) {
                        clearTimeout(syncTimeoutRef.current);
                    }

                    // Check if we should redirect to onboarding
                    const isOnboardingRoute = location.pathname.startsWith('/onboarding');
                    const isProfileRequestRoute =
                        location.pathname.startsWith('/profile/register')
                        || location.pathname.startsWith('/profile/info');
                    const isPendingVerificationRoute = location.pathname === '/pending-verification';
                    const isDashboardRoute = location.pathname === '/dashboard';
                    const isConsultationRoute = location.pathname.startsWith('/consultation');
                    const normalizedRole = String(userData?.role || '').toLowerCase();
                    const roleDashboardMap: Record<string, string> = {
                        consultant: '/consultant/profile/dashboard',
                        author: '/author/resources/dashboard',
                        recruiter: '/recruiter/dashboard',
                        agent: '/agent/dashboard',
                        admin: '/admin/dashboard',
                        'super admin': '/admin/dashboard',
                        superadmin: '/admin/dashboard',
                    };
                    const roleRoutePrefixMap: Record<string, string> = {
                        consultant: '/consultant/profile',
                        author: '/author/resources',
                        recruiter: '/recruiter',
                        agent: '/agent',
                        admin: '/admin',
                        'super admin': '/admin',
                        superadmin: '/admin',
                    };
                    const roleDashboardPath = roleDashboardMap[normalizedRole] || '';
                    const roleRoutePrefix = roleRoutePrefixMap[normalizedRole] || roleDashboardPath;
                    const isRoleDashboardRoute = roleRoutePrefix
                        ? location.pathname.startsWith(roleRoutePrefix)
                        : false;
                    const consultantAccountEnabled = userData?.consultantAccountEnabled !== false;

                    const hasPendingApplication = userData?.applicationStatus === 'PENDING';
                    const hasProfileRequestStatus =
                        userData?.applicationStatus === 'PENDING'
                        || userData?.applicationStatus === 'APPROVED'
                        || userData?.applicationStatus === 'REJECTED';
                    const isApprovedRoleUser =
                        Boolean(roleDashboardPath) &&
                        (normalizedRole !== 'consultant' || consultantAccountEnabled) &&
                        (
                            // Admin users should always be considered approved
                            normalizedRole === 'admin' ||
                            normalizedRole === 'super admin' ||
                            normalizedRole === 'superadmin' ||
                            // Other roles need approval status
                            userData?.applicationStatus === 'APPROVED' ||
                            userData?.applicationStatus == null
                        );
                    const needsOnboarding = userData
                        ? userData.onboardingCompleted !== true
                        && !Boolean(roleDashboardPath)
                        && !hasProfileRequestStatus
                        : Boolean(isNewUser);

                    const isSelfMarketingRoute = location.pathname.startsWith('/self-marketing');

                    const isPaymentCallbackRoute =
                        location.pathname.startsWith('/payment-callback') ||
                        location.pathname.startsWith('/events/payment-callback') ||
                        location.pathname.startsWith('/consultation/payment-success') ||
                        location.pathname.startsWith('/self-marketing/success');

                    const shouldSkipAutoRedirect = 
                        (normalizedRole === 'consultant' && isConsultationRoute) ||
                        isPaymentCallbackRoute ||
                        isSelfMarketingRoute;

                    // Debug logging for admin users
                    if (normalizedRole === 'admin' || normalizedRole === 'super admin' || normalizedRole === 'superadmin') {
                        console.log('[UserSync] Admin user detected:', {
                            normalizedRole,
                            roleDashboardPath,
                            isApprovedRoleUser,
                            isRoleDashboardRoute,
                            shouldSkipAutoRedirect,
                            currentPath: location.pathname,
                            applicationStatus: userData?.applicationStatus
                        });
                    }

                    // Special handling for admin users - they should always go to admin dashboard
                    if ((normalizedRole === 'admin' || normalizedRole === 'super admin' || normalizedRole === 'superadmin') &&
                        !location.pathname.startsWith('/admin') &&
                        !shouldSkipAutoRedirect) {
                        console.log('[UserSync] Admin user — redirecting to admin dashboard');
                        navigate('/admin/dashboard', { replace: true });
                        return;
                    }

                    if (isApprovedRoleUser && !isRoleDashboardRoute && !shouldSkipAutoRedirect) {
                        // Admin-approved role users should land on their role dashboard.
                        console.log('[UserSync] Approved role user — redirecting to role dashboard:', roleDashboardPath);
                        localStorage.removeItem('consultant_invite_token'); // clean up
                        navigate(roleDashboardPath, { replace: true });
                    } else if (
                        needsOnboarding &&
                        !hasPendingApplication &&
                        !isOnboardingRoute &&
                        !isProfileRequestRoute &&
                        !isPendingVerificationRoute
                    ) {
                        console.log('[UserSync] Redirecting to onboarding step 1');
                        navigate('/onboarding/step-1', { replace: true });
                    } else if (
                        hasPendingApplication &&
                        !isPendingVerificationRoute &&
                        !isProfileRequestRoute &&
                        !isDashboardRoute
                    ) {
                        console.log('[UserSync] Redirecting to pending-verification');
                        navigate('/pending-verification', { replace: true });
                    }
                } catch (error) {
                    console.error('[UserSync] Sync error:', error);

                    // Clear syncing state on error
                    setSyncing(false);

                    // If sync fails, we don't necessarily redirect, 
                    // but we stop trying for this session
                    setSynced(true); // Stop further sync attempts for this session

                    // Clear the timeout
                    if (syncTimeoutRef.current) {
                        clearTimeout(syncTimeoutRef.current);
                    }
                }
            }
        };

        if (userLoaded && authLoaded && user && !synced && !isProcessingSSO) {
            syncUser();
        }
    }, [user, userLoaded, authLoaded, synced, isProcessingSSO, navigate, dispatch, getToken]);

    useEffect(() => {
        if (syncing && !synced) {
            document.body.dataset.userSyncing = 'true';
        } else {
            delete document.body.dataset.userSyncing;
        }
        return () => {
            delete document.body.dataset.userSyncing;
        };
    }, [syncing, synced]);

    // Show loading overlay while user is authenticated but not yet synced
    // This prevents flash of dashboard/other pages before redirect to onboarding
    const shouldShowLoading = userLoaded && authLoaded && user && !synced && !isProcessingSSO;

    if (shouldShowLoading) {
        return (
            <div className="fixed inset-0 z-[9999] flex flex-col items-center justify-center bg-gradient-to-br from-[#F3F1E4] to-[#DDFFF4]">
                <div className="w-8 h-8 border-2 border-[#008459] border-t-transparent rounded-full animate-spin mb-3"></div>
                <p className="text-gray-700 font-medium text-sm">Setting up your account...</p>
            </div>
        );
    }

    return null;
}

