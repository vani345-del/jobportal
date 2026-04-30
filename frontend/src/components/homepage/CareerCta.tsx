import { useNavigate } from 'react-router-dom';
import { useAuth } from '@clerk/clerk-react';
import { useEffect, useRef, useState } from 'react';
import headpanda from '../../assets/homepage/headpanda.png';

const grass = "https://res.cloudinary.com/dinjlr7se/image/upload/v1770112922/grass_s8tbce.png";
const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';

interface Plan {
    id: number;
    name: string;
    price: string;
    duration_days: number;
    is_addon: boolean;
    is_trial: boolean;
    trial_duration_days?: number;
    max_resumes_download?: number;
    max_cover_letters_download?: number;
    max_ats_checks?: number;
    max_job_match?: number;
    max_jobs_apply?: number;
    max_jobs_tailor?: number;
    max_resumes_build?: number;
    features?: string[];
}

async function startCheckout(planId: number, token: string) {
    const res = await fetch(`${API_URL}/api/subscriptions/create-order`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({ planId }),
    });
    if (!res.ok) {
        const errorData = await res.json().catch(() => ({}));
        throw new Error(errorData.message || `Server error: ${res.status}`);
    }
    const order = await res.json();

    if (order.redirectUrl) {
        window.location.href = order.redirectUrl;
    } else {
        throw new Error('No redirect URL returned from backend');
    }
}

async function purchaseAddon(planId: number, token: string) {
    const res = await fetch(`${API_URL}/api/subscriptions/purchase-addon`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({ planId }),
    });
    if (!res.ok) {
        const errorData = await res.json().catch(() => ({}));
        throw new Error(errorData.message || `Server error: ${res.status}`);
    }
    const order = await res.json();

    if (order.redirectUrl) {
        window.location.href = order.redirectUrl;
    } else {
        throw new Error('No redirect URL returned from backend');
    }
}

