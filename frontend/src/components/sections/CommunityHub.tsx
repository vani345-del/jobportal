import leftFallingPanda from '../../assets/homepage/leftfallingpanda.png';
import meetingsPanda from '../../assets/homepage/meetings_panda.png';

export default function CommunityHub() {
    return (
        <section className="w-full bg-[#f8f7f2] py-16 md:py-24 lg:py-26 xl:py-28 2xl:py-36 px-4 md:px-8 lg:px-10 xl:px-12 2xl:px-16 relative overflow-hidden">

            {/* Top Right Decoration - Left Falling Panda (Hanging) */}
            <div className="absolute top-0 right-0 w-[140px] md:w-[280px] lg:w-[380px] xl:w-[450px] 2xl:w-[550px] z-10 pointer-events-none animate-swing origin-top-right">
                <img src={leftFallingPanda} alt="Panda hanging" className="w-full h-auto" />
            </div>

            <div className="container-responsive mx-auto max-w-[1240px] lg:max-w-[1420px] xl:max-w-[1600px] 2xl:max-w-[2000px] relative z-20">
                {/* Header Section */}
                <div className="flex flex-col lg:flex-row justify-between items-start lg:items-end mb-10 md:mb-12 lg:mb-14 xl:mb-16 2xl:mb-20 gap-6 lg:gap-8 xl:gap-12 2xl:gap-16">
                    <div className="lg:max-w-xl lg:max-w-[38rem] xl:max-w-2xl 2xl:max-w-3xl">
                        <div className="mb-4 md:mb-6 lg:mb-6.5 xl:mb-7 2xl:mb-8 inline-flex items-center gap-2 lg:gap-2.5 xl:gap-3 rounded-full bg-[#0F1729] px-6 lg:px-6.5 xl:px-7 2xl:px-8 py-2.5 lg:py-2.75 xl:py-3 2xl:py-3.5 text-xs lg:text-[13px] xl:text-sm 2xl:text-base font-bold text-white shadow-lg">
                            <span>How we support ?</span>
                        </div>
                        <h2 className="text-3xl md:text-5xl lg:text-[60px] xl:text-[64px] 2xl:text-[76px] font-bold text-[#0F1729] leading-[1.1] tracking-tight">
                            A Personalized AI Career<br />
                            Hub for Skill <span className="text-[#10B981]">Community</span>,
                        </h2>
                    </div>
                    <div className="lg:max-w-md lg:max-w-[32rem] xl:max-w-lg 2xl:max-w-xl pb-2 lg:pb-2.5 xl:pb-3 2xl:pb-4">
                        <p className="text-[#0F1729] text-base md:text-lg lg:text-[19px] xl:text-xl 2xl:text-2xl font-medium leading-relaxed">
                            A smart skill community where AI helps you learn, collaborate, and progress faster. Connect, upskill, and move closer to the career you want together.
                        </p>
                    </div>
                </div>

                {/* Main Blue Card */}
                <div className="rounded-[32px] md:rounded-[40px] lg:rounded-[44px] xl:rounded-[48px] 2xl:rounded-[56px] p-6 md:p-10 lg:p-11 xl:p-16 2xl:p-20 flex flex-col lg:flex-row items-center gap-10 lg:gap-12 xl:gap-16 2xl:gap-20 relative overflow-hidden" style={{ background: 'linear-gradient(90deg, #FFFFFF 0%, #B0EAFA 100%)' }}>

                    {/* Left Content */}
                    <div className="w-full lg:w-1/2 relative z-10">
                        <h3 className="text-2xl md:text-4xl lg:text-[44px] xl:text-5xl 2xl:text-6xl font-bold text-[#0F1729] mb-3 lg:mb-3.5 xl:mb-4 2xl:mb-5">
                            Career Panda <span className="text-[#10B981]">“Our Communities”</span>
                        </h3>
                        <p className="text-[#94A3B8] text-[10px] md:text-xs lg:text-[13px] xl:text-sm 2xl:text-base font-bold tracking-widest uppercase mb-4 md:mb-6 lg:mb-6.5 xl:mb-7 2xl:mb-8">
                            ALWAYS WITH YOU CAREER SUPPORT
                        </p>
                        <p className="text-[#64748B] text-sm md:text-base lg:text-[17px] xl:text-lg 2xl:text-xl leading-relaxed mb-8 md:mb-10 lg:mb-11 xl:mb-12 2xl:mb-14 max-w-lg lg:max-w-[34rem] xl:max-w-xl 2xl:max-w-2xl">
                            Don't get lost in the noise. Whether it's your first internship or your O-1 visa, our bite-sized guides cover every milestone of the AI career journey. Move faster, avoid mistakes.
                        </p>

                        <h4 className="text-[#2563EB] font-bold mb-4 lg:mb-4.5 xl:mb-5 2xl:mb-6 text-base lg:text-[17px] xl:text-lg 2xl:text-xl">Pricing</h4>

                        {/* Pricing Grid */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 md:gap-4 lg:gap-4.5 xl:gap-5 2xl:gap-6 max-w-md lg:max-w-[34rem] xl:max-w-lg 2xl:max-w-xl mb-8 lg:mb-9 xl:mb-10 2xl:mb-12">
                            {/* Card 1 */}
                            <div className="bg-white rounded-2xl lg:rounded-[20px] xl:rounded-3xl p-4 lg:p-4.5 xl:p-5 2xl:p-6 shadow-sm border border-transparent hover:border-blue-200 transition-colors flex justify-between items-center sm:block">
                                <div className="text-xl md:text-2xl lg:text-[26px] xl:text-3xl 2xl:text-4xl font-bold text-[#0F1729]">$8.99</div>
                                <div className="text-xs lg:text-[13px] xl:text-sm 2xl:text-base font-bold text-[#10B981]">/ month</div>
                            </div>
                            {/* Card 2 */}
                            <div className="bg-white rounded-2xl lg:rounded-[20px] xl:rounded-3xl p-4 lg:p-4.5 xl:p-5 2xl:p-6 shadow-sm border border-transparent hover:border-blue-200 transition-colors flex justify-between items-center sm:block">
                                <div className="text-xl md:text-2xl lg:text-[26px] xl:text-3xl 2xl:text-4xl font-bold text-[#0F1729]">$2.99</div>
                                <div className="text-xs lg:text-[13px] xl:text-sm 2xl:text-base font-bold text-[#10B981]">/ 3 month</div>
                            </div>
                            {/* Card 3 */}
                            <div className="bg-white rounded-2xl lg:rounded-[20px] xl:rounded-3xl p-4 lg:p-4.5 xl:p-5 2xl:p-6 shadow-sm border border-transparent hover:border-blue-200 transition-colors flex justify-between items-center sm:block">
                                <div className="text-xl md:text-2xl lg:text-[26px] xl:text-3xl 2xl:text-4xl font-bold text-[#0F1729]">$16.99</div>
                                <div className="text-xs lg:text-[13px] xl:text-sm 2xl:text-base font-bold text-[#10B981]">/ 8 months</div>
                            </div>
                            {/* Card 4 */}
                            <div className="bg-white rounded-2xl lg:rounded-[20px] xl:rounded-3xl p-4 lg:p-4.5 xl:p-5 2xl:p-6 shadow-sm border border-transparent hover:border-blue-200 transition-colors flex justify-between items-center sm:block">
                                <div className="text-xl md:text-2xl lg:text-[26px] xl:text-3xl 2xl:text-4xl font-bold text-[#0F1729]">$8.99</div>
                                <div className="text-xs lg:text-[13px] xl:text-sm 2xl:text-base font-bold text-[#10B981]">/ 12 months</div>
                            </div>
                        </div>

                        {/* Buttons */}
                        <div className="flex flex-col sm:flex-row flex-wrap gap-3 md:gap-4 lg:gap-4.5 xl:gap-5 2xl:gap-6">
                            <button className="w-full sm:w-auto bg-[#0F1729] text-white px-8 lg:px-9 xl:px-10 2xl:px-12 py-3.5 md:py-4 lg:py-4.5 xl:py-5 2xl:py-6 rounded-xl lg:rounded-[18px] xl:rounded-2xl font-bold shadow-lg hover:shadow-xl hover:bg-black transition-all text-sm md:text-base lg:text-[17px] xl:text-lg 2xl:text-xl">
                                Join MVP!
                            </button>
                            <div className="flex gap-3 md:gap-4 lg:gap-4.5 xl:gap-5 2xl:gap-6 w-full sm:w-auto flex-1">
                                <button className="flex-1 bg-white text-[#0F1729] px-4 lg:px-4.5 xl:px-5 2xl:px-6 py-3.5 lg:py-3.75 xl:py-4 2xl:py-5 rounded-xl lg:rounded-[18px] xl:rounded-2xl font-bold shadow-sm hover:shadow-md border border-transparent hover:border-gray-200 transition-all text-xs md:text-sm lg:text-[15px] xl:text-base 2xl:text-lg whitespace-nowrap">
                                    Community demo
                                </button>
                                <button className="flex-1 bg-white text-[#0F1729] px-4 lg:px-4.5 xl:px-5 2xl:px-6 py-3.5 lg:py-3.75 xl:py-4 2xl:py-5 rounded-xl lg:rounded-[18px] xl:rounded-2xl font-bold shadow-sm hover:shadow-md border border-transparent hover:border-gray-200 transition-all text-xs md:text-sm lg:text-[15px] xl:text-base 2xl:text-lg whitespace-nowrap">
                                    Read FAQ’s
                                </button>
                            </div>
                        </div>
                    </div>

                    {/* Right Content - Illustration */}
                    <div className="w-full lg:w-1/2 flex justify-center lg:justify-end relative z-10 mt-8 lg:mt-0">
                        <div className="relative w-full max-w-[400px] lg:max-w-[560px] xl:max-w-[620px] 2xl:max-w-[760px]">
                            <img src={meetingsPanda} alt="Community Meeting" className="w-full h-auto drop-shadow-sm" />
                        </div>
                    </div>
                </div>
            </div>
        </section>
    );
}
