import { useState } from 'react';
const headpanda = 'https://res.cloudinary.com/dinjlr7se/image/upload/v1770107131/headpanda_yhhkgq.png';
const magicStick = "https://res.cloudinary.com/dinjlr7se/image/upload/v1770374949/magicstick_eobs2m.png";
const magicIcon = "https://res.cloudinary.com/dinjlr7se/image/upload/v1770374949/magicicon_gdcrdh.png";
const pandaButtonIcon = "https://res.cloudinary.com/dinjlr7se/image/upload/v1770374948/pandabuttinicon_jdmqxe.png";

interface AtsScannerProps {
    bgColor?: string;
    hideRightColumn?: boolean;
}

export default function AtsScanner({ bgColor = "bg-[#f8f7f2]", hideRightColumn = false }: AtsScannerProps) {
    const [openIndex, setOpenIndex] = useState(0);
    const [fixedItems, setFixedItems] = useState<number[]>([]);

    const handleFix = (e: React.MouseEvent, idx: number) => {
        e.stopPropagation();
        // Only allow fixing first two items (Verbal Strength & Keywords)
        if (idx < 2 && !fixedItems.includes(idx)) {
            setFixedItems([...fixedItems, idx]);
            // Automatically open the next accordion if it exists and is fixable (index 1)
            setOpenIndex(idx + 1 < 2 ? idx + 1 : -1);
        }
    };

    // Derived State
    const fixCount = fixedItems.length;
    // Score logic: 0 fixes -> 87, 1 fix -> 89, 2 fixes -> 92.
    // Since only 2 items are fixable, max score is 92.
    const currentScore = fixCount === 0 ? 87 : fixCount === 1 ? 89 : 92;
    const isSuccess = currentScore >= 90;

    // SVG Dash: 283 is approx circumference of r=45
    const strokeDashoffset = 283 * (1 - currentScore / 100);

    const bubbleText = fixCount >= 2
        ? "Yeah, Hurray! your ready\nfor applying job"
        : "Hey, just a little\nmore, please";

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
        }
    ];

    return (
        <section className={`w-full ${bgColor} py-12 md:py-16 lg:py-20 xl:py-24 2xl:py-32 min-[2560px]:py-48 px-4 md:px-8 lg:px-10 xl:px-12 2xl:px-16 min-[2560px]:px-24`}>
            <div className="container-responsive mx-auto max-w-[1240px] xl:max-w-[1400px] 2xl:max-w-[1800px] min-[2560px]:max-w-[2600px]">

                {/* Header Section */}
                <div className="text-center mb-10 md:mb-12 lg:mb-14 xl:mb-16 2xl:mb-20 min-[2560px]:mb-32 flex flex-col items-center">
                    <div className="mb-4 lg:mb-5 xl:mb-6 2xl:mb-8 min-[2560px]:mb-14 inline-flex items-center gap-2 lg:gap-2.5 xl:gap-3 2xl:gap-4 min-[2560px]:gap-6 rounded-full bg-[#1e293b] pl-3 lg:pl-3.5 xl:pl-4 2xl:pl-5 min-[2560px]:pl-8 pr-1.5 lg:pr-2 xl:pr-2.5 2xl:pr-3 min-[2560px]:pr-5 py-1 lg:py-1.5 xl:py-2 2xl:py-2.5 min-[2560px]:py-4 text-[10px] lg:text-xs xl:text-sm 2xl:text-base min-[2560px]:text-xl font-semibold text-white shadow-lg border border-[#334155]">
                        <span className="tracking-wide">How Panda AI magic...</span>
                        <div className="w-4 h-4 lg:w-5 lg:h-5 xl:w-6 xl:h-6 2xl:w-8 2xl:h-8 min-[2560px]:w-12 min-[2560px]:h-12 flex items-center justify-center">
                            <img src={magicStick} alt="Magic Stick" className="w-full h-full object-contain" />
                        </div>
                    </div>

                    <h2 className={`font-semibold tracking-[-0.01em] ${bgColor === 'bg-[#f8f7f2]' || bgColor === 'bg-[#F3F1E4]' ? 'text-[#0F1729]' : 'text-white'} text-[clamp(1.15rem,3vw,3.2rem)] 2xl:text-[clamp(3.5rem,4vw,6rem)] leading-[1.125] mb-3 lg:mb-4 xl:mb-5 2xl:mb-6 min-[2560px]:mb-10`}>
                        Check your resume's ATS score<br />
                        with Panda's <span className="text-[#10B981]">smart scan</span> 🐼
                    </h2>

                    <p className={`${bgColor === 'bg-[#f8f7f2]' || bgColor === 'bg-[#F3F1E4]' ? 'text-[#64748B]' : 'text-emerald-50'} text-sm md:text-base lg:text-lg xl:text-xl 2xl:text-3xl min-[2560px]:text-5xl max-w-xl lg:max-w-2xl xl:max-w-3xl 2xl:max-w-4xl min-[2560px]:max-w-6xl text-center px-4 leading-relaxed`}>
                        Personalized AI coaching to scale your career canopy. Stop wandering the woods. Step into a smarter ecosystem
                    </p>
                </div>

                {/* Main Content Card */}
                <div className="bg-white rounded-[20px] md:rounded-[24px] lg:rounded-[28px] xl:rounded-[32px] 2xl:rounded-[40px] min-[2560px]:rounded-[56px] p-6 md:p-8 lg:p-10 xl:p-12 2xl:p-16 min-[2560px]:p-24 shadow-sm border border-gray-100 flex flex-col lg:flex-row gap-8 lg:gap-10 xl:gap-12 2xl:gap-16 min-[2560px]:gap-24">

                    {/* Left Column: Graphics & Score */}
                      <div className={`${hideRightColumn ? 'w-full lg:w-3/5 mx-auto' : 'lg:w-[45%]'} flex flex-col items-center shrink-0`}>
                        <div className="relative w-full max-w-[240px] md:max-w-[280px] lg:max-w-[300px] xl:max-w-[340px] 2xl:max-w-[420px] min-[2560px]:max-w-[600px] aspect-square flex items-center justify-center mb-6 lg:mb-7 xl:mb-8 2xl:mb-10 min-[2560px]:mb-16 mt-6 lg:mt-0">
                            {/* Speech Bubble */}
                            {/* Speech Bubble */}
                            {/* Speech Bubble */}
                            <div className="absolute top-0 right-0 z-20 bg-[#F0FDF4] text-[#166534] text-[9px] lg:text-[10px] xl:text-xs 2xl:text-sm min-[2560px]:text-lg font-bold px-2.5 lg:px-3 xl:px-4 2xl:px-5 min-[2560px]:px-8 py-1 lg:py-1.5 xl:py-2 2xl:py-3 min-[2560px]:py-5 rounded-full shadow-sm rounded-bl-none transform translate-x-2 -translate-y-2 whitespace-pre-line text-center">
                                {bubbleText}
                            </div>

                            {/* Thought Bubble Dots */}
                            <div className="absolute top-[26px] lg:top-[30px] right-[8px] lg:right-[10px] z-10 flex flex-col items-center gap-0.5 lg:gap-1">
                                <div className="w-1.5 h-1.5 lg:w-2 lg:h-2 bg-[#F0FDF4] rounded-full shadow-sm"></div>
                                <div className="w-1 h-1 lg:w-1.5 lg:h-1.5 bg-[#F0FDF4] rounded-full shadow-sm translate-x-[-3px] lg:translate-x-[-4px]"></div>
                                <div className="w-0.5 h-0.5 lg:w-1 lg:h-1 bg-[#F0FDF4] rounded-full shadow-sm translate-x-[-6px] lg:translate-x-[-8px]"></div>
                            </div>
                            {/* Thought Bubble Dots */}
                            <div className="absolute top-[28px] lg:top-[32px] right-[10px] z-10 flex flex-col items-center gap-1">
                                <div className="w-1.5 h-1.5 bg-[#F0FDF4] rounded-full shadow-sm"></div>
                                <div className="w-1 h-1 bg-[#F0FDF4] rounded-full shadow-sm translate-x-[-4px]"></div>
                                <div className="w-0.5 h-0.5 bg-[#F0FDF4] rounded-full shadow-sm translate-x-[-8px]"></div>
                            </div>

                            {/* Panda Head (replicated positioning) */}
                            <img src={headpanda} alt="Panda" className="absolute top-[-35px] lg:top-[-40px] xl:top-[-48px] 2xl:top-[-60px] min-[2560px]:top-[-90px] left-1/2 -translate-x-1/2 w-24 md:w-28 lg:w-32 xl:w-36 2xl:w-44 min-[2560px]:w-64 z-0" />

                            {/* Circular Score Meter (Custom SVG) */}
                            <div className="relative z-10 w-48 h-48 md:w-56 md:h-56 lg:w-64 lg:h-64 xl:w-72 xl:h-72 2xl:w-[360px] 2xl:h-[360px] min-[2560px]:w-[520px] min-[2560px]:h-[520px]">
                                <svg viewBox="0 0 100 100" className="w-full h-full transform -rotate-90">
                                    {/* Track */}
                                    <circle cx="50" cy="50" r="45" stroke="#E2E8F0" strokeWidth="8" fill="none" />
                                    {/* Progress */}
                                    <circle
                                        cx="50" cy="50" r="45"
                                        stroke={isSuccess ? "#10B981" : "#F97316"}
                                        strokeWidth="8"
                                        fill="none"
                                        strokeDasharray="283"
                                        strokeDashoffset={strokeDashoffset}
                                        strokeLinecap="round"
                                        className="transition-[stroke-dashoffset,stroke] duration-700 ease-out"
                                    />
                                </svg>
                                <div className="absolute inset-0 flex flex-col items-center justify-center pt-3 lg:pt-4 xl:pt-5 2xl:pt-6 min-[2560px]:pt-10">
                                    <span className={`text-4xl md:text-5xl lg:text-6xl xl:text-[64px] 2xl:text-[80px] min-[2560px]:text-[120px] font-bold ${isSuccess ? 'text-[#10B981]' : 'text-[#F97316]'} transition-colors duration-500`}>
                                        {currentScore}<span className="text-lg md:text-xl lg:text-2xl xl:text-[26px] 2xl:text-3xl min-[2560px]:text-5xl text-[#64748B] font-normal">/100</span></span>
                                </div>
                            </div>
                        </div>

                        {/* Fit Score Card */}
                        <div className="w-full bg-white rounded-xl lg:rounded-2xl xl:rounded-[18px] 2xl:rounded-3xl min-[2560px]:rounded-[40px] border border-gray-200 p-4 lg:p-5 xl:p-6 2xl:p-8 min-[2560px]:p-12 mb-3 lg:mb-4 xl:mb-5 2xl:mb-6 min-[2560px]:mb-10 shadow-sm relative overflow-hidden">
                            <h4 className="text-base lg:text-lg xl:text-xl 2xl:text-3xl min-[2560px]:text-5xl font-bold text-[#166534] mb-1.5 lg:mb-2 xl:mb-3 2xl:mb-4 min-[2560px]:mb-6">Your Panda fit Score !</h4>
                            <p className="text-xs lg:text-sm xl:text-base 2xl:text-xl min-[2560px]:text-3xl text-[#334155] leading-relaxed">
                                Think of this as a Resume health check for your career journey. Our AI Panda found <span className="font-bold text-[#166534]">11 strong</span> areas where you're thriving and <span className="font-bold text-[#F97316]">15 spots</span> where a little extra detail can help you grow even further.
                            </p>
                        </div>

                        {/* Improve CTA */}
                        <div className="w-full bg-[#10B981] rounded-xl lg:rounded-2xl xl:rounded-[18px] 2xl:rounded-3xl min-[2560px]:rounded-[40px] p-4 lg:p-5 xl:p-6 2xl:p-8 min-[2560px]:p-12 text-white shadow-lg overflow-hidden relative">
                            <div className="relative z-10">
                                <h4 className="text-base lg:text-lg xl:text-xl 2xl:text-3xl min-[2560px]:text-5xl font-bold mb-1.5 lg:mb-2 xl:mb-3 2xl:mb-4 min-[2560px]:mb-6">Ready to improve your Panda score?</h4>
                                <p className="text-xs lg:text-sm xl:text-base 2xl:text-xl min-[2560px]:text-3xl opacity-90 mb-3 lg:mb-4 xl:mb-5 2xl:mb-6 min-[2560px]:mb-10 leading-relaxed">
                                    Explore all 26 metrics with a detailed breakdown and actionable tips to help you level up, one smart move at a time
                                </p>
                                {/* Custom Layered Button: Container */}
                                <div className="relative w-full h-[44px] lg:h-[48px] xl:h-[52px] 2xl:h-[60px] min-[2560px]:h-[84px] group cursor-pointer select-none">
                                    {/* Back Layer (Shadow/Stroke) */}
                                    <div className="absolute top-[6px] left-[6px] w-[calc(100%-6px)] h-[38px] lg:h-[42px] xl:h-[46px] 2xl:h-[54px] min-[2560px]:h-[78px] bg-white border border-black z-0 transition-all duration-200 ease-out"></div>

                                    {/* Front Layer (Button) */}
                                    <div className="absolute top-0 left-0 w-[calc(100%-6px)] h-[38px] lg:h-[42px] xl:h-[46px] 2xl:h-[54px] min-[2560px]:h-[78px] bg-[#151414] z-10 flex items-center justify-center gap-[6px] lg:gap-[7px] xl:gap-2 2xl:gap-3 min-[2560px]:gap-5 transition-all duration-200 ease-out group-hover:translate-x-[2px] group-hover:translate-y-[2px] group-active:translate-x-[4px] group-active:translate-y-[4px]">
                                        <img src={pandaButtonIcon} alt="Icon" className="w-4 h-4 lg:w-4.5 lg:h-4.5 xl:w-5 xl:h-5 2xl:w-6 2xl:h-6 min-[2560px]:w-10 min-[2560px]:h-10 object-contain" />
                                        <span className="text-[#FFFFFF] font-bold text-[12px] md:text-[14px] lg:text-[15px] xl:text-lg 2xl:text-xl min-[2560px]:text-3xl leading-[100%] tracking-[0%] font-sans whitespace-nowrap overflow-hidden text-ellipsis px-2">
                                            Panda! check my Resume
                                        </span>
                                    </div>
                                </div>
                            </div>
                            {/* Decorative circles */}
                            <div className="absolute -bottom-8 -right-8 w-24 h-24 lg:w-28 lg:h-28 xl:w-32 xl:h-32 2xl:w-40 2xl:h-40 min-[2560px]:w-64 min-[2560px]:h-64 bg-white/10 rounded-full"></div>
                            <div className="absolute top-8 right-8 w-8 h-8 lg:w-9 lg:h-9 xl:w-10 xl:h-10 2xl:w-12 2xl:h-12 min-[2560px]:w-20 min-[2560px]:h-20 bg-white/10 rounded-full"></div>
                        </div>
                    </div>

                    {/* Right Column: Accordion */}
                    {!hideRightColumn && (
                        <div className="lg:w-[55%] pt-2 lg:pt-3 xl:pt-4 2xl:pt-6 min-[2560px]:pt-10 w-full">
                            <div className="flex items-center gap-3 lg:gap-4 xl:gap-5 2xl:gap-6 min-[2560px]:gap-10 mb-6 lg:mb-7 xl:mb-8 2xl:mb-10 min-[2560px]:mb-16">
                            <div className="relative w-10 h-10 lg:w-11 lg:h-11 xl:w-12 xl:h-12 2xl:w-14 2xl:h-14 min-[2560px]:w-20 min-[2560px]:h-20 flex-shrink-0 bg-[#FDE047] rounded-full flex items-center justify-center border-2 border-white shadow-sm">
                                <img src={headpanda} alt="Panda" className="w-8 h-8 lg:w-9 lg:h-9 xl:w-10 xl:h-10 2xl:w-12 2xl:h-12 min-[2560px]:w-18 min-[2560px]:h-18 object-contain translate-y-0.5" />
                                <div className="absolute -bottom-1 -right-1 bg-[#EF4444] text-white rounded-full p-0.5 lg:p-0.75 xl:p-1 2xl:p-1.5 min-[2560px]:p-2.5 border-2 border-white shadow-sm flex items-center justify-center w-4 h-4 lg:w-4.5 lg:h-4.5 xl:w-5 xl:h-5 2xl:w-6 2xl:h-6 min-[2560px]:w-10 min-[2560px]:h-10">
                                    <svg className="w-2.5 h-2.5 lg:w-3 lg:h-3 xl:w-3.5 xl:h-3.5 2xl:w-4 2xl:h-4 min-[2560px]:w-6 min-[2560px]:h-6" fill="currentColor" viewBox="0 0 20 20">
                                        <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                                    </svg>
                                </div>
                            </div>
                            <div>
                                <h3 className="text-lg md:text-xl lg:text-2xl xl:text-3xl 2xl:text-5xl min-[2560px]:text-7xl font-bold text-[#0F1729]">Polish These Branches</h3>
                                <p className="text-xs lg:text-sm xl:text-base 2xl:text-xl min-[2560px]:text-3xl text-[#64748B]">Focus on these areas to help your resume climb higher and stand out in the career forest</p>
                            </div>
                        </div>

                        <div className="space-y-3 lg:space-y-4 xl:space-y-5 2xl:space-y-6 min-[2560px]:space-y-10">
                            {accordions.map((item, idx) => {
                                const isFixed = fixedItems.includes(idx);
                                const isExpanded = openIndex === idx;
                                // Show content block if Expanded OR Fixed (for the button visibility)
                                const showContent = isExpanded || isFixed;

                                return (
                                    <div key={idx} className={`border rounded-xl lg:rounded-2xl xl:rounded-3xl 2xl:rounded-[32px] min-[2560px]:rounded-[48px] transition-all duration-300 ${isExpanded ? 'border-[#10B981] bg-white shadow-md' : 'border-gray-200 bg-white'}`}>
                                        <div
                                            className="flex items-center justify-between p-4 lg:p-5 xl:p-6 2xl:p-8 min-[2560px]:p-12 cursor-pointer select-none"
                                            onClick={() => setOpenIndex(isExpanded ? -1 : idx)}
                                        >
                                            <h4 className="text-base lg:text-lg xl:text-xl 2xl:text-3xl min-[2560px]:text-5xl font-bold text-[#0F1729]">{item.title}</h4>
                                            <div className="flex items-center gap-3 lg:gap-4 xl:gap-5 2xl:gap-6 min-[2560px]:gap-10">
                                                <span className={`px-2 lg:px-2.5 xl:px-3 2xl:px-4 min-[2560px]:px-6 py-1 lg:py-1.25 xl:py-1.5 2xl:py-2 min-[2560px]:py-3.5 rounded lg:rounded-md xl:rounded-lg 2xl:rounded-xl min-[2560px]:rounded-2xl text-[10px] lg:text-xs xl:text-sm 2xl:text-lg min-[2560px]:text-2xl font-bold ${(isFixed || idx === 2) ? 'bg-[#DCFCE7] text-[#166534]' : item.score >= 80 ? 'bg-orange-100 text-orange-600' : 'bg-gray-100'}`}>
                                                    {(isFixed || idx === 2) ? '90' : item.score}/100
                                                </span>
                                                <svg className={`w-4 h-4 lg:w-4.5 lg:h-4.5 xl:w-5 xl:h-5 2xl:w-6 2xl:h-6 min-[2560px]:w-10 min-[2560px]:h-10 text-gray-400 transform transition-transform ${isExpanded ? 'rotate-180' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                                                </svg>
                                            </div>
                                        </div>

                                        {showContent && (
                                            <div className="px-4 lg:px-5 xl:px-6 2xl:px-8 min-[2560px]:px-12 pb-5 lg:pb-6 xl:pb-8 2xl:pb-10 min-[2560px]:pb-16 pt-0 border-t border-transparent">
                                                {/* Fix Button - Only for first 2 items */}
                                                {idx < 2 && (
                                                    <button
                                                        onClick={(e) => handleFix(e, idx)}
                                                        className={`flex items-center gap-1.5 lg:gap-2 xl:gap-2.5 2xl:gap-3 min-[2560px]:gap-5 text-[10px] lg:text-xs xl:text-[13px] 2xl:text-base min-[2560px]:text-xl font-['Plus_Jakarta_Sans'] font-medium px-3 lg:px-4 xl:px-4.5 2xl:px-6 min-[2560px]:px-10 py-2 lg:py-2.5 xl:py-2.75 2xl:py-3.5 min-[2560px]:py-5 rounded-lg lg:rounded-xl xl:rounded-[14px] 2xl:rounded-2xl min-[2560px]:rounded-3xl mb-4 lg:mb-5 xl:mb-6 2xl:mb-8 min-[2560px]:mb-12 shadow-sm transition-all duration-300
                                                    ${isFixed
                                                                ? 'bg-[linear-gradient(360deg,#22C55E_0%,#059669_51.8%)] text-white cursor-default'
                                                                : 'bg-[#0F1729] text-white hover:bg-black font-bold'
                                                            }
                                                `}
                                                    >
                                                        {isFixed ? (
                                                            <>
                                                                Panda! has fixed
                                                                <div className="relative w-4 h-4 ml-1">
                                                                    <svg className="absolute top-0 left-0 w-3 h-3 lg:w-3.5 lg:h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                                                                        <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                                                                    </svg>
                                                                    <svg className="absolute top-0 left-1.5 w-3 h-3 lg:w-3.5 lg:h-3.5 opacity-60" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                                                                        <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                                                                    </svg>
                                                                </div>
                                                            </>
                                                        ) : (
                                                            <>
                                                                <img src={magicIcon} alt="Fix" className="w-3 h-3 lg:w-3.5 lg:h-3.5 xl:w-4 xl:h-4 2xl:w-5 2xl:h-5 min-[2560px]:w-8 min-[2560px]:h-8 object-contain" />
                                                                Fix it Panda!
                                                            </>
                                                        )}
                                                    </button>
                                                )}

                                                {!isFixed && (
                                                    <>
                                                        <p className="text-xs lg:text-sm xl:text-base 2xl:text-xl min-[2560px]:text-3xl text-[#334155] mb-3 lg:mb-4 xl:mb-5 2xl:mb-6 min-[2560px]:mb-10 leading-relaxed">
                                                            {item.content.description}
                                                        </p>

                                                        {/* Hide growth details for the 3rd item (Format & Structure) */}
                                                        {idx < 2 && (
                                                            <>
                                                                <div className="mb-2 lg:mb-2 xl:mb-3 2xl:mb-4 min-[2560px]:mb-8 font-bold text-[#166534] text-xs lg:text-sm xl:text-base 2xl:text-xl min-[2560px]:text-3xl flex items-center gap-1">
                                                                    {item.content.growth}
                                                                    <span className="text-base lg:text-lg xl:text-xl 2xl:text-3xl min-[2560px]:text-5xl">🌱</span>
                                                                </div>

                                                                <ul className="space-y-1.5 lg:space-y-2 xl:space-y-2.5 2xl:space-y-3 min-[2560px]:space-y-5">
                                                                    {item.content.points.map((pt, i) => (
                                                                        <li key={i} className="flex items-start gap-1.5 lg:gap-2 xl:gap-2.5 2xl:gap-3 min-[2560px]:gap-5 text-[10px] lg:text-xs xl:text-sm 2xl:text-lg min-[2560px]:text-2xl text-[#475569]">
                                                                            <span className="w-1 lg:w-1.5 xl:w-1.5 2xl:w-2 min-[2560px]:w-3 h-1 lg:h-1.5 xl:h-1.5 2xl:h-2 min-[2560px]:h-3 rounded-full bg-[#0F1729] mt-1 lg:mt-1 xl:mt-1.25 2xl:mt-1.5 min-[2560px]:mt-2.5 flex-shrink-0"></span>
                                                                            {pt}
                                                                        </li>
                                                                    ))}
                                                                </ul>
                                                            </>
                                                        )}
                                                    </>
                                                )}
                                            </div>
                                        )}
                                    </div>
                                );
                            })}

                            {/* Static 3rd Item: Format & Structure */}
                            <div className="border border-gray-200 bg-white rounded-xl lg:rounded-2xl xl:rounded-3xl 2xl:rounded-[32px] min-[2560px]:rounded-[48px]">
                                <div className="flex items-center justify-between p-4 lg:p-5 xl:p-6 2xl:p-8 min-[2560px]:p-12 select-none cursor-default">
                                    <h4 className="text-base lg:text-lg xl:text-xl 2xl:text-3xl min-[2560px]:text-5xl font-bold text-[#0F1729]">Format & Structure</h4>
                                    <div className="flex items-center gap-3 lg:gap-4 xl:gap-5 2xl:gap-6 min-[2560px]:gap-10">
                                        <span className="px-2 lg:px-2.5 xl:px-3 2xl:px-4 min-[2560px]:px-6 py-1 lg:py-1.25 xl:py-1.5 2xl:py-2 min-[2560px]:py-3.5 rounded lg:rounded-md xl:rounded-lg 2xl:rounded-xl min-[2560px]:rounded-2xl text-[10px] lg:text-xs xl:text-sm 2xl:text-lg min-[2560px]:text-2xl font-bold bg-[#DCFCE7] text-[#166534]">
                                            85/100
                                        </span>
                                        <svg className="w-4 h-4 lg:w-4.5 lg:h-4.5 xl:w-5 xl:h-5 2xl:w-6 2xl:h-6 min-[2560px]:w-10 min-[2560px]:h-10 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                                        </svg>
                                    </div>
                                </div>
                                <div className="px-4 lg:px-5 xl:px-6 2xl:px-8 min-[2560px]:px-12 pb-5 lg:pb-6 xl:pb-8 2xl:pb-10 min-[2560px]:pb-16 pt-0 border-t border-transparent">
                                    <p className="text-xs lg:text-sm xl:text-base 2xl:text-xl min-[2560px]:text-3xl text-[#334155] leading-relaxed">
                                        A clean, consistent layout helps ATS parsers read your resume correctly without errors.
                                    </p>
                                </div>
                            </div>
                        </div>
                        </div>
                    )}

                </div>
            </div>
        </section>
    );
}
