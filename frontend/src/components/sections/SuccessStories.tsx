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
        <section className="w-full bg-[#FAF9F5] py-24 px-4 relative overflow-hidden">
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

            {/* Top Border Decoration (Bamboo) - Bigger & Cover */}
            <div className="absolute top-[-25px] md:top-[-40px] left-0 right-0 h-[60px] md:h-[100px] z-20 overflow-hidden pointer-events-none">
                <img
                    src={bambostickright}
                    alt="Bamboo Top"
                    className="w-full h-full object-cover object-bottom opacity-100 shadow-xl filter drop-shadow-md"
                />
            </div>

            <div className="mx-auto max-w-[1400px]">
                {/* Header */}
                <div className="text-center mb-16 max-w-3xl mx-auto pt-8">
                    <div className="inline-block bg-[#0F1729] text-white text-xs font-bold px-4 py-1.5 rounded-full mb-6">
                        Testimonial
                    </div>
                    <h2 className="text-4xl md:text-5xl font-bold text-[#0F1729] leading-tight mb-4">
                        Success Stories Powered by<br />
                        Panda's Smart ATS Scan
                    </h2>
                    <p className="text-[#64748B] text-base md:text-lg">
                        Real users. Real improvements. Panda's ATS scan delivers clear insights that help resumes pass filters and catch recruiter attention
                    </p>
                </div>

                {/* Marquee Container wrapper for hover pause */}
                <div className="group overflow-hidden -mx-4 md:-mx-8 py-4">
                    {/* Sliding Track */}
                    <div className="flex gap-6 w-max animate-scroll px-4">
                        {/* Duplicate list to create seamless loop */}
                        {[...testimonials, ...testimonials].map((item, idx) => (
                            <div key={idx} className="w-[320px] md:w-[360px] flex-shrink-0 bg-white rounded-2xl p-6 shadow-sm border border-gray-100 flex flex-col h-full hover:shadow-md transition-shadow">
                                {/* Stars */}
                                <div className="flex gap-1 mb-4">
                                    {[...Array(5)].map((_, i) => (
                                        <svg key={i} className="w-4 h-4 text-[#FBBF24] fill-current" viewBox="0 0 20 20">
                                            <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
                                        </svg>
                                    ))}
                                </div>

                                {/* Quote */}
                                <p className="text-[#334155] text-sm leading-relaxed mb-6 flex-1">
                                    "{item.text}"
                                </p>

                                {/* Author */}
                                <div className="flex items-center gap-3 mt-auto">
                                    <div className="w-10 h-10 rounded-full overflow-hidden bg-gray-100 flex-shrink-0">
                                        {typeof item.avatar === 'string' ? (
                                            <img src={item.avatar} alt={item.role} className="w-full h-full object-cover" />
                                        ) : (
                                            <div className="w-full h-full bg-gray-200"></div>
                                        )}
                                    </div>
                                    <div className="overflow-hidden">
                                        <h5 className="font-bold text-[#0F1729] text-sm truncate">{item.role}</h5>
                                        <p className="text-[#64748B] text-xs truncate">{item.company}</p>
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            </div>

            {/* Bottom Border Decoration (Bamboo) - Bigger & Cover */}
            <div className="absolute bottom-[-25px] md:bottom-[-40px] left-0 right-0 h-[60px] md:h-[100px] z-20 overflow-hidden pointer-events-none">
                <img
                    src={bambostickright}
                    alt="Bamboo Bottom"
                    className="w-full h-full object-cover object-top opacity-100 shadow-xl rotate-180 filter drop-shadow-md"
                />
            </div>
        </section>
    );
}
