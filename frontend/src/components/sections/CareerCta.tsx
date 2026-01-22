import headpanda from '../../assets/homepage/headpanda.png';
import grass from '../../assets/homepage/grass.png';

export default function CareerCta() {
    return (
        <section className="w-full bg-[#E5F7FA] relative overflow-hidden pt-20 pb-0">
            {/* Background Grass */}
            <div className="absolute bottom-0 left-0 right-0 w-full h-[120px] md:h-[180px] z-10 pointer-events-none">
                <img src={grass} alt="Grass Field" className="w-full h-full object-cover object-top" />
            </div>

            <div className="mx-auto max-w-[1240px] px-4 md:px-8 relative z-20 flex flex-col items-center pb-32">

                {/* Heading */}
                <h2 className="text-3xl md:text-5xl font-bold text-[#0F1729] leading-tight mb-2 text-center">
                    "Scale fast, pay calm. Panda<br />
                    hates <span className="text-[#10B981]">pricing surprises.</span>
                </h2>
                <p className="text-[#64748B] text-base mb-16 text-center">
                    Choose the plan that fits your career goals
                </p>

                {/* Pricing Cards Container */}
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-center w-full max-w-6xl">

                    {/* Free Plan */}
                    <div className="bg-white rounded-[24px] p-8 shadow-sm hover:shadow-md transition-shadow flex flex-col items-center text-center h-full border border-transparent">
                        <h3 className="text-xl font-bold text-[#0F1729] mb-4">Free Plan</h3>
                        <div className="flex items-baseline gap-1 mb-2">
                            <span className="text-5xl font-bold text-[#0F1729]">$0</span>
                            <span className="text-[#64748B] text-sm">/month</span>
                        </div>
                        <p className="text-[#64748B] text-xs mb-8">Perfect for getting started</p>

                        <ul className="space-y-4 mb-8 text-left w-full pl-4">
                            <li className="flex items-center gap-3 text-sm text-[#334155]">
                                <svg className="w-5 h-5 text-[#2563EB]" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
                                Basic Resume Builder
                            </li>
                            <li className="flex items-center gap-3 text-sm text-[#334155]">
                                <svg className="w-5 h-5 text-[#2563EB]" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
                                3 Job Applications/month
                            </li>
                            <li className="flex items-center gap-3 text-sm text-[#334155]">
                                <svg className="w-5 h-5 text-[#2563EB]" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
                                ATS Score Check (1/week)
                            </li>
                            <li className="flex items-center gap-3 text-sm text-[#334155]">
                                <svg className="w-5 h-5 text-[#2563EB]" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
                                Community Support
                            </li>
                        </ul>

                        <button className="w-full bg-[#2563EB] hover:bg-blue-700 text-white font-bold py-3.5 rounded-xl transition-colors mt-auto shadow-lg shadow-blue-200">
                            Get Started
                        </button>
                    </div>

                    {/* Basic Plan (Active/Center) */}
                    <div className="relative transform lg:-translate-y-4 z-20">
                        {/* Peeking Panda */}
                        <div className="absolute -top-24 left-1/2 -translate-x-1/2 w-[140px] z-10">
                            <img src={headpanda} alt="Panda" className="w-full h-auto drop-shadow-lg" />
                        </div>

                        {/* Badge */}
                        <div className="absolute -top-5 left-1/2 -translate-x-1/2 bg-white text-[#2563EB] text-xs font-bold px-4 py-1.5 rounded-full shadow-md z-30 flex items-center gap-1">
                            <span className="text-yellow-400">🔥</span> Most Popular
                        </div>

                        <div className="bg-[#2563EB] rounded-[24px] p-8 shadow-xl flex flex-col items-center text-center h-full lg:scale-105 border border-[#2563EB] text-white relative overflow-hidden">
                            <h3 className="text-xl font-bold mb-4 relative z-10">Basic</h3>
                            <div className="flex items-baseline gap-1 mb-2 relative z-10">
                                <span className="text-5xl font-bold">$9.99</span>
                                <span className="text-white/70 text-sm">/month</span>
                            </div>
                            <p className="text-white/70 text-xs mb-8 relative z-10">Great for active job seekers</p>

                            <ul className="space-y-4 mb-8 text-left w-full pl-4 relative z-10">
                                <li className="flex items-center gap-3 text-sm">
                                    <svg className="w-5 h-5 text-[#F97316]" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" /></svg>
                                    Advanced Resume Builder
                                </li>
                                <li className="flex items-center gap-3 text-sm">
                                    <svg className="w-5 h-5 text-[#F97316]" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" /></svg>
                                    Unlimited Job Applications
                                </li>
                                <li className="flex items-center gap-3 text-sm">
                                    <svg className="w-5 h-5 text-[#F97316]" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" /></svg>
                                    Unlimited ATS Checks
                                </li>
                                <li className="flex items-center gap-3 text-sm">
                                    <svg className="w-5 h-5 text-[#F97316]" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" /></svg>
                                    Cover Letter Generator
                                </li>
                                <li className="flex items-center gap-3 text-sm">
                                    <svg className="w-5 h-5 text-[#F97316]" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" /></svg>
                                    Priority Support
                                </li>
                                <li className="flex items-center gap-3 text-sm">
                                    <svg className="w-5 h-5 text-[#F97316]" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" /></svg>
                                    Interview Prep Tools
                                </li>
                            </ul>

                            <button className="w-full bg-[#F97316] hover:bg-orange-600 text-white font-bold py-3.5 rounded-xl transition-colors mt-auto shadow-lg shadow-orange-900/20 relative z-10">
                                Start Free Trial
                            </button>
                        </div>
                    </div>

                    {/* Premium Plan */}
                    <div className="bg-white rounded-[24px] p-8 shadow-sm hover:shadow-md transition-shadow flex flex-col items-center text-center h-full border border-transparent">
                        <h3 className="text-xl font-bold text-[#0F1729] mb-4">Premium</h3>
                        <div className="flex items-baseline gap-1 mb-2">
                            <span className="text-5xl font-bold text-[#0F1729]">$19.99</span>
                            <span className="text-[#64748B] text-sm">/month</span>
                        </div>
                        <p className="text-[#64748B] text-xs mb-8">For serious career growth</p>

                        <ul className="space-y-4 mb-8 text-left w-full pl-4">
                            <li className="flex items-center gap-3 text-sm text-[#334155]">
                                <svg className="w-5 h-5 text-[#2563EB]" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
                                Everything in Basic
                            </li>
                            <li className="flex items-center gap-3 text-sm text-[#334155]">
                                <svg className="w-5 h-5 text-[#2563EB]" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
                                1-on-1 Consultation (2/month)
                            </li>
                            <li className="flex items-center gap-3 text-sm text-[#334155]">
                                <svg className="w-5 h-5 text-[#2563EB]" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
                                Attorney Consultation
                            </li>
                            <li className="flex items-center gap-3 text-sm text-[#334155]">
                                <svg className="w-5 h-5 text-[#2563EB]" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
                                Salary Negotiation Guide
                            </li>
                            <li className="flex items-center gap-3 text-sm text-[#334155]">
                                <svg className="w-5 h-5 text-[#2563EB]" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
                                Referral Network Access
                            </li>
                        </ul>

                        <button className="w-full bg-[#2563EB] hover:bg-blue-700 text-white font-bold py-3.5 rounded-xl transition-colors mt-auto shadow-lg shadow-blue-200">
                            Get Started
                        </button>
                    </div>

                </div>
            </div>
        </section>
    );
}
