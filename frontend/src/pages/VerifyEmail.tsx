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
                navigate("/");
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
                    navigate("/");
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
        <div className="flex min-h-screen bg-[#FDFCF7] items-center justify-center p-6 lg:p-12 font-sans">
            <div className="w-full max-w-[480px] bg-white rounded-[40px] p-10 lg:p-14 shadow-[0_10px_50px_rgba(0,0,0,0.04)] border border-black/[0.05] text-center">

                <div className="w-20 h-20 bg-panda-green/10 rounded-full flex items-center justify-center mx-auto mb-8">
                    <svg className="w-10 h-10 text-panda-green" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                    </svg>
                </div>

                <h2 className="text-[32px] font-bold text-[#111827] mb-2 uppercase tracking-tight">Verify Email</h2>
                <p className="text-[#6B7280] text-[15px] font-medium leading-relaxed mb-10">
                    Enter the 6-digit verification code sent to your email to activate your account.
                </p>

                {error && (
                    <div className="mb-6 rounded-2xl bg-red-50 border border-red-100 p-4 text-xs font-semibold text-red-600">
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
                            className="w-full rounded-2xl border border-[#E5E7EB] bg-[#F9FAFB]/50 px-4 py-5 text-center text-[32px] font-black tracking-[0.4em] text-[#111827] focus:border-panda-green focus:bg-white focus:outline-none focus:ring-4 focus:ring-panda-green/5 transition-all outline-none"
                            placeholder="000000"
                        />
                    </div>

                    <button
                        type="submit"
                        disabled={loading}
                        style={{ background: 'var(--bg-button-primary)' }}
                        className="w-full rounded-2xl py-4 text-base font-bold text-white shadow-xl shadow-gray-900/10 transition-all hover:opacity-90 hover:-translate-y-0.5 active:translate-y-0 disabled:opacity-50"
                    >
                        {loading ? "Verifying..." : "Verify Code"}
                    </button>
                </form>

                <div className="mt-10 pt-10 border-t border-[#F3F4F6]">
                    <button
                        onClick={handleResend}
                        disabled={resending}
                        className="text-sm font-bold text-panda-green hover:underline flex items-center justify-center gap-2 mx-auto disabled:opacity-50"
                    >
                        {resending ? "Resending..." : "Didn't receive a code? Resend"}
                    </button>
                </div>
            </div>
        </div>
    );
}
