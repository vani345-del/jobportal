import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import rightFallingPanda from '../../assets/homepage/rightfallingpanda.png';
import magicIcon from '../../assets/homepage/magicicon.png';
import bag from '../../assets/homepage/bag.png';

// Cloudinary Images
const firstSwap = "https://res.cloudinary.com/dinjlr7se/image/upload/v1770108646/first_swap_g3rc0q.png";
const jobSearch = "https://res.cloudinary.com/dinjlr7se/image/upload/v1770108645/job_search_ye0vy6.png";
const bell = "https://res.cloudinary.com/dinjlr7se/image/upload/v1770108644/bell_wgx8im.png";
const microsoft = "https://res.cloudinary.com/dinjlr7se/image/upload/v1770108645/microsoft_iiipz6.png";
const rollImage = "https://res.cloudinary.com/dinjlr7se/image/upload/v1770109153/roll_p20arv.png";
const uploadIcon = "https://res.cloudinary.com/dinjlr7se/image/upload/v1770109624/resumeReview_qapakx.png";

// Imports for Step 2 Custom UI
import appleIcon from '../../assets/homepage/apple.png';
import resumePreview from '../../assets/homepage/resume1.png';
import aiAssistant from '../../assets/homepage/aiassestent.png';

// Cloudinary Custom UI Images
const facebookIcon = "https://res.cloudinary.com/dinjlr7se/image/upload/v1770108644/facebook_ynuvd2.png";
const amazonIcon = "https://res.cloudinary.com/dinjlr7se/image/upload/v1770108644/amazon_nedosh.png";
const netflixIcon = "https://res.cloudinary.com/dinjlr7se/image/upload/v1770108645/netflix_fyfknf.png";
const googleIcon = "https://res.cloudinary.com/dinjlr7se/image/upload/v1770108645/google_on4aiu.png";
const benchmark = "https://res.cloudinary.com/dinjlr7se/image/upload/v1770108645/benchmark_ydwhql.png";
const keywordStats = "https://res.cloudinary.com/dinjlr7se/image/upload/v1770108645/keyword_l0gzmo.png";

interface ResumeUploadProcessProps {
    bgColor?: string;
}

