import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useUser } from '@clerk/clerk-react';

type Step = 'currentPassword' | 'newPassword' | 'success';

export default function ChangePassword() {
    const { user } = useUser();
    const navigate = useNavigate();

    const [step, setStep] = useState<Step>('currentPassword');
    const [currentPassword, setCurrentPassword] = useState('');
    const [newPassword, setNewPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [showCurrentPassword, setShowCurrentPassword] = useState(false);
    const [showPassword, setShowPassword] = useState(false);
    const [showConfirm, setShowConfirm] = useState(false);
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);
    const [hasPassword, setHasPassword] = useState(false);

    const userEmail = user?.primaryEmailAddress?.emailAddress || '';

    useEffect(() => {
        const passwordEnabled = user?.passwordEnabled || false;
        setHasPassword(passwordEnabled);

        // If user doesn't have a password (Google/LinkedIn signup), skip to new password
        if (!passwordEnabled) {
            setStep('newPassword');
        }
    }, [user]);

    const handleVerifyCurrentPassword = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');

        // Just move to next step - we'll verify the password when actually changing it
        setStep('newPassword');
    };

    const handleChangePassword = async (e: React.FormEvent) => {
        e.preventDefault();
        if (newPassword !== confirmPassword) {
            setError('Passwords do not match.');
            return;
        }
        if (newPassword.length < 8) {
            setError('Password must be at least 8 characters.');
            return;
        }
        if (hasPassword && newPassword === currentPassword) {
            setError('New password must be different from current password.');
            return;
        }

        setError('');
        setLoading(true);
        try {
            if (hasPassword) {
                await user?.updatePassword({
                    currentPassword: currentPassword,
                    newPassword: newPassword,
                    signOutOfOtherSessions: false
                });
            } else {
                await user?.updatePassword({
                    newPassword: newPassword,
                    signOutOfOtherSessions: false
                });
            }
            setStep('success');
        } catch (err: any) {
            console.error('[ChangePassword] Change password error:', err);

            let errorMessage = 'Failed to change password.';
            if (err.errors && err.errors.length > 0) {
                const error = err.errors[0];
                if (error.code === 'form_password_incorrect') {
                    errorMessage = 'Current password is incorrect. Please try again.';
                } else {
                    errorMessage = error.longMessage || error.message || errorMessage;
                }
            } else if (err.message) {
                errorMessage = err.message;
            }

            setError(errorMessage);
        } finally {
            setLoading(false);
        }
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

    const steps: Step[] = hasPassword ? ['currentPassword', 'newPassword'] : ['newPassword'];
    const stepIdx = steps.indexOf(step);

    return (
        <div
            className="flex min-h-screen items-center justify-center p-4 md:p-8 relative overflow-x-hidden"
            style={{ background: 'linear-gradient(68.02deg, #F3F1E4 18.76%, #DDFFF4 98.03%)' }}
        >
            <div className="absolute top-6 left-6 md:top-10 md:left-12">
                <button
                    onClick={() => {
                        if (step === 'currentPassword' || (step === 'newPassword' && !hasPassword)) {
                            navigate('/account-settings');
                        } else if (step === 'newPassword' && hasPassword) {
                            setStep('currentPassword');
                        }
                    }}
                    className="flex items-center gap-2 text-gray-700 hover:text-black font-medium transition-colors text-sm"
                >
                    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                    </svg>
                    {(step === 'currentPassword' || (step === 'newPassword' && !hasPassword)) ? 'Back to Account Settings' : 'Back'}
                </button>
            </div>

            <div className="w-full max-w-[380px] sm:max-w-[440px] md:max-w-[480px] bg-white rounded-[24px] md:rounded-[32px] p-6 md:p-10 text-center shadow-[0_10px_40px_rgba(0,0,0,0.06)]">

                {/* Step 1: Current Password */}
                {step === 'currentPassword' && hasPassword && (
                    <>
                        <div className="flex justify-center mb-5">
                            <div className="w-16 h-16 rounded-full bg-[#008459]/10 flex items-center justify-center">
                                <svg className="w-8 h-8 text-[#008459]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                                </svg>
                            </div>
                        </div>
                        <h2 className="text-[22px] md:text-[26px] font-bold text-[#1F2937] mb-2 font-jakarta">Change Password</h2>
                        <p className="text-gray-500 text-sm mb-1 font-jakarta">Verify your current password to continue</p>
                        <p className="text-gray-400 text-xs mb-6 font-jakarta">For account: {userEmail}</p>
                        {error && <div className="mb-4 rounded-xl bg-red-50 border border-red-100 p-3 text-sm font-semibold text-red-600 font-jakarta">{error}</div>}
                        <form onSubmit={handleVerifyCurrentPassword} className="space-y-4 text-left">
                            <div className="relative">
                                <div className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400">
                                    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                                    </svg>
                                </div>
                                <input
                                    type={showCurrentPassword ? 'text' : 'password'}
                                    required
                                    value={currentPassword}
                                    onChange={(e) => setCurrentPassword(e.target.value)}
                                    placeholder="Enter current password"
                                    className="w-full pl-12 pr-12 py-3.5 border border-gray-200 rounded-xl text-[14px] font-medium placeholder-gray-400 focus:border-[#008459] focus:outline-none focus:ring-2 focus:ring-[#008459]/10 transition-all font-jakarta bg-gray-50"
                                />
                                <EyeBtn show={showCurrentPassword} toggle={() => setShowCurrentPassword(!showCurrentPassword)} />
                            </div>
                            <button type="submit" disabled={loading || !currentPassword}
                                className="w-full py-3.5 bg-[#2C313C] hover:bg-black text-white font-bold text-[15px] rounded-xl transition-all disabled:opacity-50 shadow-lg font-jakarta">
                                Continue
                            </button>
                        </form>
                    </>
                )}

                {/* Step 2: New Password */}
                {step === 'newPassword' && (
                    <>
                        <div className="flex justify-center mb-5">
                            <div className="w-16 h-16 rounded-full bg-[#008459]/10 flex items-center justify-center">
                                <svg className="w-8 h-8 text-[#008459]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                                </svg>
                            </div>
                        </div>
                        <h2 className="text-[22px] md:text-[26px] font-bold text-[#1F2937] mb-2 font-jakarta">{hasPassword ? 'Set New Password' : 'Create Password'}</h2>
                        <p className="text-gray-500 text-sm mb-1 font-jakarta">Choose a strong password for your account</p>
                        <p className="text-gray-400 text-xs mb-6 font-jakarta">Must be at least 8 characters</p>
                        {error && <div className="mb-4 rounded-xl bg-red-50 border border-red-100 p-3 text-sm font-semibold text-red-600 font-jakarta">{error}</div>}
                        <form onSubmit={handleChangePassword} className="space-y-4 text-left">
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
                                {loading ? 'Changing...' : 'Change Password'}
                            </button>
                        </form>
                    </>
                )}

                {/* Step 3: Success */}
                {step === 'success' && (
                    <>
                        <div className="flex justify-center mb-5">
                            <div className="w-16 h-16 rounded-full bg-[#008459]/10 flex items-center justify-center">
                                <svg className="w-8 h-8 text-[#008459]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                                </svg>
                            </div>
                        </div>
                        <h2 className="text-[22px] md:text-[26px] font-bold text-[#1F2937] mb-2 font-jakarta">Password Changed!</h2>
                        <p className="text-gray-500 text-sm mb-6 font-jakarta">Your password has been updated successfully. Clerk will send you a confirmation email.</p>
                        <button onClick={() => navigate('/account-settings')}
                            className="w-full py-3.5 bg-[#2C313C] hover:bg-black text-white font-bold text-[15px] rounded-xl transition-all shadow-lg font-jakarta">
                            Back to Account Settings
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
