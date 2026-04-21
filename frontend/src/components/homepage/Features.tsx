import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';

const worldmap = "https://res.cloudinary.com/dinjlr7se/image/upload/v1770091686/worldmap_tywkxp.png";
const roundedWorldMap = "https://res.cloudinary.com/dinjlr7se/image/upload/v1770091686/roundworldmap_q8hdgn.png";
const orangeCircle = "https://res.cloudinary.com/dinjlr7se/image/upload/v1770091685/orangecircle_xsmozh.png";
const blueSquare = "https://res.cloudinary.com/dinjlr7se/image/upload/v1770091684/bluesquare_swv1tm.png";
const bag = "https://res.cloudinary.com/dinjlr7se/image/upload/v1770091685/bag_jczke6.png";
const bell = "https://res.cloudinary.com/dinjlr7se/image/upload/v1770091684/bell_axbldc.png";
const microsoft = "https://res.cloudinary.com/dinjlr7se/image/upload/v1770091685/microsoft_ce4lpk.png";
const appleLogo = "https://res.cloudinary.com/dinjlr7se/image/upload/v1770091686/apple_pwoujd.png";
const resume = "https://res.cloudinary.com/dinjlr7se/image/upload/v1770091812/resume1_st4j0i.png";
const threeRows = "https://res.cloudinary.com/dinjlr7se/image/upload/v1770091684/3rows_iw6isr.png";
const fileImage = "https://res.cloudinary.com/dinjlr7se/image/upload/v1770091685/fileimage_vmjsr7.png";
const idCard = "https://res.cloudinary.com/dinjlr7se/image/upload/v1770091685/idcard_fdhyg2.png";
const manIcon = "https://res.cloudinary.com/dinjlr7se/image/upload/v1770091684/manicon_yw2lmq.png";

const resumeCover = "https://res.cloudinary.com/dinjlr7se/image/upload/v1770091812/resumecover_k9xmio.png";
const textBar = "https://res.cloudinary.com/dinjlr7se/image/upload/v1770091812/textbar_avi2vh.png";

