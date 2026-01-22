import { useState } from 'react';
import headpanda from '../../assets/homepage/headpanda.png';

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
        <section className="w-full bg-[#fcfbf7] py-20 px-4 md:px-8">
            <div className="mx-auto max-w-[1200px]">

                {/* Header Section */}
                <div className="text-center mb-16 flex flex-col items-center">
                    <div className="mb-6 inline-flex items-center gap-2 rounded-full bg-[#1e293b] px-5 py-2 text-xs font-semibold text-white shadow-lg">
                        <span>How Panda AI magic...</span>
                        <svg className="w-3 h-3 text-yellow-400" fill="currentColor" viewBox="0 0 20 20">
                            <path d="M10 2a1 1 0 011 1v1a1 1 0 11-2 0V3a1 1 0 011-1zm4 8a4 4 0 11-8 0 4 4 0 018 0zm-.464 4.95l.707.707a1 1 0 001.414-1.414l-.707-.707a1 1 0 00-1.414 1.414zm2.12-10.607a1 1 0 010 1.414l-.706.707a1 1 0 11-1.414-1.414l.707-.707a1 1 0 011.414 0zM17 11a1 1 0 100-2h-1a1 1 0 100 2h1zm-7 4a1 1 0 011 1v1a1 1 0 11-2 0v-1a1 1 0 011-1zM5.05 6.464A1 1 0 106.465 5.05l-.708-.707a1 1 0 00-1.414 1.414l.707.707zm1.414 8.486l-.707.707a1 1 0 01-1.414-1.414l.707-.707a1 1 0 011.414 1.414zM4 11a1 1 0 100-2H3a1 1 0 000 2h1z" fillRule="evenodd" clipRule="evenodd"></path>
                        </svg>
                    </div>

                    <h2 className="text-3xl md:text-5xl font-bold text-[#0F1729] leading-tight mb-4">
                        Check your resume's ATS score<br />
                        with Panda's <span className="text-[#10B981]">smart scan</span> 🐼
                    </h2>

                    <p className="text-[#64748B] text-base md:text-lg max-w-2xl text-center">
                        Personalized AI coaching to scale your career canopy. Stop wandering the woods. Step into a smarter ecosystem
                    </p>
                </div>

                {/* Main Content Card */}
                <div className="bg-white rounded-[32px] p-6 md:p-12 shadow-sm border border-gray-100 flex flex-col lg:flex-row gap-12 lg:gap-16">

                    {/* Left Column: Graphics & Score */}
                    <div className="lg:w-[45%] flex flex-col items-center">
                        <div className="relative w-full max-w-[320px] aspect-square flex items-center justify-center mb-6">
                            {/* Speech Bubble */}
                            <div className="absolute top-0 right-0 z-20 bg-[#F0FDF4] text-[#166534] text-[10px] font-bold px-3 py-1.5 rounded-full shadow-sm rounded-bl-none transform translate-x-2 -translate-y-2">
                                Hey, just a little<br />more, please
                            </div>

                            {/* Panda Head (replicated positioning) */}
                            <img src={headpanda} alt="Panda" className="absolute top-[-45px] left-1/2 -translate-x-1/2 w-32 z-0" />

                            {/* Circular Score Meter (Custom SVG) */}
                            <div className="relative z-10 w-64 h-64">
                                <svg viewBox="0 0 100 100" className="w-full h-full transform -rotate-90">
                                    {/* Track */}
                                    <circle cx="50" cy="50" r="45" stroke="#E2E8F0" strokeWidth="8" fill="none" />
                                    {/* Progress (Approx 87%) */}
                                    <circle cx="50" cy="50" r="45" stroke="#F97316" strokeWidth="8" fill="none" strokeDasharray="283" strokeDashoffset="36" strokeLinecap="round" />
                                </svg>
                                <div className="absolute inset-0 flex flex-col items-center justify-center pt-4">
                                    <span className="text-6xl font-bold text-[#F97316]">87<span className="text-2xl text-[#64748B] font-normal">/100</span></span>
                                </div>
                            </div>
                        </div>

                        {/* Fit Score Card */}
                        <div className="w-full bg-white rounded-xl border border-gray-200 p-5 mb-4 shadow-sm relative overflow-hidden">
                            <h4 className="text-lg font-bold text-[#166534] mb-2">Your Panda fit Score !</h4>
                            <p className="text-sm text-[#334155] leading-relaxed">
                                Think of this as a Resume health check for your career journey. Our AI Panda found <span className="font-bold text-[#166534]">11 strong</span> areas where you're thriving and <span className="font-bold text-[#F97316]">15 spots</span> where a little extra detail can help you grow even further.
                            </p>
                        </div>

                        {/* Improve CTA */}
                        <div className="w-full bg-[#10B981] rounded-xl p-5 text-white shadow-lg overflow-hidden relative">
                            <div className="relative z-10">
                                <h4 className="text-lg font-bold mb-2">Ready to improve your Panda score?</h4>
                                <p className="text-xs opacity-90 mb-4 leading-relaxed">
                                    Explore all 26 metrics with a detailed breakdown and actionable tips to help you level up, one smart move at a time
                                </p>
                                <button className="w-full bg-[#111827] hover:bg-black text-white text-sm font-bold py-3 rounded-lg flex items-center justify-center gap-2 transition-colors">
                                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 10V3L4 14h7v7l9-11h-7z" /></svg>
                                    Panda! check my Resume
                                </button>
                            </div>
                            {/* Decorative circles */}
                            <div className="absolute -bottom-10 -right-10 w-32 h-32 bg-white/10 rounded-full"></div>
                            <div className="absolute top-10 right-10 w-10 h-10 bg-white/10 rounded-full"></div>
                        </div>
                    </div>

                    {/* Right Column: Accordion */}
                    <div className="lg:w-[55%] pt-4">
                        <div className="flex items-center gap-4 mb-8">
                            <div className="w-12 h-12 bg-yellow-100 rounded-full flex items-center justify-center text-2xl">🐼</div>
                            <div>
                                <h3 className="text-2xl font-bold text-[#0F1729]">Polish These Branches</h3>
                                <p className="text-sm text-[#64748B]">Focus on these areas to help your resume climb higher and stand out in the career forest</p>
                            </div>
                        </div>

                        <div className="space-y-4">
                            {accordions.map((item, idx) => (
                                <div key={idx} className={`border rounded-2xl transition-all duration-300 ${openIndex === idx ? 'border-[#10B981] bg-white shadow-md' : 'border-gray-200 bg-white'}`}>
                                    <div
                                        className="flex items-center justify-between p-5 cursor-pointer"
                                        onClick={() => setOpenIndex(openIndex === idx ? -1 : idx)}
                                    >
                                        <h4 className="text-lg font-bold text-[#0F1729]">{item.title}</h4>
                                        <div className="flex items-center gap-4">
                                            <span className={`px-2 py-1 rounded text-xs font-bold ${item.score >= 80 ? 'bg-orange-100 text-orange-600' : 'bg-gray-100'}`}>
                                                {item.score}/100
                                            </span>
                                            <svg className={`w-5 h-5 text-gray-400 transform transition-transform ${openIndex === idx ? 'rotate-180' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                                            </svg>
                                        </div>
                                    </div>

                                    {openIndex === idx && (
                                        <div className="px-5 pb-6 pt-0 border-t border-transparent">
                                            <button className="flex items-center gap-2 bg-[#0F1729] text-white text-xs font-bold px-4 py-2 rounded-lg mb-4 hover:bg-black transition-colors">
                                                <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" /></svg>
                                                Fix it Panda!
                                            </button>

                                            <p className="text-sm text-[#334155] mb-4 leading-relaxed">
                                                {item.content.description}
                                            </p>

                                            <div className="mb-2 font-bold text-[#166534] text-sm flex items-center gap-1">
                                                {item.content.growth}
                                                <span className="text-lg">🌱</span>
                                            </div>

                                            <ul className="space-y-2">
                                                {item.content.points.map((pt, i) => (
                                                    <li key={i} className="flex items-start gap-2 text-xs text-[#475569]">
                                                        <span className="w-1.5 h-1.5 rounded-full bg-[#0F1729] mt-1.5 flex-shrink-0"></span>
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
