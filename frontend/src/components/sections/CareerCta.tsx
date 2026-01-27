import headpanda from '../../assets/homepage/headpanda.png';
import grass from '../../assets/homepage/grass.png';

export default function CareerCta() {
    return (
        <section className="w-full relative pt-16 md:pt-20 pb-0 overflow-visible" style={{ background: 'linear-gradient(360deg, #FFFFFF 0%, #B3EBFA 100%)' }}>
            {/* Background Grass */}
            <div className="absolute bottom-0 left-0 right-0 w-full h-[80px] md:h-[140px] z-40 pointer-events-none">
                <img src={grass} alt="Grass Field" className="w-full h-full object-cover object-top" />
            </div>

            <div className="container-responsive mx-auto max-w-[1240px] relative z-20 flex flex-col items-center pb-4">

                {/* Heading */}
                <h2 className="text-3xl md:text-5xl font-bold text-[#0F1729] leading-tight mb-4 text-center">
                    "Scale fast, pay calm. Panda<br />
                    hates <span className="text-[#10B981]">pricing surprises.</span>
                </h2>
                <p className="text-[#64748B] text-base mb-12 md:mb-16 text-center max-w-lg px-4">
                    Choose the plan that fits your career goals
                </p>

                {/* Pricing Cards Container */}
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-end w-full max-w-[1024px] pb-10">

                    {/* Free Plan */}
                    <div className="order-2 lg:order-1 bg-white rounded-[24px] p-6 md:p-8 shadow-sm hover:shadow-md transition-shadow flex flex-col items-center text-center w-full h-auto min-h-[390px] border border-transparent relative z-10 mb-8 lg:mb-0">
                        <h3 className="text-xl font-bold text-[#0F1729] mb-4">Free</h3>
                        <div className="flex items-baseline gap-1 mb-2">
                            <span className="text-4xl md:text-5xl font-bold text-[#0F1729]">$0</span>
                            <span className="text-[#64748B] text-xs md:text-sm">/month</span>
                        </div>
                        <p className="text-[#64748B] text-xs mb-6">Perfect for getting started</p>

                        <ul className="space-y-3 mb-6 text-left w-full pl-2">
                            <li className="flex items-center gap-3 text-xs text-[#334155]">
                                <svg className="w-4 h-4 text-[#2563EB]" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
                                Basic Resume Builder
                            </li>
                            <li className="flex items-center gap-3 text-xs text-[#334155]">
                                <svg className="w-4 h-4 text-[#2563EB]" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
                                3 Job Applications/month
                            </li>
                            <li className="flex items-center gap-3 text-xs text-[#334155]">
                                <svg className="w-4 h-4 text-[#2563EB]" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
                                ATS Score Check (1/week)
                            </li>
                            <li className="flex items-center gap-3 text-xs text-[#334155]">
                                <svg className="w-4 h-4 text-[#2563EB]" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
                                Community Support
                            </li>
                        </ul>

                        <button className="w-full bg-[#2563EB] hover:bg-blue-700 text-white font-bold py-3 rounded-xl transition-colors mt-auto shadow-lg shadow-blue-200 text-sm">
                            Get Started
                        </button>
                    </div>

                    {/* Basic Plan (Popular) */}
                    <div className="order-1 lg:order-2 relative z-30 w-full mb-8 lg:mb-0">
                        {/* Peeking Panda */}
                        <div className="absolute -top-[60px] md:-top-[80px] left-1/2 -translate-x-1/2 w-[120px] md:w-[140px] z-10">
                            <img src={headpanda} alt="Panda" className="w-full h-auto drop-shadow-md" />
                        </div>

                        {/* Badge */}
                        <div className="absolute -top-4 left-1/2 -translate-x-1/2 bg-white text-[#2563EB] text-[10px] font-bold px-3 py-1 rounded-full shadow-md z-40 flex items-center gap-1 border border-blue-50">
                            <span className="text-yellow-400">🔥</span> Most Popular
                        </div>

                        <div className="bg-[#2563EB] rounded-[24px] p-6 md:p-8 shadow-2xl flex flex-col items-center text-center w-full h-auto min-h-[454px] border border-[#2563EB] text-white relative overflow-hidden">
                            <h3 className="text-xl font-bold mb-3 relative z-10">Basic</h3>
                            <div className="flex items-baseline gap-1 mb-2 relative z-10">
                                <span className="text-4xl md:text-5xl font-bold">$9.99</span>
                                <span className="text-white/70 text-xs md:text-sm">/month</span>
                            </div>
                            <p className="text-white/70 text-xs mb-6 relative z-10">Great for active job seekers</p>

                            <ul className="space-y-3 mb-6 text-left w-full pl-2 relative z-10">
                                {[
                                    "Advanced Resume Builder",
                                    "Unlimited Job Applications",
                                    "Unlimited ATS Checks",
                                    "Cover Letter Generator",
                                    "Priority Support",
                                    "Interview Prep Tools"
                                ].map((item, i) => (
                                    <li key={i} className="flex items-center gap-3 text-xs">
                                        <svg className="w-4 h-4 text-[#F97316]" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" /></svg>
                                        {item}
                                    </li>
                                ))}
                            </ul>

                            <button className="w-full bg-[#F97316] hover:bg-orange-600 text-white font-bold py-3 rounded-xl transition-colors mt-auto shadow-lg shadow-orange-900/20 relative z-10 text-sm">
                                Start Free Trial
                            </button>
                        </div>
                    </div>

                    {/* Premium Plan */}
                    <div className="order-3 lg:order-3 bg-white rounded-[24px] p-6 md:p-8 shadow-sm hover:shadow-md transition-shadow flex flex-col items-center text-center w-full h-auto min-h-[486px] border border-transparent relative z-10">
                        <h3 className="text-xl font-bold text-[#0F1729] mb-4">Premium</h3>
                        <div className="flex items-baseline gap-1 mb-2">
                            <span className="text-4xl md:text-5xl font-bold text-[#0F1729]">$19.99</span>
                            <span className="text-[#64748B] text-xs md:text-sm">/month</span>
                        </div>
                        <p className="text-[#64748B] text-xs mb-6">For serious career growth</p>
                        <ul className="space-y-3 mb-6 text-left w-full pl-2">
                            {[
                                "Everything in Basic",
                                "1-on-1 Consultation (2/month)",
                                "Attorney Consultation",
                                "Salary Negotiation Guide",
                                "Referral Network Access",
                                "Tax Filing Assistance",
                                "Dedicated Account Manager"
                            ].map((item, i) => (
                                <li key={i} className="flex items-center gap-3 text-xs text-[#334155]">
                                    <svg className="w-4 h-4 text-[#2563EB]" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
                                    {item}
                                </li>
                            ))}
                        </ul>

                        <button className="w-full bg-[#2563EB] hover:bg-blue-700 text-white font-bold py-3 rounded-xl transition-colors mt-auto shadow-lg shadow-blue-200 text-sm">
                            Get Started
                        </button>
                    </div>

                </div>
            </div>
        </section>
    );
}
