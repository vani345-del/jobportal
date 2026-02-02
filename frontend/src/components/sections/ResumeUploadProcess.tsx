import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import rightFallingPanda from '../../assets/homepage/rightfallingpanda.png';
import firstSwap from '../../assets/homepage/first_swap.png';
import uploadIcon from '../../assets/homepage/Upload.png';
import magicIcon from '../../assets/homepage/magicicon.png';
import jobSearch from '../../assets/homepage/job_search.png';
import rollImage from '../../assets/homepage/roll.png';
import bag from '../../assets/homepage/bag.png';
import bell from '../../assets/homepage/bell.png';
import microsoft from '../../assets/homepage/microsoft.png';

// Imports for Step 2 Custom UI
import facebookIcon from '../../assets/homepage/facebook.png';
import amazonIcon from '../../assets/homepage/amazon.png';
import appleIcon from '../../assets/homepage/apple.png';
import netflixIcon from '../../assets/homepage/netflix.png';
import googleIcon from '../../assets/homepage/google.png';
import resumePreview from '../../assets/homepage/resume1.png';
import aiAssistant from '../../assets/homepage/aiassestent.png';
import benchmark from '../../assets/homepage/benchmark.png';
import keywordStats from '../../assets/homepage/keyword.png';

export default function ResumeUploadProcess() {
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
        <section className="w-full bg-[#10B981] pt-24 pb-16 md:pt-32 md:pb-20 lg:pt-36 lg:pb-24 xl:pt-40 xl:pb-28 2xl:pt-48 2xl:pb-32 px-4 md:px-8 lg:px-10 xl:px-12 2xl:px-16 relative overflow-visible">
            {/* Panda Decoration (Top Left) - Animated Falling/Swinging */}
            {/* Panda Decoration (Top Left) - Animated Falling/Swinging */}
            <div className="absolute -top-8 md:-top-16 lg:-top-28 xl:-top-32 2xl:-top-40 left-0 w-[120px] md:w-[280px] lg:w-[430px] xl:w-[480px] 2xl:w-[580px] z-10 pointer-events-none animate-swing origin-top-left">
                <img src={rightFallingPanda} alt="Playful Panda" className="w-full h-auto" />
            </div>

            <div className="container-responsive mx-auto max-w-[1240px] lg:max-w-[1420px] xl:max-w-[1600px] 2xl:max-w-[2000px] relative z-20">
                {/* Header Section */}
                <div className="text-center mb-12 md:mb-16 lg:mb-18 xl:mb-20 2xl:mb-24 flex flex-col items-center">
                    <div className="mb-6 lg:mb-6.5 xl:mb-7 2xl:mb-8 inline-flex items-center gap-2 lg:gap-2.5 xl:gap-3 rounded-full bg-[#1e293b] px-4 lg:px-4.5 xl:px-5 2xl:px-6 py-1.5 lg:py-1.75 xl:py-2 2xl:py-2.5 text-xs lg:text-[13px] xl:text-sm 2xl:text-base font-semibold text-white shadow-lg border border-white/10">
                        <span>Whats Panda active</span>
                        <div className="flex items-center gap-1 lg:gap-1.25 xl:gap-1.5 opacity-70">
                            {/* Animated Signal Icon */}
                            <motion.span
                                animate={{ opacity: [0.4, 1, 0.4] }}
                                transition={{ duration: 1.5, repeat: Infinity, delay: 0 }}
                                className="w-1 h-1 lg:w-1.25 lg:h-1.25 xl:w-1.5 xl:h-1.5 2xl:w-2 2xl:h-2 bg-white rounded-full"
                            />
                            <motion.span
                                animate={{ opacity: [0.4, 1, 0.4] }}
                                transition={{ duration: 1.5, repeat: Infinity, delay: 0.2 }}
                                className="w-1.5 h-1.5 lg:w-1.75 lg:h-1.75 xl:w-2 xl:h-2 2xl:w-2.5 2xl:h-2.5 bg-white rounded-full bg-transparent border border-white"
                            />
                            <motion.span
                                animate={{ opacity: [0.4, 1, 0.4] }}
                                transition={{ duration: 1.5, repeat: Infinity, delay: 0.4 }}
                                className="w-2.5 h-2.5 lg:w-2.75 lg:h-2.75 xl:w-3 xl:h-3 2xl:w-3.5 2xl:h-3.5 bg-white rounded-full bg-transparent border border-white"
                            />
                        </div>
                    </div>

                    <h2 className="text-3xl md:text-5xl lg:text-[54px] xl:text-6xl 2xl:text-7xl font-bold text-white leading-tight mb-4 lg:mb-4.5 xl:mb-5 2xl:mb-6 tracking-tight px-2">
                        Check your resume's ATS score<br />
                        with Panda's <span className="text-[#0F1729]">smart scan</span> 🐼
                    </h2>

                    <p className="text-white/90 text-base md:text-lg lg:text-[19px] xl:text-xl 2xl:text-2xl max-w-2xl lg:max-w-[44rem] xl:max-w-3xl 2xl:max-w-4xl text-center font-medium px-4">
                        Personalized AI coaching to scale your career canopy. Stop wandering the woods. Step into a smarter ecosystem
                    </p>
                </div>

                {/* Main Content (2 Cols) */}
                <div className="flex flex-col lg:flex-row items-center gap-10 lg:gap-20 xl:gap-24 2xl:gap-32">

                    {/* Left Column: Dynamic Image with Animation */}
                    <div className="w-full lg:w-1/2 relative h-[350px] md:h-[500px] lg:h-[550px] xl:h-[600px] 2xl:h-[720px] flex items-center justify-center">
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
                                <div className="w-full h-full rounded-[24px] md:rounded-[32px] lg:rounded-[36px] xl:rounded-[40px] 2xl:rounded-[48px] overflow-hidden shadow-2xl bg-white border border-white/10 relative z-0 flex items-center justify-center">

                                    {(activeStep === 1 || activeStep === 3) && (
                                        <img
                                            src={steps[activeStep - 1].image || ''}
                                            alt={`Step ${activeStep}`}
                                            className={`w-full h-full ${activeStep === 1 ? 'object-cover' : 'object-contain p-4 md:p-8 bg-white'}`}
                                        />
                                    )}

                                    {activeStep === 2 && (
                                        // Step 2 Custom UI
                                        <div className="w-full h-full bg-[#E0F2FE] relative p-4 md:p-8 lg:p-9 xl:p-10 2xl:p-12 flex flex-col justify-center overflow-hidden">
                                            {/* Background Pattern */}
                                            <div className="absolute inset-0 bg-[linear-gradient(rgba(16,185,129,0.05)_1px,transparent_1px),linear-gradient(90deg,rgba(16,185,129,0.05)_1px,transparent_1px)] bg-[size:20px_20px] pointer-events-none"></div>

                                            <div className="bg-white rounded-2xl lg:rounded-[20px] xl:rounded-3xl shadow-xl border border-gray-100 p-4 md:p-6 lg:p-6.5 xl:p-7 2xl:p-9 relative z-10 max-w-[420px] lg:max-w-[470px] xl:max-w-[520px] 2xl:max-w-[640px] mx-auto w-full transform scale-100 transition-transform">
                                                {/* Companies Header */}
                                                <div className="flex items-center gap-2 md:gap-3 lg:gap-3.5 xl:gap-4 mb-4 md:mb-6 lg:mb-6.5 xl:mb-7 2xl:mb-8">
                                                    <div className="flex -space-x-2 lg:-space-x-2.25 xl:-space-x-2.5">
                                                        <img src={facebookIcon} className="w-6 h-6 md:w-7 md:h-7 lg:w-8 lg:h-8 xl:w-9 xl:h-9 2xl:w-11 2xl:h-11 rounded-full border-2 border-white" alt="FB" />
                                                        <img src={amazonIcon} className="w-6 h-6 md:w-7 md:h-7 lg:w-8 lg:h-8 xl:w-9 xl:h-9 2xl:w-11 2xl:h-11 rounded-full border-2 border-white bg-white object-contain p-0.5" alt="Amz" />
                                                        <img src={appleIcon} className="w-6 h-6 md:w-7 md:h-7 lg:w-8 lg:h-8 xl:w-9 xl:h-9 2xl:w-11 2xl:h-11 rounded-full border-2 border-white bg-black p-0.5" alt="Apl" />
                                                        <img src={netflixIcon} className="w-6 h-6 md:w-7 md:h-7 lg:w-8 lg:h-8 xl:w-9 xl:h-9 2xl:w-11 2xl:h-11 rounded-full border-2 border-white bg-black object-contain" alt="Nflx" />
                                                        <img src={googleIcon} className="w-6 h-6 md:w-7 md:h-7 lg:w-8 lg:h-8 xl:w-9 xl:h-9 2xl:w-11 2xl:h-11 rounded-full border-2 border-white bg-white object-contain p-0.5" alt="Ggl" />
                                                    </div>
                                                    <span className="text-[10px] md:text-xs lg:text-[13px] xl:text-sm 2xl:text-base font-semibold text-gray-700 truncate">• john_resume.Pdf</span>
                                                </div>

                                                <div className="flex gap-3 md:gap-4 lg:gap-4.5 xl:gap-5 2xl:gap-6">
                                                    {/* Resume Preview */}
                                                    <div className="w-[45%] relative shadow-md rounded-lg overflow-hidden border border-gray-100 h-fit">
                                                        <img src={resumePreview} alt="Resume" className="w-full h-auto object-cover opacity-90" />
                                                    </div>

                                                    {/* Stats Column */}
                                                    <div className="w-[55%] flex flex-col gap-2 md:gap-3 lg:gap-3.5">
                                                        {/* AI Assistant */}
                                                        <motion.img
                                                            initial={{ scale: 0.9, opacity: 0 }}
                                                            animate={{ scale: 1, opacity: 1 }}
                                                            transition={{ delay: 0.2 }}
                                                            src={aiAssistant}
                                                            alt="AI Assistant"
                                                            className="w-full rounded-xl lg:rounded-[14px] shadow-sm border border-blue-50"
                                                        />

                                                        <div className="flex gap-2 lg:gap-2.5 xl:gap-3 items-center">
                                                            {/* Benchmark */}
                                                            <div className="w-1/2 flex flex-col items-center">
                                                                <img src={benchmark} alt="Benchmark" className="w-10 h-10 md:w-14 md:h-14 lg:w-15 lg:h-15 xl:w-16 xl:h-16 2xl:w-20 2xl:h-20 object-contain" />
                                                                <span className="text-[8px] md:text-[10px] lg:text-[11px] xl:text-xs 2xl:text-sm font-bold text-gray-700 mt-1">92%</span>
                                                                <span className="text-[8px] lg:text-[8.5px] xl:text-[9px] 2xl:text-[10px] text-gray-500">Benchmark</span>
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
                                                <button className="w-full mt-4 md:mt-6 lg:mt-6.5 xl:mt-7 2xl:mt-8 bg-[#166534] text-white text-xs md:text-sm lg:text-[15px] xl:text-base 2xl:text-lg font-bold py-2 md:py-2.5 lg:py-2.75 xl:py-3 2xl:py-3.5 rounded-lg lg:rounded-[12px] xl:rounded-xl shadow-md hover:bg-[#15803d]">
                                                    View Result
                                                </button>

                                                {/* Floating Badges */}
                                                <motion.div
                                                    initial={{ y: 20, opacity: 0 }}
                                                    animate={{ y: 0, opacity: 1 }}
                                                    transition={{ delay: 0.5 }}
                                                    className="absolute -bottom-3 -left-3 md:-bottom-4 md:-left-4 lg:-bottom-4.5 lg:-left-4.5 xl:-bottom-5 xl:-left-5 2xl:-bottom-6 2xl:-left-6 bg-white rounded-xl lg:rounded-[18px] xl:rounded-2xl shadow-[0px_8px_16px_rgba(0,0,0,0.1)] p-2 md:p-3 lg:p-3.5 xl:p-4 2xl:p-5 border border-gray-100 flex flex-col items-center scale-90 md:scale-100"
                                                >
                                                    <span className="text-[8px] md:text-[10px] lg:text-[11px] xl:text-xs 2xl:text-sm text-gray-500 font-semibold uppercase">ATS Score</span>
                                                    <div className="text-xl md:text-2xl lg:text-[26px] xl:text-3xl 2xl:text-4xl font-bold text-green-600 flex items-center">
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
                                        className="absolute bottom-6 right-2 md:bottom-12 md:right-4 lg:-right-28 xl:-right-32 2xl:-right-40 w-[180px] md:w-[240px] lg:w-[270px] xl:w-[300px] 2xl:w-[360px] bg-white rounded-2xl lg:rounded-[20px] xl:rounded-3xl p-3 md:p-4 lg:p-5 xl:p-6 2xl:p-7 shadow-[0px_20px_40px_rgba(0,0,0,0.2)] z-30"
                                    >
                                        <h4 className="font-bold text-[#0F1729] mb-2 md:mb-3 lg:mb-3.5 xl:mb-4 2xl:mb-5 text-xs md:text-sm lg:text-[15px] xl:text-base 2xl:text-lg">Upload Resume</h4>
                                        <div className="border-2 border-dashed border-gray-200 rounded-xl lg:rounded-[18px] xl:rounded-2xl p-3 md:p-4 lg:p-4.5 xl:p-5 2xl:p-6 flex flex-col items-center justify-center text-center bg-gray-50 mb-3 lg:mb-3.5 xl:mb-4 2xl:mb-5">
                                            <svg className="w-5 h-5 md:w-6 md:h-6 lg:w-7 lg:h-7 xl:w-8 xl:h-8 2xl:w-10 2xl:h-10 text-gray-400 mb-1 md:mb-2 lg:mb-2.5 xl:mb-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
                                            </svg>
                                            <p className="text-[9px] md:text-[10px] lg:text-[11px] xl:text-xs 2xl:text-sm text-gray-500 leading-relaxed max-w-[140px] lg:max-w-[160px] xl:max-w-[180px] 2xl:max-w-[220px]">
                                                Browse and chose the files you want to upload
                                            </p>
                                        </div>
                                        <div className="flex justify-center">
                                            <button className="w-7 h-7 md:w-8 md:h-8 lg:w-9 lg:h-9 xl:w-10 xl:h-10 2xl:w-12 2xl:h-12 bg-[#10B981] rounded-lg lg:rounded-[12px] xl:rounded-xl flex items-center justify-center text-white hover:bg-[#059669] transition-colors shadow-lg">
                                                <svg className="w-4 h-4 md:w-5 md:h-5 lg:w-5.5 lg:h-5.5 xl:w-6 xl:h-6 2xl:w-7 2xl:h-7" fill="none" viewBox="0 0 24 24" stroke="currentColor">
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
                    <div className="w-full lg:w-1/2 flex flex-col gap-6 lg:gap-7 xl:gap-8 2xl:gap-10 relative pl-4 lg:pl-0">
                        {/* Connecting Line - Hidden on Mobile */}
                        <div className="absolute left-[34px] lg:left-[31px] xl:left-[35px] 2xl:left-[43px] top-12 lg:top-13 xl:top-14 2xl:top-16 bottom-12 lg:bottom-13 xl:bottom-14 2xl:bottom-16 w-1 lg:w-1.25 xl:w-1.5 bg-white/20 rounded-full hidden md:block"></div>

                        {steps.map((step) => {
                            const isActive = activeStep === step.id;

                            return (
                                <div
                                    key={step.id}
                                    className={`relative flex items-start lg:items-center gap-4 md:gap-6 lg:gap-7 xl:gap-8 2xl:gap-10 z-10 w-full transition-all duration-300 cursor-pointer ${isActive
                                        ? 'bg-white rounded-2xl lg:rounded-[20px] xl:rounded-3xl p-4 md:p-6 lg:p-7 xl:p-8 2xl:p-10 shadow-[0px_8px_24px_rgba(0,0,0,0.12)] scale-[1.02]'
                                        : 'p-4 lg:p-5 xl:p-6 2xl:p-8 opacity-80 hover:opacity-100'
                                        }`}
                                    onClick={() => setActiveStep(step.id)}
                                >
                                    {isActive && (
                                        <motion.div
                                            layoutId="activeIndicator"
                                            className="absolute -left-[6px] top-1/2 -translate-y-1/2 w-1.5 lg:w-1.75 xl:w-2 2xl:w-2.5 h-12 lg:h-14 xl:h-16 2xl:h-20 bg-[#0F1729] rounded-r-full hidden md:block" // Black indicator
                                        />
                                    )}

                                    {/* Icon Container */}
                                    <div className={`w-10 h-10 md:w-14 md:h-14 lg:w-15 lg:h-15 xl:w-16 xl:h-16 2xl:w-20 2xl:h-20 rounded-xl lg:rounded-[14px] xl:rounded-2xl flex items-center justify-center flex-shrink-0 transition-colors ${isActive
                                        ? 'bg-[#334155] shadow-md'
                                        : 'bg-white/10 border border-white/20 backdrop-blur-sm'
                                        }`}>
                                        {step.customIcon && step.id === 2 ? (
                                            /* Filter/Funnel Icon for Step 2 */
                                            <svg className={`w-5 h-5 md:w-8 md:h-8 lg:w-9 lg:h-9 xl:w-10 xl:h-10 2xl:w-12 2xl:h-12 ${isActive ? 'text-white' : 'text-white'}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z" />
                                            </svg>
                                        ) : (
                                            <img
                                                src={step.icon}
                                                alt={step.title}
                                                className={`w-5 h-5 md:w-8 md:h-8 lg:w-9 lg:h-9 xl:w-10 xl:h-10 2xl:w-12 2xl:h-12 object-contain ${isActive ? '' : 'brightness-0 invert'}`}
                                            />
                                        )}
                                    </div>

                                    {/* Text Content */}
                                    <div className="flex-1">
                                        <h3 className={`text-base md:text-xl lg:text-[22px] xl:text-2xl 2xl:text-3xl font-bold mb-1 md:mb-2 lg:mb-2.5 xl:mb-3 2xl:mb-4 transition-colors ${isActive ? 'text-[#0F1729]' : 'text-white'}`}>
                                            {step.title}
                                        </h3>
                                        <p className={`text-xs md:text-sm lg:text-[15px] xl:text-base 2xl:text-lg leading-relaxed transition-colors ${isActive ? 'text-[#64748B]' : 'text-white/80 font-medium'}`}>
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
