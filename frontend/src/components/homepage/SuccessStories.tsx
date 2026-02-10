const bambostickright = "https://res.cloudinary.com/dinjlr7se/image/upload/v1770110811/bambostickright_oflqgu.png";
const bambostickleft = "https://res.cloudinary.com/dinjlr7se/image/upload/v1770110809/bambostickleft_cmrjao.png";

export default function SuccessStories() {
    const testimonials = [
        {
            text: "Panda's ATS scan showed me exactly what recruiters were missing. I updated my resume in one day and started getting interview calls",
            role: "Operating Manager",
            company: "BuildTech Solution",
            avatar: "https://res.cloudinary.com/dinjlr7se/image/upload/v1770114378/85_bpvjjq.jpg",
        },
        {
            text: "The keyword suggestions were spot on. This tool feels like a career coach and resume expert combined",
            role: "Project Lead",
            company: "Alpha Engineering",
            avatar: "https://res.cloudinary.com/dinjlr7se/image/upload/v1770027345/100_1_k6l9gy.jpg",
            logo: "https://upload.wikimedia.org/wikipedia/commons/thumb/6/6b/Dole_Food_Company_logo.svg/1200px-Dole_Food_Company_logo.svg.png"
        },
        {
            text: "Work directly with an expert to clarify your path, strengthen your profile, and move forward with confidence.",
            role: "HR Manager",
            company: "Wynor Solution",
            avatar: "https://res.cloudinary.com/dinjlr7se/image/upload/v1770027344/100_ustzr3.jpg"
        },
        {
            text: "From formatting to verb strength, Panda covered everything. It gave me confidence before applying to top companies.",
            role: "Operating Manager",
            company: "BuildTech Solution",
            avatar: "https://res.cloudinary.com/dinjlr7se/image/upload/v1770027344/man_pvrvbi.jpg"
        },
        
    ];

    return (
        <section className="w-full bg-[#FAF9F5] py-8 md:py-10 lg:py-12 xl:py-16 2xl:py-20 min-[2100px]:py-56 px-4 lg:px-5 xl:px-6 2xl:px-8 relative overflow-hidden">
            {/* Custom Animation Styles */}
            <style>{`
                @keyframes scroll {
                    0% { transform: translateX(0); }
                    100% { transform: translateX(-50%); }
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
                    className="w-full h-auto min-h-[15px] md:min-h-[20px] lg:min-h-[25px] xl:min-h-[30px] 2xl:min-h-[40px] min-[2100px]:min-h-[160px] object-fill mix-blend-multiply"
                />
            </div>

            <div className="container-responsive mx-auto max-w-[900px] lg:max-w-[1000px] xl:max-w-[1100px] 2xl:max-w-[1300px] min-[2100px]:max-w-[3200px]">
                {/* Header */}
                <div className="text-center mb-6 md:mb-8 lg:mb-10 xl:mb-12 2xl:mb-16 min-[2100px]:mb-48 max-w-lg lg:max-w-xl xl:max-w-2xl 2xl:max-w-3xl min-[2100px]:max-w-[100rem] mx-auto pt-4 md:pt-6 lg:pt-8 xl:pt-10 2xl:pt-12 min-[2100px]:pt-48">
                    <div className="inline-block bg-[#0F1729] text-white text-[9px] lg:text-[10px] xl:text-xs 2xl:text-sm min-[2100px]:text-3xl font-bold px-3 lg:px-3.5 xl:px-4 2xl:px-5 min-[2100px]:px-12 py-1 lg:py-1.25 xl:py-1.5 2xl:py-2 min-[2100px]:py-5 rounded-full mb-3 lg:mb-3.5 xl:mb-4 2xl:mb-5 min-[2100px]:mb-12">
                        Testimonial
                    </div>
                    <h2 className="font-bold tracking-[-0.01em] text-[#0F1729] text-xl md:text-2xl lg:text-3xl xl:text-4xl 2xl:text-5xl min-[2100px]:text-[clamp(5rem,6vw,9rem)] leading-tight mb-2 lg:mb-3 xl:mb-4 2xl:mb-5 min-[2100px]:mb-12">
                        Success Stories Powered by<br />
                        Panda's Smart ATS Scan
                    </h2>
                    <p className="text-[#64748B] text-[10px] md:text-xs lg:text-sm xl:text-base 2xl:text-lg min-[2100px]:text-4xl px-4 max-w-md lg:max-w-lg xl:max-w-xl 2xl:max-w-2xl min-[2100px]:max-w-6xl mx-auto">
                        Real users. Real improvements. Panda's ATS scan delivers clear insights that help resumes pass filters and catch recruiter attention
                    </p>
                </div>

                {/* Marquee Container wrapper for hover pause */}
                <div className="group overflow-hidden -mx-4 md:-mx-8 lg:-mx-10 xl:-mx-12 2xl:-mx-16 py-2 lg:py-3 xl:py-4 2xl:py-6 min-[2100px]:py-16 mb-6 md:mb-8 lg:mb-10 xl:mb-12 2xl:mb-16 min-[2100px]:mb-48">
                    {/* Sliding Track */}
                    <div className="flex gap-3 md:gap-3.5 lg:gap-4 xl:gap-5 2xl:gap-8 min-[2100px]:gap-24 w-max animate-scroll px-4 lg:px-5 xl:px-6 2xl:px-8">
                        {/* Duplicate list to create seamless loop */}
                        {[...testimonials, ...testimonials].map((item, idx) => (
                            <div key={idx} className="w-[200px] md:w-[240px] lg:w-[280px] xl:w-[320px] 2xl:w-[380px] min-[2100px]:w-[800px] flex-shrink-0 bg-white rounded-lg lg:rounded-xl xl:rounded-xl 2xl:rounded-2xl min-[2100px]:rounded-[48px] p-3 md:p-4 lg:p-4.5 xl:p-5 2xl:p-6 min-[2100px]:p-20 shadow-sm border border-gray-100 flex flex-col h-full hover:shadow-md transition-shadow">
                                {/* Stars */}
                                <div className="flex gap-0.5 lg:gap-0.5 xl:gap-1 2xl:gap-1.5 min-[2100px]:gap-3 mb-2 lg:mb-2.5 xl:mb-3 2xl:mb-4 min-[2100px]:mb-12">
                                    {[...Array(5)].map((_, i) => (
                                        <svg key={i} className="w-3 h-3 lg:w-3.5 lg:h-3.5 xl:w-4 xl:h-4 2xl:w-5 min-[2100px]:w-10 2xl:h-5 min-[2100px]:h-10 text-[#FBBF24] fill-current" viewBox="0 0 20 20">
                                            <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
                                        </svg>
                                    ))}
                                </div>

                                {/* Quote */}
                                <p className="text-[#334155] text-[10px] md:text-xs lg:text-sm xl:text-base 2xl:text-lg min-[2100px]:text-4xl leading-relaxed mb-3 lg:mb-3.5 xl:mb-4 2xl:mb-5 min-[2100px]:mb-16 flex-1">
                                    "{item.text}"
                                </p>

                                {/* Author */}
                                <div className="flex items-center gap-2 lg:gap-2.5 xl:gap-3 2xl:gap-4 min-[2100px]:gap-8 mt-auto">
                                    <div className="w-7 h-7 md:w-8 md:h-8 lg:w-9 lg:h-9 xl:w-10 xl:h-10 2xl:w-12 2xl:h-12 min-[2100px]:w-28 min-[2100px]:h-28 rounded-full overflow-hidden bg-gray-100 flex-shrink-0">
                                        {typeof item.avatar === 'string' ? (
                                            <img src={item.avatar} alt={item.role} className="w-full h-full object-cover" />
                                        ) : (
                                            <div className="w-full h-full bg-gray-200"></div>
                                        )}
                                    </div>
                                    <div className="overflow-hidden">
                                        <h5 className="font-bold text-[#0F1729] text-[10px] lg:text-[11px] xl:text-xs 2xl:text-sm min-[2100px]:text-3xl truncate">{item.role}</h5>
                                        <p className="text-[#64748B] text-[8px] lg:text-[9px] xl:text-[10px] 2xl:text-xs min-[2100px]:text-2xl truncate">{item.company}</p>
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
                    src={bambostickleft}
                    alt="Bamboo Bottom"
                    className="w-full h-auto min-h-[15px] md:min-h-[20px] lg:min-h-[25px] xl:min-h-[30px] 2xl:min-h-[40px] min-[2100px]:min-h-[160px] object-fill mix-blend-multiply"
                />
            </div>
        </section>
    );
}
