import worldmap from '../../assets/homepage/worldmap.png';
import bgShadow from '../../assets/homepage/background_shadow.png';
import border1 from '../../assets/homepage/border1.png';
import border from '../../assets/homepage/border.png';
import bag from '../../assets/homepage/bag.png';
import bell from '../../assets/homepage/bell.png';
import microsoft from '../../assets/homepage/microsoft.png';
import appleLogo from '../../assets/homepage/Vector.png';
import resume from '../../assets/homepage/resume.png';
import threeRows from '../../assets/homepage/3rows.png';
import fileImage from '../../assets/homepage/fileimage.png';
import idCard from '../../assets/homepage/idcard.png';
import manIcon from '../../assets/homepage/manicon.png';
import './Features.css';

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
                        <div className="h-[302px] w-full relative bg-white rounded-2xl shadow-[0px_0px_10px_rgba(0,0,0,0.05)] border border-gray-100 overflow-visible flex flex-col items-center pt-6 mb-8">
                            {/* Inner Job Card Header */}
                            <div className="w-full px-6 flex flex-col z-0 relative">
                                <div className="w-full flex justify-between items-center mb-4">
                                    {/* Left Group: Icon + Heading */}
                                    <div className="flex items-center gap-3 animate-slide-in-top">
                                        <div className="w-12 h-12 flex-shrink-0 flex items-center justify-center bg-transparent rounded-xl">
                                            <img src={appleLogo} alt="Apple" className="w-8 h-8 object-contain" />
                                        </div>
                                        <div className="flex flex-col items-start gap-0.5">
                                            <h4 className="font-bold text-[#0F1729] text-base leading-tight">AI Software Engineer</h4>
                                            <p className="text-[#65758B] text-sm font-normal">Apple Inc</p>
                                        </div>
                                    </div>

                                    {/* Right Group: Score */}
                                    <div className="flex flex-col items-end gap-0.5">
                                        <div className="text-[#2463EB] font-bold text-xl leading-tight">95%</div>
                                        <div className="text-[#65758B] text-[11px] font-medium text-right">Score Matched</div>
                                    </div>
                                </div>
                                <div className="w-full h-px bg-gray-100"></div>
                            </div>

                            {/* Notifications Stack Container */}
                            <div className="absolute top-[35%] left-4 -translate-y-1/2 w-[90%] max-w-[280px]">

                                {/* Notification 1 (Top - Bag) - Smallest Width, Back */}
                                <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[85%] bg-white rounded-xl shadow-[0px_2px_8px_rgba(0,0,0,0.08)] flex items-center px-3 py-2 gap-2.5 z-10 border border-gray-50">
                                    <div className="w-8 h-8 rounded-full bg-[#3B82F6] flex items-center justify-center flex-shrink-0">
                                        <img src={bag} alt="Bag" className="w-10 h-10 object-contain" />
                                    </div>
                                    <div className="flex flex-col min-w-0">
                                        <p className="font-semibold text-[#1E293B] text-[9px] leading-tight">New Job Alert!</p>
                                        <p className="font-normal text-[#64748B] text-[8px] truncate">got an new jobs click to explore</p>
                                    </div>
                                    <span className="ml-auto font-medium text-[#2463EB] text-[8px] whitespace-nowrap">Now</span>
                                </div>

                                {/* Notification 2 (Middle - Microsoft) - Medium Width */}
                                <div className="absolute top-[28px] left-1/2 -translate-x-1/2 w-[92%] bg-white rounded-xl shadow-[0px_4px_12px_rgba(0,0,0,0.1)] flex items-center px-3 py-2.5 gap-2.5 z-20 border border-gray-50">
                                    <div className="w-8 h-8 rounded-full bg-white border border-gray-100 flex items-center justify-center flex-shrink-0">
                                        <img src={microsoft} alt="Microsoft" className="w-4 h-4 object-contain" />
                                    </div>
                                    <div className="flex flex-col min-w-0 flex-1">
                                        <p className="font-semibold text-[#1E293B] text-[10px] leading-tight">New Job Alert!</p>
                                        <p className="font-normal text-[#64748B] text-[9px] truncate">a new position Microsoft matching...</p>
                                    </div>
                                    <span className="font-medium text-[#2463EB] text-[8px] whitespace-nowrap">Now</span>
                                </div>

                                {/* Notification 3 (Bottom - Bell) - Full Width, Front */}
                                <div className="absolute top-[60px] left-1/2 -translate-x-1/2 w-full bg-white rounded-xl shadow-[0px_8px_20px_rgba(0,0,0,0.12)] flex items-start px-3.5 py-3 gap-3 z-30 border border-gray-50">
                                    <div className="w-8 h-8 rounded-full bg-[#7C3AED] flex items-center justify-center flex-shrink-0 mt-0.5">
                                        <img src={bell} alt="Bell" className="w-4 h-4 object-contain" />
                                    </div>
                                    <div className="flex flex-col min-w-0 flex-1">
                                        <p className="font-semibold text-[#1E293B] text-[11px] leading-tight">New Job Alert!</p>
                                        <p className="font-normal text-[#64748B] text-[9px] leading-snug mt-0.5">
                                            Hurry up! lots of opening are available to today with help of AI <span className="text-[#2463EB] font-bold cursor-pointer hover:underline">Apply Now!</span>
                                        </p>
                                    </div>
                                    <span className="font-medium text-[#2463EB] text-[8px] whitespace-nowrap">Now</span>
                                </div>

                                {/* AI Analysis Active Badge - Overlapping Top Right of Stack */}
                                <div className="absolute -right-4 top-[15px] bg-white rounded-full shadow-[0px_4px_15px_rgba(0,0,0,0.1)] py-1.5 px-3 flex items-center gap-1.5 z-40 transform -rotate-12 border border-gray-50">
                                    <div className="w-2.5 h-2.5 rounded-full bg-[#22C55E]"></div>
                                    <span className="font-semibold text-[#0F1729] text-[10px] whitespace-nowrap">AI Analysis Active</span>
                                </div>
                            </div>

                            {/* Floating 3D Briefcase - Right Side */}
                            <div className="absolute top-[80px] right-2 md:-right-4 w-16 h-16 z-50 transform rotate-12 drop-shadow-xl animate-bounce-slow">
                                <div className="w-14 h-14 bg-[#3B82F6] rounded-2xl flex items-center justify-center border-4 border-white shadow-lg">
                                    <img src={bag} alt="Floating Bag" className="w-8 h-8 object-contain brightness-0 invert" />
                                </div>
                            </div>

                            {/* Orange Circle Decor - Bottom Right */}
                            <div className="absolute bottom-6 right-6 w-10 h-10 rounded-full border-[3px] border-[#F97316] opacity-90 animate-scale-in-small delay-300" />
                        </div>

                        <div className="flex items-end justify-between">
                            <div>
                                <h3 className="mb-2 text-2xl font-bold text-[#0F1729]">Job Match</h3>
                                <p className="text-base text-[#65758B] max-w-[280px]">
                                    AI-powered job matching to find your perfect role
                                </p>
                            </div>
                            <button className="flex h-[45px] px-6 items-center justify-center gap-[10px] border border-black bg-white text-[16px] font-bold leading-[28px] text-[#0F1729] shadow-[4px_4px_0px_0px_#000000] transition-all hover:translate-x-[3px] hover:translate-y-[3px] hover:shadow-[2px_2px_0px_0px_#000000]">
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
                                className="absolute top-10 left-6 w-16 h-16 md:w-20 md:h-20 object-contain drop-shadow-sm opacity-90 animate-slide-in-left-grow delay-100"
                            />

                            {/* Icon Group (Right) */}
                            <img
                                src={border}
                                alt="Border"
                                className="absolute top-4 right-6 w-20 h-20 md:w-24 md:h-24 object-contain drop-shadow-sm opacity-90 animate-slide-in-left-grow delay-200"
                            />
                        </div>

                        <div className="flex items-end justify-between">
                            <div>
                                <h3 className="mb-2 text-2xl font-bold text-[#0F1729]">Immigration Support</h3>
                                <p className="text-base text-[#65758B] max-w-[300px]">
                                    Check how your resume performs with ATS systems
                                </p>
                            </div>
                            <button className="flex h-[45px] px-6 items-center justify-center gap-[10px] border border-black bg-white text-[16px] font-bold leading-[28px] text-[#0F1729] shadow-[4px_4px_0px_0px_#000000] transition-all hover:translate-x-[3px] hover:translate-y-[3px] hover:shadow-[2px_2px_0px_0px_#000000]">
                                View Details
                            </button>
                        </div>
                    </div>

                    {/* Card 3: Resume Builder */}
                    <div className="group relative flex flex-col justify-between overflow-hidden rounded-[40px] bg-white p-8 md:p-10 shadow-sm transition-all hover:shadow-md h-[500px]">
                        <div className="h-[280px] w-full relative bg-white/50 rounded-2xl mb-8 overflow-hidden flex items-center justify-center">

                            {/* Shape: Blue Outline (Top Left) */}
                            <img src={border} alt="Shape" className="absolute top-6 left-6 w-16 h-16 opacity-60 z-0" />

                            {/* Purple Icon (Top Right) */}
                            <div className="absolute top-6 right-8 w-14 h-14 bg-[#A855F7] rounded-2xl flex items-center justify-center shadow-lg transform rotate-[10deg] z-20">
                                <img src={fileImage} alt="File" className="w-8 h-8 object-contain brightness-0 invert" />
                            </div>

                            {/* Main Resume Image */}
                            <div className="relative z-10 w-[200px] bg-white shadow-xl rounded-sm overflow-hidden border border-gray-100 transform -rotate-0 mt-4">
                                <img src={resume} alt="Resume Preview" className="w-full h-auto object-cover opacity-90" />

                                {/* Overlay: Floating Toolbar (B I U) */}
                                <div className="absolute top-[40%] right-[-40px] bg-white rounded-lg shadow-lg border border-gray-100 p-1">
                                    <img src={threeRows} alt="Editor Toolbar" className="w-32 h-auto" />
                                </div>
                            </div>

                            {/* Orange Circle (Bottom Right) */}
                            <div className="absolute bottom-10 right-8 w-12 h-12 rounded-full border-2 border-[#F97316] z-0" />

                            {/* Floating File Doc (Left) */}
                            <div className="absolute top-10 left-10 bg-white p-2 rounded-lg shadow-md transform -rotate-12 z-20">
                                <div className="w-16 h-12 bg-blue-50 rounded border border-blue-100 flex flex-col gap-1 p-1.5 align-center justify-center">
                                    <div className="w-full h-1 bg-blue-200 rounded-full"></div>
                                    <div className="w-2/3 h-1 bg-blue-200 rounded-full"></div>
                                    <div className="w-full h-1 bg-blue-200 rounded-full"></div>
                                </div>
                            </div>
                        </div>

                        <div className="flex items-end justify-between">
                            <div>
                                <h3 className="mb-2 text-2xl font-bold text-[#0F1729]">Resume Builder</h3>
                                <p className="text-base text-[#65758B] max-w-[300px]">
                                    Create professional resumes in minutes
                                </p>
                            </div>
                            <button className="flex h-[45px] px-6 items-center justify-center gap-[10px] border border-black bg-white text-[16px] font-bold leading-[28px] text-[#0F1729] shadow-[4px_4px_0px_0px_#000000] transition-all hover:translate-x-[3px] hover:translate-y-[3px] hover:shadow-[2px_2px_0px_0px_#000000]">
                                Build now
                            </button>
                        </div>
                    </div>

                    {/* Card 4: 1:1 Expert Consultation */}
                    <div className="group relative flex flex-col justify-between overflow-hidden rounded-[40px] bg-white p-8 md:p-10 shadow-sm transition-all hover:shadow-md h-[500px]">
                        <div className="h-[280px] w-full relative bg-white/50 rounded-2xl mb-8 flex items-center justify-center">

                            {/* Decorative Background Elements */}

                            {/* Blue Square Top Left */}
                            <img src={border} alt="Shape" className="absolute top-4 left-4 w-16 h-16 opacity-80" />

                            {/* Green Icon Top Right */}
                            <div className="absolute top-4 right-4 w-14 h-14 bg-[#22C55E] rounded-2xl flex items-center justify-center shadow-lg transform rotate-6 overflow-hidden">
                                <img src={idCard} alt="Green Icon" className="w-8 h-8 object-contain brightness-0 invert" />
                            </div>

                            {/* Orange Circle Bottom Right */}
                            <div className="absolute bottom-8 right-6 w-12 h-12 rounded-full border-2 border-[#F97316]" />

                            {/* Main Center Card (John Martin) */}
                            <div className="relative bg-white rounded-2xl shadow-[0px_4px_20px_rgba(0,0,0,0.08)] p-5 px-6 w-[320px] max-w-full z-10 border border-gray-50">
                                <div className="flex items-start justify-between mb-4">
                                    <div className="flex gap-3">
                                        {/* Avatar */}
                                        <div className="w-12 h-12 rounded-full overflow-hidden bg-gray-100 flex-shrink-0">
                                            <img src={manIcon} alt="John Martin" className="w-full h-full object-cover" />
                                        </div>
                                        <div>
                                            <h4 className="font-bold text-[#0F1729] text-lg leading-tight">John Martin</h4>
                                            <p className="text-[#65758B] text-sm">4X Career Consultor</p>
                                        </div>
                                    </div>
                                    {/* Top Performer Badge */}
                                    <span className="px-2 py-1 bg-blue-50 text-[#2463EB] text-[10px] font-bold rounded-md whitespace-nowrap border border-blue-100">
                                        Top performer
                                    </span>
                                </div>

                                <div className="flex items-center gap-2 mb-4 text-sm font-semibold text-[#0F1729]">
                                    <span className="text-[#FBBF24]">★ 4.5/5</span>
                                    <span className="text-[#2463EB]">+1200 candidates are placed job</span>
                                </div>

                                <div className="space-y-2 mb-4">
                                    <div className="flex items-center gap-2">
                                        <div className="w-4 h-4 rounded-full bg-blue-100 flex items-center justify-center">
                                            <svg className="w-2.5 h-2.5 text-blue-600" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd"></path></svg>
                                        </div>
                                        <span className="text-[#65758B] text-xs font-medium">Industry Expert Regurgitation</span>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <div className="w-4 h-4 rounded-full bg-blue-100 flex items-center justify-center">
                                            <svg className="w-2.5 h-2.5 text-blue-600" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd"></path></svg>
                                        </div>
                                        <span className="text-[#65758B] text-xs font-medium">Top 10 Career Mentor</span>
                                    </div>
                                </div>

                                <div className="w-full flex justify-end">
                                    <button className="bg-[#2463EB] text-white text-xs font-bold px-4 py-2 rounded-full shadow-md hover:bg-blue-700 transition-colors">
                                        consult Now
                                    </button>
                                </div>

                                {/* Floating Element Left (Simulating Layer) */}
                                <div className="absolute top-1/2 -left-12 -translate-y-1/2 bg-white rounded-xl shadow-sm p-3 border border-gray-50 scale-90 -z-10 blur-[0.5px]">
                                    <div className="w-8 h-8 rounded-full bg-gray-200 mb-2"></div>
                                    <div className="w-20 h-2 bg-gray-100 rounded mb-1"></div>
                                    <div className="w-16 h-2 bg-gray-100 rounded"></div>
                                </div>
                            </div>
                        </div>

                        <div className="flex items-end justify-between">
                            <div>
                                <h3 className="mb-2 text-2xl font-bold text-[#0F1729]">1 to 1 Consultation with<br />Professional</h3>
                                <p className="text-base text-[#65758B] max-w-[300px]">
                                    Get expert career guidance from professionals
                                </p>
                            </div>
                            <button className="flex h-[45px] px-6 items-center justify-center gap-[10px] border border-black bg-white text-[16px] font-bold leading-[28px] text-[#0F1729] shadow-[4px_4px_0px_0px_#000000] transition-all hover:translate-x-[3px] hover:translate-y-[3px] hover:shadow-[2px_2px_0px_0px_#000000]">
                                Consult Now
                            </button>
                        </div>
                    </div>

                </div >
            </div >
        </section >
    );
}
