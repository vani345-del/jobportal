import { useState, useEffect } from "react";
import { useSignUp } from "@clerk/clerk-react";
import { useNavigate } from "react-router-dom";

export default function VerifyEmail() {
    const { isLoaded, signUp, setActive } = useSignUp();
    const [code, setCode] = useState("");
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(false);
    const [resending, setResending] = useState(false);
    const navigate = useNavigate();

    useEffect(() => {
        if (isLoaded && signUp) {
            if (signUp.status === "complete") {
                navigate("/");
            }
        }
    }, [isLoaded, signUp, navigate]);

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
                // New users go to onboarding
                navigate("/onboarding/step-1");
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
                    // New users go to onboarding
                    navigate("/onboarding/step-1");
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
            className="flex min-h-screen items-center justify-center p-6 lg:p-12 font-sans relative"
            style={{ background: 'linear-gradient(68.02deg, #F3F1E4 18.76%, #DDFFF4 98.03%)' }}
        >
            {/* Back to Sign Up Absolute Link */}
            <div className="absolute top-6 left-6 md:top-10 md:left-12">
                <button
                    onClick={() => navigate('/register')}
                    className="flex items-center gap-2 text-gray-700 hover:text-black font-medium transition-colors"
                >
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                        <path d="M15 19L8 12L15 5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                    Back to Sign Up
                </button>
            </div>

            <div className="w-full max-w-[600px] bg-white rounded-[32px] p-8 md:p-12 lg:p-16 text-center shadow-[0_10px_40px_rgba(0,0,0,0.04)]">

                {/* Header Image */}
                <div className="flex justify-center mb-6">
                    <img
                        src="https://res.cloudinary.com/dinjlr7se/image/upload/v1770126562/Group_4_htgtem.png"
                        alt="Email Verification"
                        className="h-24 md:h-28 object-contain"
                    />
                </div>

                <h2 className="text-2xl md:text-[32px] font-bold text-[#1F2937] mb-3 md:mb-4">Verify your Email Address</h2>
                <p className="text-[#6B7280] text-sm md:text-base font-medium mb-1">
                    Please verify your email address to continue
                </p>
                <p className="text-[#9CA3AF] text-xs md:text-sm mb-8">
                    Enter the code sent to your email
                </p>

                {error && (
                    <div className="mb-6 rounded-xl bg-red-50 border border-red-100 p-3 text-sm font-semibold text-red-600">
                        {error}
                    </div>
                )}

                <form className="space-y-6" onSubmit={handleVerify}>
                    <div className="relative">
                        <input
                            type="text"
                            required
                            maxLength={6}
                            value={code}
                            onChange={(e) => setCode(e.target.value)}
                            className="w-full rounded-xl border border-[#E5E7EB] bg-gray-50 px-4 py-4 md:py-5 text-center text-2xl md:text-3xl font-bold tracking-[0.5em] text-[#111827] focus:border-teal-500 focus:bg-white focus:outline-none focus:ring-4 focus:ring-teal-500/10 transition-all placeholder:tracking-normal outline-none"
                            placeholder="000000"
                        />
                    </div>

                    <button
                        type="submit"
                        disabled={loading}
                        className="w-full rounded-xl py-3.5 md:py-4 text-base font-semibold text-white transition-all hover:opacity-90 hover:-translate-y-0.5 active:translate-y-0 disabled:opacity-50 shadow-lg"
                        style={{ backgroundColor: '#2C313C' }} // Dark button color from design
                    >
                        {loading ? "Verifying..." : "Verify Code"}
                    </button>
                </form>

                <div className="mt-8 flex flex-col items-center gap-4">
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
