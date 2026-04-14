import { useState, useEffect } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useSignUp } from '@clerk/clerk-react';
import { useAuth } from '@clerk/clerk-react';
import logo from '../../assets/CareerPanda-final-logo.png';

const roleOptions: Array<{ value: 1 | 2 | 3; label: string }> = [
    { value: 1, label: 'Consultant' },
    { value: 2, label: 'Author' },
    { value: 3, label: 'Recruiter' },
];

const normalizeProfileType = (raw: string | null): 1 | 2 | 3 => {
    const parsed = Number(raw);
    if (parsed === 2) return 2;
    if (parsed === 3) return 3;
    return 1;
};

export default function ConsultantSignup() {
    const { isSignedIn } = useAuth();
    const { isLoaded, signUp, setActive } = useSignUp();
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();

    const [fullName, setFullName] = useState('');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [showConfirm, setShowConfirm] = useState(false);
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);
    const [ticketInitialized, setTicketInitialized] = useState(false);

    const clerkTicket = searchParams.get('__clerk_ticket');
    const inviteToken = searchParams.get('invite_token');
    const emailParam = (searchParams.get('email') || '').trim();
    const nameParam = (searchParams.get('name') || '').trim();
    const isInviteFlow = Boolean(clerkTicket || inviteToken);
    const [profileType, setProfileType] = useState<1 | 2 | 3>(() => {
        if (isInviteFlow) return 1;
        return normalizeProfileType(localStorage.getItem('selectedProfileType'));
    });
    const hasPrefilledInviteEmail = isInviteFlow && Boolean(emailParam);
    const hasPrefilledInviteName = isInviteFlow && Boolean(nameParam);

    // Pre-fill invite data from URL params (set by backend in invite links/redirects)
    useEffect(() => {
        if (emailParam && !email) setEmail(emailParam);
        if (nameParam && !fullName) setFullName(nameParam);
    }, [emailParam, nameParam, email, fullName]);

    useEffect(() => {
        const token = clerkTicket || inviteToken;
        if (token) {
            localStorage.setItem('consultant_invite_token', token);
        } else {
            localStorage.removeItem('consultant_invite_token');
        }
    }, [clerkTicket, inviteToken]);

    useEffect(() => {
        const nextType = isInviteFlow ? 1 : profileType;
        const nextRoleLabel = roleOptions.find((option) => option.value === nextType)?.label || 'Consultant';
        localStorage.setItem('selectedProfileType', String(nextType));
        localStorage.setItem('selectedProfileRoleName', nextRoleLabel);
        if (isInviteFlow && profileType !== 1) {
            setProfileType(1);
        }
    }, [profileType, isInviteFlow]);

    // For __clerk_ticket: initialize the signup on mount so Clerk knows the email
    useEffect(() => {
        if (!isLoaded || !signUp || !clerkTicket || ticketInitialized) return;
        setTicketInitialized(true);
        signUp.create({ ticket: clerkTicket })
            .then(result => {
                console.log('[ConsultantSignup] Ticket init:', result.status, 'missing:', result.missingFields);
                if (result.status === 'complete' && setActive) {
                    setActive({ session: result.createdSessionId });
                    navigate('/dashboard', { replace: true });
                }
                // status=missing_requirements → show the form, submit will call update()
            })
            .catch(err => {
                console.error('[ConsultantSignup] Ticket init error:', err);
                setError(err.errors?.[0]?.message || 'Invitation link is invalid or expired.');
            });
    }, [isLoaded, signUp, clerkTicket, ticketInitialized, setActive, navigate]);

    const pwChecks = {
        length: password.length >= 8,
        uppercase: /[A-Z]/.test(password),
        lowercase: /[a-z]/.test(password),
        number: /[0-9]/.test(password),
    };
    const pwValid = Object.values(pwChecks).every(Boolean);

    const handleSignup = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!isLoaded || !signUp || !setActive) return;
        if (!pwValid) { setError('Password does not meet the requirements below.'); return; }
        if (password !== confirmPassword) { setError('Passwords do not match.'); return; }
        setError('');
        setLoading(true);
        try {
            const nameParts = fullName.trim().split(/\s+/);
            const firstName = nameParts[0] || '';
            const lastName = nameParts.slice(1).join(' ') || undefined;

            if (clerkTicket) {
                // Ticket already initialized on mount — submit required fields here
                const result = await signUp.update({ emailAddress: email, password, firstName, lastName });
                console.log(
                    '[ConsultantSignup] Ticket update result:',
                    result.status,
                    'missing:',
                    result.missingFields,
                    'unverified:',
                    result.unverifiedFields,
                );
                if (result.status === 'complete') {
                    await setActive({ session: result.createdSessionId });
                    navigate('/dashboard', { replace: true });
                    return;
                }

                if (result.status === 'missing_requirements') {
                    const needsEmailVerification = (result.unverifiedFields || []).includes('email_address');
                    if (needsEmailVerification) {
                        await signUp.prepareEmailAddressVerification({ strategy: 'email_code' });
                        navigate('/profile/register/verify');
                        return;
                    }

                    const missing = (result.missingFields || []).join(', ') || 'required profile details';
                    setError(`Missing requirements: ${missing}.`);
                    return;
                }

                setError(`Could not complete sign-up. Status: ${result.status}.`);
            } else {
                // Normal flow: self-signup or manual invite_token link
                if (!inviteToken) {
                    // Explicitly clear stale invite state for direct self-signup path.
                    localStorage.removeItem('consultant_invite_token');
                }
                await signUp.create({
                    emailAddress: email,
                    password,
                    firstName,
                    lastName,
                    unsafeMetadata: { consultantFlow: true },
                });
                await signUp.prepareEmailAddressVerification({ strategy: 'email_code' });
                navigate('/profile/register/verify');
            }
        } catch (err: any) {
            setError(err.errors?.[0]?.message || 'Something went wrong. Please try again.');
        } finally {
            setLoading(false);
        }
    };

    const EyeIcon = ({ open }: { open: boolean }) => (
        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                d={open
                    ? 'M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.878 9.878L5.136 5.136m9.014 9.014L18.864 18.864M18.864 5.136L14.152 9.848m-5.32 5.32l-3.696 3.696'
                    : 'M15 12a3 3 0 11-6 0 3 3 0 016 0z M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z'}
            />
        </svg>
    );

    const inputBase =
        'w-full pl-12 pr-4 py-3.5 border border-gray-200 rounded-xl text-[14px] font-medium placeholder-gray-400 focus:border-[#008459] focus:outline-none focus:ring-2 focus:ring-[#008459]/10 transition-all font-jakarta bg-white';

    if (isSignedIn && !isInviteFlow) {
        const selectedRoleLabel = roleOptions.find((option) => option.value === profileType)?.label || 'Consultant';

        return (
            <div
                className="flex min-h-screen items-center justify-center p-4 md:p-8 lg:p-12 font-sans relative overflow-x-hidden"
                style={{ background: 'linear-gradient(68.02deg, #F3F1E4 18.76%, #DDFFF4 98.03%)' }}
            >
                <div className="absolute top-6 left-6 md:top-10 md:left-12">
                    <button
                        onClick={() => navigate('/dashboard')}
                        className="flex items-center gap-2 text-gray-700 hover:text-black font-medium transition-colors font-jakarta"
                    >
                        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                            <path d="M15 19L8 12L15 5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                        Back to Dashboard
                    </button>
                </div>

                <div className="w-full max-w-[520px] bg-white rounded-[24px] md:rounded-[32px] p-6 md:p-10 text-center shadow-[0_10px_40px_rgba(0,0,0,0.04)]">
                    <div className="flex justify-center mb-4">
                        <img src={logo} alt="CareerPanda" className="h-14 w-auto object-contain" />
                    </div>
                    <h2 className="text-xl md:text-2xl font-bold text-[#1F2937] mb-2">Apply For a Profile Role</h2>
                    <p className="text-[#6B7280] text-sm font-medium font-jakarta mb-6">
                        Choose a role and continue to submit your profile request.
                    </p>

                    <div className="text-left mb-5">
                        <label className="block text-[13px] font-semibold text-gray-700 mb-1.5 font-jakarta">
                            Apply As
                        </label>
                        <div className="relative">
                            <select
                                value={String(profileType)}
                                onChange={(event) => setProfileType(normalizeProfileType(event.target.value))}
                                className="w-full px-4 py-3.5 border border-gray-200 rounded-xl text-[14px] font-medium text-gray-700 focus:border-[#008459] focus:outline-none focus:ring-2 focus:ring-[#008459]/10 transition-all font-jakarta bg-white appearance-none"
                            >
                                {roleOptions.map((option) => (
                                    <option key={option.value} value={option.value}>
                                        {option.label}
                                    </option>
                                ))}
                            </select>
                            <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-gray-400">
                                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                                </svg>
                            </span>
                        </div>
                    </div>

                    <button
                        onClick={() => navigate('/profile/info')}
                        className="w-full py-3.5 rounded-xl text-white font-semibold text-[15px] transition-all hover:opacity-90 font-jakarta"
                        style={{ backgroundColor: '#1C1C1C' }}
                    >
                        Continue as {selectedRoleLabel}
                    </button>
                </div>
            </div>
        );
    }

    return (
        <div className="flex flex-col lg:flex-row min-h-screen bg-[#F2F1E8]">
            {/* Left branding panel */}
            <div className="hidden lg:flex lg:w-1/2 bg-[#008459] p-8 xl:p-10 flex-col text-white relative overflow-hidden sticky top-0 h-screen">
                <div className="absolute top-0 left-0 w-[500px] h-[500px] border border-white/10 rounded-full -translate-x-1/2 -translate-y-1/2 pointer-events-none" />
                <div className="absolute bottom-0 left-[30%] w-[650px] h-[650px] border-2 border-white/10 rounded-full translate-y-1/2 pointer-events-none" />
                <div className="relative z-10 mb-8">
                    <button onClick={() => navigate('/')} className="flex items-center gap-2 text-sm font-semibold hover:text-white/80 transition-all font-jakarta">
                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M15 19l-7-7 7-7" />
                        </svg>
                        Back to Home
                    </button>
                </div>
                <div className="relative z-10 flex-1 flex flex-col justify-center gap-6">
                    <div>
                        <h1 className="text-[28px] xl:text-[34px] font-bold leading-[1.2] mb-2 font-jakarta tracking-tight">
                            Welcome to Pandas 🐼.<br />
                            Smarter Career Decisions
                        </h1>
                        <p className="text-white/80 text-[14px] font-medium font-jakarta leading-snug">
                            CareerPanda gives recruiters AI-powered tools and smart hiring features to find, evaluate, and hire the right talent faster.
                        </p>
                    </div>
                    <div className="space-y-3">
                        {[
                            { title: 'Smart Job Matching', desc: 'AI Powered recommendation tailored to your profile', icon: <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" /> },
                            { title: 'Instant Resume Boost', desc: 'Get Actionable feedback to improve your chances', icon: <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" /> },
                            { title: 'Career Growth Tools', desc: 'Get Actionable feedback to improve your chances', icon: <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.1} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.538.538a2 2 0 01-1.414.586H9.828a2 2 0 01-1.414-.586l-.538-.538z" /> },
                        ].map((item, idx) => (
                            <div key={idx} className="flex gap-3 items-start">
                                <div className="w-10 h-10 bg-white/10 rounded-xl flex items-center justify-center shrink-0 border border-white/5">
                                    <svg className="w-5 h-5 text-white/90" fill="none" viewBox="0 0 24 24" stroke="currentColor">{item.icon}</svg>
                                </div>
                                <div className="pt-0.5">
                                    <h3 className="text-[14px] font-bold font-jakarta mb-0.5">{item.title}</h3>
                                    <p className="text-white/70 text-[13px] font-jakarta leading-snug">{item.desc}</p>
                                </div>
                            </div>
                        ))}
                    </div>
                    <div className="bg-white/10 rounded-2xl p-4 border border-white/10">
                        <div className="flex gap-0.5 mb-2">
                            {[...Array(5)].map((_, i) => (
                                <svg key={i} className="w-4 h-4 text-[#FFB800] fill-current" viewBox="0 0 20 20">
                                    <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
                                </svg>
                            ))}
                        </div>
                        <p className="text-[13px] font-medium leading-snug mb-3 text-white/90 italic font-jakarta">
                            "We love Landingfolio! Our designers were using it for their projects, so we already knew what kind of design they want."
                        </p>
                        <div className="flex items-center gap-2">
                            <div className="w-9 h-9 rounded-full bg-white/20 flex items-center justify-center font-bold text-xs border border-white/10">DL</div>
                            <div>
                                <p className="font-bold text-[13px] font-jakarta">Devon Lane</p>
                                <p className="text-white/60 text-[12px] font-jakarta">Co-Founder, Design.co</p>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* Right form panel */}
            <div className="w-full lg:w-1/2 flex items-center justify-center p-6 md:p-10 bg-[#F2F1E8] overflow-y-auto">
                <div className="w-full max-w-[460px] py-6">
                    <div className="bg-white rounded-3xl shadow-[0_8px_30px_rgba(0,0,0,0.08)] px-8 pt-8 pb-10">
                        <div className="flex flex-col items-center text-center mb-6">
                            <img src={logo} alt="CareerPanda" className="h-14 w-auto object-contain mb-4" />
                            <h1 className="text-[28px] font-bold text-gray-900 mb-2 font-jakarta">Create Your Account</h1>
                            <p className="text-gray-500 text-[14px] leading-relaxed font-jakarta max-w-[340px]">
                                CareerPanda gives recruiters AI-powered tools and smart hiring features to find, evaluate, and hire the right talent faster.
                            </p>
                        </div>

                        <div className="relative my-5">
                            <div className="absolute inset-0 flex items-center">
                                <div className="w-full border-t border-gray-200" />
                            </div>
                            <div className="relative flex justify-center text-xs">
                                <span className="px-3 bg-white text-gray-400 font-medium font-jakarta">or continue with your email</span>
                            </div>
                        </div>

                        {error && (
                            <div className="mb-4 rounded-xl bg-red-50 border border-red-200 p-3 text-sm font-medium text-red-600 flex items-center gap-2 font-jakarta">
                                <svg className="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                                </svg>
                                {error}
                            </div>
                        )}

                        <form onSubmit={handleSignup} className="space-y-4">
                            <div>
                                <label className="block text-[13px] font-semibold text-gray-700 mb-1.5 font-jakarta">Apply As</label>
                                <div className="relative">
                                    <select
                                        value={String(profileType)}
                                        onChange={e => setProfileType(normalizeProfileType(e.target.value))}
                                        disabled={isInviteFlow}
                                        className="w-full px-4 py-3.5 border border-gray-200 rounded-xl text-[14px] font-medium text-gray-700 focus:border-[#008459] focus:outline-none focus:ring-2 focus:ring-[#008459]/10 transition-all font-jakarta bg-white appearance-none disabled:bg-gray-50 disabled:text-gray-400 disabled:cursor-not-allowed"
                                    >
                                        {roleOptions.map((option) => (
                                            <option key={option.value} value={option.value}>{option.label}</option>
                                        ))}
                                    </select>
                                    <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-gray-400">
                                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                                        </svg>
                                    </span>
                                </div>
                                {isInviteFlow && (
                                    <p className="text-xs text-gray-400 mt-1 font-jakarta">Role is locked to Consultant for invited sign-up.</p>
                                )}
                            </div>

                            <div>
                                <label className="block text-[13px] font-semibold text-gray-700 mb-1.5 font-jakarta">Full Name</label>
                                <div className="relative">
                                    <div className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400">
                                        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                                        </svg>
                                    </div>
                                    {hasPrefilledInviteName ? (
                                        <input type="text" disabled value={fullName} className={`${inputBase} bg-gray-50 text-gray-400 cursor-not-allowed`} />
                                    ) : (
                                        <input type="text" required value={fullName} onChange={e => setFullName(e.target.value)} placeholder="Enter your Name" className={inputBase} />
                                    )}
                                </div>
                            </div>

                            <div>
                                <label className="block text-[13px] font-semibold text-gray-700 mb-1.5 font-jakarta">Work Email</label>
                                <div className="relative">
                                    <div className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400">
                                        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                                        </svg>
                                    </div>
                                    {hasPrefilledInviteEmail ? (
                                        <input type="email" disabled value={email} className={`${inputBase} bg-gray-50 text-gray-400 cursor-not-allowed`} />
                                    ) : (
                                        <input type="email" required value={email} onChange={e => setEmail(e.target.value)} placeholder="Enter your work email" className={inputBase} />
                                    )}
                                </div>
                                {hasPrefilledInviteEmail && <p className="text-xs text-gray-400 mt-1 font-jakarta">Email is pre-filled from your invitation.</p>}
                            </div>

                            <div>
                                <label className="block text-[13px] font-semibold text-gray-700 mb-1.5 font-jakarta">Password</label>
                                <div className="relative">
                                    <div className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400">
                                        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                                        </svg>
                                    </div>
                                    <input type={showPassword ? 'text' : 'password'} required value={password} onChange={e => setPassword(e.target.value)} placeholder="Password" className={`${inputBase} pr-12`} />
                                    <button type="button" onClick={() => setShowPassword(v => !v)} className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                                        <EyeIcon open={showPassword} />
                                    </button>
                                </div>
                                {password && (
                                    <div className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1">
                                        {[
                                            { label: '8+ characters', ok: pwChecks.length },
                                            { label: 'Uppercase letter', ok: pwChecks.uppercase },
                                            { label: 'Lowercase letter', ok: pwChecks.lowercase },
                                            { label: 'Number', ok: pwChecks.number },
                                        ].map(({ label, ok }) => (
                                            <span key={label} className={`flex items-center gap-1 text-[11px] font-jakarta ${ok ? 'text-[#008459]' : 'text-gray-400'}`}>
                                                <svg className="w-3 h-3 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                                    {ok
                                                        ? <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                                                        : <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />}
                                                </svg>
                                                {label}
                                            </span>
                                        ))}
                                    </div>
                                )}
                            </div>

                            <div>
                                <label className="block text-[13px] font-semibold text-gray-700 mb-1.5 font-jakarta">Confirm Password</label>
                                <div className="relative">
                                    <div className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400">
                                        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                                        </svg>
                                    </div>
                                    <input type={showConfirm ? 'text' : 'password'} required value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} placeholder="Confirm Password" className={`${inputBase} pr-12`} />
                                    <button type="button" onClick={() => setShowConfirm(v => !v)} className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                                        <EyeIcon open={showConfirm} />
                                    </button>
                                </div>
                            </div>

                            <button
                                type="submit"
                                disabled={loading}
                                className="w-full py-3.5 rounded-xl text-white font-semibold text-[15px] transition-all hover:opacity-90 disabled:opacity-50 font-jakarta mt-2"
                                style={{ backgroundColor: '#1C1C1C' }}
                            >
                                {loading ? (
                                    <span className="flex items-center justify-center gap-2">
                                        <span className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                                        Creating Account...
                                    </span>
                                ) : 'To Next Company Information'}
                            </button>

                            <p className="text-center text-[13px] text-gray-400 font-jakarta mt-2">
                                Already Have Account?{' '}
                                <Link to="/login" className="text-[#008459] font-semibold hover:underline">Log In</Link>
                            </p>
                        </form>
                    </div>
                </div>
            </div>
        </div>
    );
}
