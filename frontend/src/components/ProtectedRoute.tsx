import { SignedIn, SignedOut } from "@clerk/clerk-react";
import { Navigate } from "react-router-dom";
import { useSSO } from "../context/SSOContext";

export default function ProtectedRoute({ children }: { children: React.ReactNode }) {
    const { isProcessingSSO } = useSSO();

    // Block rendering of protected content while SSO callback is processing
    if (isProcessingSSO) {
        return null;
    }

    return (
        <>
            <SignedIn>
                {children}
            </SignedIn>
            <SignedOut>
                <Navigate to="/login" replace />
            </SignedOut>
        </>
    );
}
