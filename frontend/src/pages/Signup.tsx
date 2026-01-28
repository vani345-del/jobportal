import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useSignUp } from '@clerk/clerk-react';
import logo from '../assets/finallogo.png';
import PhoneInput from 'react-phone-input-2';
import 'react-phone-input-2/lib/style.css';

export default function Signup() {
    const { isLoaded, signUp } = useSignUp();
    const [fullName, setFullName] = useState('');
    const [email, setEmail] = useState('');
    const [contactNumber, setContactNumber] = useState('');
    const [password, setPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);
    const [showPassword, setShowPassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);
    const navigate = useNavigate();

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
                // If the only thing missing is a field that Clerk expects us to verify, proceed
                // Otherwise, show the exact fields required.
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

    return (
        <div className="flex flex-col lg:flex-row min-h-screen bg-[#FDFCF7] overflow-x-hidden">
            {/* Left Column - Branding Section */}
            <div className="hidden lg:flex w-1/2 bg-panda-green p-8 xl:p-16 flex-col justify-between text-white relative sticky top-0 h-screen overflow-hidden">
                <div className="relative z-10">
                    <button
                        onClick={() => navigate('/')}
                        className="group flex items-center gap-2 text-sm font-semibold mb-12 xl:mb-20 hover:text-white/80 transition-all font-sans"
                    >
                        <div className="w-6 h-6 flex items-center justify-center">
                            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M15 19l-7-7 7-7" />
                            </svg>
                        </div>
                        Back to Home
                    </button>

                    <div className="space-y-8 xl:space-y-12">
                        <div className="space-y-4 xl:space-y-6">
                            <h1 className="text-[clamp(2rem,4vw,3rem)] font-bold leading-[65px] tracking-[0px] max-w-2xl font-jakarta">
                                Welcome to Pandas 🐼.<br />
                                Smarter Career Decisions
                            </h1>
                            <p className="text-white/90 text-[clamp(0.9rem,1.1vw,1.06rem)] leading-relaxed max-w-lg font-medium">
                                Sign in to continue building your career with personalized insights, jobs, and tools—powered by CareerPanda.ai
                            </p>
                        </div>

                        <div className="space-y-6 xl:space-y-10">
                            {[
                                {
                                    title: "Smart Job Matching",
                                    desc: "AI Powered recommendation tailored to your profile",
                                    icon: <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                                },
                                {
                                    title: "Instant Resume Boost",
                                    desc: "Get Actionable feedback to improve your chances",
                                    icon: <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                                },
                                {
                                    title: "Career Growth Tools",
                                    desc: "Get Actionable feedback to improve your chances",
                                    icon: <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                                }
                            ].map((item, idx) => (
                                <div key={idx} className="flex gap-4 xl:gap-5">
                                    <div className="w-10 h-10 xl:w-12 xl:h-12 bg-white/10 rounded-xl flex items-center justify-center shrink-0 border border-white/10">
                                        <svg className="w-5 h-5 xl:w-6 xl:h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                            {item.icon}
                                        </svg>
                                    </div>
                                    <div>
                                        <h3 className="text-[clamp(1.2rem,1.5vw,1.5rem)] font-semibold leading-[1.3] tracking-[0px] mb-1">{item.title}</h3>
                                        <p className="text-white/60 text-[clamp(0.85rem,1vw,1rem)] font-medium leading-[1.2] tracking-[0px]">{item.desc}</p>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>

                <div className="relative z-10 bg-[#047857] p-6 xl:p-8 rounded-[32px] border border-white/10 shadow-lg mt-8 xl:mt-0">
                    <div className="flex gap-1 mb-4">
                        {[...Array(5)].map((_, i) => (
                            <svg key={i} className="w-4 h-4 xl:w-5 xl:h-5 text-[#FFD700] fill-current" viewBox="0 0 20 20">
                                <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
                            </svg>
                        ))}
                    </div>
                    <blockquote className="text-[clamp(0.95rem,1.1vw,1.125rem)] font-medium leading-relaxed mb-6 italic text-white/90">
                        "We love Landingfolio! Our designers were using it for their projects, so we already knew what kind of design they want."
                    </blockquote>
                    <div className="flex items-center gap-4">
                        <img
                            src="https://i.pravatar.cc/150?u=devon"
                            className="w-10 h-10 xl:w-14 xl:h-14 rounded-full border-2 border-white/20"
                            alt="Devon Lane"
                        />
                        <div>
                            <p className="text-base xl:text-lg font-bold">Devon Lane</p>
                            <p className="text-white/60 text-xs xl:text-sm font-semibold">Co-Founder, Design.co</p>
                        </div>
                    </div>
                </div>

                <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-white opacity-[0.03] rounded-full translate-x-1/2 -translate-y-1/2 blur-3xl pointer-events-none" />
                <div className="absolute bottom-0 left-0 w-[400px] h-[400px] border-[40px] border-white opacity-[0.03] rounded-full -translate-x-1/2 translate-y-1/2 pointer-events-none" />

                {/* Visual Corner Accents */}
                <div className="absolute top-8 right-8 w-16 h-16 border-t-2 border-r-2 border-white/20 pointer-events-none" />
                <div className="absolute bottom-8 left-8 w-16 h-16 border-b-2 border-l-2 border-white/20 pointer-events-none" />
            </div>
            {/* Right Column - Form Section */}
            <div className="w-full lg:w-1/2 flex items-start lg:items-center justify-center p-4 sm:p-6 lg:p-10 lg:self-center py-12 lg:py-0">
                <div className="w-full max-w-[680px] bg-white rounded-[40px] p-6 sm:p-10 lg:p-12 shadow-[0_10px_50px_rgba(0,0,0,0.04)] border border-black/[0.05]">
                    <div className="flex flex-col items-center mb-4 text-center">
                        <img src={logo} alt="CareerPanda" className="h-[150px] mb-2 w-auto object-contain" />
                        <h2 className="text-[clamp(1.75rem,3.5vw,2.25rem)] font-bold tracking-tight text-[#111827] mb-2 uppercase font-jakarta">CREATE YOUR ACCOUNT</h2>
                        <p className="text-[#6B7280] text-[15px] font-medium leading-relaxed max-w-[440px]">
                            CareerPanda gives you AI-powered tools and building blocks to create a strong, job-ready career profile
                        </p>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-8">
                        <button className="flex items-center justify-center gap-3 py-3.5 px-6 border border-[#E5E7EB] rounded-2xl hover:bg-[#F9FAFB] transition-colors font-bold text-sm text-[#374151]">
                            <img src="https://www.svgrepo.com/show/475656/google-color.svg" className="w-5 h-5 flex-shrink-0" alt="" />
                            Sign Up with Google
                        </button>
                        <button className="flex items-center justify-center gap-3 py-3.5 px-6 border border-[#E5E7EB] rounded-2xl hover:bg-[#F9FAFB] transition-colors font-bold text-sm text-[#374151]">
                            <img src="https://www.svgrepo.com/show/475661/linkedin-color.svg" className="w-5 h-5 flex-shrink-0" alt="" />
                            Sign Up with LinkedIn
                        </button>
                    </div>

                    <div className="relative flex items-center justify-center mb-8">
                        <div className="absolute inset-0 flex items-center">
                            <div className="w-full border-t border-[#F3F4F6]"></div>
                        </div>
                        <span className="relative px-6 text-[11px] font-bold text-[#9CA3AF] bg-white uppercase tracking-widest">
                            or continue with your email
                        </span>
                    </div>

                    {error && (
                        <div className="mb-6 rounded-2xl bg-red-50 border border-red-100 p-4 text-xs font-semibold text-red-600 animate-in fade-in slide-in-from-top-1">
                            {error}
                        </div>
                    )}

                    <form className="space-y-4" onSubmit={handleSignup}>
                        {[
                            { id: 'name', type: 'text', value: fullName, setter: setFullName, placeholder: 'Enter Your Full Name', icon: <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" /> },
                            { id: 'email', type: 'email', value: email, setter: setEmail, placeholder: 'Enter Your Email Address', icon: <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" /> },
                        ].map((field) => (
                            <div key={field.id} className="relative group">
                                <div className="absolute left-6 top-1/2 -translate-y-1/2 text-[#9CA3AF] group-focus-within:text-panda-green transition-colors">
                                    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                        {field.icon}
                                    </svg>
                                </div>
                                <input
                                    type={field.type}
                                    required
                                    value={field.value}
                                    onChange={(e) => field.setter(e.target.value)}
                                    className="w-full rounded-2xl border border-[#E5E7EB] bg-[#F9FAFB]/50 px-14 py-4 text-[15px] font-medium placeholder-[#9CA3AF] focus:border-panda-green focus:bg-white focus:outline-none focus:ring-4 focus:ring-panda-green/5 transition-all outline-none"
                                    placeholder={field.placeholder}
                                />
                            </div>
                        ))}

                        <div className="relative group">
                            <PhoneInput
                                country={'us'}
                                value={contactNumber}
                                onChange={(phone) => setContactNumber(phone)}
                                containerClass="!w-full"
                                inputClass="!w-full !rounded-2xl !border !border-[#E5E7EB] !bg-[#F9FAFB]/50 !py-4 !text-[15px] !font-medium !placeholder-[#9CA3AF] focus:!border-panda-green focus:!bg-white focus:!outline-none focus:!ring-4 focus:!ring-panda-green/5 !transition-all !outline-none !h-auto !pl-[70px]"
                                buttonClass="!rounded-l-2xl !border-[#E5E7EB] !bg-transparent hover:!bg-transparent !pl-4"
                                dropdownClass="!shadow-lg !rounded-xl !border-gray-100"
                                searchClass="!p-2 !rounded-lg"
                                enableSearch={true}
                                disableSearchIcon={true}
                            />
                        </div>

                        <div className="relative group">
                            <div className="absolute left-6 top-1/2 -translate-y-1/2 text-[#9CA3AF] group-focus-within:text-panda-green transition-colors">
                                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                                </svg>
                            </div>
                            <input
                                type={showPassword ? "text" : "password"}
                                required
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                className="w-full rounded-2xl border border-[#E5E7EB] bg-[#F9FAFB]/50 px-14 py-4 text-[15px] font-medium placeholder-[#9CA3AF] focus:border-panda-green focus:bg-white focus:outline-none focus:ring-4 focus:ring-panda-green/5 transition-all outline-none"
                                placeholder="Password"
                            />
                            <button
                                type="button"
                                onClick={() => setShowPassword(!showPassword)}
                                className="absolute right-6 top-1/2 -translate-y-1/2 text-[#9CA3AF] hover:text-[#4B5563] transition-colors"
                            >
                                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={showPassword ? "M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.878 9.878L5.136 5.136m9.014 9.014L18.864 18.864M18.864 5.136L14.152 9.848m-5.32 5.32l-3.696 3.696" : "M15 12a3 3 0 11-6 0 3 3 0 016 0z M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"} />
                                </svg>
                            </button>
                        </div>

                        <div className="relative group">
                            <div className="absolute left-6 top-1/2 -translate-y-1/2 text-[#9CA3AF] group-focus-within:text-panda-green transition-colors">
                                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                                </svg>
                            </div>
                            <input
                                type={showConfirmPassword ? "text" : "password"}
                                required
                                value={confirmPassword}
                                onChange={(e) => setConfirmPassword(e.target.value)}
                                className="w-full rounded-2xl border border-[#E5E7EB] bg-[#F9FAFB]/50 px-14 py-4 text-[15px] font-medium placeholder-[#9CA3AF] focus:border-panda-green focus:bg-white focus:outline-none focus:ring-4 focus:ring-panda-green/5 transition-all outline-none"
                                placeholder="Confirm Password"
                            />
                            <button
                                type="button"
                                onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                                className="absolute right-6 top-1/2 -translate-y-1/2 text-[#9CA3AF] hover:text-[#4B5563] transition-colors"
                            >
                                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={showConfirmPassword ? "M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.878 9.878L5.136 5.136m9.014 9.014L18.864 18.864M18.864 5.136L14.152 9.848m-5.32 5.32l-3.696 3.696" : "M15 12a3 3 0 11-6 0 3 3 0 016 0z M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"} />
                                </svg>
                            </button>
                        </div>

                        <button
                            type="submit"
                            disabled={loading}
                            style={{ background: 'var(--bg-button-primary)' }}
                            className="w-full rounded-2xl py-4 text-base font-bold text-white shadow-xl shadow-gray-900/10 transition-all hover:opacity-90 hover:-translate-y-0.5 active:translate-y-0 disabled:opacity-50 mt-4"
                        >
                            {loading ? 'Processing...' : 'Sign Up Now!'}
                        </button>
                    </form>
                    <p className="mt-8 text-center text-sm font-bold text-[#6B7280]">
                        Already Have Account ? <Link to="/login" className="text-panda-green hover:underline ml-1">Log In</Link>
                    </p>
                </div>
            </div>
        </div>
    );
}
