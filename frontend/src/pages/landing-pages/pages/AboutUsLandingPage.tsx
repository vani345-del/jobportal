import Navbar from '../../../components/layout/Navbar';
import Footer from '../../../components/layout/Footer';
import FaqSection from '../../../components/homepage/FaqSection';
import careerPandaLogo from '../../../assets/CareerPanda-final-logo.png';

type ServiceCard = {
  image: string;
  title: string;
  description: string;
};

type StatCard = {
  value: string;
  label: string;
  iconUrl?: string;
  iconEmoji?: string;
};

const services: ServiceCard[] = [
  {
    image:
      'https://res.cloudinary.com/dinjlr7se/image/upload/v1776239121/Gemini_Generated_Image_bbhkclbbhkclbbhk-removebg-preview_1_e89eiz.png',
    title: 'AI-Powered Matching',
    description: 'Smart algorithms match skills to opportunities instantly, with hassle-free effort.',
  },
  {
    image: 'https://res.cloudinary.com/dinjlr7se/image/upload/v1776239119/job_13203531_1_lsrr6m.png',
    title: 'Skill-First Approach',
    description: 'CareerPanda prioritizes your core competencies and unique skills.',
  },
  {
    image:
      'https://res.cloudinary.com/dinjlr7se/image/upload/v1776239118/Gemini_Generated_Image_9rwsfi9rwsfi9rws-removebg-preview_2_qdecsf.png',
    title: 'Career Panda Coaching',
    description: 'A dedicated team providing personalized career guidance and resume optimization.',
  },
];

const founderPaw =
  'https://res.cloudinary.com/dinjlr7se/image/upload/v1776239350/77951261_Hand_Drawn_Paint_Paw_Print_1_1_lnlahq.png';
const cardPaw =
  'https://res.cloudinary.com/dinjlr7se/image/upload/v1776239100/77951261_Hand_Drawn_Paint_Paw_Print_1_ikdgo3.png';

const secondaryStories = [
  {
    avatar: 'https://res.cloudinary.com/dinjlr7se/image/upload/v1776239113/Ellipse_51_zjrlio.png',
    name: 'Marlin',
    role: 'Chief Product Officer (CPO)',
    quote:
      'Career Panda is built with one clear focus making career growth effortless and meaningful. Our goal is to turn career confusion into simple, actionable steps.',
  },
  {
    avatar: 'https://res.cloudinary.com/dinjlr7se/image/upload/v1776239103/Ellipse_51_1_foxxhn.png',
    name: 'Alexander',
    role: 'CEO',
    quote:
      'Career Panda is built with one clear focus making career growth effortless and meaningful. Our goal is to turn career confusion into simple, actionable steps.',
  },
];

const stats: StatCard[] = [
  {
    value: '1.2M+',
    label: 'HAPPY USERS (and counting)',
    iconUrl: 'https://res.cloudinary.com/dinjlr7se/image/upload/v1776239098/animal_16732541_1_yrblet.png',
  },
  {
    value: '5M+',
    label: 'created job matches',
    iconUrl: 'https://res.cloudinary.com/dinjlr7se/image/upload/v1776239096/happiness_9732957_1_rkpba0.png',
  },
  {
    value: '95%',
    label: 'user satisfaction',
    iconUrl:
      'https://res.cloudinary.com/dinjlr7se/image/upload/v1776239485/Gemini_Generated_Image_6wvg3e6wvg3e6wvg-removebg-preview_1_vmpo7r.png',
  },
  {
    value: '500K+',
    label: 'Career success stories',
    iconEmoji: '\u{1F3C6}',
  },
];

const aboutFaqs = [
  {
    question: 'What does CareerPanda do?',
    answer:
      'CareerPanda helps job seekers build stronger resumes, improve ATS compatibility, and target roles that match their skills with confidence.',
  },
  {
    question: 'How does CareerPanda help job seekers?',
    answer:
      'We combine AI-powered matching, practical resume tools, and expert guidance so users can move from confusion to clear, actionable career steps.',
  },
  {
    question: 'Is CareerPanda suitable for beginners?',
    answer:
      'Yes. Our flow is designed for every stage, including beginners who need structured guidance to build profiles, resumes, and better applications.',
  },
  {
    question: 'What makes CareerPanda different?',
    answer:
      'CareerPanda focuses on simplicity, transparency, and outcomes by combining tools, insights, and personalized support in one career platform.',
  },
  {
    question: 'How does AI matching work?',
    answer:
      'Our AI compares role requirements with your profile and resume signals, then highlights fit strengths, gaps, and recommendations to improve results.',
  },
  {
    question: 'Is my data secure and private?',
    answer:
      'Absolutely. We use secure systems and privacy-first handling so your personal and career data remains protected and used only for your experience.',
  },
];

