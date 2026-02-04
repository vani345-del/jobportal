import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useSignUp, useAuth, useSignIn } from '@clerk/clerk-react';
import logo from '../assets/finallogo.png';
import PhoneInput from 'react-phone-input-2';
import 'react-phone-input-2/lib/style.css';

export default function Signup() {
    const { isLoaded, signUp } = useSignUp();
    const { signIn } = useSignIn();
    const { isSignedIn } = useAuth();
    const navigate = useNavigate();
    const [fullName, setFullName] = useState('');
    const [email, setEmail] = useState('');
    const [contactNumber, setContactNumber] = useState('');
    const [password, setPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);
    const [showPassword, setShowPassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);

    // Redirect if already signed in
    if (isSignedIn) {
        navigate('/dashboard', { replace: true });
        return null;
    }

    const handleSignup = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!isLoaded) return;

        if (password !== confirmPassword) {
            setError("Passwords do not match");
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
                firstName: firstName,
                lastName: lastName || undefined,
                unsafeMetadata: {
                    contactNumber,
                }
            });

            if (resp.status === "missing_requirements") {
                const actuallyMissingFields = resp.missingFields.filter(f => !(resp.unverifiedFields as any[]).includes(f));

                if (actuallyMissingFields.length > 0) {
                    setError(`Clerk needs these fields: ${actuallyMissingFields.join(", ")}`);
                    console.log("Missing fields detected:", actuallyMissingFields);
                    return;
                }
            }

            await signUp.prepareEmailAddressVerification({ strategy: "email_code" });
            navigate('/verify-email');
        } catch (err: any) {
            console.error("Clerk Signup Error:", err);
            setError(err.errors?.[0]?.message || 'Something went wrong. Please try again.');
        } finally {
            setLoading(false);
        }
    };

    const handleOAuth = (strategy: 'oauth_google' | 'oauth_linkedin_oidc') => {
        if (!isLoaded || !signIn) {
            console.error('Clerk not loaded');
            return;
        }
        try {
            // Use signIn for OAuth to handle both new and existing users elegantly
            // Clerk's "Sign in" flow will automatically provision (sign up) new users if configured
            signIn.authenticateWithRedirect({
                strategy,
                redirectUrl: '/sso-callback',
                redirectUrlComplete: '/sso-callback',
            }).catch((error) => {
                console.error('OAuth error:', error);
                setError('Failed to initiate OAuth. Please try again.');
            });
        } catch (error) {
            console.error('OAuth authentication error:', error);
            setError('OAuth provider is not configured. Please check with support.');
        }
    };

    return (
        <div className="flex flex-col lg:flex-row h-screen bg-[#F2F1E8] overflow-hidden">
            {/* Left Column - Branding Section */}
            <div className="hidden lg:flex w-1/2 bg-[#008459] p-6 xl:p-10 2xl:p-14 [@media(min-width:2560px)]:p-16 flex-col justify-between text-white relative overflow-hidden">
                {/* Decorative Circles */}
                <div className="absolute top-0 left-0 w-[400px] h-[400px] xl:w-[600px] xl:h-[600px] 2xl:w-[700px] 2xl:h-[700px] border-[1px] border-white/10 rounded-full -translate-x-1/2 -translate-y-1/2 pointer-events-none" />
                <div className="absolute bottom-0 left-[30%] w-[500px] h-[500px] xl:w-[700px] xl:h-[700px] 2xl:w-[900px] 2xl:h-[900px] border-[2px] border-white/10 rounded-full translate-y-1/2 pointer-events-none" />

                <div className="relative z-10">
                    <button
                        onClick={() => navigate('/')}
                        className="flex items-center gap-2 text-xs xl:text-sm 2xl:text-base [@media(min-width:2560px)]:text-lg font-semibold hover:text-white/80 transition-all font-jakarta"
                    >
                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M15 19l-7-7 7-7" />
                        </svg>
                        Back to Home
                    </button>
                </div>

                <div className="relative z-10">
                    <div className="max-w-xl xl:max-w-2xl">
                        <h1 className="text-[28px] lg:text-[32px] xl:text-[38px] 2xl:text-[48px] [@media(min-width:2560px)]:text-[56px] font-bold leading-[1.1] mb-3 xl:mb-4 2xl:mb-5 [@media(min-width:2560px)]:mb-6 font-jakarta tracking-tight">
                            Welcome to Pandas 🐼.<br />
                            Smarter Career Decisions
                        </h1>
                        <p className="text-white/90 text-xs xl:text-sm 2xl:text-lg [@media(min-width:2560px)]:text-xl font-medium mb-6 xl:mb-8 2xl:mb-10 [@media(min-width:2560px)]:mb-12 max-w-[340px] xl:max-w-[500px] 2xl:max-w-[650px] [@media(min-width:2560px)]:max-w-[750px] font-jakarta leading-relaxed">
                            Sign in to continue building your career with personalized insights, jobs, and tools—powered by CareerPanda.ai
                        </p>
                    </div>
                </div>

                <div className="relative z-10">
                    <div className="max-w-xl xl:max-w-2xl w-full">
                        <div className="space-y-3 xl:space-y-4 2xl:space-y-6 [@media(min-width:2560px)]:space-y-8 w-full">
                            {[
                                {
                                    title: "Smart Job Matching",
                                    desc: "AI-powered recommendations suited to your profile",
                                    icon: <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                                },
                                {
                                    title: "Instant Resume Boost",
                                    desc: "Get actionable feedback to improve your chances",
                                    icon: <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                                },
                                {
                                    title: "Career Growth Tools",
                                    desc: "Smart tools to help you navigate your next move",
                                    icon: <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.1} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.538.538a2 2 0 01-1.414.586H9.828a2 2 0 01-1.414-.586l-.538-.538z" />
                                }
                            ].map((item, idx) => (
                                <div key={idx} className="flex gap-3 xl:gap-4 2xl:gap-5 [@media(min-width:2560px)]:gap-6 items-center text-left">
                                    <div className="w-9 h-9 xl:w-11 xl:h-11 2xl:w-14 2xl:h-14 [@media(min-width:2560px)]:w-16 [@media(min-width:2560px)]:h-16 bg-white/10 rounded-xl flex items-center justify-center shrink-0 border border-white/5">
                                        <svg className="w-4 h-4 xl:w-5 xl:h-5 2xl:w-7 2xl:h-7 [@media(min-width:2560px)]:w-8 [@media(min-width:2560px)]:h-8 text-white/90" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                            {item.icon}
                                        </svg>
                                    </div>
                                    <div className="flex flex-col">
                                        <h3 className="text-sm xl:text-base 2xl:text-xl [@media(min-width:2560px)]:text-2xl font-bold leading-tight font-jakarta">{item.title}</h3>
                                        <p className="text-white/70 text-[11px] xl:text-xs 2xl:text-base [@media(min-width:2560px)]:text-lg mt-0.5 font-jakarta leading-relaxed">{item.desc}</p>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>

                <div className="relative z-10">
                    <div className="flex gap-1 mb-2 xl:mb-3 2xl:mb-4 [@media(min-width:2560px)]:mb-5">
                        {[...Array(5)].map((_, i) => (
                            <svg key={i} className="w-4 h-4 xl:w-5 xl:h-5 2xl:w-6 2xl:h-6 [@media(min-width:2560px)]:w-8 [@media(min-width:2560px)]:h-8 text-[#FFB800] fill-current" viewBox="0 0 20 20">
                                <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
                            </svg>
                        ))}
                    </div>
                    <p className="text-[12px] xl:text-sm 2xl:text-base [@media(min-width:2560px)]:text-xl font-medium leading-relaxed mb-3 xl:mb-4 2xl:mb-5 [@media(min-width:2560px)]:mb-6 max-w-sm 2xl:max-w-md [@media(min-width:2560px)]:max-w-xl text-white italic font-jakarta">
                        "CareerPanda helped me land my dream job in just 3 weeks with their AI resume builder."
                    </p>
                    <div className="flex items-center gap-3 2xl:gap-4 [@media(min-width:2560px)]:gap-5">
                        <div className="w-10 h-10 xl:w-12 xl:h-12 2xl:w-16 2xl:h-16 [@media(min-width:2560px)]:w-20 [@media(min-width:2560px)]:h-20 rounded-full bg-white/20 flex items-center justify-center font-bold text-sm 2xl:text-lg [@media(min-width:2560px)]:text-2xl border-2 border-white/10">
                            DL
                        </div>
                        <div>
                            <p className="font-bold text-xs xl:text-sm 2xl:text-base [@media(min-width:2560px)]:text-xl font-jakarta">Devon Lane</p>
                            <p className="text-white/60 text-[10px] xl:text-xs 2xl:text-sm [@media(min-width:2560px)]:text-base font-jakarta">Co-Founder, Design.co</p>
                        </div>
                    </div>
                </div>
            </div>

            {/* Right Column - Form Section */}
            <div className="w-full lg:w-1/2 flex items-center justify-center px-4 py-2 md:px-6 md:py-3 lg:px-8 lg:py-4 2xl:px-10 2xl:py-5 [@media(min-width:2560px)]:px-12 [@media(min-width:2560px)]:py-6 overflow-y-auto">
                <div className="w-full max-w-[480px] xl:max-w-[580px] 2xl:max-w-[720px] [@media(min-width:2560px)]:max-w-[850px] my-auto">
                    <div className="bg-white rounded-[20px] xl:rounded-[24px] 2xl:rounded-[28px] [@media(min-width:2560px)]:rounded-[32px] px-6 pb-6 pt-1 md:px-8 md:pb-8 md:pt-2 xl:px-10 xl:pb-10 xl:pt-2 2xl:px-14 2xl:pb-14 2xl:pt-3 [@media(min-width:2560px)]:px-16 [@media(min-width:2560px)]:pb-16 [@media(min-width:2560px)]:pt-4 shadow-[0_20px_50px_rgba(0,0,0,0.04)] border border-gray-100">
                        {/* Logo section - keep logo size, reduce gaps */}
                        <div className="flex flex-col items-center text-center mb-3 xl:mb-3.5 2xl:mb-4 [@media(min-width:2560px)]:mb-5">
                            {/* Layout adjustments verified */}
                            <img
                                src={logo}
                                alt="CareerPanda"
                                className="w-72 md:w-80 xl:w-96 2xl:w-[28rem] [@media(min-width:2560px)]:w-[36rem] h-auto object-contain mx-auto block -mt-8 md:-mt-12 lg:-mt-16 xl:-mt-16 2xl:-mt-20 mb-0"
                            />
                            <h2 className="text-2xl lg:text-3xl xl:text-4xl 2xl:text-5xl [@media(min-width:2560px)]:text-6xl font-bold text-gray-900 -mt-28 md:-mt-24 lg:-mt-28 xl:-mt-44 2xl:-mt-56 [@media(min-width:2560px)]:-mt-64 mb-2 xl:mb-3 2xl:mb-4 [@media(min-width:2560px)]:mb-5 font-jakarta">Create Your Account!</h2>
                            <p className="text-gray-500 text-sm xl:text-base 2xl:text-lg [@media(min-width:2560px)]:text-2xl leading-relaxed max-w-[320px] xl:max-w-[400px] 2xl:max-w-[500px] [@media(min-width:2560px)]:max-w-[600px] font-jakarta">
                                Build a strong, job-ready career profile with AI-powered tools and insights
                            </p>
                        </div>

                        <div className="flex flex-col gap-2 xl:gap-2.5 2xl:gap-3 [@media(min-width:2560px)]:gap-4 mb-3 xl:mb-4 2xl:mb-5 [@media(min-width:2560px)]:mb-7">
                            <button
                                onClick={() => handleOAuth('oauth_google')}
                                className="flex items-center justify-center gap-2 2xl:gap-2.5 [@media(min-width:2560px)]:gap-3 w-full py-2 xl:py-2.5 2xl:py-3 [@media(min-width:2560px)]:py-4 px-3 border border-gray-200 rounded-xl 2xl:rounded-[16px] [@media(min-width:2560px)]:rounded-2xl hover:bg-gray-50 transition-all font-bold text-[10px] xl:text-xs 2xl:text-sm [@media(min-width:2560px)]:text-base text-gray-700 shadow-sm font-jakarta"
                            >
                                <img src="https://www.svgrepo.com/show/475656/google-color.svg" className="w-3.5 h-3.5 xl:w-4 xl:h-4 2xl:w-5 2xl:h-5 [@media(min-width:2560px)]:w-6 [@media(min-width:2560px)]:h-6 flex-shrink-0" alt="" />
                                <span>Sign Up with Google</span>
                            </button>
                            <button
                                onClick={() => handleOAuth('oauth_linkedin_oidc')}
                                className="flex items-center justify-center gap-2 2xl:gap-3 [@media(min-width:2560px)]:gap-4 w-full py-2.5 xl:py-3 2xl:py-4 [@media(min-width:2560px)]:py-5 px-4 border border-gray-200 rounded-xl 2xl:rounded-[18px] [@media(min-width:2560px)]:rounded-2xl hover:bg-gray-50 transition-all font-bold text-sm xl:text-base 2xl:text-lg [@media(min-width:2560px)]:text-2xl text-gray-700 shadow-sm font-jakarta"
                            >
                                <img src="https://www.svgrepo.com/show/475661/linkedin-color.svg" className="w-3.5 h-3.5 xl:w-4 xl:h-4 2xl:w-5 2xl:h-5 [@media(min-width:2560px)]:w-6 [@media(min-width:2560px)]:h-6 flex-shrink-0" alt="" />
                                <span>Sign Up with LinkedIn</span>
                            </button>
                        </div>

                        <div className="relative flex items-center justify-center mb-3 xl:mb-4 2xl:mb-5 [@media(min-width:2560px)]:mb-6">
                            <div className="absolute inset-0 flex items-center">
                                <div className="w-full border-t border-gray-100"></div>
                            </div>
                            <span className="relative px-3 xl:px-4 2xl:px-5 [@media(min-width:2560px)]:px-6 text-xs xl:text-sm 2xl:text-base [@media(min-width:2560px)]:text-lg font-bold text-gray-400 bg-white uppercase tracking-[0.1em] font-jakarta">
                                or sign up with email
                            </span>
                        </div>

                        {error && (
                            <div className="mb-2.5 2xl:mb-3 [@media(min-width:2560px)]:mb-4 rounded-lg 2xl:rounded-[12px] [@media(min-width:2560px)]:rounded-xl bg-red-50 border border-red-200 p-2 2xl:p-2.5 [@media(min-width:2560px)]:p-3 text-[10px] 2xl:text-xs [@media(min-width:2560px)]:text-sm font-bold text-red-600 flex items-center gap-1.5 [@media(min-width:2560px)]:gap-2 font-jakarta">
                                <svg className="w-3.5 h-3.5 2xl:w-4 2xl:h-4 [@media(min-width:2560px)]:w-5 [@media(min-width:2560px)]:h-5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                                </svg>
                                {error}
                            </div>
                        )}

                        <form className="space-y-2 xl:space-y-2.5 2xl:space-y-3 [@media(min-width:2560px)]:space-y-4" onSubmit={handleSignup}>
                            {/* Full Name */}
                            <div className="relative group">
                                <div className="absolute left-2.5 xl:left-3 2xl:left-4 [@media(min-width:2560px)]:left-5 top-1/2 -translate-y-1/2 text-gray-400 group-focus-within:text-[#008459] transition-colors">
                                    <svg className="w-3.5 h-3.5 xl:w-4 xl:h-4 2xl:w-5 2xl:h-5 [@media(min-width:2560px)]:w-6 [@media(min-width:2560px)]:h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.1} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                                    </svg>
                                </div>
                                <input
                                    type="text"
                                    required
                                    value={fullName}
                                    onChange={(e) => setFullName(e.target.value)}
                                    className="w-full rounded-xl 2xl:rounded-[18px] [@media(min-width:2560px)]:rounded-2xl border border-gray-200 bg-white px-10 xl:px-12 2xl:px-14 [@media(min-width:2560px)]:px-16 py-2.5 xl:py-3 2xl:py-4 [@media(min-width:2560px)]:py-5 text-sm xl:text-base 2xl:text-lg [@media(min-width:2560px)]:text-2xl font-medium placeholder-gray-400 focus:border-[#008459] focus:outline-none transition-all shadow-sm font-jakarta"
                                    placeholder="Enter Your Full Name"
                                />
                            </div>

                            {/* Email */}
                            <div className="relative group">
                                <div className="absolute left-2.5 xl:left-3 2xl:left-4 [@media(min-width:2560px)]:left-5 top-1/2 -translate-y-1/2 text-gray-400 group-focus-within:text-[#008459] transition-colors">
                                    <svg className="w-3.5 h-3.5 xl:w-4 xl:h-4 2xl:w-5 2xl:h-5 [@media(min-width:2560px)]:w-6 [@media(min-width:2560px)]:h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.1} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                                    </svg>
                                </div>
                                <input
                                    type="email"
                                    required
                                    value={email}
                                    onChange={(e) => setEmail(e.target.value)}
                                    className="w-full rounded-xl 2xl:rounded-[18px] [@media(min-width:2560px)]:rounded-2xl border border-gray-200 bg-white px-10 xl:px-12 2xl:px-14 [@media(min-width:2560px)]:px-16 py-2.5 xl:py-3 2xl:py-4 [@media(min-width:2560px)]:py-5 text-sm xl:text-base 2xl:text-lg [@media(min-width:2560px)]:text-2xl font-medium placeholder-gray-400 focus:border-[#008459] focus:outline-none transition-all shadow-sm font-jakarta"
                                    placeholder="Enter Your Email Address"
                                />
                            </div>

                            {/* Phone Input */}
                            <div className="relative phone-input-redesign group">
                                <PhoneInput
                                    country={'us'}
                                    value={contactNumber}
                                    onChange={(phone) => setContactNumber(phone)}
                                    containerClass="!w-full"
                                    inputClass="!w-full !rounded-xl 2xl:!rounded-[18px] [@media(min-width:2560px)]:!rounded-2xl !border !border-gray-200 !bg-white !py-2.5 xl:!py-3 2xl:!py-4 [@media(min-width:2560px)]:!py-5 !text-sm xl:!text-base 2xl:!text-lg [@media(min-width:2560px)]:!text-2xl !font-medium !placeholder-gray-400 focus:!border-[#008459] focus:!outline-none !transition-all !h-auto !pl-10 xl:!pl-12 2xl:!pl-14 [@media(min-width:2560px)]:!pl-16 !shadow-sm font-jakarta"
                                    buttonClass="!rounded-l-xl 2xl:!rounded-l-[16px] [@media(min-width:2560px)]:!rounded-l-2xl !border-gray-200 !bg-transparent hover:!bg-transparent !pl-2.5"
                                    dropdownClass="!shadow-lg !rounded-xl !border-gray-200"
                                    searchClass="!p-3 !rounded-lg"
                                    enableSearch={true}
                                />
                            </div>

                            {/* Password */}
                            <div className="relative group">
                                <div className="absolute left-2.5 xl:left-3 2xl:left-4 [@media(min-width:2560px)]:left-5 top-1/2 -translate-y-1/2 text-gray-400 group-focus-within:text-[#008459] transition-colors">
                                    <svg className="w-3.5 h-3.5 xl:w-4 xl:h-4 2xl:w-5 2xl:h-5 [@media(min-width:2560px)]:w-6 [@media(min-width:2560px)]:h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.1} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                                    </svg>
                                </div>
                                <input
                                    type={showPassword ? "text" : "password"}
                                    required
                                    value={password}
                                    onChange={(e) => setPassword(e.target.value)}
                                    className="w-full rounded-xl 2xl:rounded-[18px] [@media(min-width:2560px)]:rounded-2xl border border-gray-200 bg-white px-10 xl:px-12 2xl:px-14 [@media(min-width:2560px)]:px-16 py-2.5 xl:py-3 2xl:py-4 [@media(min-width:2560px)]:py-5 text-sm xl:text-base 2xl:text-lg [@media(min-width:2560px)]:text-2xl font-medium placeholder-gray-400 focus:border-[#008459] focus:outline-none transition-all shadow-sm font-jakarta"
                                    placeholder="Password"
                                />
                                <button
                                    type="button"
                                    onClick={() => setShowPassword(!showPassword)}
                                    className="absolute right-2.5 xl:right-3 2xl:right-4 [@media(min-width:2560px)]:right-5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 transition-colors"
                                >
                                    <svg className="w-3.5 h-3.5 xl:w-4 xl:h-4 2xl:w-5 2xl:h-5 [@media(min-width:2560px)]:w-6 [@media(min-width:2560px)]:h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={showPassword ? "M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.878 9.878L5.136 5.136m9.014 9.014L18.864 18.864M18.864 5.136L14.152 9.848m-5.32 5.32l-3.696 3.696" : "M15 12a3 3 0 11-6 0 3 3 0 016 0z M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"} />
                                    </svg>
                                </button>
                            </div>

                            {/* Confirm Password */}
                            <div className="relative group">
                                <div className="absolute left-2.5 xl:left-3 2xl:left-4 [@media(min-width:2560px)]:left-5 top-1/2 -translate-y-1/2 text-gray-400 group-focus-within:text-[#008459] transition-colors">
                                    <svg className="w-3.5 h-3.5 xl:w-4 xl:h-4 2xl:w-5 2xl:h-5 [@media(min-width:2560px)]:w-6 [@media(min-width:2560px)]:h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.1} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                                    </svg>
                                </div>
                                <input
                                    type={showConfirmPassword ? "text" : "password"}
                                    required
                                    value={confirmPassword}
                                    onChange={(e) => setConfirmPassword(e.target.value)}
                                    className="w-full rounded-xl 2xl:rounded-[18px] [@media(min-width:2560px)]:rounded-2xl border border-gray-200 bg-white px-10 xl:px-12 2xl:px-14 [@media(min-width:2560px)]:px-16 py-2.5 xl:py-3 2xl:py-4 [@media(min-width:2560px)]:py-5 text-sm xl:text-base 2xl:text-lg [@media(min-width:2560px)]:text-2xl font-medium placeholder-gray-400 focus:border-[#008459] focus:outline-none transition-all shadow-sm font-jakarta"
                                    placeholder="Confirm Password"
                                />
                                <button
                                    type="button"
                                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                                    className="absolute right-2.5 xl:right-3 2xl:right-4 [@media(min-width:2560px)]:right-5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 transition-colors"
                                >
                                    <svg className="w-3.5 h-3.5 xl:w-4 xl:h-4 2xl:w-5 2xl:h-5 [@media(min-width:2560px)]:w-6 [@media(min-width:2560px)]:h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={showConfirmPassword ? "M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.878 9.878L5.136 5.136m9.014 9.014L18.864 18.864M18.864 5.136L14.152 9.848m-5.32 5.32l-3.696 3.696" : "M15 12a3 3 0 11-6 0 3 3 0 016 0z M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"} />
                                    </svg>
                                </button>
                            </div>

                            {/* Submit Button */}
                            <button
                                type="submit"
                                disabled={loading}
                                className="w-full rounded-xl 2xl:rounded-[18px] [@media(min-width:2560px)]:rounded-2xl py-3 xl:py-4 2xl:py-5 [@media(min-width:2560px)]:py-6 text-base xl:text-lg 2xl:text-2xl [@media(min-width:2560px)]:text-3xl font-bold text-white bg-[#111827] hover:bg-black transition-all disabled:opacity-50 mt-4 xl:mt-6 2xl:mt-8 [@media(min-width:2560px)]:mt-10 shadow-[0_10px_20px_rgba(0,0,0,0.1)] active:scale-[0.98] font-jakarta"
                            >
                                {loading ? 'Processing...' : 'Sign Up Now!'}
                            </button>
                        </form>

                        <p className="mt-4 xl:mt-6 2xl:mt-8 [@media(min-width:2560px)]:mt-10 text-center text-sm xl:text-base 2xl:text-lg [@media(min-width:2560px)]:text-2xl font-medium text-gray-500 font-jakarta">
                            Already have an account? <Link to="/login" className="text-[#008459] hover:underline font-bold ml-1 transition-colors">Log In</Link>
                        </p>
                    </div>
                </div>
            </div>
        </div>
    );
}