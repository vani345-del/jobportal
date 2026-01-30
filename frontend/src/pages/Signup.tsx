import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useSignUp } from '@clerk/clerk-react';
import logo from '../assets/blacklogo1.png';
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
        <div className="flex flex-col lg:flex-row min-h-screen bg-[#F2F1E8]">
            {/* Left Column - Branding Section */}
            <div className="hidden lg:flex w-1/2 bg-[#008459] p-10 xl:p-12 2xl:p-16 [@media(min-width:2400px)]:p-20 flex-col justify-between text-white relative overflow-hidden h-screen">
                {/* Decorative Circles */}
                <div className="absolute top-0 left-0 w-[400px] h-[400px] xl:w-[600px] xl:h-[600px] 2xl:w-[800px] 2xl:h-[800px] border-[1px] border-white/10 rounded-full -translate-x-1/2 -translate-y-1/2 pointer-events-none" />
                <div className="absolute bottom-0 left-[30%] w-[500px] h-[500px] xl:w-[700px] xl:h-[700px] 2xl:w-[1000px] 2xl:h-[1000px] border-[2px] border-white/10 rounded-full translate-y-1/2 pointer-events-none" />

                <div className="relative z-10">
                    <button
                        onClick={() => navigate('/')}
                        className="flex items-center gap-2 text-sm xl:text-base 2xl:text-xl font-semibold hover:text-white/80 transition-all font-jakarta mb-6 xl:mb-8 2xl:mb-10"
                    >
                        <svg className="w-4 h-4 xl:w-6 xl:h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M15 19l-7-7 7-7" />
                        </svg>
                        Back to Home
                    </button>
                </div>

                <div className="relative z-10 flex-1 flex flex-col justify-center">
                    <div className="max-w-xl xl:max-w-2xl 2xl:max-w-3xl">
                        <h1 className="text-[40px] lg:text-[52px] xl:text-[64px] 2xl:text-[72px] [@media(min-width:2400px)]:text-[84px] font-bold leading-[1.1] mb-4 xl:mb-5 2xl:mb-6 font-jakarta tracking-tight">
                            Welcome to Pandas 🐼.<br />
                            Smarter Career Decisions
                        </h1>
                        <p className="text-white/90 text-base xl:text-lg 2xl:text-xl [@media(min-width:2400px)]:text-2xl font-medium mb-8 xl:mb-10 2xl:mb-12 max-w-[340px] xl:max-w-[500px] 2xl:max-w-[700px] font-jakarta leading-relaxed">
                            Sign in to continue building your career with personalized insights, jobs, and tools—powered by CareerPanda.ai
                        </p>

                       
                    </div>
                </div>

                <div className="relative z-10 mt-auto pt-6">
                    <div className="flex gap-1 mb-3 xl:mb-4 2xl:mb-5">
                        {[...Array(5)].map((_, i) => (
                            <svg key={i} className="w-5 h-5 xl:w-7 xl:h-7 2xl:w-8 2xl:h-8 text-[#FFB800] fill-current" viewBox="0 0 20 20">
                                <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
                            </svg>
                        ))}
                    </div>
                    <p className="text-[14px] xl:text-[16px] 2xl:text-[18px] [@media(min-width:2400px)]:text-[20px] font-medium leading-relaxed mb-4 xl:mb-5 2xl:mb-6 max-w-sm xl:max-w-md 2xl:max-w-xl text-white italic font-jakarta">
                        "We love Landingfolio! Our designers were using it for their projects, so we already knew what kind of design they want."
                    </p>
                    <div className="flex items-center gap-4 xl:gap-6">
                        <img
                            src="https://i.pravatar.cc/150?u=devon"
                            className="w-12 h-12 xl:w-16 xl:h-16 2xl:w-20 2xl:h-20 rounded-full border-2 border-white/20"
                            alt="Devon Lane"
                        />
                        <div>
                            <p className="font-bold text-sm xl:text-xl 2xl:text-2xl font-jakarta">Devon Lane</p>
                            <p className="text-white/60 text-xs xl:text-base 2xl:text-lg font-jakarta">Co-Founder, Design.co</p>
                        </div>
                    </div>
                </div>
            </div>

            {/* Right Column - Form Section */}
            <div className="w-full lg:w-1/2 flex items-center justify-center p-4 md:p-8 lg:p-8 xl:p-10 2xl:p-12 [@media(min-width:2400px)]:p-16 lg:h-screen">
                <div className="w-full max-w-[540px] xl:max-w-[700px] 2xl:max-w-[850px] [@media(min-width:2400px)]:max-w-[950px]">
                    <div className="bg-white rounded-[24px] xl:rounded-[32px] 2xl:rounded-[40px] p-6 md:p-8 xl:p-10 2xl:p-12 shadow-[0_20px_50px_rgba(0,0,0,0.04)] border border-gray-100">
                        <div className="flex flex-col items-center mb-6 xl:mb-8 2xl:mb-10 text-center">
                            <img src={logo} alt="CareerPanda" className="h-16 xl:h-24 2xl:h-32 mb-4 xl:mb-6 w-auto object-contain" />
                            <h2 className="text-2xl lg:text-3xl xl:text-4xl 2xl:text-5xl font-bold text-gray-900 mb-2 xl:mb-3 font-jakarta">Create Your Account</h2>
                            <p className="text-gray-500 text-sm xl:text-lg 2xl:text-xl leading-relaxed max-w-[340px] xl:max-w-[520px] 2xl:max-w-[650px] font-jakarta">
                                CareerPanda gives you AI-powered tools and building blocks to create a strong, job-ready career profile
                            </p>
                        </div>

                        <div className="flex flex-col gap-2 xl:gap-3 mb-5 xl:mb-7">
                            <button className="flex items-center justify-center gap-3 w-full py-3.5 xl:py-5 px-4 border border-gray-200 rounded-xl xl:rounded-2xl hover:bg-gray-50 transition-all font-bold text-sm xl:text-lg 2xl:text-2xl text-gray-700 shadow-sm font-jakarta">
                                <img src="https://www.svgrepo.com/show/475656/google-color.svg" className="w-5 h-5 xl:w-7 xl:h-7 2xl:w-9 2xl:h-9" alt="" />
                                <span>Sign Up with Google</span>
                            </button>
                            <button className="flex items-center justify-center gap-3 w-full py-3.5 xl:py-5 px-4 border border-gray-200 rounded-xl xl:rounded-2xl hover:bg-gray-50 transition-all font-bold text-sm xl:text-lg 2xl:text-2xl text-gray-700 shadow-sm font-jakarta">
                                <img src="https://www.svgrepo.com/show/475661/linkedin-color.svg" className="w-5 h-5 xl:w-7 xl:h-7 2xl:w-9 2xl:h-9" alt="" />
                                <span>Sign Up with LinkedIn</span>
                            </button>
                        </div>

                        <div className="relative flex items-center justify-center mb-5 xl:mb-7">
                            <div className="absolute inset-0 flex items-center">
                                <div className="w-full border-t border-gray-100"></div>
                            </div>
                            <span className="relative px-4 xl:px-6 text-[10px] xl:text-sm 2xl:text-[18px] font-bold text-gray-400 bg-white uppercase tracking-[0.1em] font-jakarta">
                                or continue with your email
                            </span>
                        </div>

                        {error && (
                            <div className="mb-6 rounded-xl bg-red-50 border border-red-200 p-4 text-sm font-bold text-red-600 flex items-center gap-3 font-jakarta">
                                <svg className="w-5 h-5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                                </svg>
                                {error}
                            </div>
                        )}

                        <form className="space-y-3 xl:space-y-4" onSubmit={handleSignup}>
                            <div className="relative group">
                                <div className="absolute left-4 xl:left-6 top-1/2 -translate-y-1/2 text-gray-400 group-focus-within:text-[#008459] transition-colors">
                                    <svg className="w-5 h-5 xl:w-7 xl:h-7" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.1} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                                    </svg>
                                </div>
                                <input
                                    type="text"
                                    required
                                    value={fullName}
                                    onChange={(e) => setFullName(e.target.value)}
                                    className="w-full rounded-xl xl:rounded-2xl border border-gray-200 bg-white px-12 xl:px-18 py-3.5 xl:py-5 2xl:py-7 text-sm xl:text-lg 2xl:text-xl font-medium placeholder-gray-400 focus:border-[#008459] focus:outline-none transition-all shadow-sm font-jakarta"
                                    placeholder="Enter Your Full Name"
                                />
                            </div>

                            <div className="relative group">
                                <div className="absolute left-4 xl:left-6 top-1/2 -translate-y-1/2 text-gray-400 group-focus-within:text-[#008459] transition-colors">
                                    <svg className="w-5 h-5 xl:w-7 xl:h-7" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.1} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                                    </svg>
                                </div>
                                <input
                                    type="email"
                                    required
                                    value={email}
                                    onChange={(e) => setEmail(e.target.value)}
                                    className="w-full rounded-xl xl:rounded-2xl border border-gray-200 bg-white px-12 xl:px-18 py-3.5 xl:py-5 2xl:py-7 text-sm xl:text-lg 2xl:text-xl font-medium placeholder-gray-400 focus:border-[#008459] focus:outline-none transition-all shadow-sm font-jakarta"
                                    placeholder="Enter Your Email Address"
                                />
                            </div>

                            <div className="relative phone-input-redesign group">
                                <PhoneInput
                                    country={'us'}
                                    value={contactNumber}
                                    onChange={(phone) => setContactNumber(phone)}
                                    containerClass="!w-full"
                                    inputClass="!w-full !rounded-xl xl:!rounded-2xl !border !border-gray-200 !bg-white !py-3.5 xl:!py-5 2xl:!py-7 !text-sm xl:!text-lg 2xl:!text-xl !font-medium !placeholder-gray-400 focus:!border-[#008459] focus:!outline-none !transition-all !h-auto !pl-14 xl:!pl-18 !shadow-sm !font-jakarta"
                                    buttonClass="!rounded-l-xl xl:!rounded-l-2xl !border-gray-200 !bg-transparent hover:!bg-transparent !pl-3 xl:!pl-5"
                                    dropdownClass="!shadow-xl !rounded-xl !border-gray-100"
                                    searchClass="!p-2 !rounded-lg"
                                    enableSearch={true}
                                />
                            </div>

                            <div className="relative group">
                                <div className="absolute left-4 xl:left-6 top-1/2 -translate-y-1/2 text-gray-400 group-focus-within:text-[#008459] transition-colors">
                                    <svg className="w-5 h-5 xl:w-7 xl:h-7" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.1} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                                    </svg>
                                </div>
                                <input
                                    type={showPassword ? "text" : "password"}
                                    required
                                    value={password}
                                    onChange={(e) => setPassword(e.target.value)}
                                    className="w-full rounded-xl xl:rounded-2xl border border-gray-200 bg-white px-12 xl:px-18 py-3.5 xl:py-5 2xl:py-7 text-sm xl:text-lg 2xl:text-xl font-medium placeholder-gray-400 focus:border-[#008459] focus:outline-none transition-all shadow-sm font-jakarta"
                                    placeholder="Password"
                                />
                                <button
                                    type="button"
                                    onClick={() => setShowPassword(!showPassword)}
                                    className="absolute right-4 xl:right-6 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 transition-colors"
                                >
                                    <svg className="w-5 h-5 xl:w-7 xl:h-7" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={showPassword ? "M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.878 9.878L5.136 5.136m9.014 9.014L18.864 18.864M18.864 5.136L14.152 9.848m-5.32 5.32l-3.696 3.696" : "M15 12a3 3 0 11-6 0 3 3 0 016 0z M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"} />
                                    </svg>
                                </button>
                            </div>

                            <div className="relative group">
                                <div className="absolute left-4 xl:left-6 top-1/2 -translate-y-1/2 text-gray-400 group-focus-within:text-[#008459] transition-colors">
                                    <svg className="w-5 h-5 xl:w-7 xl:h-7" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.1} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                                    </svg>
                                </div>
                                <input
                                    type={showConfirmPassword ? "text" : "password"}
                                    required
                                    value={confirmPassword}
                                    onChange={(e) => setConfirmPassword(e.target.value)}
                                    className="w-full rounded-xl xl:rounded-2xl border border-gray-200 bg-white px-12 xl:px-18 py-3.5 xl:py-5 2xl:py-7 text-sm xl:text-lg 2xl:text-xl font-medium placeholder-gray-400 focus:border-[#008459] focus:outline-none transition-all shadow-sm font-jakarta"
                                    placeholder="Confirm Password"
                                />
                                <button
                                    type="button"
                                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                                    className="absolute right-4 xl:right-6 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 transition-colors"
                                >
                                    <svg className="w-5 h-5 xl:w-7 xl:h-7" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={showConfirmPassword ? "M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.878 9.878L5.136 5.136m9.014 9.014L18.864 18.864M18.864 5.136L14.152 9.848m-5.32 5.32l-3.696 3.696" : "M15 12a3 3 0 11-6 0 3 3 0 016 0z M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"} />
                                    </svg>
                                </button>
                            </div>

                            <button
                                type="submit"
                                disabled={loading}
                                className="w-full rounded-xl xl:rounded-2xl py-3 xl:py-4 text-base xl:text-xl 2xl:text-2xl font-bold text-white bg-[#111827] hover:bg-black transition-all disabled:opacity-50 mt-4 xl:mt-6 2xl:mt-8 shadow-[0_10px_20px_rgba(0,0,0,0.1)] active:scale-[0.98] font-jakarta"
                            >
                                {loading ? 'Processing...' : 'Sign Up Now!'}
                            </button>
                        </form>

                        <p className="mt-5 xl:mt-7 text-center text-sm xl:text-base 2xl:text-lg font-medium text-gray-500 font-jakarta">
                            Already Have Account ? <Link to="/login" className="text-[#008459] hover:underline font-bold ml-1 transition-colors">Log In</Link>
                        </p>
                    </div>
                </div>
            </div>
        </div>
    );
}
