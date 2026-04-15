import type { ReactNode } from 'react';
import FaqSection from '../../../../components/homepage/FaqSection';

const contactFaqs = [
  {
    question: 'How quickly will I get a response after submitting this form?',
    answer:
      'Our support team usually replies within one business day. Urgent account or payment issues are prioritized for faster follow-up.',
  },
  {
    question: 'What should I include in my message for faster support?',
    answer:
      'Please include your registered email, the feature you are using, and a short summary of the issue. If possible, add screenshots or error text.',
  },
  {
    question: 'Can I contact CareerPanda outside regular business hours?',
    answer:
      'Yes. You can submit this form any time, and our team will respond as soon as possible based on your request type and priority.',
  },
  {
    question: 'What is ATS and how does CareerPanda help beginners with it?',
    answer:
      'ATS means Applicant Tracking System, the software employers use to scan resumes. CareerPanda helps beginners by checking ATS compatibility and showing clear steps to improve resume keywords, formatting, and readability.',
  },
  {
    question: 'Can I request consultation guidance through this contact page?',
    answer:
      'Absolutely. Mention your career goal and preferred timeline, and our team will guide you to the right consultation service and next steps.',
  },
  {
    question: 'How do I report billing, subscription, or referral issues?',
    answer:
      'Choose the issue clearly in your message and include your account email. We coordinate with the billing team to resolve payment and referral concerns quickly.',
  },
];

export default function FAQSection() {
  const faqTitle: ReactNode = (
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
      description="Check out how our support services can help you move forward with confidence."
      faqs={contactFaqs}
    />
  );
}
