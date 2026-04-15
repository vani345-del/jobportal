import { useState, useEffect } from "react";
import { useSignUp } from "@clerk/clerk-react";
import { useLocation, useNavigate } from "react-router-dom";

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

export default function VerifyEmail() {
    const { isLoaded, signUp, setActive } = useSignUp();
    const [code, setCode] = useState("");
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(false);
    const [resending, setResending] = useState(false);
    const navigate = useNavigate();
    const location = useLocation();
    const queryRedirect = sanitizeRedirectPath(new URLSearchParams(location.search).get('redirect'));
    const storedRedirect = sanitizeRedirectPath(localStorage.getItem(POST_AUTH_REDIRECT_KEY));
    const redirectTarget = queryRedirect || storedRedirect;

    const clearStoredRedirect = () => {
        localStorage.removeItem(POST_AUTH_REDIRECT_KEY);
    };

    const finalTarget = redirectTarget || '/onboarding/step-1';
    const signupLink = redirectTarget
        ? `/register?redirect=${encodeURIComponent(redirectTarget)}`
        : '/register';

    useEffect(() => {
        if (queryRedirect) {
            localStorage.setItem(POST_AUTH_REDIRECT_KEY, queryRedirect);
        }
    }, [queryRedirect]);

    useEffect(() => {
        if (isLoaded && signUp) {
            if (signUp.status === "complete") {
                clearStoredRedirect();
                navigate(finalTarget, { replace: true });
            }
        }
    }, [isLoaded, signUp, navigate, finalTarget]);

    const handleVerify = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!isLoaded || !signUp) return;

        setLoading(true);
        setError("");

        try {
            const result = await signUp.attemptEmailAddressVerification({
                code,
            });

            if (result.status === "complete") {
                await setActive({ session: result.createdSessionId });
                clearStoredRedirect();
                navigate(finalTarget, { replace: true });
            } else if (result.status === "missing_requirements") {
                setError(`Missing requirements: ${result.unverifiedFields?.join(", ") || "Please check your details"}.`);
                console.error("Missing requirements:", result);
            } else {
                setError(`Verification status: ${result.status}. Please try again.`);
            }
        } catch (err: any) {
            const firstError = err.errors?.[0];
            if (firstError?.code === "already_verified" || signUp.status === "complete") {
                if (signUp.createdSessionId) {
                    await setActive({ session: signUp.createdSessionId });
                    clearStoredRedirect();
                    navigate(finalTarget, { replace: true });
                    return;
                }
            }
            setError(firstError?.message || "An error occurred during verification.");
        } finally {
            setLoading(false);
        }
    };

    const handleResend = async () => {
        if (!isLoaded || !signUp) return;
        setResending(true);
        setError("");
        try {
            await signUp.prepareEmailAddressVerification({ strategy: "email_code" });
            alert("Verification code resent!");
        } catch (err: any) {
            setError(err.errors?.[0]?.message || "Failed to resend code.");
        } finally {
            setResending(false);
        }
    };

    if (!isLoaded) return null;

    return (
        <div
            className="flex min-h-screen items-center justify-center p-4 md:p-8 lg:p-12 font-sans relative overflow-x-hidden"
            style={{ background: 'linear-gradient(68.02deg, #F3F1E4 18.76%, #DDFFF4 98.03%)' }}
        >
            {/* Back to Sign Up Absolute Link */}
            <div className="absolute top-6 left-6 md:top-10 md:left-12">
                <button
                    onClick={() => navigate(signupLink)}
                    className="flex items-center gap-2 text-gray-700 hover:text-black font-medium transition-colors"
                >
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                        <path d="M15 19L8 12L15 5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                    Back to Sign Up
                </button>
            </div>

            <div className="w-full max-w-[320px] xs:max-w-[380px] sm:max-w-[440px] md:max-w-[480px] lg:max-w-[520px] 2xl:max-w-[600px] bg-white rounded-[24px] md:rounded-[32px] p-6 md:p-10 lg:p-12 text-center shadow-[0_10px_40px_rgba(0,0,0,0.04)] transition-all">

                {/* Header Image */}
                <div className="flex justify-center mb-4 md:mb-6">
                    <img
                        src="https://res.cloudinary.com/dinjlr7se/image/upload/v1770126562/Group_4_htgtem.png"
                        alt="Email Verification"
                        className="h-20 md:h-24 lg:h-28 object-contain"
                    />
                </div>

                <h2 className="text-xl md:text-2xl lg:text-[28px] 2xl:text-[32px] font-bold text-[#1F2937] mb-2 md:mb-4">Verify your Email Address</h2>
                <p className="text-[#6B7280] text-xs md:text-sm lg:text-base font- Jakarta transition-all font-medium mb-1">
                    Please verify your email address to continue
                </p>
                <p className="text-[#9CA3AF] text-[10px] md:text-xs lg:text-sm mb-6 md:mb-8">
                    Enter the code sent to your email
                </p>

                {error && (
                    <div className="mb-6 rounded-xl bg-red-50 border border-red-100 p-3 text-sm font-semibold text-red-600">
                        {error}
                    </div>
                )}

                <form className="space-y-4 md:space-y-6" onSubmit={handleVerify}>
                    <div className="relative">
                        <input
                            type="text"
                            required
                            maxLength={6}
                            value={code}
                            onChange={(e) => setCode(e.target.value)}
                            className="w-full rounded-xl border border-[#E5E7EB] bg-gray-50 px-4 py-3 md:py-4 lg:py-5 text-center text-xl md:text-2xl lg:text-3xl font-bold tracking-[0.5em] text-[#111827] focus:border-teal-500 focus:bg-white focus:outline-none focus:ring-4 focus:ring-teal-500/10 transition-all placeholder:tracking-normal outline-none"
                            placeholder="000000"
                        />
                    </div>

                    <button
                        type="submit"
                        disabled={loading}
                        className="w-full rounded-xl py-3 md:py-3.5 lg:py-4 text-sm md:text-base font-semibold text-white transition-all hover:opacity-90 hover:-translate-y-0.5 active:translate-y-0 disabled:opacity-50 shadow-lg"
                        style={{ backgroundColor: '#2C313C' }} // Dark button color from design
                    >
                        {loading ? "Verifying..." : "Verify Code"}
                    </button>
                </form>

                <div className="mt-6 md:mt-8 flex flex-col items-center gap-3 md:gap-4">
                    <button
                        onClick={handleResend}
                        disabled={resending}
                        className="text-sm font-medium text-gray-500 hover:text-teal-600 transition-colors disabled:opacity-50"
                    >
                        {resending ? "Resending..." : "Didn't receive a code? Resend"}
                    </button>

                    <button
                        onClick={() => navigate('/')}
                        className="flex items-center gap-2 text-teal-600 font-semibold hover:text-teal-700 transition-colors text-sm"
                    >
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                            <path d="M19 12H5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                            <path d="M12 19L5 12L12 5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                        Back to Home
                    </button>
                </div>
            </div>
        </div>
    );
}