export default function ResumeUploadProcess({ bgColor = "bg-[#10B981]" }: ResumeUploadProcessProps) {
    const [activeStep, setActiveStep] = useState(1);

    // Auto-cycle steps
    useEffect(() => {
        const interval = setInterval(() => {
            setActiveStep((prev) => (prev === 3 ? 1 : prev + 1));
        }, 4000);
        return () => clearInterval(interval);
    }, []);

    const steps = [
        {
            id: 1,
            title: "01. Upload Resume for Review",
            description: "Start by uploading your existing resume or create a new one from scratch.",
            icon: uploadIcon,
            image: firstSwap,
            customIcon: false
        },
        {
            id: 2,
            title: "02 . The Polish Paw Resume",
            description: "FAANG—company—approved resume, structured to meet top-tier hiring standards",
            icon: magicIcon,
            image: null, // Custom Render
            customIcon: true
        },
        {
            id: 3,
            title: "03. Get Hired by Top Companies",
            description: "Competitive compensation packages reaching $150,000 for top-tier candidates.",
            icon: jobSearch,
            image: rollImage,
            customIcon: false
        }
    ];

    return (
        <section className={`w-full ${bgColor} pt-8 pb-10 md:pt-12 md:pb-12 lg:pt-14 lg:pb-14 xl:pt-16 xl:pb-16 2xl:pt-48 2xl:pb-32 px-4 md:px-6 lg:px-8 xl:px-10 2xl:px-16 relative overflow-visible`}>
            {/* Panda Decoration (Top Left) - Animated Falling/Swinging */}
            {/* Panda Decoration (Top Left) - Animated Falling/Swinging */}
            <div className="absolute -top-4 md:-top-8 lg:-top-12 xl:-top-16 2xl:-top-40 left-0 w-[80px] md:w-[140px] lg:w-[200px] xl:w-[260px] 2xl:w-[580px] z-10 pointer-events-none animate-swing origin-top-left">
                <img src={rightFallingPanda} alt="Playful Panda" className="w-full h-auto" />
            </div>

            <div className="container-responsive mx-auto max-w-[1100px] lg:max-w-[1200px] xl:max-w-[1300px] 2xl:max-w-[2000px] relative z-20">
                {/* Header Section */}
                <div className="text-center mb-6 md:mb-8 lg:mb-10 xl:mb-12 2xl:mb-24 flex flex-col items-center">
                    <div className="mb-3 lg:mb-3.5 xl:mb-4 2xl:mb-8 inline-flex items-center gap-1.5 lg:gap-2 xl:gap-2 rounded-full bg-[#1e293b] px-2.5 lg:px-3 xl:px-3.5 2xl:px-6 py-1 lg:py-1.25 xl:py-1.5 2xl:py-2.5 text-[10px] lg:text-xs xl:text-xs 2xl:text-base font-semibold text-white shadow-lg border border-white/10">
                        <span>Whats Panda active</span>
                        <div className="flex items-center gap-1 lg:gap-1 xl:gap-1 opacity-70">
                            {/* Animated Signal Icon */}
                            <motion.span
                                animate={{ opacity: [0.4, 1, 0.4] }}
                                transition={{ duration: 1.5, repeat: Infinity, delay: 0 }}
                                className="w-1 h-1 lg:w-1 lg:h-1 xl:w-1 xl:h-1 2xl:w-2 2xl:h-2 bg-white rounded-full"
                            />
                            <motion.span
                                animate={{ opacity: [0.4, 1, 0.4] }}
                                transition={{ duration: 1.5, repeat: Infinity, delay: 0.2 }}
                                className="w-1.5 h-1.5 lg:w-1.5 lg:h-1.5 xl:w-1.5 xl:h-1.5 2xl:w-2.5 2xl:h-2.5 bg-white rounded-full bg-transparent border border-white"
                            />
                            <motion.span
                                animate={{ opacity: [0.4, 1, 0.4] }}
                                transition={{ duration: 1.5, repeat: Infinity, delay: 0.4 }}
                                className="w-2 h-2 lg:w-2 lg:h-2 xl:w-2 xl:h-2 2xl:w-3.5 2xl:h-3.5 bg-white rounded-full bg-transparent border border-white"
                            />
                        </div>
                    </div>

                    <h2 className="font-semibold tracking-[-0.01em] text-white text-[clamp(1.15rem,3vw,3.2rem)] 2xl:text-[clamp(3.5rem,4vw,6rem)] leading-[1.125] mb-2 lg:mb-3 xl:mb-3 2xl:mb-6 px-2">
                        Check your resume's ATS score<br />
                        with Panda's <span className="text-[#0F1729]">smart scan</span> 🐼
                    </h2>

                    <p className="text-white/90 text-xs md:text-sm lg:text-sm xl:text-base 2xl:text-2xl max-w-lg lg:max-w-xl xl:max-w-2xl 2xl:max-w-4xl text-center font-medium px-4">
                        Personalized AI coaching to scale your career canopy. Stop wandering the woods. Step into a smarter ecosystem
                    </p>
                </div>

                {/* Main Content (2 Cols) */}
                <div className="flex flex-col lg:flex-row items-center gap-6 lg:gap-10 xl:gap-12 2xl:gap-32">

                    {/* Left Column: Dynamic Image with Animation */}
                    <div className="w-full lg:w-1/2 relative h-[280px] md:h-[340px] lg:h-[380px] xl:h-[420px] 2xl:h-[720px] flex items-center justify-center">
                        <AnimatePresence mode='wait'>
                            <motion.div
                                key={activeStep}
                                initial={{ opacity: 0, x: -20, scale: 0.95 }}
                                animate={{ opacity: 1, x: 0, scale: 1 }}
                                exit={{ opacity: 0, x: 20, scale: 0.95 }}
                                transition={{ duration: 0.5 }}
                                className="relative w-full h-full z-10"
                            >
                                {/* Image Wrapper - Conditional Rendering */}
                                <div className="w-full h-full rounded-2xl md:rounded-2xl lg:rounded-[24px] xl:rounded-[28px] 2xl:rounded-[48px] overflow-hidden shadow-2xl bg-white border border-white/10 relative z-0 flex items-center justify-center">

                                    {(activeStep === 1 || activeStep === 3) && (
                                        <img
                                            src={steps[activeStep - 1].image || ''}
                                            alt={`Step ${activeStep}`}
                                            className={`w-full h-full ${activeStep === 1 ? 'object-cover' : 'object-contain p-4 md:p-8 bg-white'}`}
                                        />
                                    )}

                                    {activeStep === 2 && (
                                        // Step 2 Custom UI
                                        <div className="w-full h-full bg-[#E0F2FE] relative p-2 md:p-4 lg:p-5 xl:p-6 2xl:p-12 flex flex-col justify-center overflow-hidden">
                                            {/* Background Pattern */}
                                            <div className="absolute inset-0 bg-[linear-gradient(rgba(16,185,129,0.05)_1px,transparent_1px),linear-gradient(90deg,rgba(16,185,129,0.05)_1px,transparent_1px)] bg-[size:20px_20px] pointer-events-none"></div>

                                            <div className="bg-white rounded-lg lg:rounded-xl xl:rounded-2xl shadow-xl border border-gray-100 p-2.5 md:p-3.5 lg:p-4 xl:p-4.5 2xl:p-9 relative z-10 max-w-[280px] lg:max-w-[340px] xl:max-w-[380px] 2xl:max-w-[640px] mx-auto w-full transform scale-100 transition-transform">
                                                {/* Companies Header */}
                                                <div className="flex items-center gap-1.5 md:gap-2 lg:gap-2 xl:gap-2.5 mb-2 md:mb-3 lg:mb-3 xl:mb-4 2xl:mb-8">
                                                    <div className="flex -space-x-1 lg:-space-x-1.5 xl:-space-x-1.5">
                                                        <img src={facebookIcon} className="w-4 h-4 md:w-5 md:h-5 lg:w-5 lg:h-5 xl:w-6 xl:h-6 2xl:w-11 2xl:h-11 rounded-full border-2 border-white" alt="FB" />
                                                        <img src={amazonIcon} className="w-4 h-4 md:w-5 md:h-5 lg:w-5 lg:h-5 xl:w-6 xl:h-6 2xl:w-11 2xl:h-11 rounded-full border-2 border-white bg-white object-contain p-0.5" alt="Amz" />
                                                        <img src={appleIcon} className="w-4 h-4 md:w-5 md:h-5 lg:w-5 lg:h-5 xl:w-6 xl:h-6 2xl:w-11 2xl:h-11 rounded-full border-2 border-white bg-black p-0.5" alt="Apl" />
                                                        <img src={netflixIcon} className="w-4 h-4 md:w-5 md:h-5 lg:w-5 lg:h-5 xl:w-6 xl:h-6 2xl:w-11 2xl:h-11 rounded-full border-2 border-white bg-black object-contain" alt="Nflx" />
                                                        <img src={googleIcon} className="w-4 h-4 md:w-5 md:h-5 lg:w-5 lg:h-5 xl:w-6 xl:h-6 2xl:w-11 2xl:h-11 rounded-full border-2 border-white bg-white object-contain p-0.5" alt="Ggl" />
                                                    </div>
                                                    <span className="text-[8px] md:text-[9px] lg:text-[9px] xl:text-[10px] 2xl:text-base font-semibold text-gray-700 truncate">• john_resume.Pdf</span>
                                                </div>

                                                <div className="flex gap-1.5 md:gap-2 lg:gap-2.5 xl:gap-3 2xl:gap-6">
                                                    {/* Resume Preview */}
                                                    <div className="w-[45%] relative shadow-md rounded-lg overflow-hidden border border-gray-100 h-fit">
                                                        <img src={resumePreview} alt="Resume" className="w-full h-auto object-cover opacity-90" />
                                                    </div>

                                                    {/* Stats Column */}
                                                    <div className="w-[55%] flex flex-col gap-1 md:gap-1.5 lg:gap-1.5 xl:gap-2">
                                                        {/* AI Assistant */}
                                                        <motion.img
                                                            initial={{ scale: 0.9, opacity: 0 }}
                                                            animate={{ scale: 1, opacity: 1 }}
                                                            transition={{ delay: 0.2 }}
                                                            src={aiAssistant}
                                                            alt="AI Assistant"
                                                            className="w-full rounded-lg lg:rounded-xl shadow-sm border border-blue-50"
                                                        />

                                                        <div className="flex gap-1.5 lg:gap-1.5 xl:gap-2 items-center">
                                                            {/* Benchmark */}
                                                            <div className="w-1/2 flex flex-col items-center">
                                                                <img src={benchmark} alt="Benchmark" className="w-7 h-7 md:w-8 md:h-8 lg:w-9 lg:h-9 xl:w-10 xl:h-10 2xl:w-20 2xl:h-20 object-contain" />
                                                                <span className="text-[7px] md:text-[8px] lg:text-[8px] xl:text-[9px] 2xl:text-sm font-bold text-gray-700 mt-0.5">92%</span>
                                                                <span className="text-[6px] lg:text-[7px] xl:text-[7px] 2xl:text-[10px] text-gray-500">Benchmark</span>
                                                            </div>

                                                            {/* Keyword */}
                                                            <motion.div
                                                                initial={{ x: 20, opacity: 0 }}
                                                                animate={{ x: 0, opacity: 1 }}
                                                                transition={{ delay: 0.4 }}
                                                                className="w-1/2"
                                                            >
                                                                <img src={keywordStats} alt="Keywords" className="w-full rounded-lg lg:rounded-[10px] shadow-sm" />
                                                            </motion.div>
                                                        </div>
                                                    </div>
                                                </div>

                                                {/* View Result Button */}
                                                <button className="w-full mt-2 md:mt-3 lg:mt-3 xl:mt-4 2xl:mt-8 bg-[#166534] text-white text-[9px] md:text-[10px] lg:text-[10px] xl:text-xs 2xl:text-lg font-bold py-1.5 md:py-1.5 lg:py-2 xl:py-2 2xl:py-3.5 rounded-md lg:rounded-lg xl:rounded-lg shadow-md hover:bg-[#15803d]">
                                                    View Result
                                                </button>

                                                {/* Floating Badges */}
                                                <motion.div
                                                    initial={{ y: 20, opacity: 0 }}
                                                    animate={{ y: 0, opacity: 1 }}
                                                    transition={{ delay: 0.5 }}
                                                    className="absolute -bottom-1.5 -left-1.5 md:-bottom-2 md:-left-2 lg:-bottom-2.5 lg:-left-2.5 xl:-bottom-3 xl:-left-3 2xl:-bottom-6 2xl:-left-6 bg-white rounded-lg lg:rounded-xl xl:rounded-xl shadow-[0px_8px_16px_rgba(0,0,0,0.1)] p-1 md:p-1.5 lg:p-1.5 xl:p-2 2xl:p-5 border border-gray-100 flex flex-col items-center scale-75 md:scale-80 xl:scale-85"
                                                >
                                                    <span className="text-[6px] md:text-[7px] lg:text-[7px] xl:text-[8px] 2xl:text-sm text-gray-500 font-semibold uppercase">ATS Score</span>
                                                    <div className="text-sm md:text-base lg:text-base xl:text-lg 2xl:text-4xl font-bold text-green-600 flex items-center">
                                                        <span className="text-lg mr-1">↑</span>62%
                                                    </div>
                                                </motion.div>
                                            </div>
                                        </div>
                                    )}
                                </div>

                                {/* Step 1 Overlay Card (Only visible on Step 1) */}
                                {activeStep === 1 && (
                                    <motion.div
                                        initial={{ y: 20, opacity: 0 }}
                                        animate={{ y: 0, opacity: 1 }}
                                        transition={{ delay: 0.3 }}
                                        className="absolute bottom-3 right-2 md:bottom-6 md:right-2 lg:-right-12 xl:-right-16 2xl:-right-40 w-[120px] md:w-[150px] lg:w-[170px] xl:w-[190px] 2xl:w-[360px] bg-white rounded-lg lg:rounded-xl xl:rounded-2xl p-2 md:p-2.5 lg:p-3 xl:p-3.5 2xl:p-7 shadow-[0px_20px_40px_rgba(0,0,0,0.2)] z-30"
                                    >
                                        <h4 className="font-bold text-[#0F1729] mb-1 md:mb-1.5 lg:mb-1.5 xl:mb-2 2xl:mb-5 text-[9px] md:text-[10px] lg:text-xs xl:text-xs 2xl:text-lg">Upload Resume</h4>
                                        <div className="border-2 border-dashed border-gray-200 rounded-lg lg:rounded-lg xl:rounded-xl p-1.5 md:p-2 lg:p-2.5 xl:p-3 2xl:p-6 flex flex-col items-center justify-center text-center bg-gray-50 mb-1.5 lg:mb-2 xl:mb-2.5 2xl:mb-5">
                                            <svg className="w-3.5 h-3.5 md:w-4 md:h-4 lg:w-4 lg:h-4 xl:w-5 xl:h-5 2xl:w-10 2xl:h-10 text-gray-400 mb-0.5 md:mb-1 lg:mb-1 xl:mb-1.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
                                            </svg>
                                            <p className="text-[7px] md:text-[8px] lg:text-[8px] xl:text-[9px] 2xl:text-sm text-gray-500 leading-relaxed max-w-[100px] lg:max-w-[120px] xl:max-w-[140px] 2xl:max-w-[220px]">
                                                Browse and chose the files you want to upload
                                            </p>
                                        </div>
                                        <div className="flex justify-center">
                                            <button className="w-5 h-5 md:w-6 md:h-6 lg:w-6 lg:h-6 xl:w-7 xl:h-7 2xl:w-12 2xl:h-12 bg-[#10B981] rounded-md lg:rounded-lg xl:rounded-lg flex items-center justify-center text-white hover:bg-[#059669] transition-colors shadow-lg">
                                                <svg className="w-3 h-3 md:w-3.5 md:h-3.5 lg:w-3.5 lg:h-3.5 xl:w-4 xl:h-4 2xl:w-7 2xl:h-7" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                                                </svg>
                                            </button>
                                        </div>
                                    </motion.div>
                                )}
                                {/* Step 3 Notification Overlay (Only visible on Step 3) */}
                                {activeStep === 3 && (
                                    <div className="absolute top-4 right-4 md:top-6 md:right-6 lg:top-7 lg:right-7 xl:top-8 xl:right-8 2xl:top-10 2xl:right-10 z-30 flex flex-col pointer-events-none scale-90 md:scale-100 lg:scale-105 xl:scale-110 2xl:scale-125 origin-top-right">
                                        {/* Notification 1 (Top - Bag) */}
                                        <motion.div
                                            initial={{ x: 50, opacity: 0 }}
                                            animate={{ x: 0, opacity: 1 }}
                                            transition={{ delay: 0.3 }}
                                            className="bg-white rounded-lg lg:rounded-[12px] shadow-xl flex items-center px-3 py-2.5 gap-2 border border-blue-50 max-w-[180px] z-10 relative"
                                        >
                                            <div className="w-6 h-6 rounded-full bg-[#3B82F6] flex items-center justify-center flex-shrink-0">
                                                <img src={bag} alt="Bag" className="w-3.5 h-3.5 object-contain brightness-0 invert" />
                                            </div>
                                            <div className="flex flex-col min-w-0">
                                                <p className="font-bold text-[#1E293B] text-[9px] leading-tight">New Job Alert!</p>
                                                <p className="font-medium text-[#64748B] text-[8px] truncate">got new jobs click to explore</p>
                                            </div>
                                            <span className="ml-auto font-bold text-[#2463EB] text-[7px] whitespace-nowrap">Now</span>
                                        </motion.div>

                                        {/* Notification 2 (Middle - Microsoft) */}
                                        <motion.div
                                            initial={{ x: 50, opacity: 0 }}
                                            animate={{ x: 0, opacity: 1 }}
                                            transition={{ delay: 0.5 }}
                                            className="bg-white rounded-lg shadow-xl flex items-center px-3 py-2.5 gap-2 border border-blue-50 max-w-[190px] -mt-5 ml-6 z-20 relative"
                                        >
                                            <div className="w-6 h-6 rounded-full bg-white border border-gray-100 flex items-center justify-center flex-shrink-0 p-1">
                                                <img src={microsoft} alt="Microsoft" className="w-full h-full object-contain" />
                                            </div>
                                            <div className="flex flex-col min-w-0 flex-1">
                                                <p className="font-bold text-[#1E293B] text-[9px] leading-tight">New Job Alert!</p>
                                                <p className="font-medium text-[#64748B] text-[8px] truncate">new position Microsoft matching..</p>
                                            </div>
                                        </motion.div>

                                        {/* Notification 3 (Bottom - Bell) */}
                                        <motion.div
                                            initial={{ x: 50, opacity: 0 }}
                                            animate={{ x: 0, opacity: 1 }}
                                            transition={{ delay: 0.7 }}
                                            className="bg-white rounded-lg shadow-xl flex items-center px-3 py-2.5 gap-2 border border-blue-50 max-w-[210px] -mt-5 ml-12 z-30 relative"
                                        >
                                            <div className="w-6 h-6 rounded-full bg-indigo-50 flex items-center justify-center flex-shrink-0">
                                                <img src={bell} alt="Bell" className="w-3.5 h-3.5 object-contain" />
                                            </div>
                                            <div className="flex flex-col min-w-0 flex-1">
                                                <p className="font-bold text-[#1E293B] text-[9px] leading-tight">New Job Alert!</p>
                                                <p className="font-medium text-[#64748B] text-[8px] leading-snug mt-0.5">
                                                    Hurray lot of opening are available <span className="text-[#2463EB] font-bold underline decoration-blue-200">Apply Now!</span>
                                                </p>
                                            </div>
                                        </motion.div>
                                    </div>
                                )}

                            </motion.div>
                        </AnimatePresence>
                    </div>

                    {/* Right Column: Stepper List */}
                    <div className="w-full lg:w-1/2 flex flex-col gap-3 lg:gap-4 xl:gap-5 2xl:gap-10 relative pl-4 lg:pl-0">
                        {/* Connecting Line - Hidden on Mobile */}
                        <div className="absolute left-[24px] lg:left-[22px] xl:left-[24px] 2xl:left-[43px] top-8 lg:top-9 xl:top-9 2xl:top-16 bottom-8 lg:bottom-9 xl:bottom-9 2xl:bottom-16 w-0.5 lg:w-0.5 xl:w-1 bg-white/20 rounded-full hidden md:block"></div>

                        {steps.map((step) => {
                            const isActive = activeStep === step.id;

                            return (
                                <div
                                    key={step.id}
                                    className={`relative flex items-start lg:items-center gap-2.5 md:gap-3 lg:gap-3.5 xl:gap-4 2xl:gap-10 z-10 w-full transition-all duration-300 cursor-pointer ${isActive
                                        ? 'bg-white rounded-lg lg:rounded-xl xl:rounded-2xl p-2.5 md:p-3 lg:p-3.5 xl:p-4 2xl:p-10 shadow-[0px_8px_24px_rgba(0,0,0,0.12)] scale-[1.02]'
                                        : 'p-2.5 lg:p-3 xl:p-3.5 2xl:p-8 opacity-80 hover:opacity-100'
                                        }`}
                                    onClick={() => setActiveStep(step.id)}
                                >
                                    {isActive && (
                                        <motion.div
                                            layoutId="activeIndicator"
                                            className="absolute -left-[4px] top-1/2 -translate-y-1/2 w-1 lg:w-1 xl:w-1 2xl:w-2.5 h-8 lg:h-9 xl:h-10 2xl:h-20 bg-[#0F1729] rounded-r-full hidden md:block" // Black indicator
                                        />
                                    )}

                                    {/* Icon Container */}
                                    <div className={`w-8 h-8 md:w-9 md:h-9 lg:w-10 lg:h-10 xl:w-11 xl:h-11 2xl:w-20 2xl:h-20 rounded-lg lg:rounded-lg xl:rounded-xl flex items-center justify-center flex-shrink-0 transition-colors ${isActive
                                        ? 'bg-[#334155] shadow-md'
                                        : 'bg-white/10 border border-white/20 backdrop-blur-sm'
                                        }`}>
                                        {step.customIcon && step.id === 2 ? (
                                            /* Filter/Funnel Icon for Step 2 */
                                            <svg className={`w-3.5 h-3.5 md:w-4 md:h-4 lg:w-5 lg:h-5 xl:w-6 xl:h-6 2xl:w-12 2xl:h-12 ${isActive ? 'text-white' : 'text-white'}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z" />
                                            </svg>
                                        ) : (
                                            <img
                                                src={step.icon}
                                                alt={step.title}
                                                className={`w-3.5 h-3.5 md:w-4 md:h-4 lg:w-5 lg:h-5 xl:w-6 xl:h-6 2xl:w-12 2xl:h-12 object-contain ${isActive ? '' : 'brightness-0 invert'}`}
                                            />
                                        )}
                                    </div>

                                    {/* Text Content */}
                                    <div className="flex-1">
                                        <h3 className={`text-xs md:text-sm lg:text-base xl:text-lg 2xl:text-3xl font-bold mb-0.5 md:mb-1 lg:mb-1 xl:mb-1.5 2xl:mb-4 transition-colors ${isActive ? 'text-[#0F1729]' : 'text-white'}`}>
                                            {step.title}
                                        </h3>
                                        <p className={`text-[9px] md:text-[10px] lg:text-xs xl:text-xs 2xl:text-lg leading-relaxed transition-colors ${isActive ? 'text-[#64748B]' : 'text-white/80 font-medium'}`}>
                                            {step.description}
                                        </p>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>
            </div>
        </section>
    );
}
