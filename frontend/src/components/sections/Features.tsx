import worldmap from '../../assets/homepage/worldmap.png';
import roundedWorldMap from '../../assets/homepage/roundworldmap.png';
import orangeCircle from '../../assets/homepage/orangecircle.png';
import blueSquare from '../../assets/homepage/bluesquare.png';
import bag from '../../assets/homepage/bag.png';
import bell from '../../assets/homepage/bell.png';
import microsoft from '../../assets/homepage/microsoft.png';
import appleLogo from '../../assets/homepage/Vector.png';
import resume from '../../assets/homepage/resume.png';
import threeRows from '../../assets/homepage/3rows.png';
import fileImage from '../../assets/homepage/fileimage.png';
import idCard from '../../assets/homepage/idcard.png';
import manIcon from '../../assets/homepage/manicon.png';

import resumeCover from '../../assets/homepage/resumecover.png';
import textBar from '../../assets/homepage/textbar.png';
import { motion } from 'framer-motion';

export default function Features() {
    return (
        <section className="w-full bg-[#f8f7f2] py-12 md:py-20 px-4 md:px-8">
            <div className="container-responsive mx-auto max-w-[1400px]">

                {/* Section Header */}
                <div className="mb-12 text-center flex flex-col items-center">
                    <div className="mb-6 inline-flex items-center gap-2 rounded-full bg-black px-4 py-1.5 md:px-5 md:py-2 text-xs md:text-sm font-semibold text-white">
                        <span>How panda work</span>
                        <svg className="h-3 w-3 md:h-4 md:w-4 text-white" fill="currentColor" viewBox="0 0 24 24">
                            <path d="M9.813 15.904L9 18.75l-.813-2.846a4.5 4.5 0 00-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 003.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 003.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 00-3.09 3.09zM18.259 8.715L18 9.75l-.259-1.035a2.25 2.25 0 00-1.24-1.24l-1.035-.259 1.035-.259a2.25 2.25 0 001.24-1.24l.259-1.035.259 1.035a2.25 2.25 0 001.24 1.24l1.035.259-1.035.259a2.25 2.25 0 00-1.24 1.24z" />
                        </svg>
                    </div>
                    <h2 className="max-w-4xl text-2xl sm:text-3xl font-bold tracking-tight text-[#0F1729] md:text-4xl lg:text-[48px] lg:leading-[1.2]">
                        Sharpen Your AI Claws with Our <br className="hidden md:block" />
                        <span className="text-[#059669]">Panda-Powered</span> Ecosystem.
                    </h2>
                    <p className="mt-4 md:mt-6 text-[#65758B] text-base md:text-lg lg:text-xl font-medium px-4">
                        Comprehensive tools to accelerate your career journey
                    </p>
                </div>

                {/* 2x2 Grid Layout */}
                <div className="grid grid-cols-1 gap-6 md:gap-8 lg:grid-cols-2">

                    {/* Card 1: Job Match */}
                    <div className="group relative flex flex-col justify-between overflow-hidden rounded-[20px] p-6 md:p-8 shadow-sm transition-transform duration-300 ease-in-out hover:scale-[0.99] hover:shadow-lg bg-white min-h-[350px] md:min-h-[400px]">
                        {/* Background box */}
                        <div className="absolute top-6 left-6 right-6 md:top-8 md:left-8 md:right-8 h-[220px] md:h-[256px] bg-[#FFFCFA] rounded-[16px] z-0 flex flex-col pointer-events-none"></div>

                        {/* Visualization Container - Scaled for mobile */}
                        <div className="w-full relative mb-4 z-10 flex items-center justify-center transform scale-90 sm:scale-100 origin-center">
                            <div className="h-[200px] w-[280px] sm:w-[300px] relative bg-white rounded-2xl shadow-[0px_0px_10px_rgba(0,0,0,0.05)] border border-gray-100 overflow-visible flex flex-col items-center pt-4 top-4">
                                {/* Inner Job Card Header */}
                                <motion.div
                                    initial={{ y: -50, opacity: 0 }}
                                    whileInView={{ y: 0, opacity: 1 }}
                                    transition={{ duration: 0.9, ease: "easeOut" }}
                                    viewport={{ once: true }}
                                    className="w-full px-4 flex flex-col z-0 relative"
                                >
                                    <div className="w-full flex justify-between items-center mb-3">
                                        {/* Left Group: Icon + Heading */}
                                        <div className="flex items-center gap-2">
                                            <div className="w-10 h-10 flex-shrink-0 flex items-center justify-center bg-transparent rounded-lg">
                                                <img src={appleLogo} alt="Apple" className="w-6 h-6 object-contain" />
                                            </div>
                                            <div className="flex flex-col items-start gap-0.5">
                                                <h4 className="font-bold text-[#0F1729] text-xs leading-tight">AI Software Engineer</h4>
                                                <p className="text-[#65758B] text-[10px] font-normal">Apple Inc</p>
                                            </div>
                                        </div>

                                        {/* Right Group: Score */}
                                        <div className="flex flex-col items-end gap-0.5">
                                            <div className="text-[#2463EB] font-bold text-lg leading-tight">95%</div>
                                            <div className="text-[#65758B] text-[9px] font-medium text-right">Score Matched</div>
                                        </div>
                                    </div>
                                    <div className="w-full h-px bg-gray-100"></div>
                                </motion.div>
                            </div>

                            {/* Notifications Stack Container */}
                            <div className="absolute top-[45%] left-1/2 -translate-x-1/2 -translate-y-1/2 w-[90%] max-w-[220px] z-20">

                                {/* Notification 1 (Top - Bag) */}
                                <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[85%] bg-white rounded-lg shadow-[0px_1px_4px_rgba(0,0,0,0.06)] flex items-center px-2 py-1.5 gap-1.5 z-10 border border-gray-50">
                                    <div className="w-6 h-6 rounded-full bg-[#3B82F6] flex items-center justify-center flex-shrink-0">
                                        <img src={bag} alt="Bag" className="w-7 h-7 object-contain" />
                                    </div>
                                    <div className="flex flex-col min-w-0">
                                        <p className="font-semibold text-[#1E293B] text-[7px] leading-tight">New Job Alert!</p>
                                        <p className="font-normal text-[#64748B] text-[6px] truncate">got jobs, click explore</p>
                                    </div>
                                    <span className="ml-auto font-medium text-[#2463EB] text-[6px] whitespace-nowrap">Now</span>
                                </div>

                                {/* Notification 2 (Middle - Microsoft) */}
                                <div className="absolute top-[22px] left-1/2 -translate-x-1/2 w-[92%] bg-white rounded-lg shadow-[0px_2px_8px_rgba(0,0,0,0.08)] flex items-center px-2 py-2 gap-1.5 z-20 border border-gray-50">
                                    <div className="w-6 h-6 rounded-full bg-white border border-gray-100 flex items-center justify-center flex-shrink-0">
                                        <img src={microsoft} alt="Microsoft" className="w-3 h-3 object-contain" />
                                    </div>
                                    <div className="flex flex-col min-w-0 flex-1">
                                        <p className="font-semibold text-[#1E293B] text-[7px] leading-tight">New Job Alert!</p>
                                        <p className="font-normal text-[#64748B] text-[6px] truncate">new position Microsoft...</p>
                                    </div>
                                    <span className="font-medium text-[#2463EB] text-[6px] whitespace-nowrap">Now</span>
                                </div>

                                {/* Notification 3 (Bottom - Bell) */}
                                <div className="absolute top-[48px] left-1/2 -translate-x-1/2 w-full bg-white rounded-lg shadow-[0px_4px_12px_rgba(0,0,0,0.1)] flex items-center pl-12 pr-2.5 py-2 gap-2 z-30 border border-gray-50">
                                    <img src={bell} alt="Bell" className="absolute left-1 top-[60%] -translate-y-1/2 w-8 h-8 object-contain" />
                                    <div className="flex flex-col min-w-0 flex-1">
                                        <p className="font-semibold text-[#1E293B] text-[8px] leading-tight">New Job Alert!</p>
                                        <p className="font-normal text-[#64748B] text-[7px] leading-snug mt-0.5">
                                            Lots of openings available! <span className="text-[#2463EB] font-bold cursor-pointer hover:underline">Apply Now</span>
                                        </p>
                                    </div>
                                    <span className="font-medium text-[#2463EB] text-[6px] whitespace-nowrap">Now</span>
                                </div>

                                {/* AI Analysis Active Badge */}
                                <div className="absolute -right-2 top-[10px] bg-white rounded-full shadow-[0px_2px_8px_rgba(0,0,0,0.08)] py-1 px-2 flex items-center gap-1 z-40 transform -rotate-12 border border-gray-50">
                                    <div className="w-2 h-2 rounded-full bg-[#22C55E]"></div>
                                    <span className="font-semibold text-[#0F1729] text-[7px] whitespace-nowrap">AI Active</span>
                                </div>
                            </div>

                            {/* Floating 3D Briefcase */}
                            <motion.div
                                initial={{ scale: 0, opacity: 0 }}
                                whileInView={{ scale: 1, opacity: 1 }}
                                transition={{ duration: 0.5, delay: 0.4 }}
                                className="absolute top-[20px] right-2 sm:right-6 w-12 h-12 md:w-14 md:h-14 z-50 drop-shadow-lg pointer-events-none"
                            >
                                <div className="w-full h-full animate-bounce-slow">
                                    <img src={bag} alt="Floating Bag" className="w-full h-full object-contain transform rotate-12" />
                                </div>
                            </motion.div>

                            {/* Orange Circle Decor */}
                            <motion.img
                                src={orangeCircle}
                                alt="Orange Circle"
                                initial={{ x: 50, opacity: 0 }}
                                whileInView={{ x: 0, opacity: 1 }}
                                transition={{ duration: 0.8, delay: 0.2 }}
                                className="absolute bottom-6 right-6 w-10 h-10 md:w-12 md:h-12 object-contain opacity-80 z-0"
                            />
                        </div>


                        <div className="flex flex-col gap-4 mt-6 md:mt-10 items-start lg:flex-row lg:items-end lg:justify-between relative z-20">
                            <div >
                                <h3 className="text-xl md:text-2xl font-bold text-[#0F1729]">Job Match</h3>
                                <p className="text-sm md:text-base text-[#65758B] max-w-[300px]">
                                    AI-powered job matching to find your perfect role
                                </p>
                            </div>
                            <button className="flex h-[36px] md:h-[45px] w-full lg:w-auto px-4 md:px-6 items-center justify-center gap-[10px] border border-black bg-white text-[14px] md:text-[16px] font-bold leading-[28px] text-[#0F1729] shadow-[3px_3px_0px_0px_#000000] md:shadow-[4px_4px_0px_0px_#000000] transition-all hover:translate-x-[3px] hover:translate-y-[3px] hover:shadow-[2px_2px_0px_0px_#000000] rounded-[10px]">
                                View Jobs
                            </button>
                        </div>

                    </div>

                    {/* Card 2: Immigration Support */}
                    <div className="group relative flex flex-col justify-between overflow-hidden rounded-[20px] bg-white p-6 md:p-8 shadow-sm transition-transform duration-300 ease-in-out hover:scale-[0.99] hover:shadow-lg min-h-[350px] md:min-h-[400px]">
                        <div className="absolute top-6 left-6 right-6 md:top-8 md:left-8 md:right-8 h-[220px] md:h-[256px] bg-[#FFFCFA] rounded-[16px] z-0 flex flex-col pointer-events-none"></div>
                        <div className="h-[200px] md:h-[220px] w-full relative flex items-center justify-center mb-6 z-10">

                            <img src={worldmap} alt="Immigration World Map" className="w-[90%] h-full object-contain opacity-60" />

                            {/* Decorative Background/Inverted World Map */}
                            <motion.div
                                initial={{ scale: 0, opacity: 0 }}
                                whileInView={{ scale: 1, opacity: 1 }}
                                transition={{ duration: 0.5, delay: 0.2 }}
                                className="absolute top-6 right-4 sm:right-10 md:right-16 w-10 h-10 md:w-16 md:h-16 z-20"
                            >
                                <img
                                    src={roundedWorldMap}
                                    alt="Rounded World Map"
                                    className="w-full h-full object-contain animate-bounce-slow"
                                />
                            </motion.div>

                            {/* Badge Group (Left) Blue Square */}
                            <motion.img
                                src={blueSquare}
                                alt="Blue Square"
                                initial={{ y: -50, opacity: 0, rotate: 12 }}
                                whileInView={{ y: 0, opacity: 0.8, rotate: 12 }}
                                transition={{ duration: 0.6, delay: 0.1 }}
                                className="absolute top-8 left-4 sm:left-8 w-10 h-10 md:w-12 md:h-12 object-contain"
                            />

                            {/* Icon Group (Right) Orange Circle */}
                            <motion.img
                                src={orangeCircle}
                                alt="Orange Circle"
                                initial={{ x: 50, opacity: 0 }}
                                whileInView={{ x: 0, opacity: 1 }}
                                transition={{ duration: 0.8, delay: 0.3 }}
                                className="absolute bottom-6 right-4 sm:right-6 w-10 h-10 md:w-12 md:h-12 object-contain opacity-80 z-0"
                            />
                        </div>

                        <div className="flex flex-col gap-4 mt-6 md:mt-10 items-start lg:flex-row lg:items-end lg:justify-between relative z-20">
                            <div>
                                <h3 className="mb-2 text-xl md:text-2xl font-bold text-[#0F1729]">Immigration Support</h3>
                                <p className="text-sm md:text-base text-[#65758B] max-w-[300px]">
                                    Check how your resume performs with ATS systems
                                </p>
                            </div>
                            <button className="flex h-[36px] md:h-[45px] w-full lg:w-auto px-4 md:px-6 items-center justify-center gap-[10px] border border-black bg-white text-[14px] md:text-[16px] font-bold leading-[28px] text-[#0F1729] shadow-[3px_3px_0px_0px_#000000] md:shadow-[4px_4px_0px_0px_#000000] transition-all hover:translate-x-[3px] hover:translate-y-[3px] hover:shadow-[2px_2px_0px_0px_#000000] rounded-[10px]">
                                View Details
                            </button>
                        </div>
                    </div>

                    {/* Card 3: Resume Builder */}
                    <div className="group relative flex flex-col justify-between overflow-hidden rounded-[20px] bg-white p-6 md:p-8 shadow-sm transition-transform duration-300 ease-in-out hover:scale-[0.99] hover:shadow-lg min-h-[350px] md:min-h-[400px]">
                        <div className="absolute top-6 left-6 right-6 md:top-8 md:left-8 md:right-8 h-[220px] md:h-[256px] bg-[#FFFCFA] rounded-[16px] z-0 flex flex-col pointer-events-none"></div>
                        <div className="h-[200px] md:h-[220px] w-full relative bg-white/50 rounded-2xl mb-6 overflow-hidden flex items-center justify-center transform scale-90 sm:scale-100">

                            {/* Blue Square - Top Left */}
                            <motion.img
                                src={blueSquare}
                                alt="Blue Square"
                                initial={{ y: -50, opacity: 0 }}
                                whileInView={{ y: 0, opacity: 0.8 }}
                                transition={{ duration: 0.8 }}
                                className="absolute top-6 left-4 md:left-6 w-10 h-10 md:w-12 md:h-12 opacity-80 z-0 -rotate-12"
                            />

                            {/* Center Resume Area */}
                            <div className="relative z-10 w-[150px] md:w-[180px] flex items-center justify-center mt-4 md:mt-8">
                                <div className="relative w-full">
                                    {/* Main Resume - Base */}
                                    <img src={resume} alt="Resume" className="w-full h-auto object-contain shadow-lg bg-white" />

                                    {/* Resume Cover - Covers from Right to Left */}
                                    <motion.div
                                        initial={{ width: 0 }}
                                        whileInView={{ width: "85%" }}
                                        transition={{ duration: 2, ease: "easeInOut" }}
                                        className="absolute top-0 right-0 h-full overflow-hidden bg-white/0"
                                        style={{ direction: 'rtl' }}
                                    >
                                        <div className="w-[150px] md:w-[180px] h-full relative">
                                            <img src={resumeCover} alt="Cover" className="absolute top-0 right-0 w-full h-full object-cover opacity-90" />
                                        </div>
                                    </motion.div>

                                    {/* 3 Rows - Left Side Top */}
                                    <motion.img
                                        src={threeRows}
                                        alt="Toolbar"
                                        initial={{ y: -30, opacity: 0 }}
                                        whileInView={{ y: 0, opacity: 1 }}
                                        transition={{ duration: 0.6, delay: 0.5 }}
                                        className="absolute top-0 -left-12 md:-left-16 w-20 md:w-24 object-contain drop-shadow-md z-30 bg-white rounded-lg p-1"
                                    />
                                </div>
                            </div>

                            {/* Text Bar - Right Side Middle */}
                            <motion.img
                                src={textBar}
                                alt="Text Bar"
                                initial={{ x: 20, opacity: 0 }}
                                whileInView={{ x: 0, opacity: 1 }}
                                transition={{ duration: 1, delay: 0.8 }}
                                className="absolute right-6 md:right-12 top-1/2 translate-y-4 w-28 md:w-36 object-contain drop-shadow-sm z-30"
                            />

                            {/* Orange Circle - Bottom Right */}
                            <motion.img
                                src={orangeCircle}
                                alt="Orange Circle"
                                initial={{ x: 50, opacity: 0 }}
                                whileInView={{ x: 0, opacity: 1 }}
                                transition={{ duration: 0.8, delay: 0.2 }}
                                className="absolute bottom-6 right-4 md:right-6 w-10 h-10 md:w-12 md:h-12 object-contain opacity-80 z-0"
                            />

                            {/* File Image - Top Right */}
                            <motion.img
                                src={fileImage}
                                alt="File"
                                initial={{ scale: 0.5, opacity: 0, x: 20 }}
                                whileInView={{ scale: 1, opacity: 1, x: 0 }}
                                transition={{ duration: 1, delay: 0.6 }}
                                className="absolute top-6 right-4 md:right-8 z-20 w-16 h-16 md:w-20 md:h-20 object-contain rotate-[12.25deg]"
                            />
                        </div>

                        <div className="flex flex-col gap-4 mt-0 items-start lg:flex-row lg:items-end lg:justify-between relative z-20">
                            <div>
                                <h3 className="mb-2 text-xl md:text-2xl font-bold text-[#0F1729]">Resume Builder</h3>
                                <p className="text-sm md:text-base text-[#65758B] max-w-[300px]">
                                    Create professional resumes in minutes
                                </p>
                            </div>
                            <button className="flex h-[36px] md:h-[45px] w-full lg:w-auto px-4 md:px-6 items-center justify-center gap-[10px] border border-black bg-white text-[14px] md:text-[16px] font-bold leading-[28px] text-[#0F1729] shadow-[3px_3px_0px_0px_#000000] md:shadow-[4px_4px_0px_0px_#000000] transition-all hover:translate-x-[3px] hover:translate-y-[3px] hover:shadow-[2px_2px_0px_0px_#000000] rounded-[10px]">
                                Build Now
                            </button>
                        </div>
                    </div>

                    {/* Card 4: 1:1 Expert Consultation */}
                    <div className="group relative flex flex-col justify-between overflow-hidden rounded-[20px] bg-white p-6 md:p-8 shadow-sm transition-transform duration-300 ease-in-out hover:scale-[0.99] hover:shadow-lg min-h-[350px] md:min-h-[400px]">
                        <div className="absolute top-6 left-6 right-6 md:top-8 md:left-8 md:right-8 h-[220px] md:h-[256px] bg-[#FFFCFA] rounded-[16px] z-0 flex flex-col pointer-events-none"></div>
                        <div className="h-[200px] md:h-[220px] w-full relative bg-white/50 rounded-2xl mb-6 flex items-center justify-center transform scale-90 sm:scale-100">

                            {/* Blue Square - Top Left */}
                            <motion.img
                                src={blueSquare}
                                alt="Shape"
                                initial={{ y: -50, opacity: 0 }}
                                whileInView={{ y: 0, opacity: 0.8 }}
                                transition={{ duration: 0.8 }}
                                className="absolute top-1 left-4 md:left-8 w-12 h-12 md:w-14 md:h-14 opacity-80 -rotate-12 z-0"
                            />

                            {/* ID Card (Green User Icon) - Bottom Left */}
                            <motion.img
                                src={idCard}
                                alt="Green Icon"
                                initial={{ y: 50, scale: 0.5, opacity: 0 }}
                                whileInView={{ y: 0, scale: 1.5, opacity: 1 }}
                                transition={{ type: "spring", stiffness: 100, damping: 20, delay: 0.2 }}
                                className="absolute top-[60%] -translate-y-1/2 left-2 md:left-4 w-16 h-16 md:w-20 md:h-20 object-contain z-0 md:z-20"
                            />

                            {/* Orange Circle - Bottom Right */}
                            <motion.img
                                src={orangeCircle}
                                alt="Orange Circle"
                                initial={{ x: 50, opacity: 0 }}
                                whileInView={{ x: 0, opacity: 1 }}
                                transition={{ duration: 0.8, delay: 0.3 }}
                                className="absolute bottom-0 md:-bottom-8 right-4 md:right-8 w-10 h-10 md:w-12 md:h-12 object-contain opacity-90 z-10"
                            />

                            {/* Rotating Man Icon - Top Right */}
                            <motion.img
                                src={manIcon}
                                alt="Man Icon"
                                initial={{ scale: 0.5, opacity: 0, x: 20 }}
                                whileInView={{ scale: 1, opacity: 1, x: 0 }}
                                transition={{ duration: 1, delay: 0.6 }}
                                className="absolute top-6 right-4 md:right-8 w-12 h-12 md:w-14 md:h-14 object-contain z-20 rotate-[12.25deg]"
                            />

                            {/* Background Card (Peeking Right) */}
                            <div className="absolute top-[35px] left-1/2 -translate-x-[46%] bg-white rounded-[8px] shadow-sm w-[260px] md:w-[320px] h-[140px] md:h-[160px] z-0  border border-gray-100"></div>

                            {/* Main Center Card (John Martin) */}
                            <motion.div
                                initial={{ y: 100, opacity: 0 }}
                                whileInView={{ y: 0, opacity: 1 }}
                                transition={{ duration: 0.8, ease: "easeOut" }}
                                className="absolute top-[47px] left-1/2 -translate-x-1/2 bg-white rounded-[8px] shadow-lg py-[16px] px-[14px] md:py-[20px] md:px-[16px] w-[260px] md:w-[320px] z-10 border border-gray-50 flex flex-col gap-[10px] md:gap-[12px]"
                            >
                                <div className="flex justify-between items-start">
                                    <div className="flex gap-[10px] md:gap-[12px] items-center">
                                        {/* Single Profile Avatar */}
                                        <div className="w-10 h-10 md:w-12 md:h-12 rounded-full overflow-hidden">
                                            <img src="https://i.pravatar.cc/150?img=68" alt="John Martin" className="w-full h-full object-cover" />
                                        </div>

                                        <div>
                                            <h4 className="font-semibold text-[#0F1729] text-[16px] md:text-[18px] leading-none font-sans">John Martin</h4>
                                            <p className="text-[#65758B] text-[10px] md:text-[12px]">4X Career Consultor</p>
                                        </div>
                                    </div>
                                    <span className="px-2 py-1 bg-white border border-gray-200 text-[#2463EB] text-[8px] md:text-[9px] font-semibold rounded-full shadow-sm">
                                        Top performer
                                    </span>
                                </div>

                                <div className="flex items-center gap-[6px] text-[10px] font-semibold">
                                    <span className="text-[#FBBF24]">★ 4.5/5</span>
                                    <span className="text-[#2463EB] font-bold">+1200 candidates placed</span>
                                </div>

                                <div className="flex justify-between items-end mt-2">
                                    <div className="space-y-[4px]">
                                        <div className="flex items-center gap-1.5">
                                            <div className="w-3.5 h-3.5 rounded-full bg-blue-600 flex items-center justify-center">
                                                <svg className="w-2 h-2 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}><path d="M5 13l4 4L19 7" /></svg>
                                            </div>
                                            <span className="text-[#0F1729] text-[10px] font-medium">Industry Expert</span>
                                        </div>
                                        <div className="flex items-center gap-1.5">
                                            <div className="w-3.5 h-3.5 rounded-full bg-blue-600 flex items-center justify-center">
                                                <svg className="w-2 h-2 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}><path d="M5 13l4 4L19 7" /></svg>
                                            </div>
                                            <span className="text-[#0F1729] text-[10px] font-medium">Top 10 Career Mentor</span>
                                        </div>
                                    </div>

                                    <button className="bg-[#2463EB] hover:bg-blue-700 text-white text-[10px] font-bold px-3 py-1.5 rounded-full shadow-md transition-colors">
                                        Consult Now
                                    </button>
                                </div>
                            </motion.div>
                        </div>

                        <div className="flex flex-col gap-4 mt-6 md:mt-10 items-start lg:flex-row lg:items-end lg:justify-between relative z-20">
                            <div>
                                <h3 className="mb-2 text-xl md:text-2xl font-bold text-[#0F1729]">1:1 Consultation</h3>
                                <p className="text-sm md:text-base text-[#65758B] max-w-[300px]">
                                    Get expert career guidance from professionals
                                </p>
                            </div>
                            <button className="flex h-[36px] md:h-[45px] w-full lg:w-auto px-4 md:px-6 items-center justify-center gap-[10px] border border-black bg-white text-[14px] md:text-[16px] font-bold leading-[28px] text-[#0F1729] shadow-[3px_3px_0px_0px_#000000] md:shadow-[4px_4px_0px_0px_#000000] transition-all hover:translate-x-[3px] hover:translate-y-[3px] hover:shadow-[2px_2px_0px_0px_#000000] rounded-[10px] whitespace-nowrap">
                                Consult Now
                            </button>
                        </div>
                    </div>

                </div>
            </div>
        </section >
    );
}
