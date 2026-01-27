import { useState } from 'react';
import faqPanda from '../../assets/homepage/faqpanda1.png';
import smallGrass from '../../assets/homepage/smallgraces.png';

export default function FaqSection() {
    const [openIndex, setOpenIndex] = useState<number | null>(0);

    const faqs = [
        { question: "How does the AI Resume Builder work?", answer: "Our AI analyzes your career history and job targets to generate tailored resume content, optimizing for both ATS systems and human readers." },
        { question: "What visa categories do you support?", answer: "We currently support H-1B, O-1, L-1, and Green Card related specialized talent categories." },
        { question: "How accurate is the ATS Score Checker?", answer: "Our checker uses the same parsing algorithms as major Applicant Tracking Systems to provide a highly accurate compatibility score." },
        { question: "Can I cancel my subscription anytime?", answer: "Yes, you can cancel your subscription at any time from your account settings. You will retain access until the end of your billing cycle." },
        { question: "What types of consultations are available?", answer: "We offer 1-on-1 consultations with industry experts for resume reviews, interview prep, and career strategy planning." },
        { question: "How does the referral network work?", answer: "Verified users get access to our network of alumni and professionals at top tech companies who can provide referrals and guidance." },
    ];

    return (
        <section className="w-full bg-white relative overflow-hidden pt-16 md:pt-24 pb-0">

            <div className="container-responsive mx-auto max-w-[1240px] px-4 md:px-8 relative z-20 flex flex-col lg:flex-row gap-8 lg:gap-24 mb-0">

                {/* Left Content */}
                <div className="lg:w-[40%] flex flex-col items-center lg:items-start text-center lg:text-left relative z-20">
                    <div className="bg-[#0F1729] text-white text-xs font-bold px-6 py-2.5 rounded-full mb-6 inline-block">
                        FAQ's
                    </div>
                    <h2 className="text-3xl md:text-5xl font-bold text-[#0F1729] leading-[1.1] mb-4">
                        Explore Our Key<br />
                        Services Offered
                    </h2>
                    <p className="text-[#64748B] text-base md:text-lg mb-8 md:mb-12 max-w-sm mx-auto lg:mx-0">
                        Check out how our tailored services can help you succeed in your career.
                    </p>

                    {/* Panda Image - Desktop Position (Left Column) */}
                    <div className="hidden lg:block relative w-full max-w-[320px] mt-auto mb-8 ml-6">
                        <img src={faqPanda} alt="Thinking Panda" className="w-full h-auto drop-shadow-xl" />
                    </div>
                </div>

                {/* Right Content - Accordion */}
                <div className="lg:w-[60%] flex flex-col gap-4 w-full pb-20 lg:pb-32"> {/* Added padding to push footer/grass spacing for content */}
                    {faqs.map((item, idx) => (
                        <div
                            key={idx}
                            className="bg-white border border-gray-100 rounded-2xl overflow-hidden shadow-sm hover:shadow-md transition-shadow cursor-pointer w-full"
                            onClick={() => setOpenIndex(openIndex === idx ? null : idx)}
                        >
                            <div className="p-5 md:p-6 flex items-center justify-between">
                                <h3 className="text-[#0F1729] font-bold text-sm md:text-base">{item.question}</h3>
                                <div className={`w-8 h-8 rounded-full bg-gray-50 flex items-center justify-center transform transition-transform duration-300 ${openIndex === idx ? 'rotate-180 bg-gray-100' : ''}`}>
                                    <svg className="w-4 h-4 text-[#64748B]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                                    </svg>
                                </div>
                            </div>

                            <div
                                className={`overflow-hidden transition-all duration-300 ease-in-out ${openIndex === idx ? 'max-h-[200px] opacity-100' : 'max-h-0 opacity-0'}`}
                            >
                                <div className="p-6 pt-0 text-[#64748B] text-sm leading-relaxed border-t border-gray-50 mt-2">
                                    {item.answer}
                                </div>
                            </div>
                        </div>
                    ))}
                </div>

            </div>

            {/* Background Grass */}
            <div className="absolute bottom-0 left-0 right-0 w-full z-30 pointer-events-none">
                <img src={smallGrass} alt="Grass Field" className="w-full h-auto" />
            </div>

        </section>
    );
}
