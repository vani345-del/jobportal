import { useState, useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import Navbar from '../components/layout/Navbar';
import Footer from '../components/layout/Footer';
import CompanyLogos from '../components/homepage/CompanyLogos';
import AtsScanner from '../components/homepage/AtsScanner';
import smallGrass from '../assets/homepage/smallgraces.png';
import { 
  fetchResumeTemplates, 
  selectResumeTemplates, 
  selectResumeTemplatesStatus 
} from '../store/slices/resume-builder/templatesSlice';
import type { AppDispatch } from '../store';

const AtsScoreCheckerPage = () => {
  const dispatch = useDispatch<AppDispatch>();
  const [openFaq, setOpenFaq] = useState<number | null>(null);
  const [viewportReady, setViewportReady] = useState(false);
  
  // Fetch templates on mount
  const templates = useSelector(selectResumeTemplates);
  const templatesStatus = useSelector(selectResumeTemplatesStatus);

  // Ensure proper viewport detection on mount and route changes
  useEffect(() => {
    // Force viewport recalculation
    const timer = setTimeout(() => {
      setViewportReady(true);
      window.dispatchEvent(new Event('resize'));
    }, 0);

    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (templatesStatus === 'idle') {
      dispatch(fetchResumeTemplates());
    }
  }, [dispatch, templatesStatus]);

  const atsFaqs = [
    {
      question: "What is an ATS-friendly resume?",
      answer: "An ATS-friendly resume is formatted to be easily read by Applicant Tracking Systems (ATS). It uses standard fonts, clear section headings, simple formatting, and relevant keywords. Avoid images, graphics, tables, and complex layouts that can confuse ATS software."
    },
    {
      question: "Does an ATS-friendly resume still look good to human recruiters?",
      answer: "Absolutely! A well-designed ATS-friendly resume balances machine readability with visual appeal. Our templates are professionally designed to pass ATS scans while impressing human recruiters with clean, modern layouts."
    },
    {
      question: "How accurate is the ATS Score Checker?",
      answer: "Our ATS Score Checker uses advanced AI algorithms trained on thousands of successful resumes and actual ATS systems. It provides highly accurate scores (85-95% accuracy) by analyzing content quality, keyword optimization, formatting, and structure against industry standards."
    },
    {
      question: "What common mistakes can cause my resume to be rejected by ATS?",
      answer: "Common ATS mistakes include: using images or graphics, complex tables, headers/footers with critical info, unusual fonts, lack of keywords, incorrect file format (use .docx or PDF), missing standard sections, and poor formatting. Our checker identifies and helps fix these issues."
    },
    {
      question: "Which file type should I use for an ATS resume: PDF or DOCX?",
      answer: "Both PDF and DOCX work with modern ATS systems. However, DOCX is slightly safer as it's more universally compatible. Always check the job posting for specific instructions. Our system generates both formats for maximum compatibility."
    },
    {
      question: "How does the referral network work?",
      answer: "Share your unique referral link with friends. When they sign up and purchase a premium plan, you earn rewards! You can track your referrals in your dashboard and redeem rewards for account credits or premium features."
    }
  ];

  if (!viewportReady) {
    return (
      <div className="min-h-screen w-full bg-[#F3F1E4]">
        <Navbar />
      </div>
    );
  }

  return (
    <div className="min-h-screen w-full bg-[#F3F1E4] text-[#000000] selection:bg-gray-800 selection:text-white overflow-x-hidden flex flex-col">
      <Navbar />

      {/* Hero Section with ATS Preview UI */}
      <section className="w-full py-[clamp(1.5rem,4vw,3rem)] px-[clamp(1rem,4vw,3rem)]">
        <div className="max-w-[1280px] mx-auto flex flex-col items-center text-center">
          
          {/* Badge */}
          <div className="inline-flex items-center gap-[clamp(0.4rem,1vw,0.6rem)] rounded-full border border-gray-200/50 bg-[#A6A6A633] px-[clamp(0.75rem,2vw,1rem)] py-[clamp(0.35rem,0.8vw,0.45rem)] mb-[clamp(0.5rem,1.2vw,0.75rem)] shadow-sm">
            <div className="flex -space-x-2">
              <img className="w-5 h-5 rounded-full border-2 border-white object-cover" src="https://res.cloudinary.com/dinjlr7se/image/upload/v1770027344/man_pvrvbi.jpg" alt="Professional 1" />
              <img className="w-5 h-5 rounded-full border-2 border-white object-cover" src="https://res.cloudinary.com/dinjlr7se/image/upload/v1770027344/100_ustzr3.jpg" alt="Professional 2" />
              <img className="w-5 h-5 rounded-full border-2 border-white object-cover" src="https://res.cloudinary.com/dinjlr7se/image/upload/v1770027345/100_1_k6l9gy.jpg" alt="Professional 3" />
            </div>
            <span className="text-[clamp(0.7rem,1.2vw,0.8rem)] font-medium text-gray-800">
              Trusted by 100+ Global professionals
            </span>
          </div>

          {/* Headline */}
          <h1 
            className="font-bold text-[clamp(1.75rem,4vw,2.5rem)] leading-[1.2] mb-[clamp(0.75rem,2vw,1rem)] max-w-[850px] text-[#111827]"
            style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
          >
            Unlock Your Potential with One-on-One Guidance
          </h1>

          {/* Subheading */}
          <p 
            className="text-[clamp(0.9rem,1.5vw,1rem)] leading-[1.6] text-[#6B7280] max-w-[700px] mb-[clamp(2rem,5vw,3rem)]"
            style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
          >
            Get personalized guidance from experts to grow faster, gain clarity, and achieve your goals.
          </p>

          {/* ATS Preview Card - UI Based */}
          <div className="relative w-full max-w-[900px] mx-auto">
            
            {/* Floating Score Card (Left) - Hidden on mobile */}
            <div className="hidden md:block absolute left-0 top-1/2 -translate-y-1/2 -translate-x-8 lg:-translate-x-16 z-20">
              <div className="bg-[#F3F4F6] rounded-[clamp(0.75rem,1vw,1rem)] p-[clamp(1rem,2vw,1.5rem)] shadow-lg">
                <div className="flex flex-col items-center">
                  {/* Circular Score */}
                  <div className="relative w-24 h-24 lg:w-32 lg:h-32 mb-3">
                    <svg className="w-full h-full transform -rotate-90">
                      <circle cx="50%" cy="50%" r="40%" stroke="#E5E7EB" strokeWidth="8" fill="none" />
                      <circle cx="50%" cy="50%" r="40%" stroke="#FACC15" strokeWidth="8" fill="none" 
                        strokeDasharray="251" strokeDashoffset="63" strokeLinecap="round" 
                        className="transition-all duration-1000" />
                    </svg>
                    <div className="absolute inset-0 flex items-center justify-center">
                      <span className="text-2xl lg:text-3xl font-bold text-[#111827]">75%</span>
                    </div>
                  </div>
                  <div className="text-center">
                    <p className="text-sm font-bold text-[#111827] mb-1">SCORE</p>
                    <p className="text-xs text-[#6B7280]">A little bit more Boss!</p>
                    <p className="text-xs text-[#6B7280]">Your resume got a makfg beating by few</p>
                    <div className="flex items-center gap-1 mt-2 text-[10px] text-[#DC2626]">
                      <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
                        <path d="M10 2a.75.75 0 01.75.75v5.59l1.95-2.1a.75.75 0 111.1 1.02l-3.25 3.5a.75.75 0 01-1.1 0L6.2 7.26a.75.75 0 111.1-1.02l1.95 2.1V2.75A.75.75 0 0110 2z"/>
                      </svg>
                      <span>DEXTER.SDE.PDF</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Main Resume Panel */}
            <div className="bg-white rounded-[clamp(0.75rem,1vw,1rem)] p-[clamp(1.5rem,3vw,2.5rem)] shadow-xl relative z-10">
              
              {/* Header */}
              <div className="mb-6">
                <h2 className="text-[clamp(1.5rem,3vw,2rem)] font-bold text-[#111827] mb-3" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                  Resume Index
                </h2>
                <p className="text-[clamp(0.85rem,1.3vw,0.95rem)] text-[#059669] font-medium mb-2">
                  <span className="font-bold">Impressive result!</span> Your resume is performing at a high level and clearly highlights your strengths.
                </p>
                <p className="text-[clamp(0.8rem,1.2vw,0.9rem)] text-[#6B7280]">
                  Keep it updated with new skills, achievements, and experiences as your career moves forward to ensure it always reflects your best professional self.
                </p>
              </div>

              {/* Overall Progress Bar */}
              <div className="mb-6">
                <div className="relative w-full h-8 bg-gray-200 rounded-full overflow-hidden">
                  <div className="absolute inset-0 bg-[#FACC15] rounded-full" style={{ width: '75%' }}></div>
                  <div className="absolute right-4 top-1/2 -translate-y-1/2 flex items-center gap-2">
                    <span className="text-2xl">🐼</span>
                  </div>
                </div>
                <div className="mt-3 text-center">
                  <p className="text-lg font-bold text-[#111827]">Great news! 🐼</p>
                  <p className="text-sm text-[#6B7280]">
                    Panda understood 75% of your resume using smart ATS magic. Just a few tweaks, and Panda will catch it all! ✨
                  </p>
                </div>
              </div>

              {/* Must-Have Sections */}
              <div className="mb-6">
                <h3 className="text-lg font-bold text-[#111827] mb-4" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                  Must-Have Sections
                </h3>
                
                {/* Contact Information */}
                <div className="mb-4">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[clamp(0.85rem,1.3vw,0.95rem)] text-[#374151] font-medium">Contact Information</span>
                    <div className="flex items-center gap-2">
                      <span className="text-[clamp(0.85rem,1.3vw,0.95rem)] font-bold text-[#111827]">100%</span>
                      <span className="bg-emerald-100 text-emerald-700 text-xs font-medium px-2 py-1 rounded">No issues</span>
                    </div>
                  </div>
                  <div className="w-full h-2 bg-gray-200 rounded-full overflow-hidden">
                    <div className="h-full bg-emerald-500 rounded-full" style={{ width: '100%' }}></div>
                  </div>
                </div>

                {/* Spelling Grammar */}
                <div className="mb-4">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[clamp(0.85rem,1.3vw,0.95rem)] text-[#374151] font-medium">Spelling, Grammar & Readability</span>
                    <div className="flex items-center gap-2">
                      <span className="text-[clamp(0.85rem,1.3vw,0.95rem)] font-bold text-[#111827]">73%</span>
                    </div>
                  </div>
                  <div className="w-full h-2 bg-gray-200 rounded-full overflow-hidden">
                    <div className="h-full bg-yellow-400 rounded-full" style={{ width: '73%' }}></div>
                  </div>
                </div>
              </div>

              {/* Section Scores */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
                <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                  <span className="text-sm font-medium text-[#374151]">Content Quality</span>
                  <span className="text-sm font-bold text-yellow-600">72%</span>
                </div>
                <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                  <span className="text-sm font-medium text-[#374151]">Section Structure</span>
                  <span className="text-sm font-bold text-emerald-600">84%</span>
                </div>
                <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                  <span className="text-sm font-medium text-[#374151]">ATS Compatibility</span>
                  <span className="text-sm font-bold text-yellow-600">55%</span>
                </div>
                <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                  <span className="text-sm font-medium text-[#374151]">Job Alignment</span>
                  <span className="text-sm font-bold text-yellow-600">40%</span>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex flex-wrap gap-3 justify-center">
                <button className="bg-emerald-500 hover:bg-emerald-600 text-white font-medium text-[clamp(0.85rem,1.3vw,0.95rem)] px-6 py-3 rounded-lg transition-colors flex items-center gap-2">
                  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                  </svg>
                  Optimize My Resume
                </button>
                <button className="bg-gray-100 hover:bg-gray-200 text-gray-800 font-medium text-[clamp(0.85rem,1.3vw,0.95rem)] px-6 py-3 rounded-lg transition-colors flex items-center gap-2">
                  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                  </svg>
                  Re - Analysis
                </button>
              </div>
            </div>

            {/* Panda Indicator (Right) - Hidden on mobile */}
            <div className="hidden md:block absolute right-0 top-1/4 translate-x-8 lg:translate-x-16 z-20">
              <div className="relative">
                <div className="w-20 h-20 lg:w-24 lg:h-24 rounded-full bg-emerald-100 border-4 border-emerald-500 flex items-center justify-center">
                  <span className="text-4xl lg:text-5xl">👑</span>
                </div>
                <div className="absolute -bottom-2 -right-2 w-12 h-12 rounded-full bg-white border-2 border-emerald-500 flex items-center justify-center">
                  <span className="text-2xl">🐼</span>
                </div>
              </div>
            </div>

          </div>

        </div>
      </section>

      {/* Company Logos Section */}
      <CompanyLogos />

      {/* Why CareerPanda Section */}
      <section className="w-full py-[clamp(2rem,5vw,4rem)] px-[clamp(1rem,4vw,3rem)] bg-[#F3F1E4]">
        <div className="max-w-[1280px] mx-auto">
          
          {/* Section Header */}
          <div className="text-center mb-[clamp(2rem,5vw,3.5rem)]">
            {/* Badge */}
            <div className="inline-flex items-center gap-2 bg-[#1e293b] text-white text-[clamp(0.7rem,1.2vw,0.85rem)] font-semibold px-[clamp(0.75rem,2vw,1rem)] py-[clamp(0.4rem,1vw,0.5rem)] rounded-full mb-[clamp(0.75rem,2vw,1.25rem)] shadow-md">
              <span>Why Careerpanda</span>
            </div>

            {/* Headline */}
            <h2 
              className="font-bold text-[clamp(1.8rem,4.5vw,2.8rem)] leading-[1.2] mb-[clamp(0.75rem,2vw,1rem)] text-[#0F1729]"
              style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
            >
              Make Your Resume a Rockstar with CareerPanda!
            </h2>

            {/* Subheading */}
            <p 
              className="text-[clamp(0.9rem,1.5vw,1rem)] text-[#64748B] max-w-[650px] mx-auto"
              style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
            >
              Stand out, get noticed, and let recruiters do a double-take.
            </p>
          </div>

          {/* Three Cards Grid - Matching Figma */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-[clamp(1.5rem,3vw,2rem)] mb-[clamp(2rem,4vw,3rem)]">
            
            {/* Left Card - Resume with Pencil */}
            <div className="bg-[#D1FAE5] rounded-[clamp(0.75rem,1.5vw,1rem)] p-[clamp(1.5rem,3vw,2rem)] text-center hover:shadow-lg transition-shadow duration-300 relative overflow-hidden">
              <div className="relative w-full h-[200px] mb-4 flex items-center justify-center">
                <img 
                  src="https://res.cloudinary.com/dinjlr7se/image/upload/v1770091812/resume1_st4j0i.png" 
                  alt="Resume Template"
                  className="w-[70%] h-auto object-contain drop-shadow-lg"
                />
                <div className="absolute bottom-2 left-8 w-12 h-12 bg-[#3B82F6] rounded-full flex items-center justify-center transform -rotate-12">
                  <svg className="w-6 h-6 text-white" fill="currentColor" viewBox="0 0 20 20">
                    <path d="M13.586 3.586a2 2 0 112.828 2.828l-.793.793-2.828-2.828.793-.793zM11.379 5.793L3 14.172V17h2.828l8.38-8.379-2.83-2.828z" />
                  </svg>
                </div>
              </div>
              <h3 
                className="font-bold text-[clamp(1.1rem,2vw,1.3rem)] leading-[1.3] mb-[clamp(0.75rem,1.5vw,1rem)] text-[#0F1729]"
                style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
              >
                Snag the Head Start, Panda-Style!
              </h3>
              <p 
                className="text-[clamp(0.85rem,1.3vw,0.95rem)] leading-[1.6] text-[#475569]"
                style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
              >
                Skip the boring writing, save time, and let our ATS-friendly content do the heavy lifting.
              </p>
            </div>

            {/* Middle Card - Grammar & Readability with Button */}
            <div className="bg-[#D1FAE5] rounded-[clamp(0.75rem,1.5vw,1rem)] p-[clamp(1.5rem,3vw,2rem)] text-center hover:shadow-lg transition-shadow duration-300">
              <div className="relative w-full bg-white rounded-lg p-6 mb-4 shadow-sm">
                <div className="flex items-center justify-between mb-3">
                  <h4 className="text-[#0F1729] font-bold text-sm">Grammar & Readability</h4>
                  <div className="flex gap-1">
                    <span className="px-2 py-0.5 bg-pink-100 text-pink-600 text-xs rounded-full">Weak</span>
                    <span className="px-2 py-0.5 bg-emerald-100 text-emerald-600 text-xs rounded-full">Good</span>
                  </div>
                </div>
                
                <div className="space-y-2 text-left mb-4">
                  <div className="bg-gray-50 rounded p-2">
                    <div className="flex items-center gap-2">
                      <svg className="w-4 h-4 text-orange-500" fill="currentColor" viewBox="0 0 20 20">
                        <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                      </svg>
                      <span className="text-xs text-gray-600">3 Issues Found</span>
                    </div>
                  </div>
                  <div className="bg-gray-50 rounded p-2">
                    <span className="text-xs text-gray-500">Spelling errors detected...</span>
                  </div>
                </div>

                <button 
                  className="w-full text-white font-medium text-sm px-4 py-2.5 rounded-lg transition-all shadow-md flex items-center justify-center gap-2"
                  style={{ 
                    background: 'linear-gradient(360deg, #22C55E 0%, #059669 51.8%)',
                    fontFamily: "'Plus Jakarta Sans', sans-serif" 
                  }}
                >
                  <span>✨</span>
                  Generate with AI
                </button>
              </div>

              <h3 
                className="font-bold text-[clamp(1.1rem,2vw,1.3rem)] leading-[1.3] mb-[clamp(0.75rem,1.5vw,1rem)] text-[#0F1729]"
                style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
              >
                Let AI Be Your Brainy Buddy!
              </h3>
              <p 
                className="text-[clamp(0.85rem,1.3vw,0.95rem)] leading-[1.6] text-[#475569]"
                style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
              >
                Spark ideas, find the perfect words, and show off your achievements like a pro.
              </p>
            </div>

            {/* Right Card - Resume with Score Check */}
            <div className="bg-[#D1FAE5] rounded-[clamp(0.75rem,1.5vw,1rem)] p-[clamp(1.5rem,3vw,2rem)] text-center hover:shadow-lg transition-shadow duration-300 relative overflow-hidden">
              <div className="relative w-full h-[200px] mb-4 flex items-center justify-center">
                <img 
                  src="https://res.cloudinary.com/dinjlr7se/image/upload/v1770091812/resume1_st4j0i.png" 
                  alt="Resume Template"
                  className="w-[70%] h-auto object-contain drop-shadow-lg"
                />
                <div className="absolute top-2 right-8 bg-white rounded-full p-3 shadow-lg">
                  <div className="relative w-16 h-16">
                    <svg className="w-full h-full transform -rotate-90">
                      <circle cx="50%" cy="50%" r="28" stroke="#E5E7EB" strokeWidth="6" fill="none" />
                      <circle cx="50%" cy="50%" r="28" stroke="#FACC15" strokeWidth="6" fill="none" 
                        strokeDasharray="176" strokeDashoffset="44" strokeLinecap="round" />
                    </svg>
                    <div className="absolute inset-0 flex items-center justify-center">
                      <span className="text-lg font-bold text-[#111827]">75%</span>
                    </div>
                  </div>
                </div>
              </div>
              <h3 
                className="font-bold text-[clamp(1.1rem,2vw,1.3rem)] leading-[1.3] mb-[clamp(0.75rem,1.5vw,1rem)] text-[#0F1729]"
                style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
              >
                Get Spotted, Get Hired!
              </h3>
              <p 
                className="text-[clamp(0.85rem,1.3vw,0.95rem)] leading-[1.6] text-[#475569]"
                style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
              >
                Your CareerPanda resume slips through robot gatekeepers and winks straight at recruiters.
              </p>
            </div>

          </div>

          {/* CTA Button */}
          <div className="text-center">
            <button 
              className="bg-[#111827] text-white font-medium text-[clamp(0.9rem,1.5vw,1.05rem)] px-[clamp(1.5rem,3vw,2rem)] py-[clamp(0.7rem,1.5vw,0.85rem)] rounded-lg hover:bg-black transition-all duration-300 shadow-md inline-flex items-center gap-2"
              style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
            >
              <span>🐼</span>
              Panda! check my Resume
            </button>
          </div>

        </div>
      </section>

      {/* ATS Scanner Section (Reused from Homepage) */}
      <AtsScanner bgColor="bg-[#F3F1E4]" hideRightColumn={false} />

      {/* Resume Templates Section */}
      <section className="w-full py-[clamp(2rem,5vw,4rem)] px-[clamp(1rem,4vw,3rem)] bg-[#059669]">
        <div className="max-w-[1280px] mx-auto">
          
          {/* Section Header */}
          <div className="text-center mb-[clamp(2rem,5vw,3.5rem)]">
            <h2 
              className="font-bold text-[clamp(1.8rem,4.5vw,2.8rem)] leading-[1.2] mb-[clamp(0.75rem,2vw,1rem)] text-white"
              style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
            >
              Pick Your Perfect Panda-<span className="text-[#FDE68A]">Approved</span><br />Resume!
            </h2>
            <p 
              className="text-[clamp(0.9rem,1.5vw,1rem)] text-white/90 max-w-[700px] mx-auto"
              style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
            >
              10+ ATS-friendly templates, perfectly formatted, and ready to charm both robots and recruiters. 🤖🔥
            </p>
          </div>

          {/* Templates Carousel */}
          <div className="relative">
            {/* Navigation Arrows */}
            <button className="hidden lg:flex absolute left-0 top-1/2 -translate-y-1/2 -translate-x-12 w-12 h-12 bg-white rounded-full items-center justify-center shadow-lg hover:bg-gray-100 transition-colors z-10">
              <svg className="w-6 h-6 text-[#111827]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
              </svg>
            </button>
            <button className="hidden lg:flex absolute right-0 top-1/2 -translate-y-1/2 translate-x-12 w-12 h-12 bg-white rounded-full items-center justify-center shadow-lg hover:bg-gray-100 transition-colors z-10">
              <svg className="w-6 h-6 text-[#111827]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
              </svg>
            </button>

            {/* Templates Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-[clamp(1rem,2vw,1.5rem)]">
              {templatesStatus === 'loading' && (
                <div className="col-span-full text-center py-12">
                  <div className="inline-block w-8 h-8 border-4 border-white border-t-transparent rounded-full animate-spin"></div>
                </div>
              )}
              
              {templatesStatus === 'succeeded' && templates.slice(0, 4).map((template) => {
                // Map custom_tag to badge color
                const getBadgeColor = (tag: string) => {
                  const lowerTag = tag?.toLowerCase() || '';
                  if (lowerTag.includes('classic')) return 'bg-emerald-100 text-emerald-700';
                  if (lowerTag.includes('technical') || lowerTag.includes('tech')) return 'bg-orange-100 text-orange-700';
                  if (lowerTag.includes('modern')) return 'bg-blue-100 text-blue-700';
                  if (lowerTag.includes('minimal')) return 'bg-gray-100 text-gray-700';
                  return 'bg-emerald-100 text-emerald-700'; // default
                };

                return (
                  <div 
                    key={template.id}
                    className="bg-white rounded-[clamp(0.75rem,1vw,1rem)] overflow-hidden shadow-lg hover:shadow-xl transition-shadow duration-300 group"
                  >
                    {/* Template Preview */}
                    <div className="aspect-[8.5/11] bg-gray-50 p-4 relative overflow-hidden">
                      {/* Render actual template HTML scaled down */}
                      <div 
                        className="w-full h-full overflow-hidden scale-[0.25] origin-top-left pointer-events-none"
                        style={{ width: '400%', height: '400%' }}
                        dangerouslySetInnerHTML={{ __html: template.html_code || '' }}
                      />

                      {/* Badge */}
                      <div className={`absolute top-3 right-3 ${getBadgeColor(template.custom_tag)} text-xs font-bold px-2 py-1 rounded uppercase`}>
                        {template.custom_tag || 'Classic'}
                      </div>
                    </div>

                    {/* Template Info */}
                    <div className="p-4 text-center">
                      <h4 className="font-bold text-[clamp(0.95rem,1.5vw,1.1rem)] text-[#111827] mb-2" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                        {template.template_name}
                      </h4>
                      <button 
                        className="w-full bg-emerald-500 hover:bg-emerald-600 text-white font-medium text-sm px-4 py-2 rounded-lg transition-colors"
                        onClick={() => window.location.href = '/resume-builder/select-template'}
                      >
                        Use Template
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

        </div>
      </section>

      {/* Success Stories Section (Reused from Homepage with custom content) */}
      <section className="w-full py-[clamp(2rem,5vw,4rem)] px-[clamp(1rem,4vw,3rem)] bg-[#F3F1E4]">
        <div className="max-w-[1400px] mx-auto">
          
          {/* Section Header */}
          <div className="text-center mb-[clamp(2rem,5vw,3.5rem)]">
            {/* Badge */}
            <div className="inline-flex items-center gap-2 bg-[#1e293b] text-white text-[clamp(0.7rem,1.2vw,0.85rem)] font-semibold px-[clamp(0.75rem,2vw,1rem)] py-[clamp(0.4rem,1vw,0.5rem)] rounded-full mb-[clamp(0.75rem,2vw,1.25rem)] shadow-md">
              <span>Testimonial</span>
            </div>

            <h2 
              className="font-bold text-[clamp(1.8rem,4.5vw,2.8rem)] leading-[1.2] mb-[clamp(0.75rem,2vw,1rem)] text-[#0F1729]"
              style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
            >
              Success Stories Fueled by<br />Our Resources
            </h2>
            <p 
              className="text-[clamp(0.9rem,1.5vw,1rem)] text-[#64748B] max-w-[750px] mx-auto"
              style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
            >
              Real users. Real improvements. Panda's ATS scan delivers clear insights that help resumes pass filters and catch recruiter attention.
            </p>
          </div>

          {/* Testimonials Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-[clamp(1rem,2vw,1.5rem)]">
            {[
              {
                text: "Panda's ATS scan showed me exactly what recruiters were missing. I updated my resume in one day and started getting interview calls.",
                author: "Operating Manager",
                company: "BuildTech Solution",
                avatar: "https://res.cloudinary.com/dinjlr7se/image/upload/v1770114378/85_bpvjjq.jpg",
                rating: 4
              },
              {
                text: "The keyword suggestions were game-changing. This tool feels like a career coach and resume expert combined.",
                author: "Project Lead",
                company: "Alpha Engineering",
                avatar: "https://res.cloudinary.com/dinjlr7se/image/upload/v1770027345/100_1_k6l9gy.jpg",
                rating: 4
              },
              {
                text: "Work directly with an expert to clarify your strategy, strengthen your profile, and move forward with confidence.",
                author: "HR Manager",
                company: "Wynot Solution",
                avatar: "https://res.cloudinary.com/dinjlr7se/image/upload/v1770027344/100_ustzr3.jpg",
                rating: 4
              },
              {
                text: "From formatting to verb strength, Panda covered everything. It gave me confidence before applying to top companies.",
                author: "Operating Manager",
                company: "BuildTech Solution",
                avatar: "https://res.cloudinary.com/dinjlr7se/image/upload/v1770027344/man_pvrvbi.jpg",
                rating: 4
              }
            ].map((testimonial, idx) => (
              <div 
                key={idx}
                className="bg-white rounded-[clamp(0.75rem,1vw,1rem)] p-[clamp(1.25rem,2.5vw,1.75rem)] border border-gray-200 shadow-sm hover:shadow-md transition-shadow duration-300"
              >
                {/* Stars */}
                <div className="flex gap-1 mb-3">
                  {[...Array(5)].map((_, i) => (
                    <svg 
                      key={i}
                      className={`w-4 h-4 ${i < testimonial.rating ? 'text-yellow-400' : 'text-gray-300'}`}
                      fill="currentColor"
                      viewBox="0 0 20 20"
                    >
                      <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
                    </svg>
                  ))}
                </div>

                {/* Testimonial Text */}
                <p 
                  className="text-[clamp(0.85rem,1.3vw,0.95rem)] leading-[1.6] text-[#374151] mb-4"
                  style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
                >
                  {testimonial.text}
                </p>

                {/* Author Info */}
                <div className="flex items-center gap-3 pt-3 border-t border-gray-200">
                  <img 
                    src={testimonial.avatar} 
                    alt={testimonial.author}
                    className="w-10 h-10 rounded-full object-cover flex-shrink-0"
                  />
                  <div>
                    <p className="text-sm font-bold text-[#111827]">{testimonial.author}</p>
                    <p className="text-xs text-[#6B7280]">{testimonial.company}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>

        </div>
      </section>

      {/* FAQ Section */}
      <section className="w-full py-[clamp(2rem,5vw,4rem)] px-[clamp(1rem,4vw,3rem)] bg-[#F3F1E4] relative overflow-hidden">
        <div className="max-w-[1280px] mx-auto">
          
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-[clamp(2rem,5vw,4rem)] items-start">
            
            {/* Left: Panda Image & Title */}
            <div className="text-center lg:text-left">
              {/* Badge */}
              <div className="inline-flex items-center gap-2 bg-[#1e293b] text-white text-[clamp(0.7rem,1.2vw,0.85rem)] font-semibold px-[clamp(0.75rem,2vw,1rem)] py-[clamp(0.4rem,1vw,0.5rem)] rounded-full mb-[clamp(0.75rem,2vw,1.25rem)] shadow-md">
                <span>FAQ's</span>
              </div>

              <h2 
                className="font-bold text-[clamp(1.8rem,4vw,2.5rem)] leading-[1.2] mb-[clamp(0.75rem,2vw,1rem)] text-[#0F1729]"
                style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
              >
                Explore Our Key<br />Services Offered
              </h2>
              <p 
                className="text-[clamp(0.85rem,1.3vw,0.95rem)] text-[#64748B] mb-[clamp(1.5rem,3vw,2.5rem)]"
                style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
              >
                Check out how our tailored services can help you succeed in your career.
              </p>

              {/* Panda Image */}
              <div className="flex justify-center lg:justify-start">
                <img 
                  src="https://res.cloudinary.com/dinjlr7se/image/upload/v1770113182/faqpanda1_aypehh.png" 
                  alt="Thinking Panda" 
                  className="w-full max-w-[300px] h-auto"
                />
              </div>
            </div>

            {/* Right: FAQ Accordion */}
            <div className="space-y-3">
              {atsFaqs.map((faq, idx) => (
                <div 
                  key={idx}
                  className="bg-white rounded-[clamp(0.75rem,1vw,1rem)] border border-gray-200 overflow-hidden transition-all duration-300"
                >
                  <button
                    onClick={() => setOpenFaq(openFaq === idx ? null : idx)}
                    className="w-full flex items-center justify-between p-[clamp(1rem,2vw,1.25rem)] text-left hover:bg-gray-50 transition-colors"
                  >
                    <span 
                      className="font-medium text-[clamp(0.9rem,1.4vw,1rem)] text-[#111827] pr-4"
                      style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
                    >
                      {faq.question}
                    </span>
                    <svg 
                      className={`w-5 h-5 text-[#6B7280] flex-shrink-0 transition-transform duration-300 ${openFaq === idx ? 'rotate-180' : ''}`}
                      fill="none" 
                      viewBox="0 0 24 24" 
                      stroke="currentColor"
                    >
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                    </svg>
                  </button>
                  
                  {openFaq === idx && (
                    <div className="px-[clamp(1rem,2vw,1.25rem)] pb-[clamp(1rem,2vw,1.25rem)] pt-0">
                      <p 
                        className="text-[clamp(0.85rem,1.3vw,0.95rem)] leading-[1.6] text-[#6B7280]"
                        style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
                      >
                        {faq.answer}
                      </p>
                    </div>
                  )}
                </div>
              ))}
            </div>

          </div>

        </div>
        
        {/* Background Grass */}
        <div className="absolute bottom-0 left-0 right-0 w-full z-30 pointer-events-none">
          <img src={smallGrass} alt="Grass Field" className="w-full h-auto" />
        </div>
      </section>

      <Footer />
    </div>
  );
};

export default AtsScoreCheckerPage;
