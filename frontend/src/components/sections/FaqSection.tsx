import { useState } from 'react';
import smallGrass from '../../assets/homepage/smallgraces.png';

const faqPanda = "https://res.cloudinary.com/dinjlr7se/image/upload/v1770113182/faqpanda1_aypehh.png";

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
        <section className="w-full bg-white relative overflow-hidden pt-6 md:pt-8 lg:pt-10 xl:pt-14 2xl:pt-40 pb-0">

            <div className="container-responsive mx-auto max-w-[800px] lg:max-w-[900px] xl:max-w-[1000px] 2xl:max-w-[2000px] px-3 md:px-4 lg:px-5 xl:px-7 2xl:px-16 relative z-20 flex flex-col lg:flex-row gap-4 lg:gap-6 xl:gap-10 2xl:gap-40 mb-0">

                {/* Left Content */}
                <div className="lg:w-[40%] flex flex-col items-center lg:items-start text-center lg:text-left relative z-20">
                    <div className="bg-[#0F1729] text-white text-[10px] lg:text-xs xl:text-sm 2xl:text-base font-bold px-3 lg:px-4 xl:px-5 2xl:px-8 py-1 lg:py-1.5 xl:py-2 2xl:py-3.5 rounded-full mb-3 lg:mb-4 xl:mb-4.5 2xl:mb-10 inline-block">
                        FAQ's
                    </div>
                    <h2 className="font-semibold tracking-[-0.01em] text-[#0F1729] text-[clamp(1.15rem,3vw,3.2rem)] 2xl:text-[clamp(3.5rem,4vw,6rem)] leading-[1.125] mb-2 lg:mb-2.5 xl:mb-3 2xl:mb-6">
                        Explore Our Key<br />
                        Services Offered
                    </h2>
                    <p className="text-[#64748B] text-xs md:text-sm lg:text-base xl:text-lg 2xl:text-2xl mb-4 md:mb-5 lg:mb-6 xl:mb-7 2xl:mb-16 max-w-sm lg:max-w-[26rem] xl:max-w-md 2xl:max-w-lg mx-auto lg:mx-0">
                        Check out how our tailored services can help you succeed in your career.
                    </p>

                    {/* Panda Image - Desktop Position (Left Column) */}
                    <div className="hidden lg:block relative w-full max-w-[160px] lg:max-w-[200px] xl:max-w-[240px] 2xl:max-w-[580px] mt-auto mb-3 lg:mb-4 xl:mb-5 2xl:mb-16 ml-2 lg:ml-3 xl:ml-4 2xl:ml-12">
                        <img src={faqPanda} alt="Thinking Panda" className="w-full h-auto drop-shadow-xl" />
                    </div>
                </div>

                {/* Right Content - Accordion */}
                <div className="lg:w-[60%] flex flex-col gap-2 lg:gap-2.5 xl:gap-3 2xl:gap-6 w-full pb-6 lg:pb-8 xl:pb-12 2xl:pb-48"> {/* Added padding to push footer/grass spacing for content */}
                    {faqs.map((item, idx) => (
                        <div
                            key={idx}
                            className="bg-white border border-gray-100 rounded-md lg:rounded-lg xl:rounded-xl 2xl:rounded-2xl overflow-hidden shadow-sm hover:shadow-md transition-shadow cursor-pointer w-full"
                            onClick={() => setOpenIndex(openIndex === idx ? null : idx)}
                        >
                            <div className="p-2.5 md:p-3 lg:p-3.5 xl:p-4 2xl:p-9 flex items-center justify-between">
                                <h3 className="text-[#0F1729] font-bold text-xs md:text-sm lg:text-base xl:text-lg 2xl:text-xl">{item.question}</h3>
                                <div className={`w-4 h-4 lg:w-5 lg:h-5 xl:w-6 xl:h-6 2xl:w-12 2xl:h-12 rounded-full bg-gray-50 flex items-center justify-center transform transition-transform duration-300 ${openIndex === idx ? 'rotate-180 bg-gray-100' : ''}`}>
                                    <svg className="w-2 h-2 lg:w-2.5 lg:h-2.5 xl:w-3 xl:h-3 2xl:w-6 2xl:h-6 text-[#64748B]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                                    </svg>
                                </div>
                            </div>

                            <div
                                className={`overflow-hidden transition-all duration-300 ease-in-out ${openIndex === idx ? 'max-h-[140px] lg:max-h-[160px] xl:max-h-[180px] 2xl:max-h-[280px] opacity-100' : 'max-h-0 opacity-0'}`}
                            >
                                <div className="p-2.5 lg:p-3.5 xl:p-4 2xl:p-9 pt-0 text-[#64748B] text-xs lg:text-sm xl:text-base 2xl:text-lg leading-relaxed border-t border-gray-50 mt-1 lg:mt-1.25 xl:mt-1.5 2xl:mt-4">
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
