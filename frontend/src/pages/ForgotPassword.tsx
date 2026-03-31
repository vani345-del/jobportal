import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useSignIn } from '@clerk/clerk-react';

type Step = 'email' | 'code' | 'newPassword' | 'success';

export default function ForgotPassword() {
    const { isLoaded, signIn, setActive } = useSignIn();
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    const autoStartedRef = useRef(false);

    const [step, setStep] = useState<Step>('email');
    const [email, setEmail] = useState('');
    const [code, setCode] = useState('');
    const [newPassword, setNewPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [showConfirm, setShowConfirm] = useState(false);
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        const prefilledEmail = searchParams.get('email') || '';
        if (prefilledEmail) {
            setEmail(prefilledEmail);
        }
    }, [searchParams]);

    useEffect(() => {
        if (!isLoaded || autoStartedRef.current) return;

        const shouldAutoStart = searchParams.get('autostart') === '1';
        const prefilledEmail = searchParams.get('email') || '';
        if (!shouldAutoStart || !prefilledEmail) return;

        autoStartedRef.current = true;
        const runAutoStart = async () => {
            setError('');
            setLoading(true);
            try {
                await signIn.create({ strategy: 'reset_password_email_code', identifier: prefilledEmail });
                setStep('code');
            } catch (err: any) {
                setError(err.errors?.[0]?.message || 'Failed to send reset code.');
                setStep('email');
            } finally {
                setLoading(false);
            }
        };

        void runAutoStart();
    }, [isLoaded, searchParams, signIn]);

    const handleSendCode = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!isLoaded) return;
        setError(''); setLoading(true);
        try {
            await signIn.create({ strategy: 'reset_password_email_code', identifier: email });
            setStep('code');
        } catch (err: any) {
            setError(err.errors?.[0]?.message || 'Failed to send reset code.');
        } finally { setLoading(false); }
    };

    const handleVerifyCode = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!isLoaded) return;
        setError(''); setLoading(true);
        try {
            const result = await signIn.attemptFirstFactor({ strategy: 'reset_password_email_code', code });
            if (result.status === 'needs_new_password') {
                setStep('newPassword');
            } else {
                setError('Unexpected response. Please try again.');
            }
        } catch (err: any) {
            setError(err.errors?.[0]?.message || 'Invalid code. Please try again.');
        } finally { setLoading(false); }
    };

    const handleResetPassword = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!isLoaded) return;
        if (newPassword !== confirmPassword) { setError('Passwords do not match.'); return; }
        if (newPassword.length < 8) { setError('Password must be at least 8 characters.'); return; }
        setError(''); setLoading(true);
        try {
            console.log('[ForgotPassword] Attempting to reset password');
            const result = await signIn.resetPassword({ password: newPassword });

            console.log('[ForgotPassword] Reset password result:', {
                status: result.status,
                createdSessionId: result.createdSessionId,
                hasSession: !!result.createdSessionId
            });

            if (result.status === 'complete') {
                await setActive({ session: result.createdSessionId });
                console.log('[ForgotPassword] Session activated successfully');

                try {
                    await fetch(`${import.meta.env.VITE_API_URL || ''}/auth/sync`, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        credentials: 'include',
                    });
                    console.log('[ForgotPassword] Backend sync completed');
                } catch (syncErr) {
                    console.warn('[ForgotPassword] Backend sync failed (non-blocking):', syncErr);
                }
                setStep('success');
            } else {
                console.error('[ForgotPassword] Unexpected status:', result.status);
                setError('Password reset incomplete. Please try again.');
            }
        } catch (err: any) {
            console.error('[ForgotPassword] Reset password error:', err);
            setError(err.errors?.[0]?.message || 'Failed to reset password.');
        } finally { setLoading(false); }
    };

    const EyeBtn = ({ show, toggle }: { show: boolean; toggle: () => void }) => (
        <button type="button" onClick={toggle} className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                    d={show
                        ? 'M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.878 9.878L5.136 5.136m9.014 9.014L18.864 18.864M18.864 5.136L14.152 9.848m-5.32 5.32l-3.696 3.696'
                        : 'M15 12a3 3 0 11-6 0 3 3 0 016 0z M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z'}
                />
            </svg>
        </button>
    );

    const steps: Step[] = ['email', 'code', 'newPassword'];
    const stepIdx = steps.indexOf(step);

    return (
        <div
            className="flex min-h-screen items-center justify-center p-4 md:p-8 relative overflow-x-hidden"
            style={{ background: 'linear-gradient(68.02deg, #F3F1E4 18.76%, #DDFFF4 98.03%)' }}
        >
            {/* Back button */}
            <div className="absolute top-6 left-6 md:top-10 md:left-12">
                <button
                    onClick={() => step === 'email' ? navigate('/login') : setStep(steps[Math.max(0, stepIdx - 1)])}
                    className="flex items-center gap-2 text-gray-700 hover:text-black font-medium transition-colors text-sm"
                >
                    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                    </svg>
                    {step === 'email' ? 'Back to Login' : 'Back'}
                </button>
            </div>

            <div className="w-full max-w-[380px] sm:max-w-[440px] md:max-w-[480px] bg-white rounded-[24px] md:rounded-[32px] p-6 md:p-10 text-center shadow-[0_10px_40px_rgba(0,0,0,0.06)]">

                {/* Step: Email */}
                {step === 'email' && (
                    <>
                        <div className="flex justify-center mb-5">
                            <div className="w-16 h-16 rounded-full bg-[#008459]/10 flex items-center justify-center">
                                <svg className="w-8 h-8 text-[#008459]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                                </svg>
                            </div>
                        </div>
                        <h2 className="text-[22px] md:text-[26px] font-bold text-[#1F2937] mb-2 font-jakarta">Forgot Password?</h2>
                        <p className="text-gray-500 text-sm mb-1 font-jakarta">No worries! Enter your registered email</p>
                        <p className="text-gray-400 text-xs mb-6 font-jakarta">We'll send a 6-digit reset code to your inbox</p>
                        {error && <div className="mb-4 rounded-xl bg-red-50 border border-red-100 p-3 text-sm font-semibold text-red-600 font-jakarta">{error}</div>}
                        <form onSubmit={handleSendCode} className="space-y-4 text-left">
                            <div className="relative">
                                <div className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400">
                                    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                                    </svg>
                                </div>
                                <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)}
                                    placeholder="Enter your email address"
                                    className="w-full pl-12 pr-4 py-3.5 border border-gray-200 rounded-xl text-[14px] font-medium placeholder-gray-400 focus:border-[#008459] focus:outline-none focus:ring-2 focus:ring-[#008459]/10 transition-all font-jakarta bg-gray-50" />
                            </div>
                            <button type="submit" disabled={loading}
                                className="w-full py-3.5 bg-[#2C313C] hover:bg-black text-white font-bold text-[15px] rounded-xl transition-all disabled:opacity-50 shadow-lg font-jakarta">
                                {loading ? 'Sending...' : 'Send Reset Code'}
                            </button>
                        </form>
                        <p className="mt-5 text-[13px] text-gray-500 font-jakarta">
                            Remember your password? <Link to="/login" className="text-[#008459] font-bold hover:underline">Sign In</Link>
                        </p>
                    </>
                )}

                {/* Step: Code */}
                {step === 'code' && (
                    <>
                        <div className="flex justify-center mb-5">
                            <img
                                src="https://res.cloudinary.com/dinjlr7se/image/upload/v1770126562/Group_4_htgtem.png"
                                alt="Check Email"
                                className="h-20 md:h-24 object-contain"
                            />
                        </div>
                        <h2 className="text-[22px] md:text-[26px] font-bold text-[#1F2937] mb-2 font-jakarta">Check Your Email</h2>
                        <p className="text-gray-500 text-sm mb-1 font-jakarta">We sent a 6-digit code to</p>
                        <p className="text-[#008459] font-bold text-sm mb-6 font-jakarta">{email}</p>
                        {error && <div className="mb-4 rounded-xl bg-red-50 border border-red-100 p-3 text-sm font-semibold text-red-600 font-jakarta">{error}</div>}
                        <form onSubmit={handleVerifyCode} className="space-y-4">
                            <input
                                type="text"
                                required
                                maxLength={6}
                                value={code}
                                onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                                placeholder="000000"
                                className="w-full rounded-xl border border-gray-200 bg-gray-50 px-4 py-4 text-center text-2xl md:text-3xl font-bold tracking-[0.5em] text-[#111827] focus:border-[#008459] focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#008459]/10 transition-all placeholder:tracking-normal"
                            />
                            <button type="submit" disabled={loading || code.length < 6}
                                className="w-full py-3.5 bg-[#2C313C] hover:bg-black text-white font-bold text-[15px] rounded-xl transition-all disabled:opacity-50 shadow-lg font-jakarta">
                                {loading ? 'Verifying...' : 'Verify Code'}
                            </button>
                        </form>
                        <button onClick={() => { setStep('email'); setError(''); setCode(''); }}
                            className="mt-4 text-sm text-gray-500 hover:text-gray-700 font-jakarta font-medium">
                            Didn't receive a code? <span className="text-[#008459] font-bold">Resend</span>
                        </button>
                    </>
                )}

                {/* Step: New Password */}
                {step === 'newPassword' && (
                    <>
                        <div className="flex justify-center mb-5">
                            <div className="w-16 h-16 rounded-full bg-[#008459]/10 flex items-center justify-center">
                                <svg className="w-8 h-8 text-[#008459]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                                </svg>
                            </div>
                        </div>
                        <h2 className="text-[22px] md:text-[26px] font-bold text-[#1F2937] mb-2 font-jakarta">Set New Password</h2>
                        <p className="text-gray-500 text-sm mb-1 font-jakarta">Choose a strong password for your account</p>
                        <p className="text-gray-400 text-xs mb-6 font-jakarta">Must be at least 8 characters</p>
                        {error && <div className="mb-4 rounded-xl bg-red-50 border border-red-100 p-3 text-sm font-semibold text-red-600 font-jakarta">{error}</div>}
                        <form onSubmit={handleResetPassword} className="space-y-4 text-left">
                            <div className="relative">
                                <div className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400">
                                    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                                    </svg>
                                </div>
                                <input type={showPassword ? 'text' : 'password'} required value={newPassword}
                                    onChange={(e) => setNewPassword(e.target.value)} placeholder="New Password"
                                    className="w-full pl-12 pr-12 py-3.5 border border-gray-200 rounded-xl text-[14px] font-medium placeholder-gray-400 focus:border-[#008459] focus:outline-none focus:ring-2 focus:ring-[#008459]/10 transition-all font-jakarta bg-gray-50" />
                                <EyeBtn show={showPassword} toggle={() => setShowPassword(!showPassword)} />
                            </div>
                            <div className="relative">
                                <div className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400">
                                    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                                    </svg>
                                </div>
                                <input type={showConfirm ? 'text' : 'password'} required value={confirmPassword}
                                    onChange={(e) => setConfirmPassword(e.target.value)} placeholder="Confirm New Password"
                                    className="w-full pl-12 pr-12 py-3.5 border border-gray-200 rounded-xl text-[14px] font-medium placeholder-gray-400 focus:border-[#008459] focus:outline-none focus:ring-2 focus:ring-[#008459]/10 transition-all font-jakarta bg-gray-50" />
                                <EyeBtn show={showConfirm} toggle={() => setShowConfirm(!showConfirm)} />
                            </div>
                            <button type="submit" disabled={loading}
                                className="w-full py-3.5 bg-[#2C313C] hover:bg-black text-white font-bold text-[15px] rounded-xl transition-all disabled:opacity-50 shadow-lg font-jakarta">
                                {loading ? 'Resetting...' : 'Reset Password'}
                            </button>
                        </form>
                    </>
                )}

                {/* Step: Success */}
                {step === 'success' && (
                    <>
                        <div className="flex justify-center mb-5">
                            <div className="w-16 h-16 rounded-full bg-[#008459]/10 flex items-center justify-center">
                                <svg className="w-8 h-8 text-[#008459]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                                </svg>
                            </div>
                        </div>
                        <h2 className="text-[22px] md:text-[26px] font-bold text-[#1F2937] mb-2 font-jakarta">Password Reset!</h2>
                        <p className="text-gray-500 text-sm mb-6 font-jakarta">Your password has been updated successfully. You can now sign in.</p>
                        <button onClick={() => navigate('/dashboard')}
                            className="w-full py-3.5 bg-[#2C313C] hover:bg-black text-white font-bold text-[15px] rounded-xl transition-all shadow-lg font-jakarta">
                            Go to Dashboard
                        </button>
                    </>
                )}

                {/* Step dots indicator */}
                {step !== 'success' && (
                    <div className="flex justify-center gap-2 mt-6">
                        {steps.map((s, i) => (
                            <div key={s} className={`h-1.5 rounded-full transition-all ${i === stepIdx ? 'w-6 bg-[#008459]' : i < stepIdx ? 'w-3 bg-[#008459]/40' : 'w-3 bg-gray-200'}`} />
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
}
