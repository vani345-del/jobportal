import { useState, useEffect } from 'react';
import { useSignUp } from '@clerk/clerk-react';
import { useNavigate } from 'react-router-dom';

export default function ConsultantVerifyEmail() {
    const { isLoaded, signUp, setActive } = useSignUp();
    const [code, setCode] = useState('');
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);
    const [resending, setResending] = useState(false);
    const navigate = useNavigate();

    useEffect(() => {
        if (isLoaded && signUp && signUp.status === 'complete') {
            const isAdminInvite = !!localStorage.getItem('consultant_invite_token');
            navigate(isAdminInvite ? '/dashboard' : '/signup/consultant/info');
        }
    }, [isLoaded, signUp, navigate]);

    const handleVerify = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!isLoaded || !signUp) return;
        setLoading(true);
        setError('');
        try {
            const result = await signUp.attemptEmailAddressVerification({ code });
            if (result.status === 'complete') {
                await setActive({ session: result.createdSessionId });
                // If this is an admin-invited consultant, skip the application form
                const isAdminInvite = !!localStorage.getItem('consultant_invite_token');
                navigate(isAdminInvite ? '/dashboard' : '/signup/consultant/info');
            } else if (result.status === 'missing_requirements') {
                setError(`Missing requirements: ${result.unverifiedFields?.join(', ') || 'Please check your details'}.`);
            } else {
                setError(`Verification status: ${result.status}. Please try again.`);
            }
        } catch (err: any) {
            const firstError = err.errors?.[0];
            if (firstError?.code === 'already_verified' || signUp.status === 'complete') {
                if (signUp.createdSessionId) {
                    await setActive({ session: signUp.createdSessionId });
                    const isAdminInvite = !!localStorage.getItem('consultant_invite_token');
                    navigate(isAdminInvite ? '/dashboard' : '/signup/consultant/info');
                    return;
                }
            }
            setError(firstError?.message || 'An error occurred during verification.');
        } finally {
            setLoading(false);
        }
    };

    const handleResend = async () => {
        if (!isLoaded || !signUp) return;
        setResending(true);
        setError('');
        try {
            await signUp.prepareEmailAddressVerification({ strategy: 'email_code' });
            alert('Verification code resent!');
        } catch (err: any) {
            setError(err.errors?.[0]?.message || 'Failed to resend code.');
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
            <div className="absolute top-6 left-6 md:top-10 md:left-12">
                <button
                    onClick={() => navigate('/signup/consultant')}
                    className="flex items-center gap-2 text-gray-700 hover:text-black font-medium transition-colors"
                >
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                        <path d="M15 19L8 12L15 5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                    Back to Sign Up
                </button>
            </div>

            <div className="w-full max-w-[320px] xs:max-w-[380px] sm:max-w-[440px] md:max-w-[480px] lg:max-w-[520px] 2xl:max-w-[600px] bg-white rounded-[24px] md:rounded-[32px] p-6 md:p-10 lg:p-12 text-center shadow-[0_10px_40px_rgba(0,0,0,0.04)] transition-all">
                <div className="flex justify-center mb-4 md:mb-6">
                    <img
                        src="https://res.cloudinary.com/dinjlr7se/image/upload/v1770126562/Group_4_htgtem.png"
                        alt="Email Verification"
                        className="h-20 md:h-24 lg:h-28 object-contain"
                    />
                </div>

                <h2 className="text-xl md:text-2xl lg:text-[28px] 2xl:text-[32px] font-bold text-[#1F2937] mb-2 md:mb-4">Verify your Email Address</h2>
                <p className="text-[#6B7280] text-xs md:text-sm lg:text-base font-medium font-jakarta mb-1">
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
                            value={code}
                            onChange={e => setCode(e.target.value)}
                            placeholder="Enter verification code"
                            maxLength={6}
                            className="w-full px-4 py-3 md:py-4 border-2 border-gray-200 rounded-xl text-base md:text-lg font-bold text-center tracking-[0.3em] focus:border-[#008459] focus:outline-none transition-all bg-gray-50"
                            required
                        />
                    </div>

                    <button
                        type="submit"
                        disabled={loading}
                        className="w-full py-3 md:py-4 rounded-xl font-bold text-sm md:text-base text-white transition-all disabled:opacity-60"
                        style={{ backgroundColor: '#008459' }}
                    >
                        {loading ? (
                            <span className="flex items-center justify-center gap-2">
                                <span className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                                Verifying...
                            </span>
                        ) : 'Verify Email'}
                    </button>
                </form>

                <p className="mt-6 text-xs md:text-sm text-[#9CA3AF]">
                    Didn't receive the code?{' '}
                    <button
                        onClick={handleResend}
                        disabled={resending}
                        className="text-[#008459] font-semibold hover:underline disabled:opacity-50"
                    >
                        {resending ? 'Resending...' : 'Resend'}
                    </button>
                </p>
            </div>
        </div>
    );
}
