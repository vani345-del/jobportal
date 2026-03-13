import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import axios from 'axios';
import { getApiUrl } from '../config/api';

export default function ReferralTracker() {
    const location = useLocation();

    useEffect(() => {
        const params = new URLSearchParams(location.search);
        const refCode = params.get('ref');

        if (refCode) {
            // Check if a referral cookie already exists (first-click attribution)
            const existingCookie = document.cookie
                .split('; ')
                .find(row => row.startsWith('careerpanda_ref='));

            if (existingCookie) {
                const existingRefCode = existingCookie.split('=')[1];
                console.log('[ReferralTracker] Referral cookie already exists:', existingRefCode);
                console.log('[ReferralTracker] Ignoring new referral code:', refCode);
                console.log('[ReferralTracker] First-click attribution: keeping original referral');

                // Still track the click for analytics, but don't change the cookie
                axios.get(getApiUrl(`/api/referrals/track?ref=${refCode}`)).catch(err => {
                    console.error('Failed to track referral click', err);
                });

                return; // Don't overwrite the existing cookie
            }

            console.log('[ReferralTracker] No existing referral cookie found');
            console.log('[ReferralTracker] Setting referral cookie:', refCode);

            // Save to cookie for 7 days (first-click attribution)
            const d = new Date();
            d.setTime(d.getTime() + (7 * 24 * 60 * 60 * 1000));

            // Set cookie with explicit domain for localhost
            document.cookie = `careerpanda_ref=${refCode};expires=${d.toUTCString()};path=/;SameSite=Lax`;

            console.log('[ReferralTracker] Cookie set. All cookies:', document.cookie);

            // Track the click server-side (public endpoint, no auth needed)
            axios.get(getApiUrl(`/api/referrals/track?ref=${refCode}`)).catch(err => {
                console.error('Failed to track referral click', err);
            });
        }
    }, [location]);

    return null;
}
