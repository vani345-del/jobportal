import { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useAuth } from '@clerk/clerk-react';
import { useNavigate } from 'react-router-dom';
import Navbar from '../../../components/layout/Navbar';
import Footer from '../../../components/layout/Footer';
import CompanyLogos from '../../../components/homepage/CompanyLogos';
import AtsScanner from '../../../components/homepage/AtsScanner';
import SuccessStories from '../../../components/homepage/SuccessStories';
import FaqSection from '../../../components/homepage/FaqSection';
import {
  fetchResumeTemplates,
  selectResumeTemplates,
  selectResumeTemplatesStatus
} from '../../../store/slices/resume-builder/templatesSlice';
import TemplatePreviewCard from '../../job-seeker/resume-builder/components/TemplatePreviewCard';
import type { AppDispatch } from '../../../store';

const AtsScoreCheckerPage = () => {
  const { getToken, isSignedIn } = useAuth();
  const navigate = useNavigate();
  const dispatch = useDispatch<AppDispatch>();

  const handleResumeBuilderNavigation = () => {
    const targetPath = '/resume-builder';

    if (!isSignedIn) {
      navigate(`/login?redirect=${encodeURIComponent(targetPath)}`);
      return;
    }

    navigate(targetPath);
  };

  const handleAtsNavigation = () => {
    const targetPath = '/ats-check';

    if (!isSignedIn) {
      navigate(`/login?redirect=${encodeURIComponent(targetPath)}`);
      return;
    }

    navigate(targetPath);
  };

  // Fetch templates on mount
  const templates = useSelector(selectResumeTemplates);
  const templatesStatus = useSelector(selectResumeTemplatesStatus);

  useEffect(() => {
    const loadTemplates = async () => {
      if (templatesStatus === 'idle') {
        // For public landing page, fetch templates without authentication
        // Only include token if user is signed in
        let token: string | undefined;
        if (isSignedIn) {
          const fetchedToken = await getToken();
          token = fetchedToken ?? undefined;
        }
        dispatch(fetchResumeTemplates(token));
      }
    };
    loadTemplates();
  }, [dispatch, getToken, isSignedIn, templatesStatus]);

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

  return (
    <div className="min-h-screen bg-[#F3F1E4] text-[#000000] selection:bg-gray-800 selection:text-white overflow-x-hidden flex flex-col">
      <Navbar />

      {/* Hero Section with ATS Preview UI */}
      <section className="relative w-full pt-2 sm:pt-3 md:pt-4 flex flex-col items-center justify-start pb-0 px-4 md:px-8 lg:px-12">
        <div className="max-w-[1400px] w-full px-4 sm:px-6 lg:px-8 mx-auto flex flex-col items-center text-center z-10 relative">

          {/* Badge */}
          <div className="inline-flex items-center gap-2 md:gap-2.5 rounded-full border border-gray-200/50 bg-[#A6A6A633] px-3 py-1.5 md:px-4 md:py-2 mb-1 md:mb-2 shadow-sm">
            <div className="flex -space-x-2">
              <img className="w-5 h-5 rounded-full border-2 border-white object-cover" src="https://res.cloudinary.com/dinjlr7se/image/upload/v1770027344/man_pvrvbi.jpg" alt="Professional 1" />
              <img className="w-5 h-5 rounded-full border-2 border-white object-cover" src="https://res.cloudinary.com/dinjlr7se/image/upload/v1770027344/100_ustzr3.jpg" alt="Professional 2" />
              <img className="w-5 h-5 rounded-full border-2 border-white object-cover" src="https://res.cloudinary.com/dinjlr7se/image/upload/v1770027345/100_1_k6l9gy.jpg" alt="Professional 3" />
            </div>
            <span className="text-xs md:text-sm font-medium text-gray-800">
              Trusted by 100+ Global professionals
            </span>
          </div>

          {/* Headline */}
          <h1
            className="font-bold text-3xl md:text-4xl lg:text-5xl xl:text-6xl leading-tight mb-2 md:mb-3 max-w-4xl text-[#111827]"
            style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
          >
            Beat the ATS & Land Your Dream Job
          </h1>

          {/* Subheading */}
          <p
            className="text-sm md:text-base lg:text-lg leading-relaxed text-[#6B7280] max-w-3xl mb-4 md:mb-6 lg:mb-8"
            style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
          >
            Get your resume ATS-ready with our AI-powered score checker. Instantly see how your resume performs and get actionable feedback to increase your chances.
          </p>

          {/* ATS Preview Card - UI Based */}
          <div className="relative w-full max-w-4xl mx-auto">

            {/* Floating Score Card (Left) - Hidden on mobile */}
            <div className="hidden md:block absolute left-0 top-1/2 -translate-y-1/2 -translate-x-8 lg:-translate-x-16 z-20">
              <div className="bg-[#F3F4F6] rounded-xl md:rounded-2xl p-3 md:p-4 shadow-lg">
                <div className="flex flex-col items-center">
                  {/* Circular Score */}
                  <div className="relative w-20 h-20 lg:w-24 lg:h-24 mb-2">
                    <svg className="w-full h-full transform -rotate-90">
                      <circle cx="50%" cy="50%" r="40%" stroke="#E5E7EB" strokeWidth="8" fill="none" />
                      <circle cx="50%" cy="50%" r="40%" stroke="#FACC15" strokeWidth="8" fill="none"
                        strokeDasharray="251" strokeDashoffset="63" strokeLinecap="round"
                        className="transition-all duration-1000" />
                    </svg>
                    <div className="absolute inset-0 flex items-center justify-center">
                      <span className="text-xl lg:text-2xl font-bold text-[#111827]">75%</span>
                    </div>
                  </div>
                  <div className="text-center mb-2">
                    <p className="text-xs font-bold text-[#111827] mb-0.5">SCORE</p>
                    <p className="text-[10px] text-[#FACC15] font-semibold">A little bit more Boss! 🐼</p>
                    <p className="text-[10px] text-[#6B7280]">Your resume got a panda review! A few<br />tweaks can make it shine. ✨</p>
                    <div className="flex items-center gap-1 mt-1 text-[10px] text-[#DC2626] justify-center">
                      <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
                        <path d="M10 2a.75.75 0 01.75.75v5.59l1.95-2.1a.75.75 0 111.1 1.02l-3.25 3.5a.75.75 0 01-1.1 0L6.2 7.26a.75.75 0 111.1-1.02l1.95 2.1V2.75A.75.75 0 0110 2z" />
                      </svg>
                      <span>DEXTER.SDE.PDF</span>
                    </div>
                  </div>

                  {/* Metrics */}
                  <div className="w-full space-y-1.5 mb-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] text-[#374151]">Content Quality</span>
                      <div className="flex items-center gap-1">
                        <span className="text-[10px] font-bold text-[#111827]">72%</span>
                        <svg className="w-2.5 h-2.5 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" /></svg>
                      </div>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] text-[#374151]">Section Structure</span>
                      <div className="flex items-center gap-1">
                        <span className="text-[10px] font-bold text-[#111827]">84%</span>
                        <svg className="w-2.5 h-2.5 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" /></svg>
                      </div>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] text-[#374151]">ATS Compatibility</span>
                      <div className="flex items-center gap-1">
                        <span className="text-[10px] font-bold text-[#111827]">55%</span>
                        <svg className="w-2.5 h-2.5 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" /></svg>
                      </div>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] text-[#374151]">Job Alignment</span>
                      <div className="flex items-center gap-1">
                        <span className="text-[10px] font-bold text-[#111827]">40%</span>
                        <svg className="w-2.5 h-2.5 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" /></svg>
                      </div>
                    </div>
                  </div>

                  {/* Buttons */}
                  <button
                    onClick={handleAtsNavigation}
                    className="w-full text-white font-semibold text-[10px] px-3 py-1.5 rounded-lg mb-1 shadow-md"
                    style={{ background: 'linear-gradient(360deg, #22C55E 0%, #059669 51.8%)' }}
                  >
                    ✨ Optimize My Resume
                  </button>
                  <button className="w-full text-[#374151] font-medium text-[10px] px-3 py-1.5 rounded-lg border border-gray-200 bg-white hover:bg-gray-50">
                    🔄 Re- Analysis
                  </button>
                </div>
              </div>
            </div>

            {/* Main Resume Panel */}
            <div className="bg-white rounded-xl md:rounded-2xl p-4 md:p-6 lg:p-8 shadow-xl relative z-10">

              {/* Header */}
              <div className="mb-4">
                <h2 className="text-xl md:text-2xl lg:text-3xl font-bold text-[#111827] mb-2" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                  Resume Index
                </h2>
                <p className="text-xs md:text-sm text-panda-green font-medium mb-1">
                  <span className="font-bold">Impressive result!</span> Your resume is performing at a high level and clearly highlights your strengths.
                </p>
                <p className="text-xs md:text-sm text-[#6B7280]">
                  Keep it updated with new skills, achievements, and experiences as your career moves forward to ensure it always reflects your best professional self.
                </p>
              </div>

              {/* Overall Progress Bar */}
              <div className="mb-4">
                <div className="relative w-full h-6 bg-gray-200 rounded-full overflow-hidden">
                  <div className="absolute inset-0 bg-[#FACC15] rounded-full" style={{ width: '75%' }}></div>
                  <div className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center gap-2">
                    <span className="text-lg">🐼</span>
                  </div>
                </div>
                <div className="mt-2 text-center">
                  <p className="text-sm font-bold text-[#111827]">Great news!  🐼</p>
                  <p className="text-xs text-[#6B7280]">
                    Panda understood 75% of your resume using smart ATS magic. Just a few tweaks, and Panda will catch it all! 🚀
                  </p>
                </div>
              </div>

              {/* Must-Have Sections */}
              <div className="mb-4">
                <h3 className="text-sm font-bold text-[#111827] mb-2" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                  Must-Have Sections
                </h3>

                {/* Contact Information */}
                <div className="mb-2">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs md:text-sm text-[#374151] font-medium">Contact Information</span>
                    <div className="flex items-center gap-2">
                      <span className="text-xs md:text-sm font-bold text-[#111827]">100%</span>
                      <span className="bg-emerald-100 text-emerald-700 text-[10px] font-medium px-1.5 py-0.5 rounded">No issues</span>
                    </div>
                  </div>
                  <div className="w-full h-1.5 bg-gray-200 rounded-full overflow-hidden">
                    <div className="h-full bg-emerald-500 rounded-full" style={{ width: '100%' }}></div>
                  </div>
                </div>

                {/* Spelling Grammar */}
                <div className="mb-2">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs md:text-sm text-[#374151] font-medium">Spelling, Grammar & Readability</span>
                    <div className="flex items-center gap-2">
                      <span className="text-xs md:text-sm font-bold text-[#111827]">73%</span>
                    </div>
                  </div>
                  <div className="w-full h-1.5 bg-gray-200 rounded-full overflow-hidden">
                    <div className="h-full bg-yellow-400 rounded-full" style={{ width: '73%' }}></div>
                  </div>
                </div>
              </div>

              {/* Section Scores */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2 mb-4">
                <div className="flex items-center justify-between p-2 bg-gray-50 rounded-lg">
                  <span className="text-xs font-medium text-[#374151]">Content Quality</span>
                  <span className="text-xs font-bold text-yellow-600">72%</span>
                </div>
                <div className="flex items-center justify-between p-2 bg-gray-50 rounded-lg">
                  <span className="text-xs font-medium text-[#374151]">Section Structure</span>
                  <span className="text-xs font-bold text-emerald-600">84%</span>
                </div>
                <div className="flex items-center justify-between p-2 bg-gray-50 rounded-lg">
                  <span className="text-xs font-medium text-[#374151]">ATS Compatibility</span>
                  <span className="text-xs font-bold text-yellow-600">55%</span>
                </div>
                <div className="flex items-center justify-between p-2 bg-gray-50 rounded-lg">
                  <span className="text-xs font-medium text-[#374151]">Job Alignment</span>
                  <span className="text-xs font-bold text-yellow-600">40%</span>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex flex-wrap gap-2 justify-center">
                <button
                  onClick={handleAtsNavigation}
                  className="bg-emerald-500 hover:bg-emerald-600 text-white font-medium text-xs md:text-sm px-4 py-2 rounded-lg transition-colors flex items-center gap-2">
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                  </svg>
                  Optimize My Resume
                </button>
                <button className="bg-gray-100 hover:bg-gray-200 text-gray-800 font-medium text-xs md:text-sm px-4 py-2 rounded-lg transition-colors flex items-center gap-2">
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                  </svg>
                  Re - Analysis
                </button>
              </div>
            </div>

            {/* Panda Image (Right) - Hidden on mobile */}
            <div className="hidden md:block absolute right-0 top-1/4 translate-x-8 lg:translate-x-16 z-20">
              <img
                src="https://res.cloudinary.com/dinjlr7se/image/upload/v1775139352/Adobe_Express_-_file_22_1_cl77uy.png"
                alt="CareerPanda"
                className="w-28 lg:w-36 h-auto object-contain"
              />
            </div>

          </div>
        </div>
      </section>

      {/* Company Logos Section */}
      <CompanyLogos />

      {/* Why CareerPanda Section */}
      <section className="w-full py-8 md:py-12 lg:py-16 px-4 md:px-8 lg:px-12 bg-[#F3F1E4]">
        <div className="max-w-[1280px] mx-auto">

          {/* Section Header */}
          <div className="text-center mb-8 md:mb-12 lg:mb-14">
            {/* Badge */}
            <div className="inline-flex items-center gap-2 bg-[#1e293b] text-white text-xs md:text-sm font-semibold px-3 md:px-4 py-2 md:py-2.5 rounded-full mb-3 md:mb-4 lg:mb-5 shadow-md">
              <span>Why Careerpanda</span>
            </div>

            {/* Headline */}
            <h2
              className="font-bold text-3xl md:text-4xl lg:text-5xl leading-[1.2] mb-3 md:mb-4 text-[#0F1729]"
              style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
            >
              Make Your Resume a Rockstar with <br className="hidden md:block" />CareerPanda!
            </h2>

            {/* Subheading */}
            <p
              className="text-base md:text-lg text-[#64748B] max-w-[650px] mx-auto"
              style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
            >
              Stand out, get noticed, and let recruiters do a double-take.
            </p>
          </div>

          {/* Three Cards Grid - Matching Figma */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5 md:gap-6 mb-7 md:mb-9 lg:mb-11">

            {/* Left Card - Resume with Pencil */}
            <article className="rounded-[14px] p-1 md:p-2 text-center hover:shadow-md transition-shadow duration-300 md:min-h-[390px]">
              <div className="relative h-[138px] sm:h-[150px] md:h-[190px] mb-3 md:mb-4 flex items-center justify-center bg-[#BFEBD7] rounded-[14px] p-4 md:p-5 overflow-hidden">
                <img
                  src="https://res.cloudinary.com/dinjlr7se/image/upload/v1770091812/resume1_st4j0i.png"
                  alt="Resume Template"
                  className="w-[40%] h-auto object-contain drop-shadow-md"
                />
                <img
                  src="https://res.cloudinary.com/dinjlr7se/image/upload/v1776253775/Group_fdjiz2.png"
                  alt="Pencil icon"
                  className="absolute left-2 md:left-3 bottom-2 md:bottom-3 w-8 md:w-10 h-auto"
                />
              </div>
              <div className="bg-white rounded-[12px] px-4 md:px-5 py-3 sm:py-4 md:py-5 shadow-sm border border-[#E5E7EB]">
                <h3
                  className="font-bold text-[clamp(1.45rem,2.1vw,1.95rem)] leading-[1.12] mb-2 text-[#111827]"
                  style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
                >
                  Snag the Head Start, Panda-Style!
                </h3>
                <p
                  className="text-sm md:text-base leading-[1.55] text-[#475569]"
                  style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
                >
                  Skip the boring writing, save time, and let our ATS-friendly content do the heavy lifting.
                </p>
              </div>
            </article>

            {/* Middle Card - Grammar & Readability */}
            <article className="rounded-[14px] p-1 md:p-2 text-center hover:shadow-md transition-shadow duration-300 md:min-h-[390px]">
              <div className="relative bg-[#BFEBD7] rounded-[14px] p-4 md:p-5 mb-3 md:mb-4 shadow-sm min-h-[138px] sm:min-h-[150px] md:min-h-[190px] flex items-center justify-center">
                <img
                  src="https://res.cloudinary.com/dinjlr7se/image/upload/v1776265125/Frame_2207_1_1_bmajvm.png"
                  alt="Grammar and readability panel"
                  className="w-full max-w-[230px] md:max-w-[260px] h-auto rounded-lg object-contain"
                />
              </div>

              <div className="bg-white rounded-[12px] px-4 md:px-5 py-3 sm:py-4 md:py-5 shadow-sm border border-[#E5E7EB]">
                <h3
                  className="font-bold text-[clamp(1.45rem,2.1vw,1.95rem)] leading-[1.12] mb-2 text-[#111827]"
                  style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
                >
                  Let AI Be Your Brainy Buddy!
                </h3>
                <p
                  className="text-sm md:text-base leading-[1.55] text-[#475569]"
                  style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
                >
                  Spark ideas, find the perfect words, and show off your achievements like a pro.
                </p>
              </div>
            </article>

            {/* Right Card - Resume with Score */}
            <article className="rounded-[14px] p-1 md:p-2 text-center hover:shadow-md transition-shadow duration-300 relative md:min-h-[390px]">
              <div className="relative h-[138px] sm:h-[150px] md:h-[190px] mb-3 md:mb-4 flex items-center justify-center bg-[#BFEBD7] rounded-[14px] p-4 md:p-5 overflow-hidden">
                <img
                  src="https://res.cloudinary.com/dinjlr7se/image/upload/v1770091812/resume1_st4j0i.png"
                  alt="Resume Template"
                  className="w-[40%] h-auto object-contain drop-shadow-md"
                />
                <div className="absolute top-2 right-2 md:right-3 bg-white rounded-full p-2.5 shadow-md">
                  <div className="relative w-14 h-14">
                    <svg className="w-full h-full transform -rotate-90">
                      <circle cx="50%" cy="50%" r="25" stroke="#E5E7EB" strokeWidth="6" fill="none" />
                      <circle cx="50%" cy="50%" r="25" stroke="#FACC15" strokeWidth="6" fill="none" strokeDasharray="157" strokeDashoffset="39" strokeLinecap="round" />
                    </svg>
                    <div className="absolute inset-0 flex items-center justify-center">
                      <span className="text-xl font-bold text-[#111827]">75%</span>
                    </div>
                  </div>
                </div>
              </div>
              <div className="bg-white rounded-[12px] px-4 md:px-5 py-3 sm:py-4 md:py-5 shadow-sm border border-[#E5E7EB]">
                <h3
                  className="font-bold text-[clamp(1.45rem,2.1vw,1.95rem)] leading-[1.12] mb-2 text-[#111827]"
                  style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
                >
                  Get Spotted, Get Hired!
                </h3>
                <p
                  className="text-sm md:text-base leading-[1.55] text-[#475569]"
                  style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
                >
                  Your CareerPanda resume slips through robot gatekeepers and winks straight at recruiters.
                </p>
              </div>
            </article>
          </div>

          {/* CTA Button */}
          <div className="text-center">
            <button
              onClick={handleAtsNavigation}
              className="bg-[#0F1729] text-white font-semibold text-sm md:text-base px-6 md:px-7 py-3 rounded-lg hover:bg-black transition-all duration-300 shadow-md inline-flex items-center gap-2"
              style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
            >
              <span>🐼</span>
              Panda! check my Resume
            </button>
          </div>

        </div>
      </section>

      {/* ATS Scanner Section (Reused from Homepage) */}
      <AtsScanner bgColor="bg-[#F3F1E4]" hideRightColumn={false} checkResumePath="/resume-builder" />

      {/* Resume Templates Section */}
      <section className="w-full py-8 md:py-12 lg:py-16 px-4 md:px-8 lg:px-12 bg-[#059669]">
        <div className="max-w-[1400px] xl:max-w-[1600px] mx-auto">

          {/* Section Header */}
          <div className="text-center mb-8 md:mb-12 lg:mb-14">
            <h2
              className="font-bold text-3xl md:text-4xl lg:text-5xl leading-[1.2] mb-3 md:mb-4 text-white"
              style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
            >
              Pick Your Perfect Panda-<span className="text-[#FDE68A]">Approved</span><br />Resume!
            </h2>
            <p
              className="text-base md:text-lg text-white/90 max-w-[700px] mx-auto"
              style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
            >
              10+ ATS-friendly templates, perfectly formatted, and ready to charm both robots and recruiters. 🤖🔥
            </p>
          </div>

          {templatesStatus === 'loading' ? (
            <div className="flex justify-center py-16">
              <div className="h-10 w-10 animate-spin rounded-full border-4 border-white border-t-transparent"></div>
            </div>
          ) : templatesStatus === 'succeeded' && templates.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8">
              {templates.slice(0, 6).map((template) => (
                <TemplatePreviewCard key={template.id} template={template} />
              ))}
            </div>
          ) : (
            <div className="rounded-xl bg-white/10 border border-white/20 p-16 text-center text-white/80">
              No templates could be loaded. Please try again later.
            </div>
          )}

        </div>
      </section>

      <SuccessStories
        badgeText="Testimonial"
        title={(
          <>
            Success Stories Fueled by<br />
            Our Resources
          </>
        )}
        subtitle="Real users. Real improvements. Panda's ATS scan delivers clear insights that help resumes pass filters and catch recruiter attention."
        testimonials={[
          {
            text: "Panda's ATS scan showed me exactly what recruiters were missing. I updated my resume in one day and started getting interview calls.",
            role: 'Operating Manager',
            company: 'BuildTech Solution',
            avatar: 'https://res.cloudinary.com/dinjlr7se/image/upload/v1770114378/85_bpvjjq.jpg',
          },
          {
            text: 'The keyword suggestions were game-changing. This tool feels like a career coach and resume expert combined.',
            role: 'Project Lead',
            company: 'Alpha Engineering',
            avatar: 'https://res.cloudinary.com/dinjlr7se/image/upload/v1770027345/100_1_k6l9gy.jpg',
          },
          {
            text: 'Work directly with an expert to clarify your strategy, strengthen your profile, and move forward with confidence.',
            role: 'HR Manager',
            company: 'Wynot Solution',
            avatar: 'https://res.cloudinary.com/dinjlr7se/image/upload/v1770027344/100_ustzr3.jpg',
          },
          {
            text: 'From formatting to verb strength, Panda covered everything. It gave me confidence before applying to top companies.',
            role: 'Operating Manager',
            company: 'BuildTech Solution',
            avatar: 'https://res.cloudinary.com/dinjlr7se/image/upload/v1770027344/man_pvrvbi.jpg',
          },
        ]}
      />

      <FaqSection
        description="Check out how our tailored services can help you succeed in your career."
        faqs={atsFaqs}
      />

      <Footer />
    </div>
  );
};

export default AtsScoreCheckerPage;