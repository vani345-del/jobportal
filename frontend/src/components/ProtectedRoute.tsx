import { SignedIn, SignedOut, useAuth } from "@clerk/clerk-react";
import { Navigate, useLocation } from "react-router-dom";
import { useSSO } from "../context/SSOContext";

export default function ProtectedRoute({ children }: { children: React.ReactNode }) {
    const { isProcessingSSO } = useSSO();
    const { isLoaded } = useAuth();
    const location = useLocation();

    const redirectTarget = `${location.pathname}${location.search}${location.hash}`;
    const loginPath = `/login?redirect=${encodeURIComponent(redirectTarget)}`;

    // Block rendering while Clerk or SSO is processing.
    if (!isLoaded || isProcessingSSO) {
        return (
            <div className="flex h-screen w-screen items-center justify-center bg-[#fcfbf7]">
                <div className="h-8 w-8 animate-spin rounded-full border-4 border-[#059669] border-t-transparent"></div>
            </div>
        );
    }

    return (
        <>
            <SignedIn>
                {children}
            </SignedIn>
            <SignedOut>
                <Navigate to={loginPath} replace />
            </SignedOut>
        </>
    );
}