function AboutHero() {
  return (
    <section className="w-full bg-[#F3F1E4] px-4 sm:px-6 lg:px-8 pt-10 md:pt-14 lg:pt-16 pb-9 md:pb-11 lg:pb-12">
      <div className="mx-auto max-w-[1180px] text-center">
        <div className="inline-flex items-center rounded-full bg-[#E5E7EB] px-4 py-2 text-[11px] sm:text-xs font-medium text-[#475467]">
          About us
        </div>

        <h1 className="mt-5 text-[clamp(2.15rem,6vw,4.2rem)] leading-[1.02] font-bold tracking-[-0.02em] text-[#0F1729] max-w-[920px] mx-auto">
          Built to Guide You Panda&apos;s
          <br className="hidden md:block" />
          Mission to Career Growth
        </h1>

        <p className="mt-4 text-[clamp(0.9rem,1.8vw,1.08rem)] leading-relaxed text-[#475467] max-w-[860px] mx-auto">
          Got questions about your account, our products, or services? Or need a little technical support? You&apos;re in the right place! Panda and our support team are always ready to help you with anything you need.
        </p>
      </div>
    </section>
  );
}

function StorySection() {
  return (
    <section className="w-full bg-[#F3F1E4] px-4 sm:px-6 lg:px-8 pb-10 md:pb-12 lg:pb-14">
      <div className="mx-auto max-w-[1180px]">
        <div className="max-w-[760px]">
          <h2 className="text-[clamp(2rem,4vw,3.25rem)] leading-[1.04] font-bold tracking-[-0.02em] text-[#059669]">
            Our Story
          </h2>
          <p className="mt-3 text-[0.98rem] md:text-[1.02rem] leading-relaxed text-[#1F2937]">
            Born from a frustration with the complex job market, CareerPanda was created to make finding the right job simpler. We leverage smart algorithms to match skills with opportunities, focusing on transparency and user experience. With our newly integrated direct application and talent pipeline features, we streamline the entire journey.
          </p>
        </div>
      </div>
    </section>
  );
}

