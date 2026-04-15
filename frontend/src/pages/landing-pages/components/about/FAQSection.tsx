import type { ReactNode } from 'react';
import FaqSection from '../../../../components/homepage/FaqSection';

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
    question: 'Is my data सुरक्षित and private?',
    answer:
      'Absolutely. We use secure systems and privacy-first handling so your personal and career data remains protected and used only for your experience.',
  },
];

const faqTitle: ReactNode = (
  <>
    Explore Our Key
    <br />
    Services Offered
  </>
);

export default function FAQSection() {
  return (
    <FaqSection
      badgeText="FAQ's"
      title={faqTitle}
      description="Check out how our tailored services can help you succeed in your career."
      faqs={aboutFaqs}
    />
  );
}
