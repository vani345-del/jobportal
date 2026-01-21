import worldmap from '../../assets/homepage/worldmap.png';
import bgShadow from '../../assets/homepage/background_shadow.png';
import border1 from '../../assets/homepage/border1.png';
import border from '../../assets/homepage/border.png';
import bag from '../../assets/homepage/bag.png';
import bell from '../../assets/homepage/bell.png';
import microsoft from '../../assets/homepage/microsoft.png';
import appleLogo from '../../assets/homepage/Vector.png';

export default function Features() {
    return (
        <section className="w-full bg-[#fcfbf7] py-20 px-4 md:px-8">
            <div className="mx-auto max-w-[1400px]">

                {/* Section Header */}
                <div className="mb-12 text-center flex flex-col items-center">
                    <div className="mb-6 inline-flex items-center gap-2 rounded-full bg-black px-5 py-2 text-sm font-semibold text-white">
                        <span>How panda work</span>
                        <svg className="h-4 w-4 text-white" fill="currentColor" viewBox="0 0 24 24">
                            <path d="M9.813 15.904L9 18.75l-.813-2.846a4.5 4.5 0 00-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 003.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 003.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 00-3.09 3.09zM18.259 8.715L18 9.75l-.259-1.035a2.25 2.25 0 00-1.24-1.24l-1.035-.259 1.035-.259a2.25 2.25 0 001.24-1.24l.259-1.035.259 1.035a2.25 2.25 0 001.24 1.24l1.035.259-1.035.259a2.25 2.25 0 00-1.24 1.24z" />
                        </svg>
                    </div>
                    <h2 className="max-w-4xl text-3xl font-bold tracking-tight text-[#0F1729] md:text-4xl lg:text-[48px] lg:leading-[1.2]">
                        Sharpen Your AI Claws with Our <br />
                        <span className="text-[#059669]">Panda-Powered</span> Ecosystem.
                    </h2>
                    <p className="mt-6 text-[#65758B] text-lg md:text-xl font-medium">
                        Comprehensive tools to accelerate your career journey
                    </p>
                </div>

                {/* 2x2 Grid Layout */}
                <div className="grid grid-cols-1 gap-8 md:grid-cols-2">

                    {/* Card 1: Job Match */}
                    <div className="group relative flex flex-col justify-between overflow-hidden rounded-[40px] bg-white p-8 md:p-10 shadow-sm transition-all hover:shadow-md h-[500px]">
                        <div className="h-[302px] w-full relative bg-white rounded-lg shadow-[0px_0px_4px_rgba(0,0,0,0.25)] overflow-hidden flex flex-col items-center pt-8">
                            {/* Inner Job Card (Frame 10) */}
                            <div className="w-full h-[169px] px-5 flex flex-col z-0 relative">
                                <div className="w-full flex justify-between items-center mb-4">
                                    {/* Left Group: Icon + Heading */}
                                    <div className="flex items-center gap-3">
                                        <div className="w-12 h-12 flex-shrink-0 flex items-center justify-center bg-gray-50 rounded-lg">
                                            <img src={appleLogo} alt="Apple" className="w-7 h-7 object-contain" />
                                        </div>
                                        <div className="flex flex-col items-start gap-1">
                                            <h4 className="font-bold text-[#0F1729] text-base leading-tight">AI Software Engineer</h4>
                                            <p className="text-[#65758B] text-xs font-medium">Apple Inc</p>
                                        </div>
                                    </div>

                                    {/* Right Group: Score */}
                                    <div className="flex flex-col items-end gap-1">
                                        <div className="text-[#2463EB] font-bold text-xl leading-tight">95%</div>
                                        <div className="text-[#65758B] text-[10px] font-medium text-right">Score<br />Matched</div>
                                    </div>
                                </div>
                                <div className="w-full h-px bg-gray-100"></div>
                            </div>

                            {/* Notifications Stack - Overlapping (Frame 12) */}
                            <div className="absolute top-[130px] left-8 w-full max-w-[320px] h-auto z-10 pointer-events-none">

                                {/* AI Analysis Active Badge */}
                                <div className="absolute left-[62%] top-[-15px] px-3 py-1.5 bg-white rounded-full shadow-[0px_2px_8px_rgba(0,0,0,0.15)] flex items-center justify-center gap-1.5 -rotate-6 z-40 border border-gray-50 pointer-events-auto">
                                    <div className="w-2 h-2 rounded-full bg-[#22C55E]"></div>
                                    <span className="font-semibold text-[#0F1729] text-[8px] whitespace-nowrap">AI Analysis Active</span>
                                </div>

                                {/* Notification 1 (Top - Bag) - Back Z-Index */}
                                <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[160px] bg-white rounded-xl shadow-[0px_2px_4px_rgba(0,0,0,0.1)] flex items-center px-3 py-2 gap-2.5 z-10">
                                    <div className="w-[22px] h-[22px] rounded-full bg-[#3B82F6] flex items-center justify-center flex-shrink-0 shadow-sm">
                                        <img src={bag} alt="Bag" className="w-[18px] h-[18px] object-contain" />
                                    </div>
                                    <div className="flex flex-col justify-center min-w-0">
                                        <p className="font-semibold text-[#475569] text-[8px] leading-[10px]">New Job Alert!</p>
                                        <p className="font-medium text-[#797979] text-[7px] leading-[9px] truncate">got an new jobs click to explore</p>
                                    </div>
                                    <span className="ml-auto font-medium text-[#2463EB] text-[7px] leading-[9px] whitespace-nowrap">Now</span>
                                </div>

                                {/* Notification 2 (Middle - Microsoft) - Middle Z-Index */}
                                <div className="absolute top-[30px] left-1/2 -translate-x-1/2 w-[180px] bg-white rounded-xl shadow-[0px_2px_6px_rgba(0,0,0,0.1)] flex items-center px-3 py-2.5 gap-2.5 z-20">
                                    <div className="w-[22px] h-[22px] rounded-full bg-white border border-gray-100 flex items-center justify-center flex-shrink-0 shadow-sm">
                                        <img src={microsoft} alt="Microsoft" className="w-[18px] h-[18px] object-contain" />
                                    </div>
                                    <div className="flex flex-col justify-center min-w-0 flex-1">
                                        <p className="font-semibold text-[#475569] text-[9px] leading-[11px]">New Job Alert!</p>
                                        <p className="font-normal text-[#797979] text-[8px] leading-[10px] truncate">a new position Microsoft matching...</p>
                                    </div>
                                    <span className="font-medium text-[#2463EB] text-[7px] leading-[9px] whitespace-nowrap">Now</span>
                                </div>

                                {/* Notification 3 (Bottom - Bell) - Front Z-Index */}
                                <div className="absolute top-[60px] left-1/2 -translate-x-1/2 w-[230px] bg-white rounded-xl shadow-[0px_4px_12px_rgba(0,0,0,0.15)] flex items-start px-3 py-3 gap-2.5 z-30">
                                    <div className="w-[22px] h-[22px] rounded-full bg-[#7C3AED] flex items-center justify-center flex-shrink-0 shadow-sm mt-0.5">
                                        <img src={bell} alt="Bell" className="w-[18px] h-[18px] object-contain" />
                                    </div>
                                    <div className="flex flex-col justify-center min-w-0 flex-1">
                                        <p className="font-semibold text-[#475569] text-[9px] leading-[11px]">New Job Alert!</p>
                                        <p className="font-normal text-[#797979] text-[8px] leading-[10px]">
                                            Hurry up! lots of opening are available to today with help of AI <span className="text-[#2463EB] font-bold cursor-pointer">Apply Now!</span>
                                        </p>
                                    </div>
                                    <span className="font-medium text-[#2463EB] text-[7px] leading-[9px] whitespace-nowrap self-start">Now</span>
                                </div>
                            </div>

                            {/* Floating 3D Briefcase */}
                            <img src={bag} alt="Floating Bag" className="absolute top-20 right-6 w-20 h-20 drop-shadow-2xl rotate-[-15deg] z-50" />

                            {/* Orange Circle Decor */}
                            <div className="absolute bottom-6 right-12 w-14 h-14 rounded-full border-2 border-[#F97316] opacity-80" />
                        </div>


                        <div className="flex items-end justify-between">
                            <div>
                                <h3 className="mb-2 text-2xl font-bold text-[#0F1729]">Job Match</h3>
                                <p className="text-base text-[#65758B] max-w-[280px]">
                                    AI-powered job matching to find your perfect role
                                </p>
                            </div>
                            <button className="rounded-full border-2 border-[#0F1729] px-6 py-2.5 text-sm font-bold text-[#0F1729] transition-all hover:bg-[#0F1729] hover:text-white">
                                View Jobs
                            </button>
                        </div>
                    </div>

                    {/* Card 2: Immigration Support */}
                    <div className="group relative flex flex-col justify-between overflow-hidden rounded-[40px] bg-white p-8 md:p-10 shadow-sm transition-all hover:shadow-md h-[500px]">
                        <div className="h-[280px] w-full relative flex items-center justify-center mb-8">
                            <img src={worldmap} alt="Immigration World Map" className="w-full h-full object-contain" />

                            {/* Decorative Background/Shadow */}
                            <img
                                src={bgShadow}
                                alt="Shadow"
                                className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-3/4 h-3/4 object-contain opacity-50 pointer-events-none"
                            />

                            {/* Badge Group (Left) */}
                            <img
                                src={border1}
                                alt="Border 1"
                                className="absolute top-10 left-6 w-16 h-16 md:w-20 md:h-20 object-contain drop-shadow-sm opacity-90"
                            />

                            {/* Icon Group (Right) */}
                            <img
                                src={border}
                                alt="Border"
                                className="absolute top-4 right-6 w-20 h-20 md:w-24 md:h-24 object-contain drop-shadow-sm opacity-90"
                            />
                        </div>

                        <div className="flex items-end justify-between">
                            <div>
                                <h3 className="mb-2 text-2xl font-bold text-[#0F1729]">Immigration Support</h3>
                                <p className="text-base text-[#65758B] max-w-[300px]">
                                    Check how your resume performs with ATS systems
                                </p>
                            </div>
                            <button className="rounded-full border-2 border-[#0F1729] px-6 py-2.5 text-sm font-bold text-[#0F1729] transition-all hover:bg-[#0F1729] hover:text-white">
                                View Details
                            </button>
                        </div>
                    </div>

                    {/* Card 3: Auto-Resume Tailoring */}
                    <div className="group relative flex flex-col justify-between overflow-hidden rounded-[40px] bg-white p-8 md:p-10 shadow-sm transition-all hover:shadow-md h-[500px]">
                        {/* Placeholder for Image Asset */}
                        <div className="h-[280px] w-full bg-blue-50/50 rounded-2xl mb-8 flex items-center justify-center border border-dashed border-gray-200">
                            <span className="text-gray-400 font-medium">Resume Builder Visual Asset</span>
                        </div>

                        <div className="flex items-end justify-between">
                            <div>
                                <h3 className="mb-2 text-2xl font-bold text-[#0F1729]">Auto-Resume Tailoring</h3>
                                <p className="text-base text-[#65758B] max-w-[300px]">
                                    Instantly tailor your resume for specific job descriptions
                                </p>
                            </div>
                            <button className="rounded-full border-2 border-[#0F1729] px-6 py-2.5 text-sm font-bold text-[#0F1729] transition-all hover:bg-[#0F1729] hover:text-white">
                                Create Resume
                            </button>
                        </div>
                    </div>

                    {/* Card 4: 1:1 Expert Consultation */}
                    <div className="group relative flex flex-col justify-between overflow-hidden rounded-[40px] bg-white p-8 md:p-10 shadow-sm transition-all hover:shadow-md h-[500px]">
                        {/* Placeholder for Image Asset */}
                        <div className="h-[280px] w-full bg-purple-50/30 rounded-2xl mb-8 flex items-center justify-center border border-dashed border-gray-200">
                            <span className="text-gray-400 font-medium">Consultation Visual Asset</span>
                        </div>

                        <div className="flex items-end justify-between">
                            <div>
                                <h3 className="mb-2 text-2xl font-bold text-[#0F1729]">1:1 Expert Consultation</h3>
                                <p className="text-base text-[#65758B] max-w-[300px]">
                                    Get personalized career guidance from industry experts
                                </p>
                            </div>
                            <button className="rounded-full border-2 border-[#0F1729] px-6 py-2.5 text-sm font-bold text-[#0F1729] transition-all hover:bg-[#0F1729] hover:text-white">
                                Book Session
                            </button>
                        </div>
                    </div>

                </div >
            </div >
        </section >
    );
}
