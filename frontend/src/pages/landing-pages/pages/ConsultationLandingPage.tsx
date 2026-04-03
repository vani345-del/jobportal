import { useState } from 'react';
import Navbar from '../../../components/layout/Navbar';
import Footer from '../../../components/layout/Footer';
import CompanyLogos from '../../../components/homepage/CompanyLogos';
import smallGrass from '../../../assets/homepage/smallgraces.png';

const ConsultationLandingPage = () => {
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const consultationFaqs = [
    {
      question: "What kind of consultation services do you offer?",
      answer: "We offer personalized 1-on-1 consultation sessions covering career guidance, resume reviews, interview preparation, career strategy planning, LinkedIn profile optimization, and salary negotiation. Our expert consultants tailor each session to your specific needs and goals."
    },
    {
      question: "How long is each consultation session?",
      answer: "Each consultation session typically lasts 45-60 minutes. This gives us enough time to dive deep into your concerns, provide actionable advice, and answer all your questions. You can book multiple sessions for ongoing guidance."
    },
    {
      question: "Who are the consultants and what are their qualifications?",
      answer: "Our consultants are industry professionals with 5+ years of experience in their respective fields. They include senior tech recruiters, hiring managers at FAANG companies, career coaches, and industry experts who have successfully guided hundreds of professionals in their career journeys."
    },
    {
      question: "How do I schedule a consultation session?",
      answer: "Simply browse our expert consultants, select one that matches your needs, and click 'View More' to see their availability. You can then book a time slot that works best for you. You'll receive a confirmation email with meeting details and a calendar invite."
    },
    {
      question: "What if I'm not satisfied with my consultation?",
      answer: "Your satisfaction is our priority. If you're not completely satisfied with your first consultation, we offer a 100% money-back guarantee within 24 hours. We also provide the option to reschedule with a different consultant at no extra cost."
    },
    {
      question: "Can I get ongoing mentorship instead of one-time consultation?",
      answer: "Yes! We offer both one-time consultation sessions and ongoing mentorship packages. Our recurring consultation programs allow you to work with the same mentor over several sessions to achieve your long-term career goals strategically."
    }
  ];

  const faqPanda = "https://res.cloudinary.com/dinjlr7se/image/upload/v1770113182/faqpanda1_aypehh.png";

  return (
    <div className="min-h-screen bg-[#F3F1E4] text-[#000000] selection:bg-gray-800 selection:text-white overflow-x-hidden flex flex-col">
      <Navbar />
      <section className="relative w-full pt-2 sm:pt-4 md:pt-6 flex flex-col items-center justify-start pb-0">
        <div className="max-w-[1400px] w-full px-4 sm:px-6 lg:px-8 mx-auto flex flex-col items-center text-center z-10 relative">

        {/* Top Badge */}
        <div className="inline-flex items-center gap-[6px] sm:gap-[10px] rounded-full border border-gray-200/50 bg-[#A6A6A633] px-3 py-1.5 sm:px-4 sm:py-2 mb-2 sm:mb-3 shadow-sm">
          <div className="flex -space-x-1 sm:-space-x-2">
            <img className="h-4 w-4 sm:h-5 sm:w-5 rounded-full border-2 border-white object-cover" src="https://res.cloudinary.com/dinjlr7se/image/upload/v1770027344/man_pvrvbi.jpg" alt="Professional 1" />
            <img className="h-4 w-4 sm:h-5 sm:w-5 rounded-full border-2 border-white object-cover" src="https://res.cloudinary.com/dinjlr7se/image/upload/v1770027344/100_ustzr3.jpg" alt="Professional 2" />
            <img className="h-4 w-4 sm:h-5 sm:w-5 rounded-full border-2 border-white object-cover" src="https://res.cloudinary.com/dinjlr7se/image/upload/v1770027345/100_1_k6l9gy.jpg" alt="Professional 3" />
          </div>
          <span className="text-[10px] sm:text-[12px] font-medium text-gray-800">
            Trusted by 100+ Global Professionals
          </span>
        </div>

        {/* Headline */}
        <h1
          className="font-bold text-[28px] sm:text-[36px] lg:text-[46px] xl:text-[54px] leading-[1.1] tracking-normal mb-2 max-w-[800px] text-[#0F1729]"
          style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
        >
          Unlock Your Potential with One-on-One Guidance
        </h1>

        {/* Subheading */}
        <p
          className="font-medium text-[12px] sm:text-[13px] lg:text-[14px] leading-[1.5] text-[#4B5563] max-w-[600px] mb-3 sm:mb-5"
          style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
        >
          Get personalized guidance from experts to grow faster, gain clarity, and achieve your goals.
        </p>

        {/* Main Visual - Single Image as per requirements */}
        <div className="relative w-full max-w-[800px] lg:max-w-[1000px] xl:max-w-[1100px] mx-auto flex justify-center mt-0 sm:mt-2 lg:mt-4 pb-0">
          <img
            src="https://res.cloudinary.com/dinjlr7se/image/upload/v1775111904/Frame_2247_uncism.png"
            alt="One-on-One Guidance Illustration"
            className="w-full h-auto drop-shadow-[0_20px_40px_rgba(0,0,0,0.06)] rounded-t-xl object-contain object-top"
          />
        </div>

        </div>
      </section>

      {/* Company Logos Section */}
      <CompanyLogos />

      {/* Guidance Section */}
      <section className="w-full bg-[#F3F1E4] px-[clamp(1rem,4vw,3rem)] pt-[clamp(2rem,6vw,5rem)] pb-[clamp(2rem,6vw,5rem)]">
        <div className="max-w-[1280px] mx-auto flex flex-col items-center text-center">

          {/* Top Badge */}
          <div 
            className="inline-flex items-center justify-center bg-[#0F172A] text-white font-medium rounded-full mb-[clamp(0.75rem,2vw,1.5rem)] px-[0.9em] py-[0.35em] text-[clamp(0.7rem,1vw,0.85rem)]"
            style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
          >
            How Panda AI magic works ✨
          </div>

          {/* Main Headline */}
          <h2 
            className="font-bold text-[#1F2937] leading-[1.2] tracking-normal mx-auto max-w-[850px] text-[clamp(1.8rem,4vw,2.8rem)]"
            style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
          >
            Shape your future with guidance that works in the real world.
          </h2>

          {/* Subheading */}
          <p 
            className="font-medium text-[#6B7280] leading-[1.6] mx-auto max-w-[650px] mt-[clamp(0.5rem,1.5vw,1rem)] text-[clamp(0.9rem,1.5vw,1rem)]"
            style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
          >
            Talk to expert mentors, get real-world guidance, and plan your career with confidence.
          </p>

          {/* Cards Container */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-[clamp(1rem,2.5vw,1.5rem)] mt-[clamp(1.5rem,4vw,3rem)] w-full text-left">
            
            {/* Card 1 */}
            <div 
              className="flex flex-row items-start p-[clamp(1rem,2.5vw,1.5rem)] rounded-[clamp(0.75rem,1vw,1rem)] gap-[clamp(0.5rem,1.5vw,0.75rem)] text-white h-auto shadow-sm"
              style={{ background: 'linear-gradient(90deg, #059669 0%, #11B17F 100%)' }}
            >
              <div className="bg-white text-[#065F46] rounded-full flex items-center justify-center font-bold w-[clamp(2rem,5vw,2.5rem)] h-[clamp(2rem,5vw,2.5rem)] text-[clamp(0.9rem,2vw,1.1rem)] flex-shrink-0 mt-[2px]">
                1
              </div>
              <div className="flex flex-col items-start gap-[clamp(0.2rem,1vw,0.4rem)]">
                <h3 className="font-bold leading-[1.4] text-[clamp(1rem,2vw,1.15rem)]" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                  Access leading Consultation expertise.
                </h3>
                <p className="leading-[1.5] text-white/85 text-[clamp(0.8rem,1.5vw,0.9rem)]" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                  From Career to review, gain free guidance from top professionals in the field.
                </p>
              </div>
            </div>

            {/* Card 2 */}
            <div 
              className="flex flex-row items-start p-[clamp(1rem,2.5vw,1.5rem)] rounded-[clamp(0.75rem,1vw,1rem)] gap-[clamp(0.5rem,1.5vw,0.75rem)] text-white h-auto shadow-sm"
              style={{ background: 'linear-gradient(90deg, #059669 0%, #11B17F 100%)' }}
            >
              <div className="bg-white text-[#065F46] rounded-full flex items-center justify-center font-bold w-[clamp(2rem,5vw,2.5rem)] h-[clamp(2rem,5vw,2.5rem)] text-[clamp(0.9rem,2vw,1.1rem)] flex-shrink-0 mt-[2px]">
                2
              </div>
              <div className="flex flex-col items-start gap-[clamp(0.2rem,1vw,0.4rem)]">
                <h3 className="font-bold leading-[1.4] text-[clamp(1rem,2vw,1.15rem)]" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                  Tailored Consultation for accelerated growth.
                </h3>
                <p className="leading-[1.5] text-white/85 text-[clamp(0.8rem,1.5vw,0.9rem)]" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                  Book 1:1 sessions to receive actionable advice and insights to advance your work efficiently.
                </p>
              </div>
            </div>

            {/* Card 3 */}
            <div 
              className="flex flex-row items-start p-[clamp(1rem,2.5vw,1.5rem)] rounded-[clamp(0.75rem,1vw,1rem)] gap-[clamp(0.5rem,1.5vw,0.75rem)] text-white h-auto shadow-sm"
              style={{ background: 'linear-gradient(90deg, #059669 0%, #11B17F 100%)' }}
            >
              <div className="bg-white text-[#065F46] rounded-full flex items-center justify-center font-bold w-[clamp(2rem,5vw,2.5rem)] h-[clamp(2rem,5vw,2.5rem)] text-[clamp(0.9rem,2vw,1.1rem)] flex-shrink-0 mt-[2px]">
                3
              </div>
              <div className="flex flex-col items-start gap-[clamp(0.2rem,1vw,0.4rem)]">
                <h3 className="font-bold leading-[1.4] text-[clamp(1rem,2vw,1.15rem)]" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                  Achieve your career milestones.
                </h3>
                <p className="leading-[1.5] text-white/85 text-[clamp(0.8rem,1.5vw,0.9rem)]" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                  Engage in recurring consultation sessions to strategically work toward long-term career goals.
                </p>
              </div>
            </div>

          </div>
        </div>
      </section>

      {/* Expert Spotlight Section */}
      <section className="relative w-full bg-[#F3F1E4] py-[clamp(1.5rem,4vw,3rem)]">
        <div className="max-w-[1200px] w-full px-[clamp(1rem,4vw,3rem)] mx-auto flex flex-col">
          
          {/* Header Row */}
          <div className="flex flex-col gap-2 mb-[clamp(1.5rem,4vw,3rem)] text-left">
            <h2 className="font-bold text-[clamp(1.8rem,4vw,2.5rem)] leading-[1.2] text-[#1F2937]" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
              Expert <span className="text-[#059669]">Consultator</span> Spotlight in the Week
            </h2>
            <p className="text-[#6B7280] text-[clamp(0.9rem,1.5vw,1rem)]" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
              Meet the mentors who are shaping future engineers with their guidance.
            </p>
          </div>

          {/* Controls Row */}
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6 sm:mb-8">
            <div className="flex gap-3 w-full sm:w-auto">
              <button className="flex items-center justify-between bg-white border border-[#E5E7EB] rounded-md px-4 py-2 text-sm text-[#4B5563] font-medium shadow-sm w-full sm:w-[160px]">
                <span className="flex items-center gap-2">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"></polygon></svg>
                  Filter By Branch
                </span>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="6 9 12 15 18 9"></polyline></svg>
              </button>
              <button className="flex items-center justify-between bg-white border border-[#E5E7EB] rounded-md px-4 py-2 text-sm text-[#4B5563] font-medium shadowsm w-full sm:w-[160px]">
                <span className="flex items-center gap-2">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon></svg>
                  Sort By Rating
                </span>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="6 9 12 15 18 9"></polyline></svg>
              </button>
            </div>
            
            <div className="flex gap-2 self-end sm:self-auto hidden sm:flex">
              <button className="bg-[#E5E7EB] hover:bg-[#D1D5DB] rounded-md w-8 h-8 flex items-center justify-center transition-colors">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#4B5563" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="15 18 9 12 15 6"></polyline></svg>
              </button>
              <button className="bg-[#E5E7EB] hover:bg-[#D1D5DB] rounded-md w-8 h-8 flex items-center justify-center transition-colors">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#4B5563" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="9 18 15 12 9 6"></polyline></svg>
              </button>
            </div>
          </div>

          {/* Cards Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-[clamp(1rem,2.5vw,2rem)]">
            
            {[
              {
                name: 'Marcus Thorne',
                role: 'Senior Tech Recruiter',
                rating: '5.0',
                reviews: '89 reviews',
                image: 'https://res.cloudinary.com/dinjlr7se/image/upload/v1770027345/100_1_k6l9gy.jpg',
                description: 'Expert in helping mid-level managers transition into executive leadership roles.',
                tags: ['Leadership', 'Strategy', 'Negotiation'],
                price: '$85'
              },
              {
                name: 'Marcus Thorne',
                role: 'Senior Tech Recruiter',
                rating: '5.0',
                reviews: '89 reviews',
                image: 'https://res.cloudinary.com/dinjlr7se/image/upload/v1770027344/100_ustzr3.jpg',
                description: "Insider tips for FAANG interviews. I've placed over 200 candidates in top tier tech.",
                tags: ['Interview Prep', 'FAANG', 'Resume'],
                price: '$85'
              },
              {
                name: 'Elena Rodriguez',
                role: 'Product Design Lead',
                rating: '4.8',
                reviews: '215 reviews',
                image: 'https://res.cloudinary.com/dinjlr7se/image/upload/v1770027344/man_pvrvbi.jpg',
                description: 'Passionate about design systems and helping junior designers build strong portfolios.',
                tags: ['UI/UX', 'Figma', 'Portfolio'],
                price: '$85'
              }
            ].map((mentor, index) => (
              <div key={index} className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100 flex flex-col h-full">
                
                {/* Mentor Header */}
                <div className="flex gap-4 mb-4">
                  <img src={mentor.image} alt={mentor.name} className="w-16 h-16 rounded-xl object-cover" />
                  <div className="flex flex-col justify-center">
                    <h3 className="font-bold text-[#1F2937] text-lg leading-tight" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>{mentor.name}</h3>
                    <p className="text-gray-500 text-xs mb-1" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>{mentor.role}</p>
                    <div className="flex items-center gap-1">
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="#F59E0B" stroke="#F59E0B" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon></svg>
                      <span className="font-bold text-xs text-[#1F2937]">{mentor.rating}</span>
                      <span className="text-gray-400 text-[10px]">({mentor.reviews})</span>
                    </div>
                  </div>
                </div>

                {/* Description */}
                <p className="text-[#4B5563] text-sm mb-4 flex-grow tracking-tight" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                  {mentor.description}
                </p>

                {/* Tags */}
                <div className="flex flex-wrap gap-2 mb-6 mt-auto">
                  {mentor.tags.map((tag, i) => (
                    <span key={i} className="bg-[#F3F4F6] text-[#059669] text-[10px] font-bold px-2 py-1 rounded-full whitespace-nowrap">
                      {tag}
                    </span>
                  ))}
                </div>

                {/* Footer (Price & Button) */}
                <div className="flex justify-between items-end mt-auto pt-2 border-t border-gray-50">
                  <div className="flex flex-col">
                    <span className="text-[9px] font-bold text-gray-400 tracking-wider">STARTS FROM</span>
                    <div className="flex items-baseline">
                      <span className="font-bold text-xl text-[#1F2937] leading-none">{mentor.price}</span>
                      <span className="text-gray-400 text-xs ml-1 font-medium">/hr</span>
                    </div>
                  </div>
                  <button className="bg-[#059669] hover:bg-[#047857] text-white text-xs font-bold px-4 py-2.5 rounded-lg transition-colors" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                    View More
                  </button>
                </div>

              </div>
            ))}
          </div>
          
        </div>
      </section>

      {/* Why Choose Consultation Section */}
      <section className="w-full bg-[#F3F1E4] py-[clamp(1.5rem,4vw,3.5rem)] px-[clamp(1rem,4vw,3rem)]">
        <div className="max-w-[1240px] mx-auto flex flex-col items-center text-center">
          
          {/* Badge */}
          <div className="inline-flex items-center justify-center bg-[#0F172A] text-white font-medium text-[clamp(0.7rem,1vw,0.85rem)] rounded-full px-[0.9em] py-[0.35em] mb-[clamp(0.75rem,2vw,1.5rem)]" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
            Why choose Career Panda consultation ✨
          </div>

          {/* Headline */}
          <h2 className="font-bold text-[#1F2937] text-[clamp(1.8rem,4vw,2.8rem)] leading-[1.2] max-w-[850px] mx-auto" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
            Consultation That Builds clear Future-Ready Students
          </h2>

          {/* Subheading */}
          <p className="text-[#6B7280] text-[clamp(0.9rem,1.5vw,1rem)] leading-[1.6] max-w-[700px] mt-[clamp(0.5rem,1.5vw,1rem)] mx-auto" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
            Get tailored Consultation, curated resources, and career guidance designed specifically for your Career discipline â€" helping you build the right skills, gain clarity
          </p>

          {/* 4 Cards Grid */}
          <div className="w-full grid grid-cols-1 md:grid-cols-2 gap-[clamp(1rem,2.5vw,1.5rem)] mt-[clamp(1.5rem,4vw,3rem)] text-left">
            
            {/* Card 1 */}
            <div className="relative overflow-hidden flex flex-col justify-between items-start rounded-[clamp(0.75rem,1vw,1rem)] p-[clamp(1rem,2.5vw,1.75rem)] min-h-[clamp(180px,25vw,260px)] shadow-sm" style={{ background: 'linear-gradient(270.91deg, #FFFFFF 10.34%, #059669 37.69%, #059669 99.22%)' }}>
              <div className="z-10 w-full sm:w-2/3">
                <h3 className="font-bold text-white text-[clamp(1.2rem,2.5vw,1.5rem)] mb-2" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                  Ambitious Consultant for ambitious you..
                </h3>
                <p className="text-white/90 text-[clamp(0.85rem,1.5vw,0.95rem)] leading-snug lg:leading-relaxed" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                  Your goals, your pace, our guidance. Chat with expert mentors, gain real insights, and move forward with confidence in a friendly, stress-free way.
                </p>
              </div>
              {/* Floating Decoration (Hidden on small mobile for cleanliness, visible on sm+) */}
              <div className="absolute right-[-5%] top-[15%] w-1/3 max-w-[140px] hidden sm:block rotate-12 drop-shadow-lg opacity-90">
                <div className="bg-white rounded-lg p-2 shadow-md mb-2 flex items-center gap-2">
                  <div className="w-6 h-6 rounded-full bg-gray-200 shrink-0"></div>
                  <div className="h-2 w-12 bg-gray-200 rounded"></div>
                </div>
                <div className="bg-white rounded-lg p-2 shadow-md -translate-x-4 flex items-center gap-2">
                  <div className="w-6 h-6 rounded-full bg-gray-200 shrink-0"></div>
                  <div className="h-2 w-12 bg-gray-200 rounded"></div>
                </div>
              </div>
            </div>

            {/* Card 2 */}
            <div className="relative overflow-hidden flex flex-col justify-between items-start bg-white rounded-[clamp(0.75rem,1vw,1rem)] p-[clamp(1rem,2.5vw,1.75rem)] min-h-[clamp(180px,25vw,260px)] shadow-sm border border-gray-100">
              <div className="z-10 w-full sm:w-2/3">
                <h3 className="font-bold text-[#059669] text-[clamp(1.1rem,2vw,1.3rem)] mb-2" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                  Affordable cost, high learning value
                </h3>
                <p className="text-[#6B7280] text-[clamp(0.85rem,1.5vw,0.95rem)] leading-snug lg:leading-relaxed" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                  Access expert guidance at an affordable cost while gaining real, you make smarter career decisions.
                </p>
              </div>
              <div className="absolute right-0 bottom-0 w-1/3 max-w-[120px] opacity-20 sm:opacity-100 translate-x-4 translate-y-4">
                <svg viewBox="0 0 24 24" fill="none" stroke="#059669" strokeWidth="1" className="w-full h-full">
                  <path d="M22 10v6M2 10l10-5 10 5-10 5z" />
                  <path d="M6 12v5c3 3 9 3 12 0v-5" />
                </svg>
              </div>
            </div>

            {/* Card 3 */}
            <div className="relative overflow-hidden flex flex-col justify-between items-start bg-white rounded-[clamp(0.75rem,1vw,1rem)] p-[clamp(1rem,2.5vw,1.75rem)] min-h-[clamp(180px,25vw,260px)] shadow-sm border border-gray-100">
              <div className="z-10 w-full">
                <h3 className="font-bold text-[#1F2937] text-[clamp(1.1rem,2vw,1.3rem)] mb-2" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                  Providing perfect hassle-free Path
                </h3>
                <p className="text-[#6B7280] text-[clamp(0.85rem,1.5vw,0.95rem)] leading-snug lg:leading-relaxed mb-4 max-w-[90%]" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                  Work on live projects with Core Engineering Concepts or mentors guiding you to build an industry-ready portfolio.
                </p>
                <div className="flex flex-wrap gap-2">
                  <span className="inline-flex items-center gap-1.5 bg-[#F3F4F6] text-[#4B5563] text-[11px] font-semibold px-2.5 py-1.5 rounded-md">
                    <div className="w-1.5 h-1.5 rounded-full bg-[#059669]"></div> Skills
                  </span>
                  <span className="inline-flex items-center gap-1.5 bg-[#F3F4F6] text-[#4B5563] text-[11px] font-semibold px-2.5 py-1.5 rounded-md">
                    <div className="w-1.5 h-1.5 rounded-full bg-[#3B82F6]"></div> Planning
                  </span>
                  <span className="inline-flex items-center gap-1.5 bg-[#F3F4F6] text-[#4B5563] text-[11px] font-semibold px-2.5 py-1.5 rounded-md">
                    <div className="w-1.5 h-1.5 rounded-full bg-[#8B5CF6]"></div> Consultation
                  </span>
                </div>
              </div>
            </div>

            {/* Card 4 */}
            <div className="relative overflow-hidden flex flex-col justify-between items-start rounded-[clamp(0.75rem,1vw,1rem)] p-[clamp(1rem,2.5vw,1.75rem)] min-h-[clamp(180px,25vw,260px)] shadow-sm" style={{ background: 'linear-gradient(270.91deg, #FFFFFF 10.34%, #059669 37.69%, #059669 99.22%)' }}>
              <div className="z-10 w-full sm:w-2/3">
                <h3 className="font-bold text-white text-[clamp(1.2rem,2.5vw,1.5rem)] mb-2" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                  Helping you improve your mentorship
                </h3>
                <p className="text-white/90 text-[clamp(0.85rem,1.5vw,0.95rem)] leading-snug lg:leading-relaxed mb-4" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                  Let connect with consultant, what are you confused area !
                </p>
                <div className="flex flex-wrap gap-2">
                  <span className="inline-flex items-center gap-1.5 bg-white/20 hover:bg-white/30 cursor-pointer text-white text-[11px] font-semibold px-3 py-2 rounded-lg backdrop-blur-sm transition-colors border border-white/20">
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor"><path d="M19 0h-14c-2.761 0-5 2.239-5 5v14c0 2.761 2.239 5 5 5h14c2.762 0 5-2.239 5-5v-14c0-2.761-2.238-5-5-5zm-11 19h-3v-11h3v11zm-1.5-12.268c-.966 0-1.75-.79-1.75-1.764s.784-1.764 1.75-1.764 1.75.79 1.75 1.764-.783 1.764-1.75 1.764zm13.5 12.268h-3v-5.604c0-3.368-4-3.113-4 0v5.604h-3v-11h3v1.765c1.396-2.586 7-2.777 7 2.476v6.759z"/></svg>
                    LinkedIn Optimization
                  </span>
                  <span className="inline-flex items-center gap-1.5 bg-white/20 hover:bg-white/30 cursor-pointer text-white text-[11px] font-semibold px-3 py-2 rounded-lg backdrop-blur-sm transition-colors border border-white/20">
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="12" y1="1" x2="12" y2="23"></line><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"></path></svg>
                    Salary Negotiation
                  </span>
                </div>
              </div>
            </div>

          </div>
        </div>
      </section>

      {/* Dual CTA Section */}
      <section className="w-full bg-[#F3F1E4] py-[clamp(2rem,6vw,5rem)] px-[clamp(1rem,4vw,3rem)]">
        <div className="max-w-[1280px] mx-auto flex flex-col gap-[clamp(1rem,3vw,2rem)]">
          
          {/* Top Green CTA Card */}
          <div className="relative bg-[#059669] rounded-[clamp(0.75rem,1vw,1rem)] p-[clamp(1.25rem,3vw,2rem)] grid grid-cols-1 md:grid-cols-2 items-center gap-[clamp(1rem,3vw,2rem)] overflow-hidden">
            {/* Grid Background Effect */}
            <div className="absolute inset-0 opacity-10 pointer-events-none" style={{
              backgroundImage: `
                repeating-linear-gradient(0deg, rgba(255,255,255,0.15) 0px, rgba(255,255,255,0.15) 1px, transparent 1px, transparent clamp(30px, 5vw, 50px)),
                repeating-linear-gradient(90deg, rgba(255,255,255,0.15) 0px, rgba(255,255,255,0.15) 1px, transparent 1px, transparent clamp(30px, 5vw, 50px))
              `,
              backgroundSize: 'clamp(30px, 5vw, 50px) clamp(30px, 5vw, 50px)'
            }}></div>

            {/* Left Side Image */}
            <div className="flex justify-center md:justify-start z-10">
              <img 
                src="https://res.cloudinary.com/dinjlr7se/image/upload/v1775126185/Panda_No_Background_1_iyxm41.png" 
                alt="Panda Consultant" 
                className="w-[clamp(180px,30vw,320px)] h-auto object-contain"
              />
            </div>

            {/* Right Side Content */}
            <div className="text-center md:text-left z-10">
              <h2 
                className="font-bold text-white text-[clamp(1.6rem,4vw,2.4rem)] leading-[1.2]"
                style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
              >
                Talk to Experts. Get Clarity. Move Forward.
              </h2>
              <p 
                className="text-white/90 text-[clamp(0.9rem,1.5vw,1rem)] leading-[1.6] mt-[clamp(0.5rem,1.5vw,1rem)]"
                style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
              >
                Not sure what to do next? Talk to experts who've been there, get your doubts cleared, and move forward with clarity and confidence — just like a smart panda 🐼
              </p>
              <button 
                className="bg-[#0F172A] text-white font-medium text-[clamp(0.9rem,1.5vw,1rem)] px-[1.2em] py-[0.6em] rounded-full mt-[clamp(0.75rem,2vw,1.25rem)] hover:scale-105 hover:shadow-lg transition-all duration-300"
                style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
              >
                Explore Consultant
              </button>
            </div>
          </div>

          {/* Bottom Light CTA Card */}
          <div className="bg-white rounded-[clamp(0.75rem,1vw,1rem)] p-[clamp(1.25rem,3vw,2rem)] grid grid-cols-1 md:grid-cols-2 items-center gap-[clamp(1rem,3vw,2rem)]">
            
            {/* Left Content */}
            <div className="text-center md:text-left order-2 md:order-1">
              <h2 
                className="font-bold text-[#1F2937] text-[clamp(1.4rem,3vw,2rem)] leading-[1.2]"
                style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
              >
                Got Experience? Let's Put It to Good Use 🐼
              </h2>
              <p 
                className="text-[#6B7280] text-[clamp(0.9rem,1.5vw,1rem)] leading-[1.6] mt-[clamp(0.5rem,1.5vw,1rem)]"
                style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
              >
                Share your expertise and shape future-ready talent with Mastervance mentorship.
              </p>

              {/* Feature Tags */}
              <div className="flex flex-wrap gap-[clamp(0.4rem,1vw,0.75rem)] mt-[clamp(0.75rem,2vw,1.25rem)] justify-center md:justify-start">
                <span 
                  className="bg-[#ECFDF5] text-[#059669] text-[clamp(0.7rem,1vw,0.85rem)] font-medium px-[0.7em] py-[0.3em] rounded-full"
                  style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
                >
                  Build your personal brand
                </span>
                <span 
                  className="bg-[#ECFDF5] text-[#059669] text-[clamp(0.7rem,1vw,0.85rem)] font-medium px-[0.7em] py-[0.3em] rounded-full"
                  style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
                >
                  Give back to society
                </span>
                <span 
                  className="bg-[#ECFDF5] text-[#059669] text-[clamp(0.7rem,1vw,0.85rem)] font-medium px-[0.7em] py-[0.3em] rounded-full"
                  style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
                >
                  Teach to reach new heights
                </span>
                <span 
                  className="bg-[#ECFDF5] text-[#059669] text-[clamp(0.7rem,1vw,0.85rem)] font-medium px-[0.7em] py-[0.3em] rounded-full"
                  style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
                >
                  Consult & earn
                </span>
              </div>

              <button 
                className="bg-[#0F172A] text-white font-medium text-[clamp(0.9rem,1.5vw,1rem)] px-[1.2em] py-[0.6em] rounded-full mt-[clamp(0.75rem,2vw,1.25rem)] hover:scale-105 hover:shadow-lg transition-all duration-300 inline-flex items-center gap-2"
                style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
              >
                Become a Consultator
                <span>→</span>
              </button>
            </div>

            {/* Right Side Image */}
            <div className="flex justify-center md:justify-end order-1 md:order-2">
              <img 
                src="https://res.cloudinary.com/dinjlr7se/image/upload/v1775126185/416d3dc8-581d-4581-8372-e837490d7072_1_ktdf6y.png" 
                alt="Consultant Panda" 
                className="w-[clamp(200px,30vw,360px)] h-auto object-contain"
              />
            </div>
          </div>

        </div>
      </section>

      {/* FAQ Section - Explore Our Key Services Offered */}
      <section className="w-full bg-white relative overflow-hidden pt-6 md:pt-8 lg:pt-10 xl:pt-14 2xl:pt-40 pb-0">
        <div className="container-responsive mx-auto max-w-[800px] lg:max-w-[900px] xl:max-w-[1000px] 2xl:max-w-[2000px] px-3 md:px-4 lg:px-5 xl:px-7 2xl:px-16 relative z-20 flex flex-col lg:flex-row gap-4 lg:gap-6 xl:gap-10 2xl:gap-40 mb-0">

          {/* Left Content */}
          <div className="lg:w-[40%] flex flex-col items-center lg:items-start text-center lg:text-left relative z-20">
            <div className="bg-[#0F1729] text-white text-[10px] lg:text-xs xl:text-sm 2xl:text-base font-bold px-3 lg:px-4 xl:px-5 2xl:px-8 py-1 lg:py-1.5 xl:py-2 2xl:py-3.5 rounded-full mb-3 lg:mb-4 xl:mb-4.5 2xl:mb-10 inline-block">
              FAQ's
            </div>
            <h2 className="font-semibold tracking-[-0.01em] text-[#0F1729] text-[clamp(1.15rem,3vw,3.2rem)] 2xl:text-[clamp(3.5rem,4vw,6rem)] leading-[1.125] mb-2 lg:mb-2.5 xl:mb-3 2xl:mb-6">
              Explore Our Key<br />
              Services Offered
            </h2>
            <p className="text-[#64748B] text-xs md:text-sm lg:text-base xl:text-lg 2xl:text-2xl mb-4 md:mb-5 lg:mb-6 xl:mb-7 2xl:mb-16 max-w-sm lg:max-w-[26rem] xl:max-w-md 2xl:max-w-lg mx-auto lg:mx-0">
              Check out how our tailored consultation services can help you succeed in your career.
            </p>

            {/* Panda Image - Desktop Position (Left Column) */}
            <div className="hidden lg:block relative w-full max-w-[160px] lg:max-w-[200px] xl:max-w-[240px] 2xl:max-w-[580px] mt-auto mb-3 lg:mb-4 xl:mb-5 2xl:mb-16 ml-2 lg:ml-3 xl:ml-4 2xl:ml-12">
              <img src={faqPanda} alt="Thinking Panda" className="w-full h-auto drop-shadow-xl" />
            </div>
          </div>

          {/* Right Content - Accordion */}
          <div className="lg:w-[60%] flex flex-col gap-2 lg:gap-2.5 xl:gap-3 2xl:gap-6 w-full pb-6 lg:pb-8 xl:pb-12 2xl:pb-48">
            {consultationFaqs.map((item, idx) => (
              <div
                key={idx}
                className="bg-white border border-gray-100 rounded-md lg:rounded-lg xl:rounded-xl 2xl:rounded-2xl overflow-hidden shadow-sm hover:shadow-md transition-shadow cursor-pointer w-full"
                onClick={() => setOpenFaq(openFaq === idx ? null : idx)}
              >
                <div className="p-2.5 md:p-3 lg:p-3.5 xl:p-4 2xl:p-9 flex items-center justify-between">
                  <h3 className="text-[#0F1729] font-bold text-xs md:text-sm lg:text-base xl:text-lg 2xl:text-xl">{item.question}</h3>
                  <div className={`w-4 h-4 lg:w-5 lg:h-5 xl:w-6 xl:h-6 2xl:w-12 2xl:h-12 rounded-full bg-gray-50 flex items-center justify-center transform transition-transform duration-300 ${openFaq === idx ? 'rotate-180 bg-gray-100' : ''}`}>
                    <svg className="w-2 h-2 lg:w-2.5 lg:h-2.5 xl:w-3 xl:h-3 2xl:w-6 2xl:h-6 text-[#64748B]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                    </svg>
                  </div>
                </div>

                <div
                  className={`overflow-hidden transition-all duration-300 ease-in-out ${openFaq === idx ? 'max-h-[140px] lg:max-h-[160px] xl:max-h-[180px] 2xl:max-h-[280px] opacity-100' : 'max-h-0 opacity-0'}`}
                >
                  <div className="p-2.5 lg:p-3.5 xl:p-4 2xl:p-9 pt-0 text-[#64748B] text-xs lg:text-sm xl:text-base 2xl:text-lg leading-relaxed border-t border-gray-50 mt-1 lg:mt-1.25 xl:mt-1.5 2xl:mt-4">
                    {item.answer}
                  </div>
                </div>
              </div>
            ))}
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

export default ConsultationLandingPage;