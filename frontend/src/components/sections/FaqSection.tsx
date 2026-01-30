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
        <section className="w-full bg-white relative overflow-hidden pt-16 md:pt-24 lg:pt-28 xl:pt-32 2xl:pt-40 pb-0">

            <div className="container-responsive mx-auto max-w-[1240px] lg:max-w-[1520px] xl:max-w-[1800px] 2xl:max-w-[2000px] px-4 md:px-8 lg:px-10 xl:px-12 2xl:px-16 relative z-20 flex flex-col lg:flex-row gap-8 lg:gap-24 xl:gap-32 2xl:gap-40 mb-0">

                {/* Left Content */}
                <div className="lg:w-[40%] flex flex-col items-center lg:items-start text-center lg:text-left relative z-20">
                    <div className="bg-[#0F1729] text-white text-xs lg:text-[13px] xl:text-sm 2xl:text-base font-bold px-6 lg:px-6.5 xl:px-7 2xl:px-8 py-2.5 lg:py-2.75 xl:py-3 2xl:py-3.5 rounded-full mb-6 lg:mb-7 xl:mb-8 2xl:mb-10 inline-block">
                        FAQ's
                    </div>
                    <h2 className="text-3xl md:text-5xl lg:text-[54px] xl:text-6xl 2xl:text-7xl font-bold text-[#0F1729] leading-[1.1] mb-4 lg:mb-4.5 xl:mb-5 2xl:mb-6">
                        Explore Our Key<br />
                        Services Offered
                    </h2>
                    <p className="text-[#64748B] text-base md:text-lg lg:text-[19px] xl:text-xl 2xl:text-2xl mb-8 md:mb-12 lg:mb-13 xl:mb-14 2xl:mb-16 max-w-sm lg:max-w-[26rem] xl:max-w-md 2xl:max-w-lg mx-auto lg:mx-0">
                        Check out how our tailored services can help you succeed in your career.
                    </p>

                    {/* Panda Image - Desktop Position (Left Column) */}
                    <div className="hidden lg:block relative w-full max-w-[320px] lg:max-w-[420px] xl:max-w-[480px] 2xl:max-w-[580px] mt-auto mb-8 lg:mb-10 xl:mb-12 2xl:mb-16 ml-6 lg:ml-8 xl:ml-10 2xl:ml-12">
                        <img src={faqPanda} alt="Thinking Panda" className="w-full h-auto drop-shadow-xl" />
                    </div>
                </div>

                {/* Right Content - Accordion */}
                <div className="lg:w-[60%] flex flex-col gap-4 lg:gap-4.5 xl:gap-5 2xl:gap-6 w-full pb-20 lg:pb-32 xl:pb-40 2xl:pb-48"> {/* Added padding to push footer/grass spacing for content */}
                    {faqs.map((item, idx) => (
                        <div
                            key={idx}
                            className="bg-white border border-gray-100 rounded-2xl lg:rounded-[20px] xl:rounded-3xl overflow-hidden shadow-sm hover:shadow-md transition-shadow cursor-pointer w-full"
                            onClick={() => setOpenIndex(openIndex === idx ? null : idx)}
                        >
                            <div className="p-5 md:p-6 lg:p-6.5 xl:p-7 2xl:p-9 flex items-center justify-between">
                                <h3 className="text-[#0F1729] font-bold text-sm md:text-base lg:text-[17px] xl:text-lg 2xl:text-xl">{item.question}</h3>
                                <div className={`w-8 h-8 lg:w-9 lg:h-9 xl:w-10 xl:h-10 2xl:w-12 2xl:h-12 rounded-full bg-gray-50 flex items-center justify-center transform transition-transform duration-300 ${openIndex === idx ? 'rotate-180 bg-gray-100' : ''}`}>
                                    <svg className="w-4 h-4 lg:w-4.5 lg:h-4.5 xl:w-5 xl:h-5 2xl:w-6 2xl:h-6 text-[#64748B]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                                    </svg>
                                </div>
                            </div>

                            <div
                                className={`overflow-hidden transition-all duration-300 ease-in-out ${openIndex === idx ? 'max-h-[200px] lg:max-h-[220px] xl:max-h-[240px] 2xl:max-h-[280px] opacity-100' : 'max-h-0 opacity-0'}`}
                            >
                                <div className="p-6 lg:p-6.5 xl:p-7 2xl:p-9 pt-0 text-[#64748B] text-sm lg:text-[15px] xl:text-base 2xl:text-lg leading-relaxed border-t border-gray-50 mt-2 lg:mt-2.5 xl:mt-3 2xl:mt-4">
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
