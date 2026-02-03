const leftFallingPanda = "https://res.cloudinary.com/dinjlr7se/image/upload/v1770110178/leftfallingpanda_gpnh1d.png";
const meetingsPanda = "https://res.cloudinary.com/dinjlr7se/image/upload/v1770110179/meetings_panda_h4ja3m.png";

export default function CommunityHub() {
    return (
        <section className="w-full bg-[#f8f7f2] py-10 md:py-12 lg:py-16 xl:py-20 2xl:py-36 px-4 md:px-6 lg:px-8 xl:px-10 2xl:px-16 relative overflow-hidden">

            {/* Top Right Decoration - Left Falling Panda (Hanging) */}
            <div className="absolute top-0 right-0 w-[80px] md:w-[140px] lg:w-[200px] xl:w-[260px] 2xl:w-[550px] z-10 pointer-events-none animate-swing origin-top-right">
                <img src={leftFallingPanda} alt="Panda hanging" className="w-full h-auto" />
            </div>

            <div className="container-responsive mx-auto max-w-[1000px] lg:max-w-[1100px] xl:max-w-[1200px] 2xl:max-w-[2000px] relative z-20">
                {/* Header Section */}
                <div className="flex flex-col lg:flex-row justify-between items-start lg:items-end mb-6 md:mb-8 lg:mb-10 xl:mb-12 2xl:mb-20 gap-5 lg:gap-6 xl:gap-8 2xl:gap-16">
                    <div className="lg:max-w-md lg:max-w-lg xl:max-w-xl 2xl:max-w-3xl">
                        <div className="mb-2.5 md:mb-3 lg:mb-3.5 xl:mb-4 2xl:mb-8 inline-flex items-center gap-1.5 lg:gap-1.5 xl:gap-2 rounded-full bg-[#0F1729] px-3.5 lg:px-4 xl:px-4.5 2xl:px-8 py-1.5 lg:py-2 xl:py-2 2xl:py-3.5 text-[9px] lg:text-[10px] xl:text-xs 2xl:text-base font-bold text-white shadow-lg">
                            <span>How we support ?</span>
                        </div>
                        <h2 className="font-semibold tracking-[-0.01em] text-[#0F1729] text-[clamp(1.15rem,3vw,3.2rem)] 2xl:text-[clamp(3.5rem,4vw,6rem)] leading-[1.125]">
                            A Personalized AI Career<br />
                            Hub for Skill <span className="text-[#10B981]">Community</span>,
                        </h2>
                    </div>
                    <div className="lg:max-w-xs lg:max-w-md xl:max-w-lg 2xl:max-w-xl pb-1.5 lg:pb-2 xl:pb-2 2xl:pb-4">
                        <p className="text-[#0F1729] text-[9px] md:text-[10px] lg:text-[10px] xl:text-xs 2xl:text-2xl font-medium leading-relaxed">
                            A smart skill community where AI helps you learn, collaborate, and progress faster. Connect, upskill, and move closer to the career you want together.
                        </p>
                    </div>
                </div>

                {/* Main Blue Card */}
                <div className="rounded-[20px] md:rounded-[24px] lg:rounded-[28px] xl:rounded-[32px] 2xl:rounded-[56px] p-4 md:p-6 lg:p-7 xl:p-8 2xl:p-20 flex flex-col lg:flex-row items-center gap-6 lg:gap-8 xl:gap-10 2xl:gap-20 relative overflow-hidden" style={{ background: 'linear-gradient(90deg, #FFFFFF 0%, #B0EAFA 100%)' }}>

                    {/* Left Content */}
                    <div className="w-full lg:w-1/2 relative z-10">
                        <h3 className="text-base md:text-lg lg:text-xl xl:text-2xl 2xl:text-6xl font-bold text-[#0F1729] mb-1.5 lg:mb-2 xl:mb-2.5 2xl:mb-5">
                            Career Panda <span className="text-[#10B981]">"Our Communities"</span>
                        </h3>
                        <p className="text-[#94A3B8] text-[7px] md:text-[8px] lg:text-[9px] xl:text-[10px] 2xl:text-base font-bold tracking-widest uppercase mb-2.5 md:mb-3 lg:mb-4 xl:mb-4 2xl:mb-8">
                            ALWAYS WITH YOU CAREER SUPPORT
                        </p>
                        <p className="text-[#64748B] text-[9px] md:text-[10px] lg:text-xs xl:text-xs 2xl:text-xl leading-relaxed mb-5 md:mb-6 lg:mb-7 xl:mb-8 2xl:mb-14 max-w-xs lg:max-w-md xl:max-w-md 2xl:max-w-2xl">
                            Don't get lost in the noise. Whether it's your first internship or your O-1 visa, our bite-sized guides cover every milestone of the AI career journey. Move faster, avoid mistakes.
                        </p>

                        <h4 className="text-[#2563EB] font-bold mb-2.5 lg:mb-3 xl:mb-3.5 2xl:mb-6 text-[10px] lg:text-xs xl:text-xs 2xl:text-xl">Pricing</h4>

                        {/* Pricing Grid */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 md:gap-2.5 lg:gap-3 xl:gap-3.5 2xl:gap-6 max-w-xs lg:max-w-md xl:max-w-md 2xl:max-w-xl mb-5 lg:mb-6 xl:mb-7 2xl:mb-12">
                            {/* Card 1 */}
                            <div className="bg-white rounded-lg lg:rounded-xl xl:rounded-2xl p-2.5 lg:p-3 xl:p-3.5 2xl:p-6 shadow-sm border border-transparent hover:border-blue-200 transition-colors flex justify-between items-center sm:block">
                                <div className="text-sm md:text-base lg:text-lg xl:text-lg 2xl:text-4xl font-bold text-[#0F1729]">$8.99</div>
                                <div className="text-[8px] lg:text-[9px] xl:text-[10px] 2xl:text-base font-bold text-[#10B981]">/ month</div>
                            </div>
                            {/* Card 2 */}
                            <div className="bg-white rounded-lg lg:rounded-xl xl:rounded-2xl p-2.5 lg:p-3 xl:p-3.5 2xl:p-6 shadow-sm border border-transparent hover:border-blue-200 transition-colors flex justify-between items-center sm:block">
                                <div className="text-sm md:text-base lg:text-lg xl:text-lg 2xl:text-4xl font-bold text-[#0F1729]">$2.99</div>
                                <div className="text-[8px] lg:text-[9px] xl:text-[10px] 2xl:text-base font-bold text-[#10B981]">/ 3 month</div>
                            </div>
                            {/* Card 3 */}
                            <div className="bg-white rounded-lg lg:rounded-xl xl:rounded-2xl p-2.5 lg:p-3 xl:p-3.5 2xl:p-6 shadow-sm border border-transparent hover:border-blue-200 transition-colors flex justify-between items-center sm:block">
                                <div className="text-sm md:text-base lg:text-lg xl:text-lg 2xl:text-4xl font-bold text-[#0F1729]">$16.99</div>
                                <div className="text-[8px] lg:text-[9px] xl:text-[10px] 2xl:text-base font-bold text-[#10B981]">/ 8 months</div>
                            </div>
                            {/* Card 4 */}
                            <div className="bg-white rounded-lg lg:rounded-xl xl:rounded-2xl p-2.5 lg:p-3 xl:p-3.5 2xl:p-6 shadow-sm border border-transparent hover:border-blue-200 transition-colors flex justify-between items-center sm:block">
                                <div className="text-sm md:text-base lg:text-lg xl:text-lg 2xl:text-4xl font-bold text-[#0F1729]">$8.99</div>
                                <div className="text-[8px] lg:text-[9px] xl:text-[10px] 2xl:text-base font-bold text-[#10B981]">/ 12 months</div>
                            </div>
                        </div>

                        {/* Buttons */}
                        <div className="flex flex-col sm:flex-row flex-wrap gap-2 md:gap-2.5 lg:gap-3 xl:gap-3.5 2xl:gap-6">
                            <button className="w-full sm:w-auto bg-[#0F1729] text-white px-5 lg:px-6 xl:px-7 2xl:px-12 py-2.5 md:py-3 lg:py-3 xl:py-3.5 2xl:py-6 rounded-lg lg:rounded-lg xl:rounded-xl font-bold shadow-lg hover:shadow-xl hover:bg-black transition-all text-[10px] md:text-xs lg:text-xs xl:text-sm 2xl:text-xl">
                                Join MVP!
                            </button>
                            <div className="flex gap-2 md:gap-2.5 lg:gap-3 xl:gap-3.5 2xl:gap-6 w-full sm:w-auto flex-1">
                                <button className="flex-1 bg-white text-[#0F1729] px-2.5 lg:px-3 xl:px-3.5 2xl:px-6 py-2.5 lg:py-3 xl:py-3 2xl:py-5 rounded-lg lg:rounded-lg xl:rounded-xl font-bold shadow-sm hover:shadow-md border border-transparent hover:border-gray-200 transition-all text-[9px] md:text-[10px] lg:text-[10px] xl:text-xs 2xl:text-lg whitespace-nowrap">
                                    Community demo
                                </button>
                                <button className="flex-1 bg-white text-[#0F1729] px-2.5 lg:px-3 xl:px-3.5 2xl:px-6 py-2.5 lg:py-3 xl:py-3 2xl:py-5 rounded-lg lg:rounded-lg xl:rounded-xl font-bold shadow-sm hover:shadow-md border border-transparent hover:border-gray-200 transition-all text-[9px] md:text-[10px] lg:text-[10px] xl:text-xs 2xl:text-lg whitespace-nowrap">
                                    Read FAQ’s
                                </button>
                            </div>
                        </div>
                    </div>

                    {/* Right Content - Illustration */}
                    <div className="w-full lg:w-1/2 flex justify-center lg:justify-end relative z-10 mt-5 lg:mt-0">
                        <div className="relative w-full max-w-[280px] lg:max-w-[360px] xl:max-w-[420px] 2xl:max-w-[760px]">
                            <img src={meetingsPanda} alt="Community Meeting" className="w-full h-auto drop-shadow-sm" />
                        </div>
                    </div>
                </div>
            </div>
        </section>
    );
}
