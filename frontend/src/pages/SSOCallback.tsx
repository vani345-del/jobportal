import { AuthenticateWithRedirectCallback } from '@clerk/clerk-react';

const POST_AUTH_REDIRECT_KEY = 'cp_post_auth_redirect';

const sanitizeRedirectPath = (value: string | null): string => {
    if (!value) return '';

    let parsed = value.trim();
    try {
        parsed = decodeURIComponent(parsed);
    } catch {
        // Keep the original value when decode fails.
    }

    if (!parsed.startsWith('/') || parsed.startsWith('//')) return '';
    return parsed;
};

/**
 * SSO Callback page.
 *
 * AuthenticateWithRedirectCallback handles the entire OAuth exchange:
 *   1. Exchanges the OAuth code for a Clerk session
 *   2. Redirects to the URL that was passed as `redirectUrlComplete`
 *      in the original `authenticateWithRedirect()` call.
 *
 * We honor a stored post-auth redirect when present and fall back to
 * "/dashboard" otherwise. The <UserSync /> component (rendered in App.tsx)
 * will then:
 *   - POST /api/auth/sync to create/update the backend user
 *   - Redirect new / non-onboarded users to /onboarding/step-1
 *
 * This avoids the "/undefined" bug that occurred when the callback
 * component couldn't resolve a redirect URL and fell back to
 * `String(undefined)` → "/undefined".
 */
export default function SSOCallback() {
    const storedRedirect = sanitizeRedirectPath(localStorage.getItem(POST_AUTH_REDIRECT_KEY));

    // For new signups with no stored redirect, go to onboarding.
    // UserSync will redirect to /dashboard if onboarding is already done.
    const redirectTarget = storedRedirect || '/onboarding/step-1';

    if (storedRedirect) {
        localStorage.removeItem(POST_AUTH_REDIRECT_KEY);
    }

    return (
        <div className="flex min-h-screen items-center justify-center bg-[#fcfbf7]">
            <AuthenticateWithRedirectCallback
                signInForceRedirectUrl={redirectTarget}
                signUpForceRedirectUrl={redirectTarget}
                signInFallbackRedirectUrl={redirectTarget}
                signUpFallbackRedirectUrl={redirectTarget}
            />
            <div className="text-center">
                <div className="h-8 w-8 animate-spin rounded-full border-4 border-[#059669] border-t-transparent mx-auto" />
                <p className="mt-4 text-gray-600 font-medium">Signing you in...</p>
            </div>
        </div>
    );
}
