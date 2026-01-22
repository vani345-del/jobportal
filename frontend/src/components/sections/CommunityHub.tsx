import leftFallingPanda from '../../assets/homepage/leftfallingpanda.png';
import meetingsPanda from '../../assets/homepage/meetings_panda.png';

export default function CommunityHub() {
    return (
        <section className="w-full bg-[#FAF9F6] py-20 px-4 md:px-8 relative overflow-hidden">

            {/* Left Falling Panda Decoration */}
            <div className="absolute top-0 right-0 w-[200px] md:w-[300px] z-10 pointer-events-none">
                <img src={leftFallingPanda} alt="Panda hanging" className="w-full h-auto" />
            </div>

            <div className="mx-auto max-w-[1240px] relative z-20">
                {/* Header Section */}
                <div className="flex flex-col lg:flex-row justify-between items-end mb-16 gap-8">
                    <div className="lg:max-w-xl">
                        <div className="mb-6 inline-flex items-center gap-2 rounded-full bg-[#0F1729] px-5 py-2.5 text-xs font-semibold text-white shadow-lg">
                            <span>How we support ?</span>
                        </div>
                        <h2 className="text-4xl md:text-5xl lg:text-[56px] font-bold text-[#0F1729] leading-[1.1] tracking-tight">
                            A Personalized AI Career<br />
                            Hub for Skill <span className="text-[#10B981]">Community</span>,
                        </h2>
                    </div>
                    <div className="lg:max-w-md pb-4">
                        <p className="text-[#64748B] text-lg font-medium leading-relaxed">
                            A smart skill community where AI helps you learn, collaborate, and progress faster. Connect, upskill, and move closer to the career you want together.
                        </p>
                    </div>
                </div>

                {/* Main Blue Card */}
                <div className="rounded-[40px] p-8 md:p-12 lg:p-16 flex flex-col lg:flex-row items-center gap-12 relative overflow-hidden" style={{background: 'linear-gradient(90deg, #FFFFFF 0%, #B0EAFA 100%)'}}>

                    {/* Left Content */}
                    <div className="lg:w-1/2 relative z-10">
                        <h3 className="text-3xl md:text-4xl font-bold text-[#0F1729] mb-3">
                            Career Panda <span className="text-[#10B981]">"Our Communities"</span>
                        </h3>
                        <p className="text-[#64748B] text-xs font-bold tracking-wider uppercase mb-6">
                            ALWAYS WITH YOU CAREER SUPPORT
                        </p>
                        <p className="text-[#64748B] text-base leading-relaxed mb-10 max-w-lg">
                            Don't get lost in the noise. Whether it's your first internship or your O-1 visa, our bite-sized guides cover every milestone of the AI career journey. Move faster, avoid mistakes.
                        </p>

                        <h4 className="text-[#2563EB] font-bold mb-4">Pricing</h4>

                        {/* Pricing Grid */}
                        <div className="grid grid-cols-2 gap-4 max-w-md mb-8">
                            {/* Card 1 */}
                            <div className="bg-white rounded-xl p-4 shadow-sm border border-transparent hover:border-blue-200 transition-colors">
                                <div className="text-2xl font-bold text-[#0F1729]">$8.99</div>
                                <div className="text-xs font-bold text-[#10B981]">/ month</div>
                            </div>
                            {/* Card 2 */}
                            <div className="bg-white rounded-xl p-4 shadow-sm border border-transparent hover:border-blue-200 transition-colors">
                                <div className="text-2xl font-bold text-[#0F1729]">$2.99</div>
                                <div className="text-xs font-bold text-[#10B981]">/ 3 month</div>
                            </div>
                            {/* Card 3 */}
                            <div className="bg-white rounded-xl p-4 shadow-sm border border-transparent hover:border-blue-200 transition-colors">
                                <div className="text-2xl font-bold text-[#0F1729]">$16.99</div>
                                <div className="text-xs font-bold text-[#10B981]">/ 6 month</div>
                            </div>
                            {/* Card 4 */}
                            <div className="bg-white rounded-xl p-4 shadow-sm border border-transparent hover:border-blue-200 transition-colors">
                                <div className="text-2xl font-bold text-[#0F1729]">$24.99</div>
                                <div className="text-xs font-bold text-[#10B981]">/ 12 month</div>
                            </div>
                        </div>

                        {/* Buttons */}
                        <div className="flex flex-wrap gap-4">
                            <button className="bg-[#0F1729] text-white px-8 py-3.5 rounded-xl font-bold shadow-lg hover:shadow-xl hover:-translate-y-0.5 transition-all">
                                Join MVP!
                            </button>
                            <button className="bg-white text-[#0F1729] px-6 py-3.5 rounded-xl font-bold shadow-sm hover:shadow-md border border-gray-100 transition-all">
                                Community demo
                            </button>
                            <button className="bg-white text-[#0F1729] px-6 py-3.5 rounded-xl font-bold shadow-sm hover:shadow-md border border-gray-100 transition-all">
                                Read FAQ's
                            </button>
                        </div>
                    </div>

                    {/* Right Content - Illustration */}
                    <div className="lg:w-1/2 flex justify-center lg:justify-end relative z-10">
                        <div className="relative w-full max-w-[500px]">
                            <img src={meetingsPanda} alt="Community Meeting" className="w-full h-auto drop-shadow-lg" />
                        </div>
                    </div>

                    {/* Background decoration inside card if needed (gradient/circles) - Optional based on strict image adherence, image looks clean flat blue-ish/cyan */}
                </div>
            </div>
        </section>
    );
}
