import leftFallingPanda from '../../assets/homepage/leftfallingpanda.png';
import meetingsPanda from '../../assets/homepage/meetings_panda.png';

export default function CommunityHub() {
    return (
        <section className="w-full bg-[#fcfbf7] py-16 md:py-24 px-4 md:px-8 relative overflow-hidden">

            {/* Top Right Decoration - Left Falling Panda (Hanging) */}
            <div className="absolute top-0 right-0 w-[140px] md:w-[280px] lg:w-[350px] z-10 pointer-events-none">
                <img src={leftFallingPanda} alt="Panda hanging" className="w-full h-auto" />
            </div>

            <div className="container-responsive mx-auto max-w-[1240px] relative z-20">
                {/* Header Section */}
                <div className="flex flex-col lg:flex-row justify-between items-start lg:items-end mb-10 md:mb-12 gap-6 lg:gap-8">
                    <div className="lg:max-w-xl">
                        <div className="mb-4 md:mb-6 inline-flex items-center gap-2 rounded-full bg-[#0F1729] px-6 py-2.5 text-xs font-bold text-white shadow-lg">
                            <span>How we support ?</span>
                        </div>
                        <h2 className="text-3xl md:text-5xl lg:text-[56px] font-bold text-[#0F1729] leading-[1.1] tracking-tight">
                            A Personalized AI Career<br />
                            Hub for Skill <span className="text-[#10B981]">Community</span>,
                        </h2>
                    </div>
                    <div className="lg:max-w-md pb-2">
                        <p className="text-[#0F1729] text-base md:text-lg font-medium leading-relaxed">
                            A smart skill community where AI helps you learn, collaborate, and progress faster. Connect, upskill, and move closer to the career you want together.
                        </p>
                    </div>
                </div>

                {/* Main Blue Card */}
                <div className="rounded-[32px] md:rounded-[40px] p-6 md:p-10 lg:p-12 flex flex-col lg:flex-row items-center gap-10 lg:gap-12 relative overflow-hidden" style={{ background: 'linear-gradient(90deg, #FFFFFF 0%, #B0EAFA 100%)' }}>

                    {/* Left Content */}
                    <div className="w-full lg:w-1/2 relative z-10">
                        <h3 className="text-2xl md:text-4xl font-bold text-[#0F1729] mb-3">
                            Career Panda <span className="text-[#10B981]">“Our Communities”</span>
                        </h3>
                        <p className="text-[#94A3B8] text-[10px] md:text-xs font-bold tracking-widest uppercase mb-4 md:mb-6">
                            ALWAYS WITH YOU CAREER SUPPORT
                        </p>
                        <p className="text-[#64748B] text-sm md:text-base leading-relaxed mb-8 md:mb-10 max-w-lg">
                            Don't get lost in the noise. Whether it's your first internship or your O-1 visa, our bite-sized guides cover every milestone of the AI career journey. Move faster, avoid mistakes.
                        </p>

                        <h4 className="text-[#2563EB] font-bold mb-4 text-base">Pricing</h4>

                        {/* Pricing Grid */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 md:gap-4 max-w-md mb-8">
                            {/* Card 1 */}
                            <div className="bg-white rounded-2xl p-4 shadow-sm border border-transparent hover:border-blue-200 transition-colors flex justify-between items-center sm:block">
                                <div className="text-xl md:text-2xl font-bold text-[#0F1729]">$8.99</div>
                                <div className="text-xs font-bold text-[#10B981]">/ month</div>
                            </div>
                            {/* Card 2 */}
                            <div className="bg-white rounded-2xl p-4 shadow-sm border border-transparent hover:border-blue-200 transition-colors flex justify-between items-center sm:block">
                                <div className="text-xl md:text-2xl font-bold text-[#0F1729]">$2.99</div>
                                <div className="text-xs font-bold text-[#10B981]">/ 3 month</div>
                            </div>
                            {/* Card 3 */}
                            <div className="bg-white rounded-2xl p-4 shadow-sm border border-transparent hover:border-blue-200 transition-colors flex justify-between items-center sm:block">
                                <div className="text-xl md:text-2xl font-bold text-[#0F1729]">$16.99</div>
                                <div className="text-xs font-bold text-[#10B981]">/ 8 months</div>
                            </div>
                            {/* Card 4 */}
                            <div className="bg-white rounded-2xl p-4 shadow-sm border border-transparent hover:border-blue-200 transition-colors flex justify-between items-center sm:block">
                                <div className="text-xl md:text-2xl font-bold text-[#0F1729]">$8.99</div>
                                <div className="text-xs font-bold text-[#10B981]">/ 12 months</div>
                            </div>
                        </div>

                        {/* Buttons */}
                        <div className="flex flex-col sm:flex-row flex-wrap gap-3 md:gap-4">
                            <button className="w-full sm:w-auto bg-[#0F1729] text-white px-8 py-3.5 md:py-4 rounded-xl font-bold shadow-lg hover:shadow-xl hover:bg-black transition-all text-sm md:text-base">
                                Join MVP!
                            </button>
                            <div className="flex gap-3 md:gap-4 w-full sm:w-auto flex-1">
                                <button className="flex-1 bg-white text-[#0F1729] px-4 py-3.5 rounded-xl font-bold shadow-sm hover:shadow-md border border-transparent hover:border-gray-200 transition-all text-xs md:text-sm whitespace-nowrap">
                                    Community demo
                                </button>
                                <button className="flex-1 bg-white text-[#0F1729] px-4 py-3.5 rounded-xl font-bold shadow-sm hover:shadow-md border border-transparent hover:border-gray-200 transition-all text-xs md:text-sm whitespace-nowrap">
                                    Read FAQ’s
                                </button>
                            </div>
                        </div>
                    </div>

                    {/* Right Content - Illustration */}
                    <div className="w-full lg:w-1/2 flex justify-center lg:justify-end relative z-10 mt-8 lg:mt-0">
                        <div className="relative w-full max-w-[400px] lg:max-w-[500px]">
                            <img src={meetingsPanda} alt="Community Meeting" className="w-full h-auto drop-shadow-sm" />
                        </div>
                    </div>
                </div>
            </div>
        </section>
    );
}
