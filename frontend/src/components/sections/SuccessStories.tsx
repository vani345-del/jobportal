import manicon from '../../assets/homepage/manicon.png';
import idcard from '../../assets/homepage/idcard.png';
import bambostickright from '../../assets/homepage/bambostickright.png';

export default function SuccessStories() {
    const testimonials = [
        {
            text: "Panda's ATS scan showed me exactly what recruiters were missing. I updated my resume in one day and started getting interview calls",
            role: "Operating Manager",
            company: "BuildTech Solution",
            avatar: idcard, // Placeholder
        },
        {
            text: "The keyword suggestions were spot on. This tool feels like a career coach and resume expert combined",
            role: "Project Lead",
            company: "Alpha Engineering",
            avatar: manicon, // Placeholder
            logo: "https://upload.wikimedia.org/wikipedia/commons/thumb/6/6b/Dole_Food_Company_logo.svg/1200px-Dole_Food_Company_logo.svg.png" // Using a generic placeholder or text if image not local
        },
        {
            text: "Work directly with an expert to clarify your path, strengthen your profile, and move forward with confidence.",
            role: "HR Manager",
            company: "Wynor Solution",
            avatar: "https://randomuser.me/api/portraits/women/44.jpg" // Using placeholder URL for variety
        },
        {
            text: "From formatting to verb strength, Panda covered everything. It gave me confidence before applying to top companies.",
            role: "Operating Manager",
            company: "BuildTech Solution",
            avatar: "https://randomuser.me/api/portraits/men/32.jpg"
        },
        {
            text: "I loved how clear the insights were. The actionable feedback actually improved my resume score.",
            role: "Operating Manager",
            company: "BuildTech Solution",
            avatar: "https://randomuser.me/api/portraits/men/85.jpg"
        }
    ];

    return (
        <section className="w-full bg-[#FAF9F5] py-16 md:py-24 lg:py-26 xl:py-28 2xl:py-36 px-4 lg:px-5 xl:px-6 2xl:px-8 relative overflow-hidden">
            {/* Custom Animation Styles */}
            <style>{`
                @keyframes scroll {
                    0% { transform: translateX(0); }
                    100% { transform: translateX(-50%); }
                }
                .animate-scroll {
                    animation: scroll 40s linear infinite;
                }
                /* Pause animation on hover */
                .group:hover .animate-scroll {
                    animation-play-state: paused;
                }
            `}</style>

            {/* Top Border Decoration (Bamboo) */}
            <div className="absolute top-0 left-0 right-0 w-full z-20 pointer-events-none">
                <img
                    src={bambostickright}
                    alt="Bamboo Top"
                    className="w-full h-auto min-h-[40px] md:min-h-[60px] lg:min-h-[70px] xl:min-h-[80px] 2xl:min-h-[100px] object-fill mix-blend-multiply"
                />
            </div>

            <div className="container-responsive mx-auto max-w-[1400px] lg:max-w-[1600px] xl:max-w-[1800px] 2xl:max-w-[2200px]">
                {/* Header */}
                <div className="text-center mb-12 md:mb-16 lg:mb-18 xl:mb-20 2xl:mb-24 max-w-3xl lg:max-w-[52rem] xl:max-w-4xl 2xl:max-w-5xl mx-auto pt-8 md:pt-16 lg:pt-18 xl:pt-20 2xl:pt-24">
                    <div className="inline-block bg-[#0F1729] text-white text-xs lg:text-[13px] xl:text-sm 2xl:text-base font-bold px-4 lg:px-4.5 xl:px-5 2xl:px-6 py-1.5 lg:py-1.75 xl:py-2 2xl:py-2.5 rounded-full mb-6 lg:mb-6.5 xl:mb-7 2xl:mb-8">
                        Testimonial
                    </div>
                    <h2 className="text-3xl md:text-5xl lg:text-[54px] xl:text-6xl 2xl:text-7xl font-bold text-[#0F1729] leading-tight mb-4 lg:mb-4.5 xl:mb-5 2xl:mb-6">
                        Success Stories Powered by<br />
                        Panda's Smart ATS Scan
                    </h2>
                    <p className="text-[#64748B] text-base md:text-lg lg:text-[19px] xl:text-xl 2xl:text-2xl px-4">
                        Real users. Real improvements. Panda's ATS scan delivers clear insights that help resumes pass filters and catch recruiter attention
                    </p>
                </div>

                {/* Marquee Container wrapper for hover pause */}
                <div className="group overflow-hidden -mx-4 md:-mx-8 lg:-mx-10 xl:-mx-12 2xl:-mx-16 py-4 lg:py-5 xl:py-6 2xl:py-8 mb-8 md:mb-16 lg:mb-18 xl:mb-20 2xl:mb-24">
                    {/* Sliding Track */}
                    <div className="flex gap-4 md:gap-6 lg:gap-7 xl:gap-8 2xl:gap-10 w-max animate-scroll px-4 lg:px-5 xl:px-6 2xl:px-8">
                        {/* Duplicate list to create seamless loop */}
                        {[...testimonials, ...testimonials].map((item, idx) => (
                            <div key={idx} className="w-[280px] md:w-[360px] lg:w-[400px] xl:w-[440px] 2xl:w-[540px] flex-shrink-0 bg-white rounded-2xl lg:rounded-[20px] xl:rounded-3xl p-6 lg:p-6.5 xl:p-7 2xl:p-9 shadow-sm border border-gray-100 flex flex-col h-full hover:shadow-md transition-shadow">
                                {/* Stars */}
                                <div className="flex gap-1 lg:gap-1.25 xl:gap-1.5 2xl:gap-2 mb-4 lg:mb-4.5 xl:mb-5 2xl:mb-6">
                                    {[...Array(5)].map((_, i) => (
                                        <svg key={i} className="w-4 h-4 lg:w-4.5 lg:h-4.5 xl:w-5 xl:h-5 2xl:w-6 2xl:h-6 text-[#FBBF24] fill-current" viewBox="0 0 20 20">
                                            <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
                                        </svg>
                                    ))}
                                </div>

                                {/* Quote */}
                                <p className="text-[#334155] text-sm lg:text-[15px] xl:text-base 2xl:text-lg leading-relaxed mb-6 lg:mb-6.5 xl:mb-7 2xl:mb-8 flex-1">
                                    "{item.text}"
                                </p>

                                {/* Author */}
                                <div className="flex items-center gap-3 lg:gap-3.5 xl:gap-4 2xl:gap-5 mt-auto">
                                    <div className="w-10 h-10 lg:w-11 lg:h-11 xl:w-12 xl:h-12 2xl:w-14 2xl:h-14 rounded-full overflow-hidden bg-gray-100 flex-shrink-0">
                                        {typeof item.avatar === 'string' ? (
                                            <img src={item.avatar} alt={item.role} className="w-full h-full object-cover" />
                                        ) : (
                                            <div className="w-full h-full bg-gray-200"></div>
                                        )}
                                    </div>
                                    <div className="overflow-hidden">
                                        <h5 className="font-bold text-[#0F1729] text-sm lg:text-[15px] xl:text-base 2xl:text-lg truncate">{item.role}</h5>
                                        <p className="text-[#64748B] text-xs lg:text-[13px] xl:text-sm 2xl:text-base truncate">{item.company}</p>
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            </div>

            {/* Bottom Border Decoration (Bamboo) */}
            <div className="absolute bottom-0 left-0 right-0 w-full z-20 pointer-events-none">
                <img
                    src={bambostickright}
                    alt="Bamboo Bottom"
                    className="w-full h-auto min-h-[40px] md:min-h-[60px] lg:min-h-[70px] xl:min-h-[80px] 2xl:min-h-[100px] object-fill mix-blend-multiply rotate-180"
                />
            </div>
        </section>
    );
}
