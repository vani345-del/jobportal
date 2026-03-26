import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth, useSignIn, useUser } from '@clerk/clerk-react';
import { useDispatch, useSelector } from 'react-redux';
import { ArrowLeft, CheckCircle2, Linkedin, Lock, Mail, Upload, UserRound } from 'lucide-react';
import axios from 'axios';
import DashboardNavbar from '../../components/layout/DashboardNavbar';
import type { RootState, AppDispatch } from '../../store';
import { fetchUserProfile } from '../../store/slices/profile/userSlice';
import { useToast } from '../../context/ToastContext';
import { API_ENDPOINTS, getApiUrl } from '../../config/api';

type AccountFormData = {
    first_name: string;
    last_name: string;
};

type PasswordResetStep = 'email' | 'code' | 'newPassword';

type ToggleProps = {
    value: boolean;
    onChange: (value: boolean) => void;
};

function Toggle({ value, onChange }: ToggleProps) {
    return (
        <button
            type="button"
            aria-pressed={value}
            onClick={() => onChange(!value)}
            className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${value ? 'bg-[#059669]' : 'bg-gray-300'}`}
        >
            <span
                className={`pointer-events-none absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${value ? 'translate-x-5' : 'translate-x-0'}`}
            />
        </button>
    );
}

export default function AccountSettings() {
    const navigate = useNavigate();
    const dispatch = useDispatch<AppDispatch>();
    const { getToken } = useAuth();
    const { isLoaded: signInLoaded, signIn, setActive } = useSignIn();
    const { user } = useUser();
    const { showToast } = useToast();
    const avatarInputRef = useRef<HTMLInputElement>(null);

    const profile = useSelector((state: RootState) => state.user.profile);

    const [isSaving, setIsSaving] = useState(false);
    const [isAvatarUploading, setIsAvatarUploading] = useState(false);
    const [isChangingPassword, setIsChangingPassword] = useState(false);
    const [formData, setFormData] = useState<AccountFormData>({
        first_name: '',
        last_name: '',
    });
    const [passwordStep, setPasswordStep] = useState<PasswordResetStep>('email');
    const [passwordForm, setPasswordForm] = useState({
        verification_code: '',
        new_password: '',
        confirm_password: '',
    });

    const [notifEmail, setNotifEmail] = useState(true);
    const [notifWeekly, setNotifWeekly] = useState(true);
    const [notifApplicants, setNotifApplicants] = useState(true);
    const [notifMarketing, setNotifMarketing] = useState(true);

    useEffect(() => {
        const loadProfile = async () => {
            const token = await getToken();
            if (!token) return;
            dispatch(fetchUserProfile({ token }));
        };
        loadProfile();
    }, [dispatch, getToken]);

    useEffect(() => {
        if (!profile) return;
        setFormData({
            first_name: profile.first_name || '',
            last_name: profile.last_name || '',
        });
    }, [profile]);

    const providers = useMemo(() => {
        const collected: string[] = [];
        const externalAccounts = ((user as any)?.externalAccounts || []) as Array<{ provider?: string }>;
        externalAccounts.forEach((account) => {
            if (account.provider) collected.push(String(account.provider).toLowerCase());
        });
        const primaryProvider = String((user as any)?.primaryExternalAccount?.provider || '').toLowerCase();
        if (primaryProvider) collected.push(primaryProvider);
        return collected;
    }, [user]);

    const googleConnected = profile?.is_google === true || profile?.isGoogle === true || providers.some((p) => p.includes('google'));
    const linkedinConnected = profile?.is_linkedin === true || profile?.isLinkedin === true || profile?.isLinked === true || providers.some((p) => p.includes('linkedin'));

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const { name, value } = e.target;
        setFormData((prev) => ({ ...prev, [name]: value }));
    };

    const saveProfile = async () => {
        try {
            setIsSaving(true);
            const token = await getToken();
            if (!token) return;

            await axios.patch(
                getApiUrl(API_ENDPOINTS.users.me),
                {
                    first_name: formData.first_name.trim(),
                    last_name: formData.last_name.trim(),
                },
                { headers: { Authorization: `Bearer ${token}` } }
            );

            await dispatch(fetchUserProfile({ token })).unwrap();
            showToast('Account settings updated successfully');
        } catch (error) {
            console.error('Account settings update error:', error);
            showToast('Failed to update account settings');
        } finally {
            setIsSaving(false);
        }
    };

    const handleAvatarUploadClick = () => {
        if (isAvatarUploading) return;
        avatarInputRef.current?.click();
    };

    const handleAvatarChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        if (!file) return;

        try {
            setIsAvatarUploading(true);
            const token = await getToken();
            if (!token) return;

            const cloudName = import.meta.env.VITE_CLOUDINARY_CLOUD_NAME;
            const uploadPreset = import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET;

            if (!cloudName || !uploadPreset) {
                showToast('Cloudinary is not configured for uploads');
                return;
            }

            const uploadData = new FormData();
            uploadData.append('file', file);
            uploadData.append('upload_preset', uploadPreset);

            const uploadResponse = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/image/upload`, {
                method: 'POST',
                body: uploadData,
            });

            if (!uploadResponse.ok) {
                throw new Error(`Cloudinary upload failed (HTTP ${uploadResponse.status})`);
            }

            const uploadPayload = await uploadResponse.json();
            const avatarUrl = uploadPayload?.secure_url as string | undefined;

            if (!avatarUrl) {
                throw new Error('Cloudinary did not return a secure URL');
            }

            await axios.patch(
                getApiUrl(API_ENDPOINTS.users.me),
                { avatar: avatarUrl },
                { headers: { Authorization: `Bearer ${token}` } }
            );

            await dispatch(fetchUserProfile({ token })).unwrap();
            showToast('Profile picture updated successfully');
        } catch (error) {
            console.error('Avatar upload error:', error);
            showToast('Failed to upload profile picture');
        } finally {
            setIsAvatarUploading(false);
            event.target.value = '';
        }
    };

    const removeAvatar = async () => {
        try {
            setIsSaving(true);
            const token = await getToken();
            if (!token) return;

            await axios.patch(
                getApiUrl(API_ENDPOINTS.users.me),
                { avatar: '' },
                { headers: { Authorization: `Bearer ${token}` } }
            );

            await dispatch(fetchUserProfile({ token })).unwrap();
            showToast('Profile picture removed');
        } catch (error) {
            console.error('Avatar remove error:', error);
            showToast('Failed to remove profile picture');
        } finally {
            setIsSaving(false);
        }
    };

    const handlePasswordFieldChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const { name, value } = e.target;
        setPasswordForm((prev) => ({ ...prev, [name]: value }));
    };

    const getAccountEmail = () => {
        return (
            profile?.email ||
            user?.primaryEmailAddress?.emailAddress ||
            ''
        );
    };

    const handleSendResetCode = async () => {
        if (!signInLoaded || !signIn) {
            showToast('Authentication is still loading. Please try again.');
            return;
        }

        const email = getAccountEmail();
        if (!email) {
            showToast('No account email found. Please sign in again.');
            return;
        }

        try {
            setIsChangingPassword(true);
            await signIn.create({ strategy: 'reset_password_email_code', identifier: email });
            setPasswordStep('code');
            showToast('Verification code sent to your email');
        } catch (error: any) {
            console.error('Send password reset code error:', error);
            const message =
                error?.errors?.[0]?.longMessage ||
                error?.errors?.[0]?.message ||
                error?.message ||
                'Failed to send verification code';
            showToast(message);
        } finally {
            setIsChangingPassword(false);
        }
    };

    const handleVerifyResetCode = async () => {
        if (!signInLoaded || !signIn) {
            showToast('Authentication is still loading. Please try again.');
            return;
        }

        if (!passwordForm.verification_code || passwordForm.verification_code.length < 6) {
            showToast('Please enter the 6-digit verification code');
            return;
        }

        try {
            setIsChangingPassword(true);
            const result = await signIn.attemptFirstFactor({
                strategy: 'reset_password_email_code',
                code: passwordForm.verification_code,
            });

            if (result.status === 'needs_new_password') {
                setPasswordStep('newPassword');
                showToast('Code verified. Set your new password.');
                return;
            }

            showToast('Verification incomplete. Please try again.');
        } catch (error: any) {
            console.error('Verify password reset code error:', error);
            const message =
                error?.errors?.[0]?.longMessage ||
                error?.errors?.[0]?.message ||
                error?.message ||
                'Invalid verification code';
            showToast(message);
        } finally {
            setIsChangingPassword(false);
        }
    };

    const handleChangePassword = async () => {
        const { new_password, confirm_password } = passwordForm;

        if (!signInLoaded || !signIn) {
            showToast('Authentication is still loading. Please try again.');
            return;
        }

        if (!new_password || !confirm_password) {
            showToast('Please fill in all password fields');
            return;
        }

        if (new_password.length < 8) {
            showToast('New password must be at least 8 characters');
            return;
        }

        if (new_password !== confirm_password) {
            showToast('New password and confirm password do not match');
            return;
        }

        try {
            setIsChangingPassword(true);
            const result = await signIn.resetPassword({ password: new_password });

            if (result.status !== 'complete') {
                showToast('Password reset incomplete. Please try again.');
                return;
            }

            if (result.createdSessionId) {
                await setActive({ session: result.createdSessionId });
            }

            setPasswordForm({
                verification_code: '',
                new_password: '',
                confirm_password: '',
            });
            setPasswordStep('email');
            showToast('Password changed successfully');
        } catch (error: any) {
            console.error('Change password error:', error);
            const message =
                error?.errors?.[0]?.longMessage ||
                error?.errors?.[0]?.message ||
                error?.message ||
                'Failed to change password';
            showToast(message);
        } finally {
            setIsChangingPassword(false);
        }
    };

    return (
        <div className="min-h-screen bg-[#ece9df]">
            <DashboardNavbar />

            <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
                <button
                    onClick={() => navigate('/dashboard')}
                    className="inline-flex items-center gap-2 text-[#111827] font-medium mb-7"
                >
                    <ArrowLeft size={16} />
                    Back to Dashboard
                </button>

                <div className="space-y-4">
                    <section className="rounded-2xl border border-[#e5e7eb] bg-white p-5 md:p-6">
                        <h1 className="text-2xl font-semibold text-[#111827]">Account</h1>
                        <p className="text-xs text-gray-500 mt-1">real time information and activities of your property</p>

                        <div className="mt-6 rounded-xl border border-[#eceff3] p-4 md:p-5">
                            <div className="flex items-start justify-between gap-4 flex-wrap">
                                <div className="flex items-center gap-3">
                                    {profile?.avatar ? (
                                        <img
                                            src={profile.avatar}
                                            alt="Profile"
                                            className="h-14 w-14 rounded-full object-cover border border-gray-200"
                                        />
                                    ) : (
                                        <div className="h-14 w-14 rounded-full border border-gray-200 bg-gray-100 flex items-center justify-center">
                                            <UserRound className="text-gray-500" size={24} />
                                        </div>
                                    )}
                                    <div>
                                        <p className="text-2xl font-semibold text-[#1f2937] leading-none">Profile Picture</p>
                                        <p className="text-xs text-gray-500 mt-1">PNG, JPEG under 12MB</p>
                                    </div>
                                </div>

                                <div className="flex items-center gap-2">
                                    <input
                                        ref={avatarInputRef}
                                        type="file"
                                        accept="image/*"
                                        onChange={handleAvatarChange}
                                        className="hidden"
                                    />
                                    <button
                                        type="button"
                                        onClick={handleAvatarUploadClick}
                                        disabled={isAvatarUploading}
                                        className="rounded-md border border-gray-300 px-3 py-1.5 text-xs font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-60"
                                    >
                                        <span className="inline-flex items-center gap-1">
                                            <Upload size={13} />
                                            {isAvatarUploading ? 'Uploading...' : 'Upload New Picture'}
                                        </span>
                                    </button>
                                    <button
                                        type="button"
                                        onClick={removeAvatar}
                                        disabled={isSaving || !profile?.avatar}
                                        className="rounded-md border border-gray-300 px-3 py-1.5 text-xs font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-60"
                                    >
                                        Delete
                                    </button>
                                </div>
                            </div>

                            <div className="mt-5">
                                <p className="text-sm font-semibold text-[#111827] mb-3">Full Name</p>
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                    <div>
                                        <label className="block text-[11px] font-medium text-gray-500 mb-1">First Name</label>
                                        <input
                                            name="first_name"
                                            value={formData.first_name}
                                            onChange={handleChange}
                                            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#059669]/30"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-[11px] font-medium text-gray-500 mb-1">Last Name</label>
                                        <input
                                            name="last_name"
                                            value={formData.last_name}
                                            onChange={handleChange}
                                            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#059669]/30"
                                        />
                                    </div>
                                </div>
                            </div>

                            <div className="mt-4 flex justify-end">
                                <button
                                    type="button"
                                    onClick={saveProfile}
                                    disabled={isSaving}
                                    className="rounded-lg bg-[#059669] px-4 py-2 text-sm font-bold text-white hover:bg-[#047857] disabled:opacity-60"
                                >
                                    {isSaving ? 'Saving...' : 'Save Changes'}
                                </button>
                            </div>
                        </div>
                    </section>

                    <section className="rounded-2xl border border-[#e5e7eb] bg-white p-5 md:p-6">
                        <h2 className="text-2xl font-semibold text-[#111827]">Contact Email</h2>
                        <p className="text-xs text-gray-500 mt-1">Manage your accounts email address for the invoice</p>
                        <div className="mt-4 flex items-center border border-gray-200 rounded-xl px-4 py-3">
                            <div className="inline-flex items-center gap-2 text-sm text-gray-700">
                                <Mail size={15} className="text-gray-400" />
                                {profile?.email || 'No email found'}
                            </div>
                        </div>
                    </section>

                    <section className="rounded-2xl border border-[#e5e7eb] bg-white p-5 md:p-6">
                        <h2 className="text-2xl font-semibold text-[#111827]">Password</h2>
                        <p className="text-xs text-gray-500 mt-1">Verify by email first, then set a new password</p>

                        <div className="mt-4 space-y-3">
                            {passwordStep === 'email' && (
                                <div className="rounded-xl border border-gray-200 px-4 py-3">
                                    <p className="text-xs text-gray-500 mb-2">We will send a code to</p>
                                    <p className="text-sm font-semibold text-gray-800">{getAccountEmail() || 'No email found'}</p>
                                </div>
                            )}

                            {passwordStep === 'code' && (
                                <div>
                                    <label className="block text-[11px] font-medium text-gray-500 mb-1">Verification Code</label>
                                    <div className="rounded-xl border border-gray-200 px-4 py-2.5 inline-flex items-center gap-2 text-sm text-gray-600 w-full">
                                        <Mail size={14} className="text-gray-400" />
                                        <input
                                            type="text"
                                            name="verification_code"
                                            maxLength={6}
                                            value={passwordForm.verification_code}
                                            onChange={handlePasswordFieldChange}
                                            className="w-full bg-transparent focus:outline-none"
                                            placeholder="Enter 6-digit code"
                                        />
                                    </div>
                                </div>
                            )}

                            {passwordStep === 'newPassword' && (
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                    <div>
                                        <label className="block text-[11px] font-medium text-gray-500 mb-1">New Password</label>
                                        <div className="rounded-xl border border-gray-200 px-4 py-2.5 inline-flex items-center gap-2 text-sm text-gray-600 w-full">
                                            <Lock size={14} className="text-gray-400" />
                                            <input
                                                type="password"
                                                name="new_password"
                                                value={passwordForm.new_password}
                                                onChange={handlePasswordFieldChange}
                                                className="w-full bg-transparent focus:outline-none"
                                                placeholder="Enter new password"
                                            />
                                        </div>
                                    </div>
                                    <div>
                                        <label className="block text-[11px] font-medium text-gray-500 mb-1">Confirm New Password</label>
                                        <div className="rounded-xl border border-gray-200 px-4 py-2.5 inline-flex items-center gap-2 text-sm text-gray-600 w-full">
                                            <Lock size={14} className="text-gray-400" />
                                            <input
                                                type="password"
                                                name="confirm_password"
                                                value={passwordForm.confirm_password}
                                                onChange={handlePasswordFieldChange}
                                                className="w-full bg-transparent focus:outline-none"
                                                placeholder="Confirm new password"
                                            />
                                        </div>
                                    </div>
                                </div>
                            )}
                        </div>

                        <div className="mt-4 flex justify-end gap-2">
                            {passwordStep !== 'email' && (
                                <button
                                    type="button"
                                    onClick={() => setPasswordStep(passwordStep === 'newPassword' ? 'code' : 'email')}
                                    disabled={isChangingPassword}
                                    className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-60"
                                >
                                    Back
                                </button>
                            )}

                            {passwordStep === 'email' && (
                                <button
                                    type="button"
                                    onClick={handleSendResetCode}
                                    disabled={isChangingPassword || !getAccountEmail()}
                                    className="rounded-lg bg-[#059669] px-4 py-2 text-sm font-bold text-white hover:bg-[#047857] disabled:opacity-60"
                                >
                                    {isChangingPassword ? 'Sending...' : 'Send Verification Code'}
                                </button>
                            )}

                            {passwordStep === 'code' && (
                                <button
                                    type="button"
                                    onClick={handleVerifyResetCode}
                                    disabled={isChangingPassword || passwordForm.verification_code.length < 6}
                                    className="rounded-lg bg-[#059669] px-4 py-2 text-sm font-bold text-white hover:bg-[#047857] disabled:opacity-60"
                                >
                                    {isChangingPassword ? 'Verifying...' : 'Verify Code'}
                                </button>
                            )}

                            {passwordStep === 'newPassword' && (
                                <button
                                    type="button"
                                    onClick={handleChangePassword}
                                    disabled={isChangingPassword}
                                    className="rounded-lg bg-[#059669] px-4 py-2 text-sm font-bold text-white hover:bg-[#047857] disabled:opacity-60"
                                >
                                    {isChangingPassword ? 'Updating...' : 'Update Password'}
                                </button>
                            )}
                        </div>
                    </section>

                    <section className="rounded-2xl border border-[#e5e7eb] bg-white p-5 md:p-6">
                        <h2 className="text-2xl font-semibold text-[#111827]">Integrated Accounts</h2>
                        <p className="text-xs text-gray-500 mt-1">Manage your current integrated Account</p>

                        <div className="mt-4 space-y-3">
                            <div className="flex items-center gap-3 rounded-xl border border-gray-200 px-4 py-3">
                                <div className="h-9 w-9 rounded-full border border-gray-200 bg-white flex items-center justify-center">
                                    <svg viewBox="0 0 24 24" width="18" height="18">
                                        <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                                        <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                                        <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
                                        <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
                                    </svg>
                                </div>
                                <div className="flex-1">
                                    <p className="text-sm font-semibold text-gray-800">Google Account</p>
                                    <p className="text-xs text-gray-400">to get information about their updates and verification send upon a email</p>
                                </div>
                                {googleConnected ? (
                                    <span className="inline-flex items-center gap-1 rounded-lg bg-[#059669] px-3 py-1.5 text-xs font-bold text-white">
                                        <CheckCircle2 size={12} /> Connected
                                    </span>
                                ) : (
                                    <span className="rounded-lg bg-gray-200 px-3 py-1.5 text-xs font-bold text-gray-600">Not Connected</span>
                                )}
                            </div>

                            <div className="flex items-center gap-3 rounded-xl border border-gray-200 px-4 py-3">
                                <div className="h-9 w-9 rounded-full bg-[#0A66C2] flex items-center justify-center">
                                    <Linkedin size={16} className="text-white" />
                                </div>
                                <div className="flex-1">
                                    <p className="text-sm font-semibold text-gray-800">LinkedIn Account</p>
                                    <p className="text-xs text-gray-400">to get information about their updates and verification send upon a email</p>
                                </div>
                                {linkedinConnected ? (
                                    <span className="inline-flex items-center gap-1 rounded-lg bg-[#059669] px-3 py-1.5 text-xs font-bold text-white">
                                        <CheckCircle2 size={12} /> Connected
                                    </span>
                                ) : (
                                    <span className="rounded-lg bg-gray-200 px-3 py-1.5 text-xs font-bold text-gray-600">Not Connected</span>
                                )}
                            </div>
                        </div>
                    </section>

                    <section className="rounded-2xl border border-[#e5e7eb] bg-white p-5 md:p-6">
                        <h2 className="text-2xl font-semibold text-[#111827]">Notifications</h2>
                        <p className="text-xs text-gray-500 mt-1">Manage how you receive notifications</p>

                        <div className="mt-4 divide-y divide-gray-100">
                            {[
                                {
                                    label: 'Email Notifications',
                                    desc: 'to get information about their updates and verification send upon a email',
                                    value: notifEmail,
                                    setValue: setNotifEmail,
                                },
                                {
                                    label: 'Weekly Reports',
                                    desc: 'Receive weekly summary of your applications',
                                    value: notifWeekly,
                                    setValue: setNotifWeekly,
                                },
                                {
                                    label: 'Application Alerts',
                                    desc: 'Get notified when applications are submitted',
                                    value: notifApplicants,
                                    setValue: setNotifApplicants,
                                },
                                {
                                    label: 'Marketing Emails',
                                    desc: 'Receive tips, news, and special offers',
                                    value: notifMarketing,
                                    setValue: setNotifMarketing,
                                },
                            ].map((item) => (
                                <div key={item.label} className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-4">
                                    <div>
                                        <p className="text-sm font-semibold text-gray-800">{item.label}</p>
                                        <p className="text-xs text-gray-400">{item.desc}</p>
                                    </div>
                                    <Toggle value={item.value} onChange={item.setValue} />
                                </div>
                            ))}
                        </div>
                    </section>

                    <div className="h-6" />
                </div>
            </div>
        </div>
    );
}
