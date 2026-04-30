import { useNavigate } from 'react-router-dom';
import { useAuth } from '@clerk/clerk-react';
import { ArrowRight, Briefcase, CheckCircle2, HandCoins, Shield, Sparkles, TrendingUp, Users2, Zap } from 'lucide-react';
import Navbar from '../../components/layout/Navbar';
import Footer from '../../components/layout/Footer';
import CompanyLogos from '../../components/homepage/CompanyLogos';
import FaqSection from '../../components/homepage/FaqSection';

const PLAN = {
    id: 'self_marketing_400',
    name: 'Self-Marketing Agent',
    price: 400,
    period: 'month',
    applications: '20–30',
    badge: 'Full-service career automation',
    ribbon: 'POPULAR',
    summary: 'Personalized outreach and application execution managed for you.',
    features: [
        '20–30 targeted job applications/month',
        'Dedicated agent assigned to your account',
        'Resume & cover letter personalization per role',
        'Application tracking dashboard',
    ],
};

const SELF_MARKETING_FAQS = [
    {
        question: 'How does the Self-Marketing Agent service work?',
        answer:
            'You subscribe, share your target roles and profile details, and we assign an agent who manages tailored applications on your behalf while you monitor progress from your dashboard.',
    },
    {
        question: 'What is included in the $400 monthly plan?',
        answer:
            'The plan includes 20–30 targeted applications per month, dedicated agent support, tailored resume and cover letter optimization, and real-time tracking of submitted applications.',
    },
    {
        question: 'Do I need to share my passwords with the agent?',
        answer:
            'No. Agents use secure delegated access with restricted scopes. Your credentials are never requested or shared.',
    },
    {
        question: 'Can I track every application submitted for me?',
        answer:
            'Yes. Every action is logged in your self-marketing dashboard so you can see what was applied, when it was submitted, and the latest status.',
    },
    {
        question: 'How quickly will I get assigned an agent?',
        answer:
            'Assignment typically begins soon after successful payment and profile review. You will see assignment status updates directly in your dashboard.',
    },
    {
        question: 'Can I cancel my plan at any time?',
        answer:
            'Yes. You can cancel from your account whenever needed. Access remains active through your current billing period.',
    },
];

const HOW_IT_WORKS = [
    {
        step: '1',
        title: 'Pay',
        description: 'Choose your speed and activate your subscription in seconds.',
        icon: HandCoins,
    },
    {
        step: '2',
        title: 'Get Assigned',
        description: 'Meet your personal Career Agent and define your dream roles.',
        icon: Users2,
    },
    {
        step: '3',
        title: 'Track Applications',
        description: 'Watch your dashboard fill with submitted apps and interviews.',
        icon: TrendingUp,
    },
];

