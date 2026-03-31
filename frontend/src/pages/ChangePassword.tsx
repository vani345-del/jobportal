import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useClerk, useReverification, useUser } from '@clerk/clerk-react';
import { isReverificationCancelledError } from '@clerk/clerk-react/errors';

type Step = 'newPassword' | 'success';

export default function ChangePassword() {
    const { user, isLoaded } = useUser();
    const { signOut } = useClerk();
    const navigate = useNavigate();
    const updatePasswordWithReverification = useReverification(async (payload: {
        currentPassword?: string;
        newPassword: string;
        signOutOfOtherSessions: boolean;
    }) => user?.updatePassword(payload));

    const [step, setStep] = useState<Step>('newPassword');
    const [newPassword, setNewPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [currentPassword, setCurrentPassword] = useState('');
    const [requiresCurrentPassword, setRequiresCurrentPassword] = useState(false);
    const [showCurrentPassword, setShowCurrentPassword] = useState(false);
    const [showPassword, setShowPassword] = useState(false);
    const [showConfirm, setShowConfirm] = useState(false);
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);
    // null = not yet determined (Clerk still loading)
    const [hasPassword, setHasPassword] = useState<boolean | null>(null);

    const userEmail = user?.primaryEmailAddress?.emailAddress || '';

    // Wait for Clerk to finish loading before deciding which step to show
    useEffect(() => {
        if (!isLoaded) return;
        if (!user) {
            navigate('/login');
            return;
        }
        const passwordEnabled = user.passwordEnabled ?? false;
        setHasPassword(passwordEnabled);
        setStep('newPassword');
    }, [isLoaded, user, navigate]);

    // Step 2 handler — calls Clerk user.updatePassword (correct API for signed-in users)
    const handleChangePassword = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');

        if (hasPassword) {
            setError('For security, use the OTP flow to change your existing password.');
            return;
        }

        if (!newPassword || !confirmPassword) {
            setError('Please fill in all fields.');
            return;
        }
        if (newPassword.length < 8) {
            setError('Password must be at least 8 characters.');
            return;
        }
        if (newPassword !== confirmPassword) {
            setError('Passwords do not match.');
            return;
        }
        if (requiresCurrentPassword && !currentPassword) {
            setError('Please enter your current password.');
            return;
        }
        if (requiresCurrentPassword && newPassword === currentPassword) {
            setError('New password must be different from your current password.');
            return;
        }

        setLoading(true);
        try {
            await updatePasswordWithReverification({
                ...(requiresCurrentPassword ? { currentPassword } : {}),
                newPassword,
                signOutOfOtherSessions: true,
            });
            setStep('success');
        } catch (err: any) {
            if (isReverificationCancelledError(err)) {
                setError('Verification was cancelled. Please try again.');
                return;
            }

            const clerkError = err?.errors?.[0];
            const code = clerkError?.code ?? '';
            const message =
                clerkError?.longMessage ||
                clerkError?.message ||
                err?.message ||
                'Failed to change password.';

            if (code === 'form_password_incorrect') {
                setCurrentPassword('');
                setRequiresCurrentPassword(true);
                setError('Current password is incorrect. Please try again.');
            } else if (code === 'form_password_pwned' || message.toLowerCase().includes('pwned')) {
                setError('This password was found in a known data breach. Please choose a different password.');
            } else if (code === 'form_password_strength_insufficient') {
                setError('Password is too weak. Use a mix of letters, numbers, and symbols.');
            } else if (message.toLowerCase().includes('additional verification')) {
                setError('Please complete the Clerk verification prompt, then try creating your password again.');
            } else if (message.toLowerCase().includes('current password')) {
                setRequiresCurrentPassword(true);
                setError('Please enter your current password and try again.');
            } else {
                setError(message);
            }
        } finally {
            setLoading(false);
        }
    };

    const startOtpChangeFlow = async () => {
        if (!userEmail) {
            setError('No email found for this account.');
            return;
        }

        setError('');
        setLoading(true);
        try {
            const params = new URLSearchParams({
                email: userEmail,
                autostart: '1',
                from: 'change-password',
            });
            await signOut({ redirectUrl: `/forgot-password?${params.toString()}` });
        } catch (err: any) {
            const message = err?.errors?.[0]?.longMessage || err?.errors?.[0]?.message || err?.message || 'Failed to start OTP flow.';
            setError(message);
            setLoading(false);
        }
    };

    const EyeBtn = ({ show, toggle }: { show: boolean; toggle: () => void }) => (
        <button
            type="button"
            tabIndex={-1}
            onClick={toggle}
            className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
        >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d={
                        show
                            ? 'M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.878 9.878L5.136 5.136m9.014 9.014L18.864 18.864M18.864 5.136L14.152 9.848m-5.32 5.32l-3.696 3.696'
                            : 'M15 12a3 3 0 11-6 0 3 3 0 016 0z M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z'
                    }
                />
            </svg>
        </button>
    );

    const LockIcon = () => (
        <div className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400">
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
            </svg>
        </div>
    );

    // Spinner while Clerk loads
    if (!isLoaded || hasPassword === null) {
        return (
            <div
                className="flex min-h-screen items-center justify-center"
                style={{ background: 'linear-gradient(68.02deg, #F3F1E4 18.76%, #DDFFF4 98.03%)' }}
            >
                <div className="w-12 h-12 rounded-full border-4 border-[#008459]/20 border-t-[#008459] animate-spin" />
            </div>
        );
    }

    return (
        <div
            className="flex min-h-screen items-center justify-center p-4 md:p-8 relative overflow-x-hidden"
            style={{ background: 'linear-gradient(68.02deg, #F3F1E4 18.76%, #DDFFF4 98.03%)' }}
        >
            {/* Back button */}
            <div className="absolute top-6 left-6 md:top-10 md:left-12">
                <button
                    onClick={() => {
                        if (step === 'success' || step === 'newPassword') {
                            navigate('/account-settings');
                        }
                    }}
                    className="flex items-center gap-2 text-gray-700 hover:text-black font-medium transition-colors text-sm"
                >
                    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                    </svg>
                    Back to Account Settings
                </button>
            </div>

            <div className="w-full max-w-[380px] sm:max-w-[440px] md:max-w-[480px] bg-white rounded-[24px] md:rounded-[32px] p-6 md:p-10 text-center shadow-[0_10px_40px_rgba(0,0,0,0.06)]">

                {/* ── STEP 2: New password ── */}
                {step === 'newPassword' && (
                    <>
                        <div className="flex justify-center mb-5">
                            <div className="w-16 h-16 rounded-full bg-[#008459]/10 flex items-center justify-center">
                                <svg className="w-8 h-8 text-[#008459]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                                </svg>
                            </div>
                        </div>
                        <h2 className="text-[22px] md:text-[26px] font-bold text-[#1F2937] mb-2 font-jakarta">
                            {hasPassword ? 'Set New Password' : 'Create a Password'}
                        </h2>
                        <p className="text-gray-500 text-sm mb-1 font-jakarta">
                            {hasPassword
                                ? 'Verify with OTP, then choose your new password'
                                : 'Add a password to your social account'}
                        </p>
                        <p className="text-gray-400 text-xs mb-6 font-jakarta">
                            {hasPassword ? `We'll ask for verification on ${userEmail}` : 'Must be at least 8 characters'}
                        </p>
                        {error && (
                            <div className="mb-4 rounded-xl bg-red-50 border border-red-100 p-3 text-sm font-semibold text-red-600 font-jakarta">
                                {error}
                            </div>
                        )}
                        {hasPassword ? (
                            <div className="text-left space-y-4">
                                <div className="rounded-xl border border-[#008459]/20 bg-[#008459]/5 p-4 text-sm text-[#0f5132] font-jakarta">
                                    We will send a one-time code to <span className="font-semibold">{userEmail}</span>.
                                    After OTP verification, you can set your new password.
                                </div>
                                <button
                                    type="button"
                                    onClick={startOtpChangeFlow}
                                    disabled={loading}
                                    className="w-full py-3.5 bg-[#2C313C] hover:bg-black text-white font-bold text-[15px] rounded-xl transition-all disabled:opacity-50 shadow-lg font-jakarta"
                                >
                                    {loading ? 'Redirecting...' : 'Send OTP and Continue'}
                                </button>
                            </div>
                        ) : (
                        <form onSubmit={handleChangePassword} className="space-y-4 text-left">
                            {requiresCurrentPassword && (
                                <div className="relative">
                                    <LockIcon />
                                    <input
                                        type={showCurrentPassword ? 'text' : 'password'}
                                        required
                                        autoComplete="current-password"
                                        value={currentPassword}
                                        onChange={(e) => { setCurrentPassword(e.target.value); setError(''); }}
                                        placeholder="Current password"
                                        className="w-full pl-12 pr-12 py-3.5 border border-gray-200 rounded-xl text-[14px] font-medium placeholder-gray-400 focus:border-[#008459] focus:outline-none focus:ring-2 focus:ring-[#008459]/10 transition-all font-jakarta bg-gray-50"
                                    />
                                    <EyeBtn show={showCurrentPassword} toggle={() => setShowCurrentPassword(p => !p)} />
                                </div>
                            )}
                            <div className="relative">
                                <LockIcon />
                                <input
                                    type={showPassword ? 'text' : 'password'}
                                    required
                                    autoComplete="new-password"
                                    value={newPassword}
                                    onChange={(e) => { setNewPassword(e.target.value); setError(''); }}
                                    placeholder="New password"
                                    className="w-full pl-12 pr-12 py-3.5 border border-gray-200 rounded-xl text-[14px] font-medium placeholder-gray-400 focus:border-[#008459] focus:outline-none focus:ring-2 focus:ring-[#008459]/10 transition-all font-jakarta bg-gray-50"
                                />
                                <EyeBtn show={showPassword} toggle={() => setShowPassword(p => !p)} />
                            </div>
                            <div className="relative">
                                <LockIcon />
                                <input
                                    type={showConfirm ? 'text' : 'password'}
                                    required
                                    autoComplete="new-password"
                                    value={confirmPassword}
                                    onChange={(e) => { setConfirmPassword(e.target.value); setError(''); }}
                                    placeholder="Confirm new password"
                                    className="w-full pl-12 pr-12 py-3.5 border border-gray-200 rounded-xl text-[14px] font-medium placeholder-gray-400 focus:border-[#008459] focus:outline-none focus:ring-2 focus:ring-[#008459]/10 transition-all font-jakarta bg-gray-50"
                                />
                                <EyeBtn show={showConfirm} toggle={() => setShowConfirm(p => !p)} />
                            </div>
                            {/* Inline mismatch hint */}
                            {confirmPassword.length > 0 && newPassword !== confirmPassword && (
                                <p className="text-xs text-red-500 -mt-2 font-jakarta">Passwords do not match</p>
                            )}
                            <button
                                type="submit"
                                disabled={loading || !newPassword || !confirmPassword}
                                className="w-full py-3.5 bg-[#2C313C] hover:bg-black text-white font-bold text-[15px] rounded-xl transition-all disabled:opacity-50 shadow-lg font-jakarta"
                            >
                                {loading
                                    ? 'Updating...'
                                    : hasPassword
                                        ? 'Change Password'
                                        : 'Create Password'}
                            </button>
                        </form>
                        )}
                    </>
                )}

                {/* ── STEP 3: Success ── */}
                {step === 'success' && (
                    <>
                        <div className="flex justify-center mb-5">
                            <div className="w-16 h-16 rounded-full bg-[#008459]/10 flex items-center justify-center">
                                <svg className="w-8 h-8 text-[#008459]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                                </svg>
                            </div>
                        </div>
                        <h2 className="text-[22px] md:text-[26px] font-bold text-[#1F2937] mb-2 font-jakarta">
                            {hasPassword ? 'Password Changed!' : 'Password Created!'}
                        </h2>
                        <p className="text-gray-500 text-sm mb-6 font-jakarta">
                            Your password has been updated. All other devices have been signed out for your security.
                        </p>
                        <button
                            onClick={() => navigate('/account-settings')}
                            className="w-full py-3.5 bg-[#2C313C] hover:bg-black text-white font-bold text-[15px] rounded-xl transition-all shadow-lg font-jakarta"
                        >
                            Back to Account Settings
                        </button>
                    </>
                )}
            </div>
        </div>
    );
}
