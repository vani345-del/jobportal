import { useState } from 'react';
import Footer from '../../../components/layout/Footer';
import Navbar from '../../../components/layout/Navbar';

type FaqItem = {
  question: string;
  answer: string;
};

type FaqGroup = {
  id: string;
  title: string;
  items: FaqItem[];
};

type FaqAccordionGroupProps = {
  group: FaqGroup;
};

const faqGroups: FaqGroup[] = [
  {
    id: 'ai-resume-builder',
    title: "Your Guide to CareerPanda's AI Resume Builder",
    items: [
      {
        question: 'What does CareerPanda do?',
        answer:
          'CareerPanda helps job seekers create strong, recruiter-ready applications with AI-powered resume, CV, and cover letter support.',
      },
      {
        question: 'How does your AI Resume Builder work?',
        answer:
          'Our AI analyzes your background and target role, then generates role-focused resume content and structure optimized for ATS readability.',
      },
      {
        question: 'How long does it take to write a resume in CareerPanda?',
        answer:
          'Most users can build a polished first draft in minutes, then refine sections with smart suggestions and formatting guidance.',
      },
      {
        question: "How do I use CareerPanda's AI Resume Builder to create my CV?",
        answer:
          'Select a template, add your career details, and use AI suggestions for each section. You can tailor language for each role before exporting.',
      },
      {
        question: 'What do I get with Full Access?',
        answer:
          'Full Access includes premium templates, unlimited AI rewrites, tailored keyword suggestions, ATS scoring support, and export flexibility.',
      },
    ],
  },
  {
    id: 'resume-templates',
    title: 'Mastering Your Resume: FAQs Answered',
    items: [
      {
        question: 'What is a resume template, and how do I use one?',
        answer:
          'A resume template is a ready-made structure that helps you organize your information professionally. Pick one and customize content for your role.',
      },
      {
        question: 'Are CareerPanda templates recruiter-approved?',
        answer:
          'Yes. Our templates follow modern hiring standards and are designed for readability by both recruiters and ATS platforms.',
      },
      {
        question: 'What is an ATS, and how can CareerPanda help?',
        answer:
          'ATS stands for Applicant Tracking System. CareerPanda helps you align resume wording and structure so your profile is easier to parse.',
      },
      {
        question: 'What are the main resume formats?',
        answer:
          'The most common formats are chronological, functional, and hybrid. CareerPanda recommends the best one based on your experience level.',
      },
      {
        question: 'Do I need a different resume for each job?',
        answer:
          'Yes, tailoring your resume for each application improves relevance and response rate. Our AI tools make customization faster.',
      },
    ],
  },
  {
    id: 'cv-cover-letter',
    title: 'Crafting Your Curriculum Vitae and Cover Letter',
    items: [
      {
        question: 'What is a CV?',
        answer:
          'A CV is a detailed document covering education, work history, achievements, publications, and other credentials for academic or global roles.',
      },
      {
        question: 'What is the difference between a resume and CV?',
        answer:
          'A resume is concise and job-specific, while a CV is more comprehensive and often used in academia, research, and international applications.',
      },
      {
        question: 'What is a cover letter format',
        answer:
          'A strong cover letter includes a tailored opening, role-relevant achievements, and a clear closing that invites next steps.',
      },
      {
        question: 'Do I need a cover letter?',
        answer:
          'When optional, it can still improve your chances by adding context and motivation. For competitive roles, a tailored cover letter is recommended.',
      },
    ],
  },
];

function FaqAccordionGroup({ group }: FaqAccordionGroupProps) {
  const [openIndex, setOpenIndex] = useState<number | null>(null);

  return (
    <section id={group.id} className="rounded-xl border border-[#E5E7EB] bg-[#F8F8FA] p-4 sm:p-5 md:p-6">
      <h2 className="text-[clamp(1.5rem,2.3vw,2.9rem)] font-semibold tracking-[-0.02em] leading-[1.05] text-[#33363D]">
        {group.title}
      </h2>

      <div className="mt-4 md:mt-5">
        {group.items.map((item, index) => {
          const isOpen = openIndex === index;

          return (
            <article key={item.question} className="border-b border-[#979EA8]">
              <button
                type="button"
                onClick={() => setOpenIndex(isOpen ? null : index)}
                className="w-full py-3 md:py-3.5 flex items-center justify-between gap-4 text-left"
                aria-expanded={isOpen}
              >
                <span className="text-[1rem] md:text-[1.12rem] font-semibold leading-[1.25] text-[#101827]">
                  {item.question}
                </span>
                <span className="text-[1.35rem] leading-none text-[#101827]">{isOpen ? '-' : '+'}</span>
              </button>

              <div
                className={`grid transition-all duration-300 ease-in-out ${
                  isOpen ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
                }`}
              >
                <div className="overflow-hidden">
                  <p className="pb-3 md:pb-4 pr-8 text-[0.95rem] md:text-[1rem] leading-relaxed text-[#475467]">
                    {item.answer}
                  </p>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}

export default function FaqQuestionsLandingPage() {
  return (
    <div className="min-h-screen bg-[#F3F1E4] text-[#0F1729] selection:bg-gray-800 selection:text-white overflow-x-hidden">
      <Navbar />

      <main>
        <section className="w-full bg-[#F4FFFB] px-4 sm:px-6 lg:px-8 py-12 sm:py-16 md:py-20 lg:py-24">
          <div className="mx-auto max-w-[1280px] text-center">
            <h1 className="text-[clamp(2rem,5vw,4.2rem)] leading-[1.08] font-bold tracking-[-0.03em] text-[#30343B] max-w-[900px] mx-auto">
              Succeeding With <span className="text-[#4D9A1B]">Career</span>Panda: Your Questions Answered
            </h1>

            <p className="mt-5 max-w-[780px] mx-auto text-[0.98rem] md:text-[1.04rem] leading-relaxed text-[#1F2937]">
              Discover how Resume Now simplifies creating resumes, CVs, and cover letters. This page guides you
              through our tools and shares essential tips to help your application stand out.
            </p>
          </div>
        </section>

        <section className="w-full bg-[#F3F1E4] px-4 sm:px-6 lg:px-8 py-10 md:py-14 lg:py-16">
          <div className="mx-auto max-w-[1280px] grid grid-cols-1 lg:grid-cols-[minmax(0,1.45fr)_minmax(280px,1fr)] gap-6 lg:gap-8 items-start">
            <div className="space-y-6">
              {faqGroups.map((group) => (
                <FaqAccordionGroup key={group.id} group={group} />
              ))}
            </div>

            <aside className="rounded-xl border border-[#E5E7EB] bg-[#F8F8FA] p-4 sm:p-5 md:p-6 lg:sticky lg:top-28 h-fit">
              <h2 className="text-[clamp(1.5rem,2.1vw,2.8rem)] font-semibold tracking-[-0.02em] leading-[1.07] text-[#111827]">
                Browse Our FAQs
              </h2>

              <nav className="mt-5 space-y-4">
                {faqGroups.map((group) => (
                  <a
                    key={group.id}
                    href={`#${group.id}`}
                    className="block text-[1.05rem] leading-[1.25] font-medium text-[#111827] hover:text-[#0E9F6E] transition-colors"
                  >
                    {group.title}
                  </a>
                ))}
              </nav>
            </aside>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}