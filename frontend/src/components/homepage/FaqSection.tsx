import { useState, type ReactNode } from 'react';
import smallGrass from '../../assets/homepage/smallgraces.png';

const faqPanda = "https://res.cloudinary.com/dinjlr7se/image/upload/v1770113182/faqpanda1_aypehh.png";

interface FaqItem {
    question: string;
    answer: string;
}

interface FaqSectionProps {
    badgeText?: string;
    title?: ReactNode;
    description?: string;
    faqs?: FaqItem[];
    pandaImageUrl?: string;
    pandaImageClassName?: string;
}

const defaultFaqs: FaqItem[] = [
    { question: "How does the AI Resume Builder work?", answer: "Our AI analyzes your career history and job targets to generate tailored resume content, optimizing for both ATS systems and human readers." },
    { question: "What visa categories do you support?", answer: "We currently support H-1B, O-1, L-1, and Green Card related specialized talent categories." },
    { question: "How accurate is the ATS Score Checker?", answer: "Our checker uses the same parsing algorithms as major Applicant Tracking Systems to provide a highly accurate compatibility score." },
    { question: "Can I cancel my subscription anytime?", answer: "Yes, you can cancel your subscription at any time from your account settings. You will retain access until the end of your billing cycle." },
    { question: "What types of consultations are available?", answer: "We offer 1-on-1 consultations with industry experts for resume reviews, interview prep, and career strategy planning." },
    { question: "How does the referral network work?", answer: "Verified users get access to our network of alumni and professionals at top tech companies who can provide referrals and guidance." },
];

export default function FaqSection({
    badgeText = "FAQ's",
    title = (
        <>
            Explore Our Key<br />
            Services Offered
        </>
    ),
    description = 'Check out how our tailored services can help you succeed in your career.',
    faqs = defaultFaqs,
    pandaImageUrl = faqPanda,
    pandaImageClassName = 'w-full h-auto drop-shadow-xl',
}: FaqSectionProps) {
    const [openIndex, setOpenIndex] = useState<number | null>(0);

    return (
        <section className="w-full bg-[#FAFAF8] relative overflow-hidden pt-8 md:pt-10 lg:pt-12 xl:pt-14 pb-0">

            <div className="container-responsive mx-auto max-w-[1180px] px-4 md:px-6 lg:px-8 relative z-20 flex flex-col lg:flex-row lg:items-start gap-7 lg:gap-12 xl:gap-16 pb-28 sm:pb-32 md:pb-36 lg:pb-40 xl:pb-44">

                {/* Left Content */}
                <div className="lg:w-[36%] xl:w-[34%] flex flex-col items-center lg:items-start text-center lg:text-left relative z-20 lg:min-h-[430px]">
                    <div className="bg-[#0F1729] text-white text-[10px] lg:text-xs xl:text-sm font-bold px-3 lg:px-4 xl:px-5 py-1 lg:py-1.5 xl:py-2 rounded-full mb-3 lg:mb-4 xl:mb-5 inline-block">
                        {badgeText}
                    </div>
                    <h2 className="font-semibold tracking-[-0.01em] text-[#0F1729] text-[clamp(1.9rem,3.6vw,3.35rem)] leading-[1.08] mb-2 lg:mb-2.5 xl:mb-3">
                        {title}
                    </h2>
                    <p className="text-[#64748B] text-[13px] md:text-sm lg:text-base xl:text-lg mb-4 md:mb-5 lg:mb-6 xl:mb-7 max-w-sm lg:max-w-[26rem] xl:max-w-md mx-auto lg:mx-0 leading-relaxed">
                        {description}
                    </p>

                    {/* Panda Image - Desktop Position (Left Column) */}
                    <div className="hidden lg:block relative w-full max-w-[180px] xl:max-w-[230px] mt-auto mb-8 ml-2 lg:ml-3 xl:ml-4">
                        <img src={pandaImageUrl} alt="Thinking Panda" className={pandaImageClassName} />
                    </div>

                    {/* Panda Image - Mobile/Tablet Position */}
                    <div className="lg:hidden relative w-full max-w-[140px] sm:max-w-[160px] md:max-w-[180px] mx-auto mt-2 mb-4">
                        <img src={pandaImageUrl} alt="Thinking Panda" className={pandaImageClassName} />
                    </div>
                </div>

                {/* Right Content - Accordion */}
                <div className="lg:w-[64%] xl:w-[66%] flex flex-col gap-2.5 lg:gap-3 w-full">
                    {faqs.map((item, idx) => (
                        <div
                            key={idx}
                            className="bg-white border border-[#E7ECF3] rounded-[12px] lg:rounded-[14px] overflow-hidden shadow-sm hover:shadow-md transition-shadow cursor-pointer w-full"
                            onClick={() => setOpenIndex(openIndex === idx ? null : idx)}
                        >
                            <div className="p-3 md:p-3.5 lg:p-4 xl:p-4.5 flex items-center justify-between gap-3">
                                <h3 className="text-[#0F1729] font-bold text-[12px] md:text-[13px] lg:text-[15px] xl:text-[16px] leading-snug">{item.question}</h3>
                                <div className={`w-5 h-5 lg:w-6 lg:h-6 rounded-full bg-gray-50 flex items-center justify-center transform transition-transform duration-300 ${openIndex === idx ? 'rotate-180 bg-gray-100' : ''}`}>
                                    <svg className="w-2.5 h-2.5 lg:w-3 lg:h-3 text-[#64748B]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                                    </svg>
                                </div>
                            </div>

                            <div
                                className={`overflow-hidden transition-all duration-300 ease-in-out ${openIndex === idx ? 'max-h-[180px] sm:max-h-[220px] xl:max-h-[260px] opacity-100' : 'max-h-0 opacity-0'}`}
                            >
                                <div className="p-3 lg:p-4 xl:p-4.5 pt-0 text-[#64748B] text-[12px] lg:text-[14px] xl:text-[15px] leading-relaxed border-t border-gray-100 mt-1">
                                    {item.answer}
                                </div>
                            </div>
                        </div>
                    ))}
                </div>

            </div>

            {/* Background Grass */}
            <div className="absolute bottom-0 left-0 right-0 w-full z-10 pointer-events-none">
                <img src={smallGrass} alt="Grass Field" className="w-full h-auto" />
            </div>

        </section>
    );
}

