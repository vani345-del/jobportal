import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';

const REFERRAL_COOKIE_KEY = 'careerpanda_ref';
const REFERRAL_STORAGE_KEY = 'careerpanda_ref';

function getStoredRefCode(): string | null {
    try {
        const stored = localStorage.getItem(REFERRAL_STORAGE_KEY);
        if (stored) return stored;
    } catch { /* ignore */ }

    const cookie = document.cookie
        .split('; ')
        .find(row => row.startsWith(`${REFERRAL_COOKIE_KEY}=`));
    return cookie ? decodeURIComponent(cookie.split('=')[1]) : null;
}

function storeRefCode(refCode: string) {
    try {
        localStorage.setItem(REFERRAL_STORAGE_KEY, refCode);
    } catch { /* ignore */ }

    // 30-day cookie
    const d = new Date();
    d.setTime(d.getTime() + (30 * 24 * 60 * 60 * 1000));
    document.cookie = `${REFERRAL_COOKIE_KEY}=${encodeURIComponent(refCode)};expires=${d.toUTCString()};path=/;SameSite=Lax`;
}

export default function ReferralTracker() {
    const location = useLocation();

    useEffect(() => {
        const params = new URLSearchParams(location.search);
        const refCode = params.get('ref');

        if (!refCode) return;

        const existing = getStoredRefCode();
        if (existing) {
            // Already stored — first-click attribution wins, do nothing
            return;
        }

        console.log('[ReferralTracker] Storing referral code:', refCode);
        storeRefCode(refCode);
        // Attribution is handled server-side during user registration (UserSync → auth/sync)
    }, [location.search]);

    return null;
}