export default function CareerCta({ compact }: { compact?: boolean }) {
    const navigate = useNavigate();
    const { isLoaded, isSignedIn, getToken } = useAuth();
    const [currentPlan, setCurrentPlan] = useState<any>(null);
    const [loadingPlanId, setLoadingPlanId] = useState<number | null>(null);
    const compactViewportRef = useRef<HTMLDivElement | null>(null);
    const compactContentRef = useRef<HTMLDivElement | null>(null);
    const [compactScale, setCompactScale] = useState(1);
    const [addonPlans, setAddonPlans] = useState<Plan[]>([]);
    const [trialPlans, setTrialPlans] = useState<Plan[]>([]);
    const [mainPlans, setMainPlans] = useState<Plan[]>([]);
    const [trialEligibility, setTrialEligibility] = useState<{
        eligible: boolean;
        reason: string;
        currentPlan: string | null;
        hadTrialBefore: boolean;
    } | null>(null);

    useEffect(() => {
        const fetchPlan = async () => {
            if (isSignedIn) {
                try {
                    const token = await getToken();
                    const res = await fetch(`${API_URL}/api/billing/current-plan`, {
                        headers: { 'Authorization': `Bearer ${token}` }
                    });
                    if (res.ok) {
                        const data = await res.json();
                        setCurrentPlan(data);
                    } else if (res.status !== 404 && res.status !== 401) {
                        // 404 = backend not running, 401 = user not synced yet (new registration)
                        console.error('Failed to fetch plan:', res.status);
                    }

                    // Fetch trial eligibility for signed-in users
                    const eligibilityRes = await fetch(`${API_URL}/api/subscriptions/trial-eligibility`, {
                        headers: { 'Authorization': `Bearer ${token}` }
                    });
                    if (eligibilityRes.ok) {
                        const eligibilityData = await eligibilityRes.json();
                        setTrialEligibility(eligibilityData);
                    }
                } catch (e) {
                    // Silently fail - this is expected if backend isn't running
                    // console.error('Failed to fetch plan:', e);
                }
            }
        };
        fetchPlan();
    }, [isSignedIn, getToken]);

    // Fetch main plans with dynamic features from API
    useEffect(() => {
        const fetchMainPlans = async () => {
            try {
                // Fetch main plans (Free, Basic, Premium - IDs 1, 2, 3)
                const mainRes = await fetch(`${API_URL}/api/subscriptions/plans?ids=1,2,3`);
                if (mainRes.ok) {
                    const mainData = await mainRes.json();
                    setMainPlans(mainData);
                }
            } catch (e) {
                console.error('Failed to fetch main plans:', e);
            }
        };
        fetchMainPlans();
    }, []);

    // TASK 18.1 & 19.1: Fetch add-on and trial plans from API
    useEffect(() => {
        const fetchPlans = async () => {
            try {
                // Fetch add-on plans
                const addonRes = await fetch(`${API_URL}/api/subscriptions/plans?is_addon=true`);
                if (addonRes.ok) {
                    const addonData = await addonRes.json();
                    setAddonPlans(addonData);
                }

                // Fetch trial plans
                const trialRes = await fetch(`${API_URL}/api/subscriptions/plans?is_trial=true`);
                if (trialRes.ok) {
                    const trialData = await trialRes.json();
                    setTrialPlans(trialData);
                }
            } catch (e) {
                console.error('Failed to fetch plans:', e);
            }
        };
        fetchPlans();
    }, []);

    useEffect(() => {
        if (!compact) return;

        const updateCompactScale = () => {
            const viewport = compactViewportRef.current;
            const content = compactContentRef.current;
            if (!viewport || !content) return;

            const availableWidth = Math.max(viewport.clientWidth - 8, 1);
            const availableHeight = Math.max(viewport.clientHeight - 8, 1);
            const contentWidth = content.scrollWidth;
            const contentHeight = content.scrollHeight;
            if (!contentWidth || !contentHeight) return;

            const nextScale = Math.min(
                1,
                availableWidth / contentWidth,
                availableHeight / contentHeight,
            );

            setCompactScale(nextScale);
        };

        const rafId = window.requestAnimationFrame(updateCompactScale);
        window.addEventListener('resize', updateCompactScale);

        return () => {
            window.cancelAnimationFrame(rafId);
            window.removeEventListener('resize', updateCompactScale);
        };
    }, [compact]);

    const handleUpgrade = async (planId: number, planName: string, planPrice: string) => {
        if (!isLoaded) return;
        if (!isSignedIn) {
            navigate('/register');
            return;
        }

        // Eligibility Check
        if (currentPlan) {
            if (currentPlan.subscription_id === planId) {
                alert(`You already have the ${planName} plan active.`);
                return;
            }
            // Basic downgrade check
            const currentPrice = parseFloat(currentPlan.price || '0');
            const targetPrice = parseFloat(planPrice);
            if (currentPrice > 0 && targetPrice <= currentPrice && currentPlan.subscription_id !== 1) { // 1 is Free
                alert(`You cannot downgrade your plan while it is still active.`);
                return;
            }
        }

        try {
            setLoadingPlanId(planId);
            const token = await getToken();
            if (!token) throw new Error('No auth token');
            await startCheckout(planId, token);
        } catch (e: any) {
            setLoadingPlanId(null);
            alert(e.message);
        }
    };

    // TASK 18.5: Handle add-on purchase flow
    const handleAddonPurchase = async (planId: number, planName: string) => {
        if (!isLoaded) return;
        if (!isSignedIn) {
            navigate('/register');
            return;
        }

        // FRONTEND VALIDATION: Check if user has an active main plan before purchasing add-on
        if (currentPlan) {
            // Check if current plan is Free (subscription_id = 1) or no active paid plan
            if (currentPlan.subscription_id === 1 || currentPlan.name?.toLowerCase() === 'free') {
                alert('You must have an active paid subscription (Basic or Premium) to purchase add-ons. Please upgrade your plan first.');
                navigate('/pricing');
                return;
            }
        } else {
            // No current plan found - user might not have any subscription
            alert('You must have an active paid subscription to purchase add-ons. Please choose a plan first.');
            navigate('/pricing');
            return;
        }

        try {
            setLoadingPlanId(planId);
            const token = await getToken();
            if (!token) throw new Error('No auth token');
            await purchaseAddon(planId, token);
        } catch (e: any) {
            setLoadingPlanId(null);
            alert(e.message);
        }
    };

    // TASK 19.5: Handle trial subscription flow (no payment redirect)
    const handleTrialStart = async (planId: number, planName: string) => {
        if (!isLoaded) return;
        if (!isSignedIn) {
            navigate('/register');
            return;
        }

        // Check trial eligibility before proceeding
        if (trialEligibility && !trialEligibility.eligible) {
            alert(trialEligibility.reason);
            return;
        }

        try {
            setLoadingPlanId(planId);
            const token = await getToken();
            if (!token) throw new Error('No auth token');
            
            const res = await fetch(`${API_URL}/api/subscriptions/create-order`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`,
                },
                body: JSON.stringify({ planId }),
            });
            
            if (!res.ok) {
                const errorData = await res.json().catch(() => ({}));
                throw new Error(errorData.message || `Server error: ${res.status}`);
            }
            
            const result = await res.json();
            
            // For trial plans, backend returns subscription details instead of redirectUrl
            if (result.subscription) {
                // Show success modal with clear information
                const trialDays = result.subscription.daysRemaining || result.subscription.trial_duration_days || 7;
                const trialEndDate = result.subscription.trialEndDate ? new Date(result.subscription.trialEndDate).toLocaleDateString() : '';
                
                const confirmed = window.confirm(
                    `🎉 Trial Started Successfully!\n\n` +
                    `✓ You now have ${trialDays} days of FREE premium access\n` +
                    `✓ No payment required during trial\n` +
                    `✓ Trial ends on ${trialEndDate}\n` +
                    `✓ After trial ends, you can upgrade to continue\n\n` +
                    `Click OK to go to your dashboard and start using premium features!`
                );
                
                if (confirmed) {
                    window.location.href = '/dashboard';
                } else {
                    window.location.href = '/billing';
                }
            } else if (result.redirectUrl) {
                // Fallback for non-trial plans
                window.location.href = result.redirectUrl;
            } else {
                throw new Error('Unexpected response from backend');
            }
        } catch (e: any) {
            setLoadingPlanId(null);
            alert(e.message);
        }
    };

    if (!isLoaded) {
        return (
            <div className="w-full py-20 flex justify-center items-center">
                <div className="h-8 w-8 animate-spin rounded-full border-4 border-[#2563EB] border-t-transparent"></div>
            </div>
        );
    }

    if (compact) {
        // Get features from API data or fallback to hardcoded
        const freeFeatures = mainPlans.find(p => p.id === 1)?.features || ['Basic Resume Builder', '3 Job Applications/month', 'ATS Score Check (1/week)', 'Community Support'];
        const basicFeatures = mainPlans.find(p => p.id === 2)?.features || ['Advanced Resume Builder', 'Unlimited Job Applications', 'Unlimited ATS Checks', 'Cover Letter Generator', 'Priority Support', 'Interview Prep Tools'];
        const premiumFeatures = mainPlans.find(p => p.id === 3)?.features || ['Everything in Basic', '1-on-1 Consultation (2/month)', 'Attorney Consultation', 'Salary Negotiation Guide', 'Referral Network Access', 'Tax Filing Assistance', 'Dedicated Account Manager'];

        return (
            <section className="h-full w-full relative overflow-hidden" style={{ background: 'linear-gradient(360deg, #FFFFFF 0%, #B3EBFA 100%)' }}>
                <div ref={compactViewportRef} className="relative z-20 h-full w-full overflow-hidden px-2 sm:px-3">
                    <div className="h-full w-full flex items-start justify-center pt-2 sm:pt-3">
                        <div className="origin-top will-change-transform" style={{ transform: `scale(${compactScale})` }}>
                            <div ref={compactContentRef} className="w-[820px] max-w-[820px]">
                                <h2 className="font-semibold tracking-[-0.01em] text-[#0F1729] text-[clamp(1.1rem,2.2vw,2.2rem)] leading-[1.15] mb-2 text-center">
                                    "Scale fast, pay calm. Panda<br />
                                    hates <span className="text-[#10B981]">pricing surprises.</span>
                                </h2>
                                <p className="text-[#64748B] text-sm mb-5 text-center max-w-[560px] mx-auto">
                                    Choose the plan that fits your career goals
                                </p>

                                <div className="grid grid-cols-3 gap-4 items-end w-full">
                                    <div className="bg-white rounded-[18px] p-4 shadow-sm hover:shadow-md transition-shadow flex flex-col items-center text-center w-full min-h-[300px] border border-transparent">
                                        <h3 className="text-lg font-bold text-[#0F1729] mb-2">Free</h3>
                                        <div className="flex items-baseline gap-1 mb-1.5">
                                            <span className="text-4xl font-bold text-[#0F1729]">${mainPlans.find(p => p.id === 1)?.price || '0'}</span>
                                            <span className="text-[#64748B] text-xs">/month</span>
                                        </div>
                                        <p className="text-[#64748B] text-xs mb-4">Perfect for getting started</p>
                                        <ul className="space-y-2 mb-4 text-left w-full pl-1.5">
                                            {freeFeatures.map((item, i) => (
                                                <li key={i} className="flex items-start gap-2 text-xs text-[#334155] leading-tight">
                                                    <svg className="w-3.5 h-3.5 text-[#2563EB] shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
                                                    <span>{item}</span>
                                                </li>
                                            ))}
                                        </ul>
                                        <button
                                            onClick={() => navigate(isSignedIn ? '/dashboard' : '/register')}
                                            className="w-full bg-[#2563EB] hover:bg-blue-700 text-white font-bold py-2 rounded-lg transition-colors mt-auto shadow-lg shadow-blue-200 text-xs"
                                        >
                                            {isSignedIn ? 'Go to Dashboard' : 'Get Started Free'}
                                        </button>
                                    </div>

                                    <div className="relative z-10 w-full pt-8.5">
                                        <div className="absolute -top-2 left-1/2 -translate-x-1/2 w-[86px] z-10">
                                            <img src={headpanda} alt="Panda" className="w-full h-auto drop-shadow-md" />
                                        </div>
                                        <div className="absolute top-6 left-1/2 -translate-x-1/2 bg-white text-[#2563EB] text-[10px] font-bold px-3 py-0.5 rounded-full shadow-md z-40 flex items-center gap-1 border border-blue-50">
                                            Most Popular
                                        </div>
                                        <div className="bg-[#2563EB] rounded-[20px] p-4 shadow-2xl flex flex-col items-center text-center w-full min-h-[340px] border border-[#2563EB] text-white relative overflow-hidden">
                                            <h3 className="text-lg font-bold mb-2 relative z-10">Basic</h3>
                                            <div className="flex items-baseline gap-1 mb-1.5 relative z-10">
                                                <span className="text-4xl font-bold">${mainPlans.find(p => p.id === 2)?.price || '9.99'}</span>
                                                <span className="text-white/70 text-xs">/month</span>
                                            </div>
                                            <p className="text-white/70 text-xs mb-4 relative z-10">Great for active job seekers</p>
                                            <ul className="space-y-2 mb-4 text-left w-full pl-1.5 relative z-10">
                                                {basicFeatures.map((item, i) => (
                                                    <li key={i} className="flex items-start gap-2 text-xs leading-tight">
                                                        <svg className="w-3.5 h-3.5 text-[#F97316] shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" /></svg>
                                                        <span>{item}</span>
                                                    </li>
                                                ))}
                                            </ul>
                                            <button
                                                onClick={() => {
                                                    const basicPlan = mainPlans.find(p => p.id === 2);
                                                    handleUpgrade(2, 'Basic', basicPlan?.price || '9.99');
                                                }}
                                                disabled={loadingPlanId !== null}
                                                className="w-full bg-[#F97316] hover:bg-orange-600 text-white font-bold py-2 rounded-lg transition-colors mt-auto shadow-lg shadow-orange-900/20 relative z-10 text-xs disabled:opacity-70 disabled:cursor-not-allowed"
                                            >
                                                {loadingPlanId === 2 ? 'Processing...' : (isSignedIn ? 'Upgrade Now' : 'Start Free Trial')}
                                            </button>
                                        </div>
                                    </div>

                                    <div className="bg-white rounded-[18px] p-4 shadow-sm hover:shadow-md transition-shadow flex flex-col items-center text-center w-full min-h-[340px] border border-transparent">
                                        <h3 className="text-lg font-bold text-[#0F1729] mb-2">Premium</h3>
                                        <div className="flex items-baseline gap-1 mb-1.5">
                                            <span className="text-4xl font-bold text-[#0F1729]">${mainPlans.find(p => p.id === 3)?.price || '19.99'}</span>
                                            <span className="text-[#64748B] text-xs">/month</span>
                                        </div>
                                        <p className="text-[#64748B] text-xs mb-4">For serious career growth</p>
                                        <ul className="space-y-2 mb-4 text-left w-full pl-1.5">
                                            {premiumFeatures.map((item, i) => (
                                                <li key={i} className="flex items-start gap-2 text-xs text-[#334155] leading-tight">
                                                    <svg className="w-3.5 h-3.5 text-[#2563EB] shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
                                                    <span>{item}</span>
                                                </li>
                                            ))}
                                        </ul>
                                        <button
                                            onClick={() => {
                                                const premiumPlan = mainPlans.find(p => p.id === 3);
                                                handleUpgrade(3, 'Premium', premiumPlan?.price || '19.99');
                                            }}
                                            disabled={loadingPlanId !== null}
                                            className="w-full bg-[#2563EB] hover:bg-blue-700 text-white font-bold py-2 rounded-lg transition-colors mt-auto shadow-lg shadow-blue-200 text-xs disabled:opacity-70 disabled:cursor-not-allowed"
                                        >
                                            {loadingPlanId === 3 ? 'Processing...' : (isSignedIn ? 'Upgrade Now' : 'Get Started')}
                                        </button>
                                    </div>
                                </div>

                                <div className="w-full h-12 -mt-1 pointer-events-none overflow-hidden">
                                    <img src={grass} alt="Grass Field" className="w-full h-full object-cover object-center" />
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </section>
        );
    }

    return (
        <section className={`w-full relative ${compact ? 'pt-4 md:pt-6' : 'pt-10 md:pt-12 lg:pt-16 xl:pt-20'} pb-0 overflow-visible`} style={{ background: 'linear-gradient(360deg, #FFFFFF 0%, #B3EBFA 100%)' }}>
            {/* Background Grass */}
            <div className="absolute bottom-0 left-0 right-0 w-full h-[50px] md:h-[80px] lg:h-[100px] xl:h-[120px] z-40 pointer-events-none">
                <img src={grass} alt="Grass Field" className="w-full h-full object-cover object-top" />
            </div>

            <div className="container-responsive mx-auto max-w-[1000px] lg:max-w-[1100px] xl:max-w-[1200px] relative z-20 flex flex-col items-center pb-4 lg:pb-5 xl:pb-6">

                {/* Heading */}
                <h2 className="font-semibold tracking-[-0.01em] text-[#0F1729] text-[clamp(1.15rem,3vw,3.2rem)] leading-[1.125] mb-3 lg:mb-3.5 xl:mb-4 text-center">
                    "Scale fast, pay calm. Panda<br />
                    hates <span className="text-[#10B981]">pricing surprises.</span>
                </h2>
                <p className="text-[#64748B] text-xs md:text-sm lg:text-sm xl:text-base mb-8 md:mb-10 lg:mb-12 xl:mb-14 text-center max-w-lg lg:max-w-[34rem] xl:max-w-xl px-4">
                    Choose the plan that fits your career goals
                </p>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 lg:gap-6 xl:gap-7 items-end w-full max-w-[900px] lg:max-w-[1000px] xl:max-w-[1100px] pb-6 lg:pb-8 xl:pb-10">

                    {/* Free Plan - left on desktop */}
                    <div className="order-2 lg:order-1 bg-white rounded-[16px] lg:rounded-[20px] xl:rounded-[24px] p-4 md:p-5 lg:p-6 xl:p-7 shadow-sm hover:shadow-md transition-shadow flex flex-col items-center text-center w-full h-auto min-h-[320px] lg:min-h-[360px] xl:min-h-[400px] border border-transparent relative z-10 mb-6 lg:mb-0">
                        <h3 className="text-base lg:text-lg xl:text-xl font-bold text-[#0F1729] mb-2.5 lg:mb-3 xl:mb-3.5">Free</h3>
                        <div className="flex items-baseline gap-1 lg:gap-1.25 xl:gap-1.5 mb-1.5 lg:mb-2 xl:mb-2.5">
                            <span className="text-3xl md:text-4xl lg:text-5xl xl:text-5xl font-bold text-[#0F1729]">${mainPlans.find(p => p.id === 1)?.price || '0'}</span>
                            <span className="text-[#64748B] text-[10px] md:text-xs lg:text-xs xl:text-sm">/month</span>
                        </div>
                        <p className="text-[#64748B] text-[10px] lg:text-xs xl:text-xs mb-4 lg:mb-5 xl:mb-5.5">Perfect for getting started</p>
                        <ul className="space-y-2 lg:space-y-2.5 xl:space-y-3 mb-4 lg:mb-5 xl:mb-6 text-left w-full pl-2">
                            {(mainPlans.find(p => p.id === 1)?.features || ['Basic Resume Builder', '3 Job Applications/month', 'ATS Score Check (1/week)', 'Community Support']).map((item, i) => (
                                <li key={i} className="flex items-center gap-2 lg:gap-2.5 xl:gap-3 text-[10px] lg:text-xs xl:text-xs text-[#334155]">
                                    <svg className="w-3 h-3 lg:w-3.5 lg:h-3.5 xl:w-4 xl:h-4 text-[#2563EB]" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
                                    {item}
                                </li>
                            ))}
                        </ul>
                        <button
                            onClick={() => navigate(isSignedIn ? '/dashboard' : '/register')}
                            className="w-full bg-[#2563EB] hover:bg-blue-700 text-white font-bold py-2 xl:py-3 rounded-lg xl:rounded-xl transition-colors mt-auto shadow-lg shadow-blue-200 text-xs xl:text-sm">
                            {isSignedIn ? 'Go to Dashboard' : 'Get Started Free'}
                        </button>
                    </div>

                    {/* Basic Plan (Popular) - center */}
                    <div className="order-1 lg:order-2 relative z-30 w-full mb-6 lg:mb-0">
                        <div className="absolute -top-[45px] md:-top-[55px] lg:-top-[65px] xl:-top-[75px] left-1/2 -translate-x-1/2 w-[90px] md:w-[100px] lg:w-[115px] xl:w-[130px] z-10">
                            <img src={headpanda} alt="Panda" className="w-full h-auto drop-shadow-md" />
                        </div>
                        <div className="absolute -top-3 lg:-top-3.5 xl:-top-4 left-1/2 -translate-x-1/2 bg-white text-[#2563EB] text-[9px] lg:text-[10px] xl:text-[11px] font-bold px-2.5 lg:px-3 xl:px-3.5 py-0.5 lg:py-1 xl:py-1.25 rounded-full shadow-md z-40 flex items-center gap-1 border border-blue-50">
                            Most Popular
                        </div>
                        <div className="bg-[#2563EB] rounded-[16px] lg:rounded-[20px] xl:rounded-[24px] p-4 md:p-5 lg:p-6 xl:p-7 shadow-2xl flex flex-col items-center text-center w-full h-auto min-h-[370px] lg:min-h-[420px] xl:min-h-[470px] border border-[#2563EB] text-white relative overflow-hidden">
                            <h3 className="text-base lg:text-lg xl:text-xl font-bold mb-2 lg:mb-2.5 xl:mb-3 relative z-10">Basic</h3>
                            
                            {/* TASK 19.3 & 19.4: Display trial duration and price after trial - ONLY for eligible users */}
                            {trialPlans.find(t => t.name.toLowerCase().includes('basic')) && trialEligibility?.eligible ? (
                                <>
                                    <div className="bg-green-500 text-white text-xs lg:text-sm font-bold px-3 py-1 rounded-full mb-2 relative z-10">
                                        {trialPlans.find(t => t.name.toLowerCase().includes('basic'))?.trial_duration_days} Days Free Trial
                                    </div>
                                    <div className="flex items-baseline gap-1 mb-1 relative z-10">
                                        <span className="text-2xl md:text-3xl lg:text-4xl xl:text-4xl font-bold line-through opacity-70">${mainPlans.find(p => p.id === 2)?.price || '9.99'}</span>
                                    </div>
                                    <p className="text-white/90 text-xs lg:text-sm mb-2 relative z-10">Then ${mainPlans.find(p => p.id === 2)?.price || '9.99'}/month</p>
                                </>
                            ) : (
                                <>
                                    <div className="flex items-baseline gap-1 mb-1.5 lg:mb-2 xl:mb-2.5 relative z-10">
                                        <span className="text-3xl md:text-4xl lg:text-5xl xl:text-5xl font-bold">${mainPlans.find(p => p.id === 2)?.price || '9.99'}</span>
                                        <span className="text-white/70 text-[10px] md:text-xs lg:text-xs xl:text-sm">/month</span>
                                    </div>
                                    {trialEligibility && !trialEligibility.eligible && trialEligibility.hadTrialBefore && (
                                        <p className="text-white/90 text-xs mb-2 relative z-10">
                                            ✓ Trial already used
                                        </p>
                                    )}
                                </>
                            )}
                            
                            <p className="text-white/70 text-[10px] lg:text-xs xl:text-xs mb-4 lg:mb-5 xl:mb-5.5 relative z-10">Great for active job seekers</p>
                            <ul className="space-y-2 lg:space-y-2.5 xl:space-y-3 mb-4 lg:mb-5 xl:mb-6 text-left w-full pl-2 relative z-10">
                                {(mainPlans.find(p => p.id === 2)?.features || ['Advanced Resume Builder', 'Unlimited Job Applications', 'Unlimited ATS Checks', 'Cover Letter Generator', 'Priority Support', 'Interview Prep Tools']).map((item, i) => (
                                    <li key={i} className="flex items-center gap-2 lg:gap-2.5 xl:gap-3 text-[10px] lg:text-xs xl:text-xs">
                                        <svg className="w-3 h-3 lg:w-3.5 lg:h-3.5 xl:w-4 xl:h-4 text-[#F97316]" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" /></svg>
                                        {item}
                                    </li>
                                ))}
                            </ul>
                            
                            {/* TASK 19.2: Show "Start Free Trial" button for trial plans - ONLY for eligible users */}
                            <button
                                onClick={() => {
                                    const trialPlan = trialPlans.find(t => t.name.toLowerCase().includes('basic'));
                                    if (trialPlan && trialEligibility?.eligible) {
                                        handleTrialStart(trialPlan.id, trialPlan.name);
                                    } else {
                                        const basicPlan = mainPlans.find(p => p.id === 2);
                                        handleUpgrade(2, 'Basic', basicPlan?.price || '9.99');
                                    }
                                }}
                                disabled={loadingPlanId !== null}
                                className="w-full bg-[#F97316] hover:bg-orange-600 text-white font-bold py-2 lg:py-2.5 xl:py-3 rounded-lg lg:rounded-xl xl:rounded-[18px] transition-colors mt-auto shadow-lg shadow-orange-900/20 relative z-10 text-xs lg:text-sm xl:text-sm disabled:opacity-70 disabled:cursor-not-allowed flex items-center justify-center gap-2">
                                {loadingPlanId === (trialPlans.find(t => t.name.toLowerCase().includes('basic'))?.id || 2) ? (
                                    <>
                                        <svg className="animate-spin h-4 w-4 text-white" fill="none" viewBox="0 0 24 24">
                                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                                        </svg>
                                        Processing...
                                    </>
                                ) : (
                                    trialPlans.find(t => t.name.toLowerCase().includes('basic')) && trialEligibility?.eligible
                                        ? 'Start Free Trial'
                                        : isSignedIn ? 'Upgrade Now' : 'Get Started'
                                )}
                            </button>
                        </div>
                    </div>

                    {/* Premium Plan - right */}
                    <div className="order-3 lg:order-3 bg-white rounded-[16px] lg:rounded-[20px] xl:rounded-[24px] p-4 md:p-5 lg:p-6 xl:p-7 shadow-sm hover:shadow-md transition-shadow flex flex-col items-center text-center w-full h-auto min-h-[400px] lg:min-h-[450px] xl:min-h-[500px] border border-transparent relative z-10">
                        <h3 className="text-base lg:text-lg xl:text-xl font-bold text-[#0F1729] mb-2.5 lg:mb-3 xl:mb-3.5">Premium</h3>
                        <div className="flex items-baseline gap-1 xl:gap-1.5 mb-1.5 lg:mb-2 xl:mb-2.5">
                            <span className="text-3xl md:text-4xl lg:text-5xl xl:text-5xl font-bold text-[#0F1729]">${mainPlans.find(p => p.id === 3)?.price || '19.99'}</span>
                            <span className="text-[#64748B] text-[10px] md:text-xs lg:text-xs xl:text-sm">/month</span>
                        </div>
                        <p className="text-[#64748B] text-[10px] lg:text-xs xl:text-xs mb-4 lg:mb-5 xl:mb-5.5">For serious career growth</p>
                        <ul className="space-y-2 lg:space-y-2.5 xl:space-y-3 mb-4 lg:mb-5 xl:mb-6 text-left w-full pl-2">
                            {(mainPlans.find(p => p.id === 3)?.features || ['Everything in Basic', '1-on-1 Consultation (2/month)', 'Attorney Consultation', 'Salary Negotiation Guide', 'Referral Network Access', 'Tax Filing Assistance', 'Dedicated Account Manager']).map((item, i) => (
                                <li key={i} className="flex items-center gap-2 lg:gap-2.5 xl:gap-3 text-[10px] lg:text-xs xl:text-xs text-[#334155]">
                                    <svg className="w-3 h-3 lg:w-3.5 lg:h-3.5 xl:w-4 xl:h-4 text-[#2563EB]" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
                                    {item}
                                </li>
                            ))}
                        </ul>
                        <button
                            onClick={() => {
                                const premiumPlan = mainPlans.find(p => p.id === 3);
                                handleUpgrade(3, 'Premium', premiumPlan?.price || '19.99');
                            }}
                            disabled={loadingPlanId !== null}
                            className="w-full bg-[#2563EB] hover:bg-blue-700 text-white font-bold py-2 lg:py-2.5 xl:py-3 rounded-lg lg:rounded-xl xl:rounded-[18px] transition-colors mt-auto shadow-lg shadow-blue-200 text-xs lg:text-sm xl:text-sm disabled:opacity-70 disabled:cursor-not-allowed flex items-center justify-center gap-2">
                            {loadingPlanId === 3 ? (
                                <>
                                    <svg className="animate-spin h-4 w-4 text-white" fill="none" viewBox="0 0 24 24">
                                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                                    </svg>
                                    Processing...
                                </>
                            ) : (
                                isSignedIn ? 'Upgrade Now' : 'Get Started'
                            )}
                        </button>
                    </div>

                </div>
            </div>

            {/* TASK 18.2: Display add-ons in separate section below main plans */}
            {addonPlans.length > 0 && (
                <div className="container-responsive mx-auto max-w-[1000px] lg:max-w-[1100px] xl:max-w-[1200px] relative z-20 flex flex-col items-center pb-4 lg:pb-5 xl:pb-6 mt-12">
                    <h3 className="font-semibold tracking-[-0.01em] text-[#0F1729] text-[clamp(1rem,2.5vw,2.5rem)] leading-[1.125] mb-2 lg:mb-3 xl:mb-4 text-center">
                        Boost Your Limits with <span className="text-[#F97316]">Add-ons</span>
                    </h3>
                    <p className="text-[#64748B] text-xs md:text-sm lg:text-sm xl:text-base mb-6 md:mb-8 lg:mb-10 xl:mb-12 text-center max-w-lg lg:max-w-[34rem] xl:max-w-xl px-4">
                        Need more? Purchase add-ons to extend your limits without upgrading your plan
                    </p>
                    
                    {/* Show warning if user is on Free plan */}
                    {isSignedIn && currentPlan && (currentPlan.subscription_id === 1 || currentPlan.name?.toLowerCase() === 'free') && (
                        <div className="w-full max-w-[900px] lg:max-w-[1000px] xl:max-w-[1100px] mb-6 bg-yellow-50 border border-yellow-300 rounded-lg p-4 text-center">
                            <p className="text-sm font-semibold text-yellow-800 mb-2">
                                ⚠️ Add-ons require an active paid subscription
                            </p>
                            <p className="text-xs text-yellow-700 mb-3">
                                You're currently on the Free plan. Please upgrade to Basic or Premium to purchase add-ons.
                            </p>
                            <button
                                onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
                                className="px-4 py-2 bg-yellow-600 text-white rounded-lg text-sm font-semibold hover:bg-yellow-700 transition-colors"
                            >
                                View Plans Above
                            </button>
                        </div>
                    )}

                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 lg:gap-6 xl:gap-7 w-full max-w-[900px] lg:max-w-[1000px] xl:max-w-[1100px] pb-6 lg:pb-8 xl:pb-10">
                        {addonPlans.map((addon) => (
                            <div key={addon.id} className="bg-white rounded-[16px] lg:rounded-[20px] xl:rounded-[24px] p-4 md:p-5 lg:p-6 xl:p-7 shadow-sm hover:shadow-md transition-shadow flex flex-col items-center text-center w-full h-auto min-h-[280px] border border-orange-200 relative z-10">
                                <div className="absolute top-3 right-3 bg-orange-100 text-orange-600 text-[9px] lg:text-[10px] font-bold px-2 py-0.5 rounded-full">
                                    ADD-ON
                                </div>
                                <h3 className="text-base lg:text-lg xl:text-xl font-bold text-[#0F1729] mb-2.5 lg:mb-3 xl:mb-3.5">{addon.name}</h3>
                                <div className="flex items-baseline gap-1 lg:gap-1.25 xl:gap-1.5 mb-1.5 lg:mb-2 xl:mb-2.5">
                                    <span className="text-3xl md:text-4xl lg:text-5xl xl:text-5xl font-bold text-[#0F1729]">${addon.price}</span>
                                    <span className="text-[#64748B] text-[10px] md:text-xs lg:text-xs xl:text-sm">/{addon.duration_days} days</span>
                                </div>
                                
                                {/* TASK 18.3: Show add-on benefits */}
                                <ul className="space-y-2 lg:space-y-2.5 xl:space-y-3 mb-4 lg:mb-5 xl:mb-6 text-left w-full pl-2">
                                    {addon.max_resumes_download && addon.max_resumes_download > 0 && (
                                        <li className="flex items-center gap-2 lg:gap-2.5 xl:gap-3 text-[10px] lg:text-xs xl:text-xs text-[#334155]">
                                            <svg className="w-3 h-3 lg:w-3.5 lg:h-3.5 xl:w-4 xl:h-4 text-[#F97316]" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
                                            +{addon.max_resumes_download} Resume Downloads
                                        </li>
                                    )}
                                    {addon.max_cover_letters_download && addon.max_cover_letters_download > 0 && (
                                        <li className="flex items-center gap-2 lg:gap-2.5 xl:gap-3 text-[10px] lg:text-xs xl:text-xs text-[#334155]">
                                            <svg className="w-3 h-3 lg:w-3.5 lg:h-3.5 xl:w-4 xl:h-4 text-[#F97316]" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
                                            +{addon.max_cover_letters_download} Cover Letters
                                        </li>
                                    )}
                                    {addon.max_ats_checks && addon.max_ats_checks > 0 && (
                                        <li className="flex items-center gap-2 lg:gap-2.5 xl:gap-3 text-[10px] lg:text-xs xl:text-xs text-[#334155]">
                                            <svg className="w-3 h-3 lg:w-3.5 lg:h-3.5 xl:w-4 xl:h-4 text-[#F97316]" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
                                            +{addon.max_ats_checks} ATS Checks
                                        </li>
                                    )}
                                    {addon.max_jobs_apply && addon.max_jobs_apply > 0 && (
                                        <li className="flex items-center gap-2 lg:gap-2.5 xl:gap-3 text-[10px] lg:text-xs xl:text-xs text-[#334155]">
                                            <svg className="w-3 h-3 lg:w-3.5 lg:h-3.5 xl:w-4 xl:h-4 text-[#F97316]" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
                                            +{addon.max_jobs_apply} Job Applications
                                        </li>
                                    )}
                                    {addon.max_jobs_tailor && addon.max_jobs_tailor > 0 && (
                                        <li className="flex items-center gap-2 lg:gap-2.5 xl:gap-3 text-[10px] lg:text-xs xl:text-xs text-[#334155]">
                                            <svg className="w-3 h-3 lg:w-3.5 lg:h-3.5 xl:w-4 xl:h-4 text-[#F97316]" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
                                            +{addon.max_jobs_tailor} Job Tailors
                                        </li>
                                    )}
                                    {addon.max_resumes_build && addon.max_resumes_build > 0 && (
                                        <li className="flex items-center gap-2 lg:gap-2.5 xl:gap-3 text-[10px] lg:text-xs xl:text-xs text-[#334155]">
                                            <svg className="w-3 h-3 lg:w-3.5 lg:h-3.5 xl:w-4 xl:h-4 text-[#F97316]" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
                                            +{addon.max_resumes_build} Resume Builds
                                        </li>
                                    )}
                                    {addon.max_job_match && addon.max_job_match > 0 && (
                                        <li className="flex items-center gap-2 lg:gap-2.5 xl:gap-3 text-[10px] lg:text-xs xl:text-xs text-[#334155]">
                                            <svg className="w-3 h-3 lg:w-3.5 lg:h-3.5 xl:w-4 xl:h-4 text-[#F97316]" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
                                            +{addon.max_job_match} Job Matches
                                        </li>
                                    )}
                                </ul>

                                {/* TASK 18.4: Add "Purchase Add-on" button */}
                                <button
                                    onClick={() => handleAddonPurchase(addon.id, addon.name)}
                                    disabled={loadingPlanId !== null}
                                    className="w-full bg-[#F97316] hover:bg-orange-600 text-white font-bold py-2 xl:py-3 rounded-lg xl:rounded-xl transition-colors mt-auto shadow-lg shadow-orange-200 text-xs xl:text-sm disabled:opacity-70 disabled:cursor-not-allowed flex items-center justify-center gap-2">
                                    {loadingPlanId === addon.id ? (
                                        <>
                                            <svg className="animate-spin h-4 w-4 text-white" fill="none" viewBox="0 0 24 24">
                                                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                                                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                                            </svg>
                                            Processing...
                                        </>
                                    ) : (
                                        'Purchase Add-on'
                                    )}
                                </button>
                            </div>
                        ))}
                    </div>
                </div>
            )}
        </section>
    );
}

