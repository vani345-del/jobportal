import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import axios from 'axios';
import { getApiUrl } from '../config/api';

const REFERRAL_COOKIE_KEY = 'careerpanda_ref';
const REFERRAL_STORAGE_KEY = 'careerpanda_ref';

function getStoredRefCode(): string | null {
    // Check localStorage first (more reliable than cookies for cross-site)
    try {
        const stored = localStorage.getItem(REFERRAL_STORAGE_KEY);
        if (stored) return stored;
    } catch { /* ignore */ }

    // Fallback: check cookie
    const cookie = document.cookie
        .split('; ')
        .find(row => row.startsWith(`${REFERRAL_COOKIE_KEY}=`));
    return cookie ? decodeURIComponent(cookie.split('=')[1]) : null;
}

function storeRefCode(refCode: string) {
    // Save to localStorage (persists across sessions, not blocked by SameSite)
    try {
        localStorage.setItem(REFERRAL_STORAGE_KEY, refCode);
    } catch { /* ignore */ }

    // Also save to cookie for 30 days (first-click attribution)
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
            console.log('[ReferralTracker] Referral already stored:', existing, '— keeping first-click attribution');
            // Still track the click for analytics
            axios.get(getApiUrl(`/api/referrals/track?ref=${refCode}`)).catch(() => { });
            return;
        }

        console.log('[ReferralTracker] Storing referral code:', refCode);
        storeRefCode(refCode);

        // Track the click server-side (public endpoint, no auth needed)
        axios.get(getApiUrl(`/api/referrals/track?ref=${refCode}`)).catch(err => {
            console.error('[ReferralTracker] Failed to track referral click', err);
        });
    }, [location.search]);

    return null;
}