export default function SelfMarketingLanding() {
    const navigate = useNavigate();
    const { isSignedIn } = useAuth();
    const selectedPlanData = PLAN;
    const selectedPlan = PLAN.id;

    const handleGetStarted = () => {
        if (!isSignedIn) {
            navigate(`/login?redirect=${encodeURIComponent('/self-marketing/checkout')}`);
            return;
        }
        navigate('/self-marketing/checkout', { state: { plan: selectedPlan } });
    };

    return (
        <div className="min-h-screen bg-[#F4F1E5] text-[#101828]">
            <Navbar />

            <main>
                <section className="relative overflow-hidden bg-[#F4F1E5] px-4 sm:px-6 lg:px-8 pt-8 md:pt-12 lg:pt-16 pb-12 md:pb-16 lg:pb-20">
                    <div className="mx-auto grid max-w-[1500px] grid-cols-1 lg:grid-cols-[1.05fr_0.95fr] gap-10 lg:gap-14 items-center">
                        <div className="relative z-10 max-w-[680px]">
                            <div className="inline-flex items-center gap-2 rounded-full border border-[#CFE7D4] bg-[#E3F4E7] px-4 py-1.5 text-[11px] font-bold uppercase tracking-[0.22em] text-[#087443]">
                                <Sparkles size={13} />
                                Self-Marketing
                            </div>

                            <h1 className="mt-5 text-[clamp(2.35rem,4.2vw,4.2rem)] font-black leading-[0.98] tracking-[-0.03em] text-[#111827]">
                                We handle the grind,
                                <span className="block text-[#087443]">you handle the interviews.</span>
                            </h1>

                            <p className="mt-6 max-w-[560px] text-base md:text-lg leading-8 text-[#475467]">
                                Stop wasting hours on repetitive forms and dead-end job boards. Our AI-driven Self-Marketing Agent acts as your personal recruitment concierge while keeping every action transparent and secure.
                            </p>

                            <div className="mt-8 flex flex-wrap gap-3 text-sm text-[#344054]">
                                <div className="inline-flex items-center gap-2 rounded-full bg-white/70 px-4 py-2 shadow-sm ring-1 ring-black/5">
                                    <Shield size={15} className="text-[#087443]" />
                                    No credential sharing
                                </div>
                                <div className="inline-flex items-center gap-2 rounded-full bg-white/70 px-4 py-2 shadow-sm ring-1 ring-black/5">
                                    <CheckCircle2 size={15} className="text-[#087443]" />
                                    Human-managed applications
                                </div>
                                <div className="inline-flex items-center gap-2 rounded-full bg-white/70 px-4 py-2 shadow-sm ring-1 ring-black/5">
                                    <Zap size={15} className="text-[#087443]" />
                                    Live dashboard tracking
                                </div>
                            </div>

                            <div className="mt-10 flex flex-col sm:flex-row gap-4">
                                <button
                                    onClick={handleGetStarted}
                                    className="inline-flex items-center justify-center gap-3 rounded-full bg-[#11A35C] px-8 py-4 text-base font-bold text-white shadow-[0_20px_40px_rgba(17,163,92,0.22)] transition-transform hover:-translate-y-0.5 hover:bg-[#0E8F50]"
                                >
                                    Start My Career Sprint
                                    <ArrowRight size={18} />
                                </button>
                                <button
                                    type="button"
                                    onClick={() => document.getElementById('how-it-works')?.scrollIntoView({ behavior: 'smooth' })}
                                    className="inline-flex items-center justify-center gap-3 rounded-full border border-[#D0D5DD] bg-white px-8 py-4 text-base font-semibold text-[#101828] shadow-sm transition-colors hover:bg-[#F9FAFB]"
                                >
                                    See how it works
                                </button>
                            </div>
                        </div>

                        <div className="relative">
                            <div className="absolute -left-10 top-10 hidden h-28 w-28 rounded-full bg-[#B7F0C9]/40 blur-2xl lg:block" />
                            <div className="absolute -right-6 bottom-20 hidden h-32 w-32 rounded-full bg-[#D9E8FF]/40 blur-2xl lg:block" />

                            <div className="relative overflow-hidden rounded-[34px] bg-white p-5 sm:p-6 md:p-7 shadow-[0_24px_70px_rgba(16,24,40,0.12)] ring-1 ring-black/5">
                                <div className="flex items-start justify-between gap-4 border-b border-[#EAECF0] pb-5">
                                    <div>
                                        <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#087443]">Self-Marketing Agent</p>
                                        <h2 className="mt-2 text-2xl md:text-[1.85rem] font-black tracking-[-0.03em] text-[#101828]">{selectedPlanData.name}</h2>
                                        <p className="mt-1 text-sm text-[#667085]">{selectedPlanData.summary}</p>
                                    </div>

                                    <div className="text-right">
                                        <div className="inline-flex items-center gap-1 rounded-full bg-[#E3F4E7] px-3 py-1 text-[10px] font-bold uppercase tracking-[0.2em] text-[#087443]">
                                            {selectedPlanData.ribbon}
                                        </div>
                                        <div className="mt-4 flex items-end justify-end gap-1 text-[#101828]">
                                            <span className="text-4xl md:text-[2.8rem] font-black tracking-[-0.05em]">${selectedPlanData.price}</span>
                                            <span className="pb-1 text-base font-medium text-[#667085]">/mo</span>
                                        </div>
                                    </div>
                                </div>

                                <div className="mt-5 rounded-2xl border border-[#11A35C]/20 bg-[#ECFDF3] px-4 py-4">
                                    <div className="flex items-center justify-between gap-4">
                                        <div>
                                            <p className="text-sm font-bold text-[#101828]">Single Plan</p>
                                            <p className="text-xs text-[#667085]">{selectedPlanData.badge}</p>
                                        </div>
                                        <CheckCircle2 size={18} className="text-[#11A35C]" />
                                    </div>
                                    <p className="mt-2 text-xs font-medium uppercase tracking-[0.18em] text-[#087443]">
                                        {selectedPlanData.applications} applications monthly
                                    </p>
                                </div>

                                <div className="mt-6 grid gap-3 sm:grid-cols-2">
                                    {selectedPlanData.features.slice(0, 4).map((feature) => (
                                        <div key={feature} className="flex items-start gap-3 rounded-2xl bg-[#F9FAFB] px-4 py-3">
                                            <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#ECFDF3] text-[#087443]">
                                                <CheckCircle2 size={16} />
                                            </div>
                                            <p className="text-sm leading-6 text-[#344054]">{feature}</p>
                                        </div>
                                    ))}
                                </div>

                                <button
                                    onClick={handleGetStarted}
                                    className="mt-6 inline-flex w-full items-center justify-center gap-3 rounded-full bg-[#11A35C] px-6 py-4 text-base font-bold text-white shadow-[0_20px_40px_rgba(17,163,92,0.22)] transition-transform hover:-translate-y-0.5 hover:bg-[#0E8F50]"
                                >
                                    Start My Career Sprint
                                    <ArrowRight size={18} />
                                </button>

                                <p className="mt-3 text-center text-xs text-[#667085]">Secure checkout. Cancel anytime.</p>
                            </div>

                            <div className="mt-6 overflow-hidden rounded-[24px] border border-[#EAECF0] bg-[#F8FAFC] px-5 py-4 shadow-sm">
                                <div className="flex items-center justify-between gap-4">
                                    <div className="flex items-center gap-3">
                                        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-[#087443] shadow-sm ring-1 ring-black/5">
                                            <Briefcase size={20} />
                                        </div>
                                        <div>
                                            <p className="text-sm font-bold text-[#101828]">Enterprise Search</p>
                                            <p className="text-xs text-[#667085]">For executive-level white glove service</p>
                                        </div>
                                    </div>
                                    <ArrowRight size={20} className="text-[#667085]" />
                                </div>
                            </div>
                        </div>
                    </div>
                </section>

                <section id="how-it-works" className="bg-[#F4F1E5] px-4 sm:px-6 lg:px-8 pb-16 md:pb-20 lg:pb-24">
                    <div className="mx-auto max-w-[1200px] rounded-[36px] border border-[#E6E0CF] bg-[#F3EFE0] px-5 py-10 md:px-10 md:py-14 shadow-[0_16px_40px_rgba(16,24,40,0.04)]">
                        <div className="text-center">
                            <p className="inline-flex items-center rounded-full bg-white/70 px-4 py-1 text-[11px] font-bold uppercase tracking-[0.22em] text-[#087443] ring-1 ring-[#D7EAD9]">
                                How it works
                            </p>
                            <h2 className="mt-4 text-[clamp(2rem,4vw,3.5rem)] font-black tracking-[-0.04em] text-[#101828]">How it works</h2>
                        </div>

                        <div className="relative mt-10 grid grid-cols-1 gap-8 md:grid-cols-3">
                            <div className="absolute left-1/2 top-20 hidden h-px w-[70%] -translate-x-1/2 bg-[#E5E7EB] md:block" />
                            {HOW_IT_WORKS.map((item) => {
                                const Icon = item.icon;
                                return (
                                    <article key={item.step} className="relative flex flex-col items-center text-center">
                                        <div className="flex h-20 w-20 items-center justify-center rounded-full border-[6px] border-white bg-[#D6DBE0] text-2xl font-black text-[#087443] shadow-sm">
                                            {item.step}
                                        </div>
                                        <h3 className="mt-5 text-xl font-bold text-[#101828]">{item.title}</h3>
                                        <p className="mt-2 max-w-[280px] text-sm leading-7 text-[#667085]">{item.description}</p>
                                        <div className="mt-4 flex h-11 w-11 items-center justify-center rounded-2xl bg-white text-[#087443] shadow-sm ring-1 ring-black/5">
                                            <Icon size={18} />
                                        </div>
                                    </article>
                                );
                            })}
                        </div>
                    </div>
                </section>

                <section className="bg-[#F4F1E5] px-4 sm:px-6 lg:px-8 pb-14 md:pb-[4.5rem] lg:pb-[5.5rem]">
                    <div className="mx-auto max-w-[1320px]">
                        <div className="grid gap-10 lg:grid-cols-[1.1fr_0.9fr] lg:items-end">
                            <div>
                                <div className="inline-flex rounded-full bg-[#D9F2DF] px-4 py-1 text-[11px] font-bold uppercase tracking-[0.2em] text-[#087443]">
                                    Efficiency reimagined
                                </div>
                                <h2 className="mt-5 max-w-[720px] text-[clamp(2.15rem,4vw,3.6rem)] font-black leading-[0.98] tracking-[-0.04em] text-[#101828]">
                                    We handle the grind,
                                    <span className="block text-[#087443]">you handle the interviews.</span>
                                </h2>
                                <p className="mt-5 max-w-[580px] text-lg leading-8 text-[#475467]">
                                    Stop spending 20 hours a week on application forms. CareerPanda&apos;s agents manage your entire pipeline, from sourcing to submission.
                                </p>
                            </div>

                            <div className="flex justify-start lg:justify-end">
                                <div className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-medium text-[#344054] shadow-sm ring-1 ring-black/5">
                                    <Shield size={16} className="text-[#087443]" />
                                    98% Success Rate in Tech & Finance
                                </div>
                            </div>
                        </div>

                        <div className="mt-12 grid gap-4 md:grid-cols-2 xl:grid-cols-[1.8fr_1fr_1fr]">
                            <div className="relative overflow-hidden rounded-[24px] bg-[#0F172A] p-8 text-white shadow-[0_20px_50px_rgba(15,23,42,0.2)]">
                                <h3 className="text-2xl font-black tracking-[-0.03em]">The Panda Promise</h3>
                                <p className="mt-4 max-w-[360px] text-sm leading-7 text-white/65">
                                    If you don&apos;t land a single interview in your first 30 days, we&apos;ll refund every penny. No questions asked.
                                </p>

                                <img
                                    src="https://res.cloudinary.com/dinjlr7se/image/upload/v1776417528/Container_1_qo06md.png"
                                    alt=""
                                    aria-hidden="true"
                                    className="pointer-events-none absolute bottom-0 right-0 w-[92px] sm:w-[104px] md:w-[112px]"
                                />
                            </div>

                            <div className="flex min-h-[210px] flex-col items-center justify-center rounded-[24px] bg-[#F2F4F6] p-8 text-center shadow-sm ring-1 ring-black/5">
                                <div className="text-[2.5rem] font-black tracking-[-0.05em] text-[#087443]">45k+</div>
                                <p className="mt-2 text-xs font-bold uppercase tracking-[0.22em] text-[#101828]">Applications managed</p>
                            </div>

                            <div className="flex min-h-[210px] flex-col items-center justify-center rounded-[24px] bg-[#F2F4F6] p-8 text-center shadow-sm ring-1 ring-black/5">
                                <div className="text-[2.5rem] font-black tracking-[-0.05em] text-[#087443]">1,200</div>
                                <p className="mt-2 text-xs font-bold uppercase tracking-[0.22em] text-[#101828]">Offers secured</p>
                            </div>
                        </div>
                    </div>
                </section>

                <CompanyLogos
                    title={(
                        <span className="text-[clamp(1.5rem,2.4vw,2rem)] font-black tracking-[-0.04em] text-[#101828]">
                            Join 15,000+ professionals who stopped looking and started working.
                        </span>
                    )}
                    className="w-full bg-[#F4F1E5] py-8 md:py-10 lg:py-12 overflow-hidden"
                    titleClassName="text-center"
                    containerClassName="mx-auto max-w-[1400px] px-4 md:px-6 text-center mb-6"
                    fadeClassName="from-[#F4F1E5]"
                    logoClassName="h-7 md:h-10 w-auto object-contain opacity-90"
                />

                <FaqSection
                    badgeText="Self-Marketing FAQ's"
                    title={(
                        <>
                            Explore Self-Marketing
                            <br />
                            Service Answers
                        </>
                    )}
                    description="Everything you need to know about pricing, agent assignment, transparency, and security."
                    faqs={SELF_MARKETING_FAQS}
                    pandaImageUrl="https://res.cloudinary.com/dinjlr7se/image/upload/v1770113182/faqpanda1_aypehh.png"
                    pandaImageClassName="w-[84%] h-auto object-contain drop-shadow-lg mx-auto lg:mx-0"
                />
            </main>

            <Footer />
        </div>
    );
}