export default function Features() {
    return (
        <section className="w-full bg-[#f8f7f2] py-12 md:py-20 px-4 md:px-8 lg:px-12 xl:px-16">
            <div className="container-responsive mx-auto max-w-[1400px] w-full xl:max-w-[1500px]">

                {/* Section Header */}
                <div className="mb-12 xl:mb-16 text-center flex flex-col items-center">
                    <div className="mb-6 inline-flex items-center gap-2 rounded-full bg-black px-4 py-1.5 md:px-5 md:py-2 xl:px-6 xl:py-2.5 text-xs md:text-sm xl:text-base font-semibold text-white">
                        <span>How panda work</span>
                        <svg className="h-3 w-3 md:h-4 md:w-4 xl:h-5 xl:w-5 text-white" fill="currentColor" viewBox="0 0 24 24">
                            <path d="M9.813 15.904L9 18.75l-.813-2.846a4.5 4.5 0 00-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 003.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 003.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 00-3.09 3.09zM18.259 8.715L18 9.75l-.259-1.035a2.25 2.25 0 00-1.24-1.24l-1.035-.259 1.035-.259a2.25 2.25 0 001.24-1.24l.259-1.035.259 1.035a2.25 2.25 0 001.24 1.24l1.035.259-1.035.259a2.25 2.25 0 00-1.24 1.24z" />
                        </svg>
                    </div>
                    <h2 className="font-semibold tracking-[-0.01em] text-[#0F1729] text-[clamp(1.15rem,3vw,3.2rem)] leading-[1.125]">
                        Sharpen Your AI Claws with Our <br className="hidden md:block" />
                        <span className="text-[#059669]">Panda-Powered</span> Ecosystem.
                    </h2>
                    <p className="mt-4 md:mt-6 xl:mt-8 text-[#65758B] text-base md:text-lg lg:text-xl xl:text-2xl font-medium px-4">
                        Comprehensive tools to accelerate your career journey
                    </p>
                </div>

                {/* 2x2 Grid Layout - Single column until 1024px, then 2 columns */}
                <div className="grid grid-cols-1 gap-6 md:gap-8 lg:grid-cols-2 xl:gap-10 w-full auto-rows-fr">

                    {/* Card 1: Job Match */}
                    <div className="group relative flex flex-col justify-between overflow-hidden rounded-[20px] xl:rounded-[24px] p-6 md:p-8 xl:p-10 shadow-sm transition-transform duration-300 ease-in-out hover:scale-[0.99] hover:shadow-lg bg-white min-h-[350px] md:min-h-[380px] lg:h-[380px] xl:h-[380px] lg:max-h-none xl:max-h-[380px]">
                        {/* Background box */}
                        <div className="absolute top-6 left-6 right-6 md:top-8 md:left-8 md:right-8 xl:top-10 xl:left-10 xl:right-10 h-[220px] md:h-[160px] lg:h-[190px] xl:h-[240px] bg-[#FFFCFA] rounded-[16px] xl:rounded-[20px] z-0 flex flex-col pointer-events-none"></div>

                        {/* Visualization Container */}
                        <div className="w-full relative mb-4 md:mb-6 lg:mb-1 xl:mb-2 z-10 flex items-center justify-center transform scale-90 sm:scale-100 md:scale-95 xl:scale-100 origin-center">
                            <div className="h-[200px] md:h-[150px] w-[280px] sm:w-[300px] lg:h-[170px] xl:w-[380px] xl:h-[220px] relative bg-white rounded-2xl xl:rounded-3xl shadow-[0px_0px_10px_rgba(0,0,0,0.05)] border border-gray-100 overflow-visible flex flex-col items-center pt-4 md:pt-4 xl:pt-6 top-4 md:top-4">
                                {/* Inner Job Card Header */}
                                <motion.div
                                    initial={{ y: -50, opacity: 0 }}
                                    whileInView={{ y: 0, opacity: 1 }}
                                    transition={{ duration: 0.9, ease: "easeOut" }}
                                    viewport={{ once: true }}
                                    className="w-full px-4 xl:px-6 flex flex-col z-0 relative"
                                >
                                    <div className="w-full flex justify-between items-center mb-3 xl:mb-5">
                                        {/* Left Group: Icon + Heading */}
                                        <div className="flex items-center gap-2 xl:gap-3">
                                            <div className="w-10 h-10 xl:w-14 xl:h-14 flex-shrink-0 flex items-center justify-center bg-transparent rounded-lg xl:rounded-xl">
                                                <img src={appleLogo} alt="Apple" className="w-6 h-6 xl:w-9 xl:h-9 object-contain" />
                                            </div>
                                            <div className="flex flex-col items-start gap-0.5 xl:gap-1">
                                                <h4 className="font-bold text-[#0F1729] text-xs xl:text-base leading-tight">AI Software Engineer</h4>
                                                <p className="text-[#65758B] text-[10px] xl:text-sm font-normal">Apple Inc</p>
                                            </div>
                                        </div>

                                        {/* Right Group: Score */}
                                        <div className="flex flex-col items-end gap-0.5 xl:gap-1">
                                            <div className="text-[#2463EB] font-bold text-lg xl:text-2xl leading-tight">95%</div>
                                            <div className="text-[#65758B] text-[9px] xl:text-xs font-medium text-right">Score Matched</div>
                                        </div>
                                    </div>
                                    <div className="w-full h-px bg-gray-100"></div>
                                </motion.div>

                                {/* Notifications Stack Container - Moved inside Card for better responsive scaling */}
                                <div className="notification-stack absolute top-[48%] xl:top-[50%] left-1/2 -translate-x-1/2 -translate-y-1/2 w-[85%] max-w-[200px] xl:max-w-[260px] z-20 origin-center">

                                    {/* Notification 1 (Top - Bag) */}
                                    <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[90%] bg-white rounded-lg xl:rounded-xl shadow-[0px_1px_4px_rgba(0,0,0,0.06)] flex items-center px-2 xl:px-4 py-1.5 xl:py-2.5 gap-1.5 xl:gap-2.5 z-10 border border-gray-50 scale-[0.85]">
                                        <div className="w-5 h-5 xl:w-8 xl:h-8 rounded-full bg-[#3B82F6] flex items-center justify-center flex-shrink-0">
                                            <img src={bag} alt="Bag" className="w-3 h-3 xl:w-5 xl:h-5 object-contain" />
                                        </div>
                                        <div className="flex flex-col min-w-0">
                                            <p className="font-semibold text-[#1E293B] text-[6px] xl:text-[9px] leading-tight">New Job Alert!</p>
                                            <p className="font-normal text-[#64748B] text-[5px] xl:text-[8px] truncate">got jobs, click explore</p>
                                        </div>
                                        <span className="ml-auto font-medium text-[#2463EB] text-[5px] xl:text-[8px] whitespace-nowrap">Now</span>
                                    </div>

                                    {/* Notification 2 (Middle - Microsoft) */}
                                    <div className="absolute top-[16px] xl:top-[28px] left-1/2 -translate-x-1/2 w-[95%] bg-white rounded-lg xl:rounded-xl shadow-[0px_2px_8px_rgba(0,0,0,0.08)] flex items-center px-2 xl:px-4 py-1.5 xl:py-2.5 gap-1.5 xl:gap-2.5 z-20 border border-gray-50 scale-[0.92]">
                                        <div className="w-5 h-5 xl:w-8 xl:h-8 rounded-full bg-white border border-gray-100 flex items-center justify-center flex-shrink-0">
                                            <img src={microsoft} alt="Microsoft" className="w-3 h-3 xl:w-5 xl:h-5 object-contain" />
                                        </div>
                                        <div className="flex flex-col min-w-0 flex-1">
                                            <p className="font-semibold text-[#1E293B] text-[6px] xl:text-[9px] leading-tight">New Job Alert!</p>
                                            <p className="font-normal text-[#64748B] text-[5px] xl:text-[8px] truncate">new position Microsoft...</p>
                                        </div>
                                        <span className="font-medium text-[#2463EB] text-[5px] xl:text-[8px] whitespace-nowrap">Now</span>
                                    </div>

                                    {/* Notification 3 (Bottom - Bell) */}
                                    <div className="absolute top-[34px] xl:top-[58px] left-1/2 -translate-x-1/2 w-full bg-white rounded-lg xl:rounded-xl shadow-[0px_4px_12px_rgba(0,0,0,0.1)] flex items-center pl-10 xl:pl-16 pr-2 xl:pr-4 py-2 xl:py-3 gap-1.5 xl:gap-2.5 z-30 border border-gray-50">
                                        <img src={bell} alt="Bell" className="absolute left-2 xl:left-4 top-[50%] -translate-y-1/2 w-6 h-6 xl:w-10 xl:h-10 object-contain" />
                                        <div className="flex flex-col min-w-0 flex-1">
                                            <p className="font-semibold text-[#1E293B] text-[7px] xl:text-[10px] leading-tight">New Job Alert!</p>
                                            <p className="font-normal text-[#64748B] text-[6px] xl:text-[9px] leading-snug mt-0.5">
                                                Lots of openings available! <span className="text-[#2463EB] font-bold cursor-pointer hover:underline">Apply</span>
                                            </p>
                                        </div>
                                        <span className="font-medium text-[#2463EB] text-[5px] xl:text-[8px] whitespace-nowrap">Now</span>
                                    </div>

                                    {/* AI Analysis Active Badge */}
                                    <div className="notification-badge absolute -right-2 xl:-right-4 top-[10px] xl:top-[15px] bg-white rounded-full shadow-[0px_2px_8px_rgba(0,0,0,0.08)] py-1 xl:py-2 px-2 xl:px-4 flex items-center gap-1 xl:gap-2 z-40 transform -rotate-12 border border-gray-50">
                                        <div className="w-2 h-2 xl:w-3 xl:h-3 rounded-full bg-[#22C55E]"></div>
                                        <span className="font-semibold text-[#0F1729] text-[7px] xl:text-[10px] whitespace-nowrap">AI Active</span>
                                    </div>
                                </div>
                            </div>

                            {/* Floating 3D Briefcase */}
                            <motion.div
                                initial={{ scale: 0, opacity: 0 }}
                                whileInView={{ scale: 1, opacity: 1 }}
                                transition={{ duration: 0.5, delay: 0.4 }}
                                className="absolute top-[20px] xl:top-[30px] right-2 sm:right-6 xl:right-10 w-12 h-12 md:w-14 md:h-14 xl:w-18 xl:h-18 z-50 drop-shadow-lg pointer-events-none"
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
                                className="absolute bottom-6 xl:bottom-10 right-6 xl:right-10 w-10 h-10 md:w-12 md:h-12 xl:w-16 xl:h-16 object-contain opacity-80 z-[60]"
                            />
                        </div>


                        <div className="flex flex-col gap-3 mt-4 md:mt-4 items-start lg:flex-row lg:items-end lg:justify-between lg:gap-4 xl:gap-6 relative z-20">
                            <div className="flex-1">
                                <h3 className="text-xl md:text-2xl lg:text-xl xl:text-2xl font-bold text-[#0F1729] leading-tight">Job Match</h3>
                                <p className="text-sm md:text-base lg:text-sm xl:text-base text-[#65758B] max-w-[300px] lg:max-w-[220px] xl:max-w-[280px] mt-1">
                                    AI-powered job matching to find your perfect role
                                </p>
                            </div>
                            <Link to="/job-match" className="flex h-[32px] md:h-[40px] lg:h-[36px] xl:h-[42px] w-auto px-3 md:px-5 lg:px-3 xl:px-5 items-center justify-center gap-[8px] xl:gap-[10px] border border-black bg-white text-[12px] md:text-[14px] lg:text-[12px] xl:text-[14px] font-bold leading-[24px] text-[#0F1729] shadow-[3px_3px_0px_0px_#000000] md:shadow-[4px_4px_0px_0px_#000000] xl:shadow-[5px_5px_0px_0px_#000000] transition-all hover:translate-x-[3px] hover:translate-y-[3px] hover:shadow-[2px_2px_0px_0px_#000000] rounded-[8px] xl:rounded-[10px] whitespace-nowrap flex-shrink-0">
                                View Jobs
                            </Link>
                        </div>

                    </div>

                    {/* Card 2: Immigration Support */}
                    <div className="group relative flex flex-col justify-between overflow-hidden rounded-[20px] xl:rounded-[24px] bg-white p-6 md:p-8 xl:p-10 shadow-sm transition-transform duration-300 ease-in-out hover:scale-[0.99] hover:shadow-lg min-h-[350px] md:min-h-[380px] lg:h-[380px] xl:h-[380px] lg:max-h-none xl:max-h-[380px]">
                        <div className="absolute top-6 left-6 right-6 md:top-8 md:left-8 md:right-8 xl:top-10 xl:left-10 xl:right-10 h-[220px] md:h-[160px] lg:h-[190px] xl:h-[240px] bg-[#FFFCFA] rounded-[16px] xl:rounded-[20px] z-0 flex flex-col pointer-events-none"></div>
                        <div className="h-[200px] md:h-[150px] lg:h-[170px] xl:h-[220px] w-full relative flex items-center justify-center mb-6 md:mb-6 lg:mb-1 xl:mb-2 z-10">

                            <img src={worldmap} alt="Immigration World Map" className="w-[90%] xl:w-[85%] h-full object-contain opacity-60" />

                            {/* Decorative Background/Inverted World Map */}
                            <motion.div
                                initial={{ scale: 0, opacity: 0 }}
                                whileInView={{ scale: 1, opacity: 1 }}
                                transition={{ duration: 0.5, delay: 0.2 }}
                                className="absolute top-6 xl:top-10 right-4 sm:right-10 md:right-16 xl:right-24 w-10 h-10 md:w-16 md:h-16 xl:w-20 xl:h-20 z-20"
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
                                className="absolute top-8 xl:top-12 left-4 sm:left-8 xl:left-12 w-10 h-10 md:w-12 md:h-12 xl:w-16 xl:h-16 object-contain"
                            />

                            {/* Icon Group (Right) Orange Circle */}
                            <motion.img
                                src={orangeCircle}
                                alt="Orange Circle"
                                initial={{ x: 50, opacity: 0 }}
                                whileInView={{ x: 0, opacity: 1 }}
                                transition={{ duration: 0.8, delay: 0.3 }}
                                className="absolute bottom-6 xl:bottom-10 right-4 sm:right-6 xl:right-10 w-10 h-10 md:w-12 md:h-12 xl:w-16 xl:h-16 object-contain opacity-80 z-[60]"
                            />
                        </div>

                        <div className="flex flex-col gap-3 mt-4 md:mt-4 items-start lg:flex-row lg:items-end lg:justify-between lg:gap-4 xl:gap-6 relative z-20">
                            <div className="flex-1">
                                <h3 className="text-xl md:text-2xl lg:text-lg xl:text-2xl font-bold text-[#0F1729] leading-tight whitespace-nowrap">Immigration Support</h3>
                                <p className="text-sm md:text-base lg:text-sm xl:text-base text-[#65758B] max-w-[300px] lg:max-w-[220px] xl:max-w-[280px] mt-1">
                                    Check how your resume performs with ATS systems
                                </p>
                            </div>
                            <Link to="/ats-score-checker" className="flex h-[32px] md:h-[40px] lg:h-[36px] xl:h-[42px] w-auto px-3 md:px-5 lg:px-3 xl:px-5 items-center justify-center gap-[8px] xl:gap-[10px] border border-black bg-white text-[12px] md:text-[14px] lg:text-[12px] xl:text-[14px] font-bold leading-[24px] text-[#0F1729] shadow-[2px_2px_0px_0px_#000000] md:shadow-[3px_3px_0px_0px_#000000] xl:shadow-[4px_4px_0px_0px_#000000] transition-all hover:translate-x-[2px] hover:translate-y-[2px] hover:shadow-[1px_1px_0px_0px_#000000] rounded-[8px] xl:rounded-[10px] whitespace-nowrap flex-shrink-0">
                                View Details
                            </Link>
                        </div>
                    </div>

                    {/* Card 3: Resume Builder */}
                    <div className="group relative flex flex-col justify-between overflow-hidden rounded-[20px] xl:rounded-[24px] bg-white p-6 md:p-8 xl:p-10 shadow-sm transition-transform duration-300 ease-in-out hover:scale-[0.99] hover:shadow-lg min-h-[350px] md:min-h-[380px] lg:h-[380px] xl:h-[380px] lg:max-h-none xl:max-h-[380px]">
                        <div className="absolute top-6 left-6 right-6 md:top-8 md:left-8 md:right-8 xl:top-10 xl:left-10 xl:right-10 h-[220px] md:h-[160px] lg:h-[190px] xl:h-[240px] bg-[#FFFCFA] rounded-[16px] xl:rounded-[20px] z-0 flex flex-col pointer-events-none"></div>
                        <div className="h-[200px] md:h-[150px] lg:h-[170px] xl:h-[220px] w-full relative bg-white/50 rounded-2xl mb-6 md:mb-6 overflow-hidden flex items-center justify-center transform scale-90 sm:scale-100">

                            {/* Blue Square - Top Left */}
                            <motion.img
                                src={blueSquare}
                                alt="Blue Square"
                                initial={{ y: -50, opacity: 0 }}
                                whileInView={{ y: 0, opacity: 0.8 }}
                                transition={{ duration: 0.8 }}
                                className="absolute top-4 lg:top-5 xl:top-6 left-3 md:left-4 lg:left-5 xl:left-6 w-8 h-8 md:w-9 md:h-9 lg:w-10 lg:h-10 xl:w-12 xl:h-12 opacity-80 z-0 -rotate-12"
                            />

                            {/* Center Resume Area */}
                            {/* Center Resume Area - Adjusted size and position to prevent clipping */}
                            <div className="relative z-10 w-[130px] md:w-[110px] lg:w-[130px] xl:w-[150px] flex items-center justify-center">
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
                                        <div className="w-[130px] md:w-[110px] lg:w-[130px] xl:w-[150px] h-full relative">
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
                                        className="absolute top-0 -left-12 md:-left-12 lg:-left-12 xl:-left-16 w-20 md:w-20 lg:w-20 xl:w-24 object-contain drop-shadow-md z-30 bg-white rounded-lg xl:rounded-xl p-1 xl:p-2"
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
                                className="absolute right-6 md:right-8 lg:right-10 xl:right-14 top-1/2 translate-y-4 lg:translate-y-5 xl:translate-y-6 w-28 md:w-28 lg:w-32 xl:w-38 object-contain drop-shadow-sm z-30"
                            />

                            {/* Orange Circle - Bottom Right */}
                            <motion.img
                                src={orangeCircle}
                                alt="Orange Circle"
                                initial={{ x: 50, opacity: 0 }}
                                whileInView={{ x: 0, opacity: 1 }}
                                transition={{ duration: 0.8, delay: 0.2 }}
                                className="absolute bottom-6 md:bottom-6 lg:bottom-5 xl:bottom-6 right-4 md:right-6 lg:right-5 xl:right-6 w-10 h-10 md:w-12 md:h-12 lg:w-11 lg:h-11 xl:w-12 xl:h-12 object-contain opacity-80 z-0"
                            />

                            {/* File Image - Top Right */}
                            <motion.img
                                src={fileImage}
                                alt="File"
                                initial={{ scale: 0.5, opacity: 0, x: 20 }}
                                whileInView={{ scale: 1, opacity: 1, x: 0 }}
                                transition={{ duration: 1, delay: 0.6 }}
                                className="absolute top-6 md:top-6 lg:top-5 xl:top-6 right-4 md:right-6 lg:right-6 xl:right-8 z-20 w-16 h-16 md:w-16 md:h-16 lg:w-16 lg:h-16 xl:w-20 xl:h-20 object-contain rotate-[12.25deg]"
                            />
                        </div>

                        <div className="flex flex-col gap-3 mt-4 md:mt-4 items-start lg:flex-row lg:items-end lg:justify-between lg:gap-4 xl:gap-6 relative z-20">
                            <div className="flex-1">
                                <h3 className="text-xl md:text-2xl lg:text-xl xl:text-2xl font-bold text-[#0F1729] leading-tight">Resume Builder</h3>
                                <p className="text-sm md:text-base lg:text-sm xl:text-base text-[#65758B] max-w-[300px] lg:max-w-[220px] xl:max-w-[280px] mt-1">
                                    Create professional resumes in minutes
                                </p>
                            </div>
                            <Link to="/ai-resume-builder" className="flex h-[32px] md:h-[40px] lg:h-[36px] xl:h-[42px] w-auto px-3 md:px-5 lg:px-3 xl:px-5 items-center justify-center gap-[8px] xl:gap-[10px] border border-black bg-white text-[12px] md:text-[14px] lg:text-[12px] xl:text-[14px] font-bold leading-[24px] text-[#0F1729] shadow-[3px_3px_0px_0px_#000000] md:shadow-[4px_4px_0px_0px_#000000] xl:shadow-[5px_5px_0px_0px_#000000] transition-all hover:translate-x-[3px] hover:translate-y-[3px] hover:shadow-[2px_2px_0px_0px_#000000] rounded-[8px] xl:rounded-[10px] whitespace-nowrap flex-shrink-0">
                                Build Now
                            </Link>
                        </div>
                    </div>

                    {/* Card 4: 1:1 Expert Consultation */}
                    <div className="group relative flex flex-col justify-between overflow-hidden rounded-[20px] xl:rounded-[24px] bg-white p-6 md:p-8 xl:p-10 shadow-sm transition-transform duration-300 ease-in-out hover:scale-[0.99] hover:shadow-lg min-h-[350px] md:min-h-[380px] lg:h-[380px] xl:h-[380px] lg:max-h-none xl:max-h-[380px]">

                        {/* Background box */}
                        <div className="absolute top-6 left-6 right-6 md:top-8 md:left-8 md:right-8 xl:top-10 xl:left-10 xl:right-10 h-[220px] md:h-[160px] lg:h-[190px] xl:h-[240px] bg-[#FFFCFA] rounded-[16px] xl:rounded-[20px] z-0 flex flex-col pointer-events-none"></div>

                        {/* Visual container */}
                        <div className="h-[200px] md:h-[150px] lg:h-[170px] xl:h-[220px] w-full relative bg-white/50 rounded-2xl mb-6 md:mb-6 flex items-center justify-center transform scale-90 sm:scale-100">

                            {/* Blue Square - Top Left */}
                            <motion.img
                                src={blueSquare}
                                alt="Shape"
                                initial={{ y: -50, opacity: 0 }}
                                whileInView={{ y: 0, opacity: 0.8 }}
                                transition={{ duration: 0.8 }}
                                className="absolute top-1 md:top-1 lg:top-6 xl:top-8 left-4 md:left-8 lg:left-7 xl:left-10 w-12 h-12 md:w-14 md:h-14 lg:w-12 lg:h-12 xl:w-16 xl:h-16 opacity-80 -rotate-12 z-0"
                            />

                            {/* ID Card (Green User Icon) - Bottom Left */}
                            <motion.img
                                src={idCard}
                                alt="Green Icon"
                                initial={{ y: 50, scale: 0.5, opacity: 0 }}
                                whileInView={{ y: 0, scale: 1.5, opacity: 1 }}
                                transition={{ type: "spring", stiffness: 100, damping: 20, delay: 0.2 }}
                                className="absolute top-[60%] -translate-y-1/2 left-2 md:left-4 lg:left-5 xl:left-7 w-16 h-16 md:w-20 md:h-20 lg:w-16 lg:h-16 xl:w-20 xl:h-20 object-contain z-0"
                            />

                            {/* Orange Circle - Bottom Right */}
                            <motion.img
                                src={orangeCircle}
                                alt="Orange Circle"
                                initial={{ x: 50, opacity: 0 }}
                                whileInView={{ x: 0, opacity: 1 }}
                                transition={{ duration: 0.8, delay: 0.3 }}
                                className="absolute bottom-0 md:-bottom-8 xl:bottom-10 right-4 md:right-8 xl:right-10 w-10 h-10 md:w-12 md:h-12 xl:w-16 xl:h-16 object-contain opacity-90 z-10"
                            />

                            {/* Rotating Man Icon - Top Right */}
                            <motion.img
                                src={manIcon}
                                alt="Man Icon"
                                initial={{ scale: 0.5, opacity: 0, x: 20 }}
                                whileInView={{ scale: 1, opacity: 1, x: 0 }}
                                transition={{ duration: 1, delay: 0.6 }}
                                className="absolute top-6 md:top-6 lg:top-6 xl:top-8 right-4 md:right-8 lg:right-7 xl:right-10 w-12 h-12 md:w-14 md:h-14 lg:w-12 lg:h-12 xl:w-16 xl:h-16 object-contain z-20 rotate-[12.25deg]"
                            />

                            {/* Background Card (Peeking Right) */}
                            <div className="absolute top-[35px] xl:top-[35px] left-1/2 -translate-x-[46%] bg-white rounded-[8px] xl:rounded-[12px] shadow-sm w-[260px] md:w-[260px] lg:w-[280px] xl:w-[340px] h-[140px] md:h-[140px] lg:h-[95px] xl:h-[115px] z-0 border border-gray-100"></div>

                            {/* Main Center Card (John Martin) */}
                            <motion.div
                                initial={{ y: 100, opacity: 0 }}
                                whileInView={{ y: 0, opacity: 1 }}
                                transition={{ duration: 0.8, ease: "easeOut" }}
                                className="absolute top-[47px] md:top-[38px] lg:top-[47px] xl:top-[48px] left-1/2 -translate-x-1/2 bg-white rounded-[8px] xl:rounded-[12px] shadow-lg py-[16px] px-[14px] md:py-[18px] md:px-[14px] lg:py-[14px] lg:px-[12px] xl:py-[18px] xl:px-[14px] w-[260px] md:w-[260px] lg:w-[240px] xl:w-[300px] z-30 border border-gray-50 flex flex-col gap-[10px] md:gap-[10px] lg:gap-[9px] xl:gap-[11px]"
                            >
                                <div className="flex justify-between items-start">
                                    <div className="flex gap-[10px] md:gap-[12px] lg:gap-[9px] xl:gap-[11px] items-center">
                                        {/* Single Profile Avatar */}
                                        <div className="w-10 h-10 md:w-12 md:h-12 lg:w-9 lg:h-9 xl:w-11 xl:h-11 rounded-full overflow-hidden">
                                            <img src="https://res.cloudinary.com/dinjlr7se/image/upload/v1770027344/man_pvrvbi.jpg" alt="John Martin" className="w-full h-full object-cover" />
                                        </div>

                                        <div>
                                            <h4 className="font-semibold text-[#0F1729] text-[16px] md:text-[18px] lg:text-[14px] xl:text-[17px] leading-none font-sans">John Martin</h4>
                                            <p className="text-[#65758B] text-[10px] md:text-[12px] lg:text-[9px] xl:text-[11px]">4X Career Consultor</p>
                                        </div>
                                    </div>
                                    <span className="px-2 py-1 md:px-2 md:py-1 lg:px-2 lg:py-0.5 xl:px-2.5 xl:py-1 bg-white border border-gray-200 text-[#2463EB] text-[8px] md:text-[9px] lg:text-[7px] xl:text-[9px] font-semibold rounded-full shadow-sm">
                                        Top performer
                                    </span>
                                </div>

                                <div className="flex items-center gap-[6px] text-[10px] font-semibold">
                                    <span className="text-[#FBBF24]">â˜… 4.5/5</span>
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

                        <div className="flex flex-col gap-3 mt-4 md:mt-4 items-start lg:flex-row lg:items-end lg:justify-between lg:gap-4 xl:gap-6 relative z-20">
                            <div className="flex-1">
                                <h3 className="text-xl md:text-2xl lg:text-xl xl:text-2xl font-bold text-[#0F1729] leading-tight whitespace-nowrap">1:1 Consultation</h3>
                                <p className="text-sm md:text-base lg:text-sm xl:text-base text-[#65758B] max-w-[300px] lg:max-w-[220px] xl:max-w-[280px] mt-1">
                                    Get expert career guidance from professionals
                                </p>
                            </div>
                            <Link to="/consultation-landing" className="flex h-[32px] md:h-[40px] lg:h-[36px] xl:h-[42px] w-auto px-3 md:px-5 lg:px-3 xl:px-5 items-center justify-center gap-[8px] xl:gap-[10px] border border-black bg-white text-[12px] md:text-[14px] lg:text-[12px] xl:text-[14px] font-bold leading-[24px] text-[#0F1729] shadow-[3px_3px_0px_0px_#000000] md:shadow-[4px_4px_0px_0px_#000000] xl:shadow-[5px_5px_0px_0px_#000000] transition-all hover:translate-x-[3px] hover:translate-y-[3px] hover:shadow-[2px_2px_0px_0px_#000000] rounded-[8px] xl:rounded-[10px] whitespace-nowrap flex-shrink-0">
                                Consult Now
                            </Link>
                        </div>
                    </div>

                </div>
            </div>
        </section >
    );
}
