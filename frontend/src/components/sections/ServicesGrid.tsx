
const ServicesGrid = () => {
    const services = [
        {
            title: "Job Listings",
            description: "Browse thousands of job listings",
            icon: (
                <svg className="w-6 h-6 text-blue-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 13.255A23.931 23.931 0 0112 15c-3.183 0-6.22-.62-9-1.745M16 6V4a2 2 0 00-2-2h-4a2 2 0 00-2 2v2m4 6h.01M5 20h14a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                </svg>
            ),
            iconBg: "bg-blue-50",
            tags: ["cap", "Non- cap", "startup", "Volunteer", "prime vendor"],
            action: "Explore →",
            color: "text-[#F97316]"
        },
        {
            title: "Cover Letter Generator",
            description: "Instantly generate personalized cover letters that highlight your specific fit for a role.",
            icon: (
                <svg className="w-6 h-6 text-pink-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 8h10M7 12h4m1 8l-4-4H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-3l-4 4z" />
                </svg>
            ),
            iconBg: "bg-pink-50",
            action: "Create →",
            color: "text-[#F97316]"
        },
        {
            title: "Hot Hiring",
            description: "Follow the panda trail to companies that are actively hiring and ready to meet their next great talent.",
            icon: (
                <svg className="w-6 h-6 text-orange-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
                </svg>
            ),
            iconBg: "bg-orange-50",
            action: "Explore →",
            color: "text-[#F97316]"
        },
        {
            title: "Visa Categories",
            description: "Navigate visa requirements easily",
            icon: (
                <svg className="w-6 h-6 text-green-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
            ),
            iconBg: "bg-green-50",
            tags: ["F1", "H1B", "opt", "day 1 cp", "stemopt"],
            action: "Explore →",
            color: "text-[#F97316]"
        },
        {
            title: "Attorney Consultation",
            description: "Get specialized legal career advice regarding contracts, non-competes, and labor rights.",
            icon: (
                <svg className="w-6 h-6 text-indigo-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 6l3 1m0 0l-3 9a5.002 5.002 0 006.001 0M6 7l3 9M6 7l6-2m6 2l3-1m-3 1l-3 9a5.002 5.002 0 006.001 0M18 7l3 9m-3-9l-6-2m0-2v2m0 16V5m0 16H9m3 0h3" />
                </svg>
            ),
            iconBg: "bg-indigo-50",
            action: "Book Slot →",
            color: "text-[#F97316]"
        },
        {
            title: "1-to-1 Professional consult",
            description: "Access personal coaching sessions to define your goals and overcome professional hurdles.",
            icon: (
                <svg className="w-6 h-6 text-cyan-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                </svg>
            ),
            iconBg: "bg-cyan-50",
            action: "Consult Now →",
            color: "text-[#F97316]"
        },
        {
            title: "Mock Interviews",
            description: "Practice your pitch and refine your answers with interactive AI-driven interview simulations.",
            icon: (
                <svg className="w-6 h-6 text-red-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" />
                </svg>
            ),
            iconBg: "bg-red-50",
            action: "Start →",
            color: "text-[#F97316]"
        },
        {
            title: "Salary Calculator",
            description: "Know your market value with up-to-date data on compensation trends in your field.",
            icon: (
                <svg className="w-6 h-6 text-emerald-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 7h6m0 10v-3m-3 3h.01M9 17h.01M9 14h.01M12 14h.01M15 11h.01M12 11h.01M9 11h.01M7 21h10a2 2 0 002-2V5a2 2 0 00-2-2H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
                </svg>
            ),
            iconBg: "bg-emerald-50",
            action: "Calculate →",
            color: "text-[#F97316]"
        },
        {
            title: "File Your Taxes",
            description: "Simplify your annual tax filing with tools designed for professionals and freelancers.",
            icon: (
                <svg className="w-6 h-6 text-purple-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 14l6-6m-5.5.5h.01m4.99 5h.01M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16l2.25-2.25 2.25 2.25 2.25-2.25 2.25 2.25 2.25-2.25 2.25 2.25z" />
                </svg>
            ),
            iconBg: "bg-purple-50",
            action: "Start →",
            color: "text-[#F97316]"
        }
    ];

    return (
        <section className="w-full bg-[#f8f7f2] py-12 md:py-16 lg:py-12 xl:py-14 2xl:py-20 [@media(min-width:2400px)]:py-24 [@media(min-width:2560px)]:py-28 px-4 md:px-8 lg:px-10 xl:px-12 2xl:px-24 [@media(min-width:2560px)]:px-32 relative overflow-hidden md:overflow-visible">
            <div className="container-responsive mx-auto max-w-[1200px] xl:max-w-[1280px] 2xl:max-w-[1800px] [@media(min-width:2400px)]:max-w-[2200px] [@media(min-width:2560px)]:max-w-[2400px]">
                <div className="flex flex-col lg:flex-row gap-12 lg:gap-10 xl:gap-12 2xl:gap-20 [@media(min-width:2400px)]:gap-28 [@media(min-width:2560px)]:gap-32">

                    {/* Left Column: Text Content */}
                    <div className="lg:w-[30%] xl:w-[28%] 2xl:w-[25%] flex flex-col items-center text-center lg:items-start lg:text-left pt-0 lg:pt-4 2xl:pt-8 [@media(min-width:2400px)]:pt-12 lg:sticky lg:top-24 h-fit">
                        {/* Badge */}
                        <div className="mb-4 lg:mb-4 xl:mb-5 2xl:mb-6 [@media(min-width:2400px)]:mb-8 inline-flex items-center gap-2 rounded-full bg-[#1e293b] px-3 lg:px-4 2xl:px-5 [@media(min-width:2400px)]:px-7 py-1.5 lg:py-2 2xl:py-2.5 [@media(min-width:2400px)]:py-3 text-xs 2xl:text-sm [@media(min-width:2400px)]:text-base font-semibold text-white shadow-lg">
                            <span>How panda Service..</span>
                            <div className="w-4 h-4 2xl:w-5 2xl:h-5 [@media(min-width:2400px)]:w-6 [@media(min-width:2400px)]:h-6 rounded-full border-2 border-white/30 flex items-center justify-center">
                                <svg className="w-2.5 h-2.5 2xl:w-3 2xl:h-3 [@media(min-width:2400px)]:w-4 [@media(min-width:2400px)]:h-4 text-white" fill="currentColor" viewBox="0 0 20 20">
                                    <path fillRule="evenodd" d="M11.3 1.046A1 1 0 0112 2v5h4a1 1 0 01.82 1.573l-7 10A1 1 0 018 18v-5H4a1 1 0 01-.82-1.573l7-10a1 1 0 011.12-.38z" clipRule="evenodd" />
                                </svg>
                            </div>
                        </div>

                        {/* Heading */}
                        <h2 className="text-3xl md:text-4xl lg:text-[28px] xl:text-[32px] 2xl:text-[44px] [@media(min-width:2400px)]:text-[56px] [@media(min-width:2560px)]:text-[64px] font-bold text-[#0F1729] leading-[1.1] mb-3 lg:mb-3 xl:mb-4 2xl:mb-5 [@media(min-width:2400px)]:mb-6 tracking-tight">
                            Explore Our Key<br />Services Offered
                        </h2>

                        {/* Description */}
                        <p className="text-[#64748B] text-base lg:text-sm xl:text-base 2xl:text-lg [@media(min-width:2400px)]:text-xl [@media(min-width:2560px)]:text-2xl font-medium leading-relaxed mb-6 lg:mb-6 xl:mb-8 2xl:mb-10 [@media(min-width:2400px)]:mb-12 max-w-[350px] lg:max-w-[280px] xl:max-w-[320px] 2xl:max-w-[400px] [@media(min-width:2400px)]:max-w-[500px]">
                            Check out how our tailored services can help you succeed in your career.
                        </p>

                        {/* Desktop Button */}
                        <button className="hidden lg:inline-flex h-[42px] xl:h-[46px] 2xl:h-[56px] [@media(min-width:2400px)]:h-[68px] [@media(min-width:2560px)]:h-[76px] px-6 xl:px-8 2xl:px-10 [@media(min-width:2400px)]:px-14 items-center justify-center gap-2 bg-[#0F1729] text-white rounded-lg [@media(min-width:2400px)]:rounded-xl text-sm xl:text-base 2xl:text-lg [@media(min-width:2400px)]:text-xl [@media(min-width:2560px)]:text-2xl font-bold shadow-md hover:bg-gray-800 hover:shadow-lg transition-all transform hover:-translate-y-0.5">
                            View all services
                        </button>
                    </div>

                    {/* Right Column: Grid */}
                    <div className="lg:w-[70%] xl:w-[72%] 2xl:w-[75%] relative flex flex-col gap-6 lg:gap-4 2xl:gap-6 [@media(min-width:2400px)]:gap-8">
                        {/* Panda Graphic (Desktop Only) */}
                        <img
                            src="https://res.cloudinary.com/dinjlr7se/image/upload/v1770095517/hipanda_iavxvm.png"
                            alt="Hi Panda"
                            className="hidden lg:block absolute -top-[60px] xl:-top-[70px] 2xl:-top-[100px] [@media(min-width:2400px)]:-top-[130px] [@media(min-width:2560px)]:-top-[150px] -right-2 w-[100px] xl:w-[120px] 2xl:w-[180px] [@media(min-width:2400px)]:w-[220px] [@media(min-width:2560px)]:w-[260px] z-10 pointer-events-none"
                        />

                        {/* Grid Update: 2 cols mobile/tablet (6 items), 3 cols desktop (all items) */}
                        <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 md:gap-4 lg:gap-3 xl:gap-4 2xl:gap-6 [@media(min-width:2400px)]:gap-8 [@media(min-width:2560px)]:gap-10">
                            {services.map((service, index) => (
                                <div
                                    key={index}
                                    className={`
                                        group
                                        bg-white rounded-lg md:rounded-[12px] lg:rounded-[10px] xl:rounded-[12px] 2xl:rounded-[16px] [@media(min-width:2400px)]:rounded-[20px] [@media(min-width:2560px)]:rounded-[24px]
                                        w-full
                                        h-[200px] md:h-[235px] lg:h-[180px] xl:h-[200px] 2xl:h-[280px] [@media(min-width:2400px)]:h-[360px] [@media(min-width:2560px)]:h-[400px]
                                        p-3.5 md:p-5 lg:p-3 xl:p-4 2xl:p-6 [@media(min-width:2400px)]:p-8 [@media(min-width:2560px)]:p-10
                                        border border-[#E1E7EF]
                                        shadow-[0px_2px_4px_-2px_#0F17290D,0px_4px_6px_-1px_#0F17290D]
                                        flex flex-col items-start justify-between
                                        ${index >= 6 ? 'hidden lg:flex' : 'flex'} 
                                        relative overflow-hidden
                                        transition-all duration-300 ease-in-out hover:shadow-lg
                                    `}
                                >

                                    {/* Icon Container */}
                                    <div className={`w-8 h-8 md:w-[48px] md:h-[48px] lg:w-[36px] lg:h-[36px] xl:w-[40px] xl:h-[40px] 2xl:w-[56px] 2xl:h-[56px] [@media(min-width:2400px)]:w-[72px] [@media(min-width:2400px)]:h-[72px] [@media(min-width:2560px)]:w-[84px] [@media(min-width:2560px)]:h-[84px] rounded-lg md:rounded-xl lg:rounded-lg xl:rounded-xl 2xl:rounded-2xl [@media(min-width:2400px)]:rounded-3xl ${service.iconBg} flex items-center justify-center mb-2 md:mb-3 lg:mb-2 xl:mb-2.5 2xl:mb-4 [@media(min-width:2400px)]:mb-5 shrink-0`}>
                                        <div className="w-4 h-4 md:w-6 md:h-6 lg:w-5 lg:h-5 xl:w-5 xl:h-5 2xl:w-7 2xl:h-7 [@media(min-width:2400px)]:w-9 [@media(min-width:2400px)]:h-9 [@media(min-width:2560px)]:w-11 [@media(min-width:2560px)]:h-11 flex items-center justify-center [&>svg]:w-full [&>svg]:h-full">
                                            {service.icon}
                                        </div>
                                    </div>

                                    {/* Content Wrapper */}
                                    <div className="flex-1 flex flex-col justify-start w-full overflow-hidden">
                                        {/* Title */}
                                        <h3 className="text-xs md:text-[16px] lg:text-[13px] xl:text-[14px] 2xl:text-[18px] [@media(min-width:2400px)]:text-[22px] [@media(min-width:2560px)]:text-[26px] font-bold text-[#0F1729] mb-1 lg:mb-1 xl:mb-1.5 2xl:mb-2 [@media(min-width:2400px)]:mb-3 leading-tight line-clamp-2">
                                            {service.title}
                                        </h3>

                                        {/* Description */}
                                        <p className="text-[#64748B] text-[9px] md:text-[12px] lg:text-[11px] xl:text-[12px] 2xl:text-[15px] [@media(min-width:2400px)]:text-[18px] [@media(min-width:2560px)]:text-[20px] leading-relaxed line-clamp-2 mb-2 md:mb-2.5 lg:mb-1.5 xl:mb-2 2xl:mb-3 [@media(min-width:2400px)]:mb-4">
                                            {service.description}
                                        </p>

                                        {/* Tags Rendering */}
                                        {service.tags && (
                                            <div className="flex flex-wrap gap-1 md:gap-1.5 lg:gap-1 xl:gap-1.5 2xl:gap-2 [@media(min-width:2400px)]:gap-3 mb-0 transition-all duration-300">
                                                {service.tags.map((tag, i) => (
                                                    <span key={i} className={`px-1.5 py-0.5 md:px-2 md:py-0.5 lg:px-1.5 lg:py-0.5 xl:px-2 xl:py-0.5 2xl:px-2.5 2xl:py-1 [@media(min-width:2400px)]:px-3 [@media(min-width:2400px)]:py-1.5 [@media(min-width:2560px)]:px-4 [@media(min-width:2560px)]:py-2 rounded-full text-[7px] md:text-[9px] lg:text-[8px] xl:text-[9px] 2xl:text-[11px] [@media(min-width:2400px)]:text-[14px] [@media(min-width:2560px)]:text-[16px] font-semibold text-black
                                                        ${index === 0 ? 'bg-blue-100' : ''}
                                                        ${index === 3 ? 'bg-green-100' : ''}
                                                        ${index !== 0 && index !== 3 ? 'bg-gray-100' : ''}
                                                    `}>
                                                        {tag}
                                                    </span>
                                                ))}
                                            </div>
                                        )}
                                    </div>

                                    {/* Action Link */}
                                    <button className={`${service.color} font-bold text-[9px] md:text-[10px] lg:text-[10px] xl:text-[11px] 2xl:text-[14px] [@media(min-width:2400px)]:text-[18px] [@media(min-width:2560px)]:text-[20px] flex items-center hover:opacity-80 gap-1 transition-all group-hover:gap-2 mt-2 md:mt-3 lg:mt-2 xl:mt-2.5 2xl:mt-3 [@media(min-width:2400px)]:mt-4 shrink-0`}>
                                        {service.action}
                                    </button>
                                </div>
                            ))}
                        </div>

                        {/* Mobile Button (Centered Bottom) */}
                        <div className="flex lg:hidden justify-center w-full mt-4">
                            <button className="h-[45px] w-full max-w-xs px-8 items-center justify-center gap-2 bg-[#0F1729] text-white rounded-lg font-bold shadow-md hover:bg-gray-800 transition-all">
                                View All Service
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        </section>
    );
};

export default ServicesGrid;