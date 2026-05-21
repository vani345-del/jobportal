import { useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import Navbar from '../../../components/layout/Navbar';
import Footer from '../../../components/layout/Footer';
import CompanyLogos from '../../../components/homepage/CompanyLogos';
import SuccessStories from '../../../components/homepage/SuccessStories';
import JobMatchTalentSection from '../../../components/homepage/JobMatchTalentSection';
import ResumeUploadProcess from '../../../components/homepage/ResumeUploadProcess';
import smallGrass from '../../../assets/homepage/smallgraces.png';

const heroMatches = [
  { role: 'Senior Product Designer', company: 'Amazon Inc', match: 'High Match', score: 90 },
  { role: 'Product Manager', company: 'Uber', match: 'High Match', score: 82 },
  { role: 'UI/UX Designer', company: 'Google', match: 'Top 5% Applicant', score: 80 },
  { role: 'Digital Marketing', company: 'Innovative Technologies', match: 'High Match', score: 78 },
  { role: 'AI Engineer', company: 'Amazon', match: 'Top 5% Applicant', score: 74 },
  { role: 'Backend Engineer', company: 'Apple', match: 'Top 5% Applicant', score: 72 },
];

const jobMatchFaqs = [
  {
    question: 'What is an ATS-friendly resume?',
    answer:
      'An ATS-friendly resume is formatted so Applicant Tracking Systems can read and rank it correctly using clean structure, relevant keywords, and clear section headings.',
  },
  {
    question: 'Does an ATS-friendly resume still look good to human recruiters?',
    answer:
      'Yes. Panda balances ATS optimization with recruiter readability, so your resume passes filters while remaining easy and professional for hiring managers.',
  },
  {
    question: 'How accurate is the ATS Score Checker?',
    answer:
      'Our checker evaluates keyword match, formatting structure, and content strength using rules aligned with modern ATS behavior to provide practical, actionable scoring.',
  },
  {
    question: 'What common mistakes can cause my resume to be rejected by ATS?',
    answer:
      'Common issues include missing role keywords, complex layouts, image-based text, inconsistent headings, and unclear job-impact statements.',
  },
  {
    question: 'Which file type should I use for ATS: PDF or DOCX?',
    answer:
      'DOCX is usually safest for ATS parsing, while PDF can work well when exported cleanly. Panda helps you validate both for better compatibility.',
  },
  {
    question: 'How does the referral network work?',
    answer:
      'You can unlock referral opportunities through verified profiles and stronger role fit, helping you connect with relevant professionals faster.',
  },
];

const jobMatchTestimonials = [
  {
    text: 'Panda showed exactly which role I fit best and which skills to highlight. My callback rate doubled within two weeks.',
    role: 'Product Designer',
    company: 'BuildTech Solution',
    avatar: 'https://res.cloudinary.com/dinjlr7se/image/upload/v1770114378/85_bpvjjq.jpg',
  },
  {
    text: 'The match insights saved me from applying blindly. I focused only on high-fit roles and landed interviews faster.',
    role: 'Project Lead',
    company: 'Alpha Engineering',
    avatar: 'https://res.cloudinary.com/dinjlr7se/image/upload/v1770027345/100_1_k6l9gy.jpg',
  },
  {
    text: 'I used the skill-gap guidance to tune my resume for each opening. Recruiter responses became much more consistent.',
    role: 'HR Manager',
    company: 'Wynot Solution',
    avatar: 'https://res.cloudinary.com/dinjlr7se/image/upload/v1770027344/100_ustzr3.jpg',
  },
  {
    text: 'From profile clarity to role targeting, Job Match gave me a concrete roadmap instead of guesswork.',
    role: 'Operations Manager',
    company: 'BuildTech Solution',
    avatar: 'https://res.cloudinary.com/dinjlr7se/image/upload/v1770027344/man_pvrvbi.jpg',
  },
];

function HeroSection() {
  return (
    <section className="w-full bg-[#F3F1E4] px-4 sm:px-6 lg:px-8 pt-8 md:pt-12 lg:pt-16 pb-10 md:pb-14">
      <div className="mx-auto max-w-[1320px] text-center">
        <div className="inline-flex items-center gap-2 rounded-full border border-gray-200/50 bg-[#A6A6A633] px-3 py-1.5 shadow-sm">
          <div className="flex -space-x-2">
            <img
              className="h-5 w-5 rounded-full border-2 border-white object-cover"
              src="https://res.cloudinary.com/dinjlr7se/image/upload/v1770027344/man_pvrvbi.jpg"
              alt="Professional profile"
            />
            <img
              className="h-5 w-5 rounded-full border-2 border-white object-cover"
              src="https://res.cloudinary.com/dinjlr7se/image/upload/v1770027344/100_ustzr3.jpg"
              alt="Professional profile"
            />
            <img
              className="h-5 w-5 rounded-full border-2 border-white object-cover"
              src="https://res.cloudinary.com/dinjlr7se/image/upload/v1770027345/100_1_k6l9gy.jpg"
              alt="Professional profile"
            />
          </div>
          <span className="text-xs font-medium text-gray-800">Trusted by 100+ Global professionals</span>
        </div>

        <h1 className="mt-5 text-[clamp(2.1rem,5vw,4.2rem)] font-bold tracking-[-0.02em] leading-[1.05] text-[#0F1729] max-w-[980px] mx-auto">
          Your next role, perfectly curated just for you
        </h1>

        <p className="mt-4 text-sm md:text-base text-[#64748B] leading-relaxed max-w-[640px] mx-auto">
          Get personalized guidance from experts to grow faster, gain clarity, and achieve your goals.
        </p>

        <div className="relative mt-9 w-full max-w-[1060px] mx-auto px-2 sm:px-4">
          <div className="mx-auto max-w-[820px] rounded-3xl border border-[#E4E7EC] bg-white shadow-sm p-4 md:p-5 overflow-hidden">
            <div className="hidden md:grid grid-cols-[1.9fr_1fr_1fr_0.9fr] gap-3 px-3 pb-3 text-[10px] uppercase tracking-wide text-[#94A3B8] font-semibold">
              <span>Recent Matches</span>
              <span className="text-center">Matches</span>
              <span className="text-center">Last Searched</span>
              <span className="text-center">Job Score</span>
            </div>

            <div className="space-y-2">
              {heroMatches.map((item, idx) => {
                const isTop = idx <= 2;
                return (
                  <article
                    key={`${item.role}-${item.company}`}
                    className="grid grid-cols-[1.8fr_1fr_0.85fr] md:grid-cols-[1.9fr_1fr_1fr_0.9fr] gap-2 md:gap-3 items-center rounded-xl border border-[#E4E7EC] px-3 py-2.5"
                  >
                    <div className="min-w-0">
                      <p className="text-xs md:text-sm font-bold text-[#0F1729] truncate">{item.role}</p>
                      <p className="text-[10px] md:text-xs text-[#94A3B8] truncate">{item.company}</p>
                    </div>

                    <div className="text-center">
                      <span
                        className={`inline-flex items-center justify-center rounded-full px-2 py-1 text-[9px] md:text-[10px] font-semibold ${isTop ? 'bg-[#DCFCE7] text-[#166534]' : 'bg-[#E9D5FF] text-[#6D28D9]'
                          }`}
                      >
                        {item.match}
                      </span>
                    </div>

                    <p className="hidden md:block text-center text-[11px] text-[#94A3B8]">22 Jan 2025</p>

                    <div className="justify-self-end">
                      <div className="w-9 h-9 rounded-full border-2 border-[#10B981] flex items-center justify-center text-[10px] font-bold text-[#0F1729]">
                        {item.score}%
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>

          <article className="hidden md:block absolute left-0 xl:-left-4 top-1/2 -translate-y-1/2 w-[188px] lg:w-[205px] rounded-2xl border border-[#E4E7EC] bg-white p-4 shadow-md">
            <div className="mx-auto w-18 h-18 rounded-full border-[9px] border-[#10B981] flex items-center justify-center text-xl font-bold text-[#0F1729]">
              90%
            </div>
            <p className="mt-3 text-center font-bold text-[#0F1729] leading-tight">Senior Product Designer</p>
            <p className="mt-1 text-center text-[11px] text-[#64748B]">Amazon Inc • New York, NY</p>
            <button className="mt-3 w-full rounded-lg bg-[#059669] py-2 text-xs font-bold text-white hover:bg-[#047857] transition-colors">
              Apply Now!
            </button>
          </article>

          <article className="hidden lg:block absolute right-0 xl:-right-4 top-1/2 -translate-y-1/2 w-[230px] rounded-2xl border border-[#E4E7EC] bg-white p-4 shadow-md">
            <ul className="space-y-3">
              {[
                'Aligns with your expertise in design systems',
                'Matches your salary expectation: $180k - $220k',
                'Strong portfolio fit for product-led teams',
              ].map((note) => (
                <li key={note} className="flex items-start gap-2 text-xs text-[#334155]">
                  <CheckCircle2 size={14} className="mt-0.5 text-[#059669] shrink-0" />
                  <span>{note}</span>
                </li>
              ))}
            </ul>
          </article>
        </div>
      </div>
    </section>
  );
}

function SmartMatchSection() {
  return (
    <ResumeUploadProcess
      bgColor="bg-[#10B981]"
      badgeText="What's Panda Active"
      showTopLeftPanda={false}
      heading={(
        <>
          Let Panda&apos;s Smart AI Match Your
          <br />
          Resume to the Right Jobs
        </>
      )}
      subtitle="Match faster with AI-guided targeting and apply with confidence to roles that fit your profile."
    />
  );
}

const faqPanda = 'https://res.cloudinary.com/dinjlr7se/image/upload/v1770113182/faqpanda1_aypehh.png';

function JobMatchFaqSection() {
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  return (
    <section className="w-full bg-white relative overflow-hidden pt-8 md:pt-10 lg:pt-12 pb-0">
      <div className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8 relative z-20 flex flex-col lg:flex-row gap-8 lg:gap-10 pb-28 sm:pb-32 md:pb-36 lg:pb-40 xl:pb-44">
        <div className="lg:w-[38%] text-center lg:text-left flex flex-col">
          <div className="inline-flex rounded-full bg-[#0F1729] px-4 py-2 text-xs font-bold text-white">FAQ&apos;s</div>
          <h2 className="mt-4 text-[clamp(1.7rem,3.2vw,3rem)] leading-[1.08] font-semibold tracking-[-0.02em] text-[#0F1729]">
            Explore Our Key
            <br />
            Services Offered
          </h2>
          <p className="mt-3 text-sm md:text-base leading-relaxed text-[#64748B] max-w-md mx-auto lg:mx-0">
            Check out how our tailored services can help you move faster and apply smarter.
          </p>

          <div className="hidden lg:block mt-auto max-w-[210px] lg:mx-0 mb-8">
            <img src={faqPanda} alt="Thinking panda" className="w-full h-auto object-contain" loading="lazy" />
          </div>

          {/* Panda Image - Mobile/Tablet */}
          <div className="lg:hidden max-w-[140px] sm:max-w-[160px] md:max-w-[180px] mx-auto mt-2 mb-4">
            <img src={faqPanda} alt="Thinking panda" className="w-full h-auto object-contain" loading="lazy" />
          </div>
        </div>

        <div className="lg:w-[62%] flex flex-col gap-3">
          {jobMatchFaqs.map((faq, index) => (
            <div
              key={faq.question}
              className="overflow-hidden rounded-xl border border-[#EAECF0] bg-white shadow-sm transition-shadow hover:shadow-md"
            >
              <button
                type="button"
                onClick={() => setOpenFaq(openFaq === index ? null : index)}
                className="w-full flex items-center justify-between gap-4 px-5 py-4 text-left"
              >
                <span className="text-sm sm:text-base lg:text-[15px] font-semibold text-[#0F1729]">{faq.question}</span>
                <span
                  className={`inline-flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full bg-[#F8FAFC] transition-transform ${openFaq === index ? 'rotate-180' : ''
                    }`}
                >
                  <svg className="h-4 w-4 text-[#667085]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                  </svg>
                </span>
              </button>

              <div
                className={`grid transition-all duration-300 ease-in-out ${openFaq === index ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
                  }`}
              >
                <div className="overflow-hidden">
                  <p className="px-5 pb-5 text-sm sm:text-[15px] leading-relaxed text-[#667085]">{faq.answer}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="absolute bottom-0 left-0 right-0 z-10 pointer-events-none">
        <img src={smallGrass} alt="Grass field" className="w-full h-auto" />
      </div>
    </section>
  );
}

export default function JobMatchLandingPage() {
  return (
    <div className="min-h-screen bg-[#F3F1E4] text-[#0F1729] selection:bg-gray-800 selection:text-white overflow-x-hidden">
      <Navbar />
      <HeroSection />
      <CompanyLogos />
      <JobMatchTalentSection />

      <SmartMatchSection />

      <SuccessStories
        title="Success Stories Fueled by Our Job Seekers"
        subtitle="Real users. Real improvements. Job Match insights help candidates focus on high-fit roles and convert faster."
        testimonials={jobMatchTestimonials}
      />

      <JobMatchFaqSection />

      <Footer />
    </div>
  );
}
