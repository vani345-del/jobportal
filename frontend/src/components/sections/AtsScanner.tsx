import { useState } from 'react';
import headpanda from '../../assets/homepage/headpanda.png';
import magicStick from '../../assets/homepage/magicstick.png';
import magicIcon from '../../assets/homepage/magicicon.png';
import pandaButtonIcon from '../../assets/homepage/pandabuttinicon.png';

export default function AtsScanner() {
    const [openIndex, setOpenIndex] = useState(0);

    const accordions = [
        {
            title: "Verbal Strength",
            score: 85,
            content: {
                description: "Your resume already climbs high with strong action verbs—words like Led, Built, Integrated, and Developed show clear ownership, especially in your Work Experience section.",
                growth: "Grow It Further",
                points: [
                    "Swap softer verbs with bolder, high-impact alternatives",
                    "Use result-driven verbs that highlight measurable outcomes (improved, increased, reduced, accelerated)"
                ]
            }
        },
        {
            title: "Keywords Optimization",
            score: 85,
            content: {
                description: "Ensure your resume speaks the same language as the job description. Keyword matching is crucial for ATS systems.",
                growth: "Key Focus Areas",
                points: [
                    "Include industry-specific terminology",
                    "Match skills exactly as they appear in the job post"
                ]
            }
        },
        {
            title: "Format & Structure",
            score: 85,
            content: {
                description: "A clean, consistent layout helps ATS parsers read your resume correctly without errors.",
                growth: "Structural Tips",
                points: [
                    "Use standard headings",
                    "Avoid complex columns or graphics that confuse parsers"
                ]
            }
        }
    ];

    return (
        <section className="w-full bg-[#f8f7f2] py-16 md:py-24 lg:py-26 xl:py-28 2xl:py-36 px-4 md:px-8 lg:px-10 xl:px-12 2xl:px-16">
            <div className="container-responsive mx-auto max-w-[1240px] lg:max-w-[1400px] xl:max-w-[1600px] 2xl:max-w-[2000px]">

                {/* Header Section */}
                <div className="text-center mb-12 md:mb-16 lg:mb-18 xl:mb-20 2xl:mb-24 flex flex-col items-center">
                    <div className="mb-6 lg:mb-6.5 xl:mb-7 2xl:mb-8 inline-flex items-center gap-2 lg:gap-2.5 xl:gap-3 rounded-full bg-[#1e293b] pl-4 lg:pl-4.5 xl:pl-5 2xl:pl-6 pr-2 lg:pr-2.5 xl:pr-3 2xl:pr-3 py-1.5 lg:py-1.75 xl:py-2 2xl:py-2.5 text-xs lg:text-[13px] xl:text-sm 2xl:text-base font-semibold text-white shadow-lg border border-[#334155]">
                        <span className="tracking-wide">How Panda AI magic...</span>
                        <div className="w-6 h-6 lg:w-6.5 lg:h-6.5 xl:w-7 xl:h-7 2xl:w-8 2xl:h-8 flex items-center justify-center">
                            <img src={magicStick} alt="Magic Stick" className="w-full h-full object-contain" />
                        </div>
                    </div>

                    <h2 className="text-3xl md:text-5xl lg:text-[54px] xl:text-6xl 2xl:text-7xl font-bold text-[#0F1729] leading-tight mb-4 lg:mb-4.5 xl:mb-5 2xl:mb-6">
                        Check your resume's ATS score<br />
                        with Panda's <span className="text-[#10B981]">smart scan</span> 🐼
                    </h2>

                    <p className="text-[#64748B] text-base md:text-lg lg:text-[19px] xl:text-xl 2xl:text-2xl max-w-2xl lg:max-w-[44rem] xl:max-w-3xl 2xl:max-w-4xl text-center px-4">
                        Personalized AI coaching to scale your career canopy. Stop wandering the woods. Step into a smarter ecosystem
                    </p>
                </div>

                {/* Main Content Card */}
                <div className="bg-white rounded-[24px] md:rounded-[32px] lg:rounded-[36px] xl:rounded-[40px] 2xl:rounded-[48px] p-6 md:p-12 lg:p-14 xl:p-16 2xl:p-20 shadow-sm border border-gray-100 flex flex-col lg:flex-row gap-8 lg:gap-16 xl:gap-20 2xl:gap-28">

                    {/* Left Column: Graphics & Score */}
                    <div className="lg:w-[45%] flex flex-col items-center shrink-0">
                        <div className="relative w-full max-w-[280px] md:max-w-[320px] lg:max-w-[360px] xl:max-w-[400px] 2xl:max-w-[480px] aspect-square flex items-center justify-center mb-6 lg:mb-7 xl:mb-8 2xl:mb-10 mt-8 lg:mt-0">
                            {/* Speech Bubble */}
                            <div className="absolute top-0 right-0 z-20 bg-[#F0FDF4] text-[#166534] text-[10px] lg:text-[11px] xl:text-xs 2xl:text-sm font-bold px-3 lg:px-3.5 xl:px-4 2xl:px-5 py-1.5 lg:py-1.75 xl:py-2 2xl:py-2.5 rounded-full shadow-sm rounded-bl-none transform translate-x-2 -translate-y-2">
                                Hey, just a little<br />more, please
                            </div>

                            {/* Panda Head (replicated positioning) */}
                            <img src={headpanda} alt="Panda" className="absolute top-[-45px] lg:top-[-50px] xl:top-[-55px] 2xl:top-[-70px] left-1/2 -translate-x-1/2 w-28 md:w-32 lg:w-36 xl:w-40 2xl:w-48 z-0" />

                            {/* Circular Score Meter (Custom SVG) */}
                            <div className="relative z-10 w-56 h-56 md:w-64 md:h-64 lg:w-72 lg:h-72 xl:w-80 xl:h-80 2xl:w-96 2xl:h-96">
                                <svg viewBox="0 0 100 100" className="w-full h-full transform -rotate-90">
                                    {/* Track */}
                                    <circle cx="50" cy="50" r="45" stroke="#E2E8F0" strokeWidth="8" fill="none" />
                                    {/* Progress (Approx 87%) */}
                                    <circle cx="50" cy="50" r="45" stroke="#F97316" strokeWidth="8" fill="none" strokeDasharray="283" strokeDashoffset="36" strokeLinecap="round" />
                                </svg>
                                <div className="absolute inset-0 flex flex-col items-center justify-center pt-4 lg:pt-4.5 xl:pt-5 2xl:pt-6">
                                    <span className="text-5xl md:text-6xl lg:text-[66px] xl:text-7xl 2xl:text-8xl font-bold text-[#F97316]">87<span className="text-xl md:text-2xl lg:text-[26px] xl:text-3xl 2xl:text-4xl text-[#64748B] font-normal">/100</span></span>
                                </div>
                            </div>
                        </div>

                        {/* Fit Score Card */}
                        <div className="w-full bg-white rounded-xl lg:rounded-[18px] xl:rounded-2xl 2xl:rounded-3xl border border-gray-200 p-5 lg:p-5.5 xl:p-6 2xl:p-8 mb-4 lg:mb-4.5 xl:mb-5 2xl:mb-6 shadow-sm relative overflow-hidden">
                            <h4 className="text-lg lg:text-[19px] xl:text-xl 2xl:text-2xl font-bold text-[#166534] mb-2 lg:mb-2.5 xl:mb-3 2xl:mb-4">Your Panda fit Score !</h4>
                            <p className="text-sm lg:text-[15px] xl:text-base 2xl:text-lg text-[#334155] leading-relaxed">
                                Think of this as a Resume health check for your career journey. Our AI Panda found <span className="font-bold text-[#166534]">11 strong</span> areas where you're thriving and <span className="font-bold text-[#F97316]">15 spots</span> where a little extra detail can help you grow even further.
                            </p>
                        </div>

                        {/* Improve CTA */}
                        <div className="w-full bg-[#10B981] rounded-xl lg:rounded-[18px] xl:rounded-2xl 2xl:rounded-3xl p-5 lg:p-5.5 xl:p-6 2xl:p-8 text-white shadow-lg overflow-hidden relative">
                            <div className="relative z-10">
                                <h4 className="text-lg lg:text-[19px] xl:text-xl 2xl:text-2xl font-bold mb-2 lg:mb-2.5 xl:mb-3 2xl:mb-4">Ready to improve your Panda score?</h4>
                                <p className="text-xs lg:text-[13px] xl:text-sm 2xl:text-base opacity-90 mb-4 lg:mb-4.5 xl:mb-5 2xl:mb-6 leading-relaxed">
                                    Explore all 26 metrics with a detailed breakdown and actionable tips to help you level up, one smart move at a time
                                </p>
                                {/* Custom Layered Button: Container */}
                                <div className="relative w-full h-[50px] lg:h-[55px] xl:h-[60px] 2xl:h-[70px] group cursor-pointer select-none">
                                    {/* Back Layer (Shadow/Stroke) */}
                                    <div className="absolute top-[8px] left-[8px] w-[calc(100%-8px)] h-[44px] lg:h-[49px] xl:h-[54px] 2xl:h-[64px] bg-white border border-black z-0 transition-all duration-200 ease-out"></div>

                                    {/* Front Layer (Button) */}
                                    <div className="absolute top-0 left-0 w-[calc(100%-8px)] h-[44px] lg:h-[49px] xl:h-[54px] 2xl:h-[64px] bg-[#151414] z-10 flex items-center justify-center gap-[7px] lg:gap-[9px] xl:gap-2 2xl:gap-3 transition-all duration-200 ease-out group-hover:translate-x-[2px] group-hover:translate-y-[2px] group-active:translate-x-[6px] group-active:translate-y-[4px]">
                                        <img src={pandaButtonIcon} alt="Icon" className="w-5 h-5 lg:w-5.5 lg:h-5.5 xl:w-6 xl:h-6 2xl:w-7 2xl:h-7 object-contain" />
                                        <span className="text-[#FFFFFF] font-bold text-[14px] md:text-[16px] lg:text-[17px] xl:text-lg 2xl:text-xl leading-[100%] tracking-[0%] font-sans whitespace-nowrap overflow-hidden text-ellipsis px-2">
                                            Panda! check my Resume
                                        </span>
                                    </div>
                                </div>
                            </div>
                            {/* Decorative circles */}
                            <div className="absolute -bottom-10 -right-10 w-32 h-32 lg:w-36 lg:h-36 xl:w-40 xl:h-40 2xl:w-48 2xl:h-48 bg-white/10 rounded-full"></div>
                            <div className="absolute top-10 right-10 w-10 h-10 lg:w-11 lg:h-11 xl:w-12 xl:h-12 2xl:w-14 2xl:h-14 bg-white/10 rounded-full"></div>
                        </div>
                    </div>

                    {/* Right Column: Accordion */}
                    <div className="lg:w-[55%] pt-4 lg:pt-5 xl:pt-6 2xl:pt-8 w-full">
                        <div className="flex items-center gap-4 lg:gap-4.5 xl:gap-5 2xl:gap-6 mb-8 lg:mb-9 xl:mb-10 2xl:mb-12">
                            <div className="relative w-12 h-12 lg:w-13 lg:h-13 xl:w-14 xl:h-14 2xl:w-16 2xl:h-16 flex-shrink-0 bg-[#FDE047] rounded-full flex items-center justify-center border-2 border-white shadow-sm">
                                <img src={headpanda} alt="Panda" className="w-10 h-10 lg:w-11 lg:h-11 xl:w-12 xl:h-12 2xl:w-14 2xl:h-14 object-contain translate-y-0.5" />
                                <div className="absolute -bottom-1 -right-1 bg-[#EF4444] text-white rounded-full p-0.5 lg:p-0.75 xl:p-1 border-2 border-white shadow-sm flex items-center justify-center w-5 h-5 lg:w-5.5 lg:h-5.5 xl:w-6 xl:h-6 2xl:w-7 2xl:h-7">
                                    <svg className="w-3 h-3 lg:w-3.25 lg:h-3.25 xl:w-3.5 xl:h-3.5 2xl:w-4 2xl:h-4" fill="currentColor" viewBox="0 0 20 20">
                                        <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                                    </svg>
                                </div>
                            </div>
                            <div>
                                <h3 className="text-xl md:text-2xl lg:text-[26px] xl:text-3xl 2xl:text-4xl font-bold text-[#0F1729]">Polish These Branches</h3>
                                <p className="text-sm lg:text-[15px] xl:text-base 2xl:text-lg text-[#64748B]">Focus on these areas to help your resume climb higher and stand out in the career forest</p>
                            </div>
                        </div>

                        <div className="space-y-4 lg:space-y-4.5 xl:space-y-5 2xl:space-y-6">
                            {accordions.map((item, idx) => (
                                <div key={idx} className={`border rounded-2xl lg:rounded-[20px] xl:rounded-3xl transition-all duration-300 ${openIndex === idx ? 'border-[#10B981] bg-white shadow-md' : 'border-gray-200 bg-white'}`}>
                                    <div
                                        className="flex items-center justify-between p-5 lg:p-5.5 xl:p-6 2xl:p-8 cursor-pointer select-none"
                                        onClick={() => setOpenIndex(openIndex === idx ? -1 : idx)}
                                    >
                                        <h4 className="text-lg lg:text-[19px] xl:text-xl 2xl:text-2xl font-bold text-[#0F1729]">{item.title}</h4>
                                        <div className="flex items-center gap-4 lg:gap-4.5 xl:gap-5 2xl:gap-6">
                                            <span className={`px-2 lg:px-2.5 xl:px-3 2xl:px-4 py-1 lg:py-1.25 xl:py-1.5 2xl:py-2 rounded lg:rounded-md xl:rounded-lg text-xs lg:text-[13px] xl:text-sm 2xl:text-base font-bold ${item.score >= 80 ? 'bg-orange-100 text-orange-600' : 'bg-gray-100'}`}>
                                                {item.score}/100
                                            </span>
                                            <svg className={`w-5 h-5 lg:w-5.5 lg:h-5.5 xl:w-6 xl:h-6 2xl:w-7 2xl:h-7 text-gray-400 transform transition-transform ${openIndex === idx ? 'rotate-180' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                                            </svg>
                                        </div>
                                    </div>

                                    {openIndex === idx && (
                                        <div className="px-5 lg:px-5.5 xl:px-6 2xl:px-8 pb-6 lg:pb-7 xl:pb-8 2xl:pb-10 pt-0 border-t border-transparent">
                                            <button className="flex items-center gap-2 lg:gap-2.25 xl:gap-2.5 2xl:gap-3 bg-[#0F1729] text-white text-xs lg:text-[13px] xl:text-sm 2xl:text-base font-bold px-4 lg:px-4.5 xl:px-5 2xl:px-6 py-2.5 lg:py-2.75 xl:py-3 2xl:py-3.5 rounded-lg lg:rounded-[14px] xl:rounded-xl mb-5 lg:mb-5.5 xl:mb-6 2xl:mb-7 hover:bg-black transition-colors shadow-sm">
                                                <img src={magicIcon} alt="Fix" className="w-3.5 h-3.5 lg:w-3.75 lg:h-3.75 xl:w-4 xl:h-4 2xl:w-5 2xl:h-5 object-contain" />
                                                Fix it Panda!
                                            </button>

                                            <p className="text-sm lg:text-[15px] xl:text-base 2xl:text-lg text-[#334155] mb-4 lg:mb-4.5 xl:mb-5 2xl:mb-6 leading-relaxed">
                                                {item.content.description}
                                            </p>

                                            <div className="mb-2 lg:mb-2.5 xl:mb-3 2xl:mb-4 font-bold text-[#166534] text-sm lg:text-[15px] xl:text-base 2xl:text-lg flex items-center gap-1">
                                                {item.content.growth}
                                                <span className="text-lg lg:text-[19px] xl:text-xl 2xl:text-2xl">🌱</span>
                                            </div>

                                            <ul className="space-y-2 lg:space-y-2.5 xl:space-y-3 2xl:space-y-4">
                                                {item.content.points.map((pt, i) => (
                                                    <li key={i} className="flex items-start gap-2 lg:gap-2.5 xl:gap-3 text-xs lg:text-[13px] xl:text-sm 2xl:text-base text-[#475569]">
                                                        <span className="w-1.5 h-1.5 lg:w-1.75 lg:h-1.75 xl:w-2 xl:h-2 2xl:w-2.5 2xl:h-2.5 rounded-full bg-[#0F1729] mt-1.5 lg:mt-1.75 xl:mt-2 flex-shrink-0"></span>
                                                        {pt}
                                                    </li>
                                                ))}
                                            </ul>
                                        </div>
                                    )}
                                </div>
                            ))}
                        </div>
                    </div>

                </div>
            </div>
        </section>
    );
}
