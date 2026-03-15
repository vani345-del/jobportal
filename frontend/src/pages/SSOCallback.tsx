import { AuthenticateWithRedirectCallback } from '@clerk/clerk-react';

/**
 * SSO Callback page.
 *
 * AuthenticateWithRedirectCallback handles the entire OAuth exchange:
 *   1. Exchanges the OAuth code for a Clerk session
 *   2. Redirects to the URL that was passed as `redirectUrlComplete`
 *      in the original `authenticateWithRedirect()` call.
 *
 * We point both sign-in and sign-up completions to "/dashboard".
 * The <UserSync /> component (rendered in App.tsx) will then:
 *   - POST /api/auth/sync to create/update the backend user
 *   - Redirect new / non-onboarded users to /onboarding/step-1
 *
 * This avoids the "/undefined" bug that occurred when the callback
 * component couldn't resolve a redirect URL and fell back to
 * `String(undefined)` → "/undefined".
 */
export default function SSOCallback() {
    return (
        <div className="flex min-h-screen items-center justify-center bg-[#fcfbf7]">
            <AuthenticateWithRedirectCallback
                signInForceRedirectUrl="/dashboard"
                signUpForceRedirectUrl="/dashboard"
                signInFallbackRedirectUrl="/dashboard"
                signUpFallbackRedirectUrl="/dashboard"
            />
            <div className="text-center">
                <div className="h-8 w-8 animate-spin rounded-full border-4 border-[#059669] border-t-transparent mx-auto" />
                <p className="mt-4 text-gray-600 font-medium">Signing you in...</p>
            </div>
        </div>
    );
}
