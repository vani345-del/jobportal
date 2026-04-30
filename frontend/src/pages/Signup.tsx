import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useSignUp, useAuth } from '@clerk/clerk-react';
import logo from '../assets/CareerPanda-final-logo.png';
import PhoneInput from 'react-phone-input-2';
import 'react-phone-input-2/lib/style.css';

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

export default function Signup() {
    const { isLoaded, signUp } = useSignUp();
    const { isSignedIn } = useAuth();
    const navigate = useNavigate();
    const location = useLocation();
    const [fullName, setFullName] = useState('');
    const [email, setEmail] = useState('');
    const [contactNumber, setContactNumber] = useState('');
    const [password, setPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);
    const [showPassword, setShowPassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);
    const [oauthLoading, setOauthLoading] = useState<string | null>(null);
    const queryRedirect = sanitizeRedirectPath(new URLSearchParams(location.search).get('redirect'));
    const storedRedirect = sanitizeRedirectPath(localStorage.getItem(POST_AUTH_REDIRECT_KEY));
    const redirectTarget = queryRedirect || storedRedirect;

    const clearStoredRedirect = () => {
        localStorage.removeItem(POST_AUTH_REDIRECT_KEY);
    };

    const verifyEmailPath = redirectTarget
        ? `/verify-email?redirect=${encodeURIComponent(redirectTarget)}`
        : '/verify-email';

    const loginLink = redirectTarget
        ? `/login?redirect=${encodeURIComponent(redirectTarget)}`
        : '/login';

    useEffect(() => {
        if (queryRedirect) {
            localStorage.setItem(POST_AUTH_REDIRECT_KEY, queryRedirect);
        }
    }, [queryRedirect]);

    useEffect(() => {
        if (!isSignedIn) return;

        // For new signups, always clear the redirect and let UserSync handle navigation
        // This prevents users from being redirected to pricing/other pages before onboarding
        clearStoredRedirect();

        // Let UserSync handle the redirect — it checks onboarding status.
        const onboardingDone = localStorage.getItem('onboardingCompleted') === 'true';
        navigate(onboardingDone ? '/dashboard' : '/onboarding/step-1', { replace: true });
    }, [isSignedIn, navigate]);

    if (isSignedIn) return null;

    const handleSignup = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!isLoaded) return;
        if (password !== confirmPassword) {
            setError('Passwords do not match');
            return;
        }
        setError('');
        setLoading(true);
        try {
            const nameParts = fullName.trim().split(/\s+/);
            const firstName = nameParts[0] || '';
            const lastName = nameParts.slice(1).join(' ');
            const resp = await signUp.create({
                emailAddress: email,
                password,
                firstName,
                lastName: lastName || undefined,
                unsafeMetadata: { contactNumber },
            });
            if (resp.status === 'missing_requirements') {
                const actuallyMissing = resp.missingFields.filter(
                    (f) => !(resp.unverifiedFields as any[]).includes(f)
                );
                if (actuallyMissing.length > 0) {
                    setError(`Missing fields: ${actuallyMissing.join(', ')}`);
                    return;
                }
            }
            await signUp.prepareEmailAddressVerification({ strategy: 'email_code' });
            navigate(verifyEmailPath);
        } catch (err: any) {
            setError(err.errors?.[0]?.message || 'Something went wrong. Please try again.');
        } finally {
            setLoading(false);
        }
    };

    const handleOAuth = (strategy: 'oauth_google' | 'oauth_linkedin_oidc') => {
        if (!isLoaded || !signUp) return;
        setError('');
        // Defer state update so React re-render doesn't interrupt the redirect
        setTimeout(() => setOauthLoading(strategy), 0);
        const redirectUrlComplete = redirectTarget
            ? `${window.location.origin}${redirectTarget}`
            : `${window.location.origin}/dashboard`;

        signUp.authenticateWithRedirect({
            strategy,
            redirectUrl: `${window.location.origin}/sso-callback`,
            redirectUrlComplete,
        }).catch((err: any) => {
            setError(err?.errors?.[0]?.message || 'Failed to initiate OAuth. Please try again.');
            setOauthLoading(null);
        });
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

    return (
        <div className="flex flex-col lg:flex-row min-h-screen bg-[#F2F1E8]">
            {/* Left Column - Branding */}
            <div className="hidden lg:flex lg:w-1/2 bg-[#008459] p-8 xl:p-10 flex-col text-white relative overflow-hidden sticky top-0 h-screen">
                <div className="absolute top-0 left-0 w-[500px] h-[500px] border border-white/10 rounded-full -translate-x-1/2 -translate-y-1/2 pointer-events-none" />
                <div className="absolute bottom-0 left-[30%] w-[650px] h-[650px] border-2 border-white/10 rounded-full translate-y-1/2 pointer-events-none" />

                {/* Back button */}
                <div className="relative z-10 mb-8">
                    <button onClick={() => navigate('/')} className="flex items-center gap-2 text-sm font-semibold hover:text-white/80 transition-all font-jakarta">
                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M15 19l-7-7 7-7" />
                        </svg>
                        Back to Home
                    </button>
                </div>

                {/* Main content */}
                <div className="relative z-10 flex-1 flex flex-col justify-center gap-6">
                    <div>
                        <h1 className="text-[28px] xl:text-[34px] font-bold leading-[1.2] mb-2 font-jakarta tracking-tight">
                            Welcome to Pandas 🐼.<br />
                            Smarter Career Decisions
                        </h1>
                        <p className="text-white/80 text-[14px] font-medium font-jakarta leading-snug">
                            Sign in to continue building your career with personalized insights, jobs, and tools—powered by CareerPanda.ai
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

                    {/* Testimonial */}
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

            {/* Right Column - Form */}
            <div className="w-full lg:w-1/2 flex items-center justify-center p-6 md:p-10 bg-[#F2F1E8] overflow-y-auto">
                <div className="w-full max-w-[460px] py-6">
                    <div className="bg-white rounded-3xl shadow-[0_8px_30px_rgba(0,0,0,0.08)] px-8 pt-8 pb-10">
                        {/* Logo */}
                        <div className="flex flex-col items-center text-center mb-6">
                            <img src={logo} alt="CareerPanda" className="h-14 w-auto object-contain mb-4" />
                            <h1 className="text-[28px] font-bold text-gray-900 mb-2 font-jakarta">Create Your Account</h1>
                            <p className="text-gray-500 text-[14px] leading-relaxed font-jakarta max-w-[340px]">
                                CareerPanda gives you AI-powered tools and building blocks to create a strong, job-ready career profile
                            </p>
                        </div>

                        {/* OAuth Buttons */}
                        <div className="space-y-3 mb-5">
                            <button onClick={() => handleOAuth('oauth_google')} disabled={!!oauthLoading} className="w-full flex items-center justify-center gap-3 py-3 px-4 border border-gray-200 rounded-xl hover:bg-gray-50 transition-all font-semibold text-[14px] text-gray-700 font-jakarta disabled:opacity-50 disabled:cursor-not-allowed">
                                {oauthLoading === 'oauth_google' ? (
                                    <div className="w-5 h-5 border-2 border-gray-400 border-t-transparent rounded-full animate-spin" />
                                ) : (
                                    <img src="https://www.svgrepo.com/show/475656/google-color.svg" className="w-5 h-5" alt="Google" />
                                )}
                                {oauthLoading === 'oauth_google' ? 'Connecting...' : 'Sign Up with Google'}
                            </button>
                            <button onClick={() => handleOAuth('oauth_linkedin_oidc')} disabled={!!oauthLoading} className="w-full flex items-center justify-center gap-3 py-3 px-4 border border-gray-200 rounded-xl hover:bg-gray-50 transition-all font-semibold text-[14px] text-gray-700 font-jakarta disabled:opacity-50 disabled:cursor-not-allowed">
                                {oauthLoading === 'oauth_linkedin_oidc' ? (
                                    <div className="w-5 h-5 border-2 border-gray-400 border-t-transparent rounded-full animate-spin" />
                                ) : (
                                    <img src="https://www.svgrepo.com/show/475661/linkedin-color.svg" className="w-5 h-5" alt="LinkedIn" />
                                )}
                                {oauthLoading === 'oauth_linkedin_oidc' ? 'Connecting...' : 'Sign Up with LinkedIn'}
                            </button>
                        </div>

                        {/* Divider */}
                        <div className="relative my-5">
                            <div className="absolute inset-0 flex items-center"><div className="w-full border-t border-gray-200" /></div>
                            <div className="relative flex justify-center">
                                <span className="px-4 text-xs font-medium text-gray-400 bg-white uppercase tracking-wider font-jakarta">or continue with your email</span>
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
                            {/* Full Name */}
                            <div className="relative">
                                <div className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400">
                                    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                                    </svg>
                                </div>
                                <input type="text" required value={fullName} onChange={(e) => setFullName(e.target.value)}
                                    placeholder="Enter Your Full Name"
                                    className="w-full pl-12 pr-4 py-3.5 border border-gray-200 rounded-xl text-[14px] font-medium placeholder-gray-400 focus:border-[#008459] focus:outline-none focus:ring-2 focus:ring-[#008459]/10 transition-all font-jakarta" />
                            </div>

                            {/* Email */}
                            <div className="relative">
                                <div className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400">
                                    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                                    </svg>
                                </div>
                                <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)}
                                    placeholder="Enter Your Email Address"
                                    className="w-full pl-12 pr-4 py-3.5 border border-gray-200 rounded-xl text-[14px] font-medium placeholder-gray-400 focus:border-[#008459] focus:outline-none focus:ring-2 focus:ring-[#008459]/10 transition-all font-jakarta" />
                            </div>

                            {/* Phone */}
                            <div className="phone-input-redesign">
                                <PhoneInput
                                    country={'us'}
                                    value={contactNumber}
                                    onChange={(phone) => setContactNumber(phone)}
                                    containerClass="!w-full"
                                    inputClass="!w-full !rounded-xl !border !border-gray-200 !bg-white !py-3.5 !text-[14px] !font-medium !placeholder-gray-400 focus:!border-[#008459] focus:!outline-none !h-auto !pl-12 font-jakarta"
                                    buttonClass="!rounded-l-xl !border-gray-200 !bg-transparent hover:!bg-transparent"
                                    dropdownClass="!shadow-lg !rounded-xl !border-gray-200"
                                    enableSearch={true}
                                />
                            </div>

                            {/* Password */}
                            <div className="relative">
                                <div className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400">
                                    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                                    </svg>
                                </div>
                                <input type={showPassword ? 'text' : 'password'} required value={password} onChange={(e) => setPassword(e.target.value)}
                                    placeholder="Password"
                                    className="w-full pl-12 pr-12 py-3.5 border border-gray-200 rounded-xl text-[14px] font-medium placeholder-gray-400 focus:border-[#008459] focus:outline-none focus:ring-2 focus:ring-[#008459]/10 transition-all font-jakarta" />
                                <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                                    <EyeIcon open={showPassword} />
                                </button>
                            </div>

                            {/* Confirm Password */}
                            <div className="relative">
                                <div className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400">
                                    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                                    </svg>
                                </div>
                                <input type={showConfirmPassword ? 'text' : 'password'} required value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)}
                                    placeholder="Confirm Password"
                                    className="w-full pl-12 pr-12 py-3.5 border border-gray-200 rounded-xl text-[14px] font-medium placeholder-gray-400 focus:border-[#008459] focus:outline-none focus:ring-2 focus:ring-[#008459]/10 transition-all font-jakarta" />
                                <button type="button" onClick={() => setShowConfirmPassword(!showConfirmPassword)} className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                                    <EyeIcon open={showConfirmPassword} />
                                </button>
                            </div>

                            <button type="submit" disabled={loading}
                                className="w-full py-3.5 bg-[#1F2937] hover:bg-black text-white font-bold text-[15px] rounded-xl transition-all disabled:opacity-50 shadow-lg font-jakarta mt-2">
                                {loading ? 'Processing...' : 'Sign Up Now!'}
                            </button>
                        </form>

                        <p className="mt-6 text-center text-[14px] font-medium text-gray-500 font-jakarta">
                            Already Have Account? <Link to={loginLink} className="text-[#008459] font-bold hover:underline">Log In</Link>
                        </p>
                        <p className="mt-3 text-center text-[13px] text-gray-400 font-jakarta">
                            Applying as a Consultant?{' '}
                            <Link to="/profile/register" className="text-[#008459] font-semibold hover:underline">Apply here →</Link>
                        </p>
                    </div>
                </div>
            </div>
        </div>
    );
}