function ServicesCards() {
  return (
    <section className="w-full bg-[#F3F1E4] px-4 sm:px-6 lg:px-8 pt-1 pb-10 md:pb-12 lg:pb-14">
      <div className="mx-auto max-w-[1180px]">
        <div className="text-center">
          <h2 className="text-[clamp(2rem,4vw,3.25rem)] leading-[1.04] font-bold tracking-[-0.02em] text-[#0F1729]">
            <span className="text-[#059669]">What We</span> Career Panda <span className="text-[#059669]">Do</span>
          </h2>
          <p className="mt-3 text-[0.98rem] md:text-[1.02rem] leading-relaxed text-[#1F2937] max-w-[700px] mx-auto">
            We combine smart tools and simple guidance to help you build, match, and grow your career-easily and confidently.
          </p>
        </div>

        <div className="mt-8 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 md:gap-7">
          {services.map((service) => (
            <article
              key={service.title}
              className="rounded-xl border border-[#EAECF0] bg-white px-5 py-8 md:px-6 md:py-9 text-center shadow-sm"
            >
              <img
                src={service.image}
                alt={service.title}
                className="mx-auto h-[142px] md:h-[158px] w-auto object-contain"
                loading="lazy"
              />
              <h3 className="mt-5 text-[1.55rem] leading-[1.15] font-bold tracking-[-0.01em] text-[#0F1729]">
                {service.title}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#374151]">{service.description}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

function JourneySection() {
  return (
    <section className="w-full bg-[#F3F1E4] px-4 sm:px-6 lg:px-8 pb-10 md:pb-12 lg:pb-14">
      <div className="mx-auto max-w-[1180px]">
        <h2 className="text-[clamp(2rem,4vw,3.25rem)] leading-[1.04] font-bold tracking-[-0.02em] text-[#059669]">
          How It All Started
        </h2>

        <article className="relative mt-10 rounded-xl border border-[#E4E7EC] bg-white px-5 pb-5 pt-14 sm:px-6 sm:pb-6 sm:pt-16 md:px-7 md:pb-7 md:pt-16 shadow-sm overflow-visible">
          <img
            src="https://res.cloudinary.com/dinjlr7se/image/upload/v1776239115/Ellipse_50_bwla25.png"
            alt="Marchus Lin"
            className="h-[94px] w-[94px] rounded-full object-cover absolute -top-11 left-1/2 -translate-x-1/2 md:left-7 md:translate-x-0 border-4 border-white shadow-sm z-20"
            loading="lazy"
          />

          <div className="grid grid-cols-1 md:grid-cols-[230px_1fr] gap-5 md:gap-7 items-start">
            <div className="text-center md:text-left pt-1 md:pt-2">
              <p className="mt-2 text-[1.52rem] leading-tight font-bold text-[#0F1729]">
                Marchus Lin, <span className="text-base font-medium text-[#475467]">Founder</span>
              </p>
              <img
                src={careerPandaLogo}
                alt="CareerPanda"
                className="mt-2 w-[140px] h-auto object-contain mx-auto md:mx-0"
                loading="lazy"
              />
            </div>

            <div className="relative pr-2 md:pr-10">
              <p className="text-sm md:text-[1rem] leading-relaxed text-[#1F2937]">
                <span className="text-[#059669] text-[2.3rem] leading-none align-[-8px] mr-1">&ldquo;</span>
                I started Career Panda with one goal: to make career building simple and stress-free. From resumes to job matching, we designed everything to feel like a friendly guide by your side. I truly believe small steps with the right support can create big career success.
                <span className="text-[#059669] text-[2.3rem] leading-none align-[-8px] ml-1">&rdquo;</span>
              </p>
            </div>
          </div>

          <img
            src={founderPaw}
            alt="Paw print"
            className="pointer-events-none absolute bottom-2 right-2 w-[74px] md:w-[88px] opacity-70"
            loading="lazy"
          />
        </article>

        <div className="mt-5 grid grid-cols-1 md:grid-cols-2 gap-5">
          {secondaryStories.map((story) => (
            <article
              key={story.name}
              className="relative rounded-xl border border-[#E4E7EC] bg-white px-4 py-5 sm:px-5 sm:py-6 shadow-sm overflow-hidden"
            >
              <div className="flex items-start gap-3">
                <img
                  src={story.avatar}
                  alt={story.name}
                  className="h-[72px] w-[72px] rounded-full object-cover flex-shrink-0"
                  loading="lazy"
                />

                <div>
                  <p className="text-sm leading-relaxed text-[#1F2937]">
                    <span className="text-[#059669] text-[1.6rem] leading-none align-[-5px] mr-1">&ldquo;</span>
                    {story.quote}
                    <span className="text-[#059669] text-[1.6rem] leading-none align-[-5px] ml-1">&rdquo;</span>
                  </p>

                  <p className="mt-3 text-[1.2rem] leading-tight font-bold text-[#0F1729]">
                    {story.name}, <span className="text-sm font-medium text-[#475467]">{story.role}</span>
                  </p>
                </div>
              </div>

              <img
                src={cardPaw}
                alt="Paw print"
                className="pointer-events-none absolute bottom-2 right-2 w-[66px] opacity-55"
                loading="lazy"
              />
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

function StatsSection() {
  return (
    <section className="w-full bg-[#F3F1E4] px-4 sm:px-6 lg:px-8 pt-1 pb-10 md:pb-12 lg:pb-14">
      <div className="mx-auto max-w-[1180px]">
        <div className="text-center">
          <h2 className="text-[clamp(2rem,4vw,3.25rem)] leading-[1.08] font-bold tracking-[-0.02em] text-[#0F1729]">
            Panda Power in Boosting Your Career
            <br className="hidden sm:block" />
            Confidence <span className="text-[#059669]">Every Day</span> <span aria-hidden="true">&#128060;</span>
          </h2>
        </div>

        <div className="mt-8 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 md:gap-5">
          {stats.map((stat) => (
            <article key={stat.value} className="rounded-xl bg-[#EAF3F4] px-6 py-7 md:px-7 md:py-8 text-center min-h-[230px] flex flex-col justify-center">
              <p className="text-[clamp(2.6rem,3.4vw,3.15rem)] leading-none font-bold tracking-[-0.02em] text-[#1F2937]">{stat.value}</p>
              <p className="mt-2 text-[0.82rem] uppercase leading-snug tracking-wide text-[#111827] min-h-[42px]">
                {stat.label}
              </p>

              <div className="mt-4 h-[48px] flex items-center justify-center">
                {stat.iconUrl ? (
                  <img src={stat.iconUrl} alt={stat.label} className="h-[42px] w-auto object-contain" loading="lazy" />
                ) : (
                  <span className="text-[2rem]" aria-hidden="true">{stat.iconEmoji}</span>
                )}
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

function AboutFAQSection() {
  const faqTitle = (
    <>
      Explore Our Key
      <br />
      Services Offered
    </>
  );

  return (
    <FaqSection
      badgeText="FAQ's"
      title={faqTitle}
      description="Check out how our tailored services can help you succeed in your career."
      faqs={aboutFaqs}
    />
  );
}

export default function AboutUsLandingPage() {
  return (
    <div className="min-h-screen bg-[#F3F1E4] text-[#0F1729] selection:bg-gray-800 selection:text-white overflow-x-hidden">
      <Navbar />

      <main>
        <AboutHero />
        <StorySection />
        <ServicesCards />
        <JourneySection />
        <StatsSection />
        <AboutFAQSection />
      </main>

      <Footer />
    </div>
  );
}
