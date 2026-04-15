import Footer from '../../../components/layout/Footer';
import Navbar from '../../../components/layout/Navbar';

type PolicySection = {
  id: string;
  title: string;
  description: string;
  bullets?: string[];
};

const policySections: PolicySection[] = [
  {
    id: 'information-we-collect',
    title: '1. Information We Collect',
    description:
      'We collect information that identifies, relates to, or could reasonably be linked to you. This includes:',
    bullets: [
      'Registration Data: Your name, email address, and account credentials.',
      'Career Information: Resumes, cover letters, and professional history uploaded for AI processing.',
      "Technical Data: IP addresses, browser types, and usage patterns collected via cookies to improve our platform's performance.",
    ],
  },
  {
    id: 'how-we-use-your-information',
    title: '2. How We Use Your Information',
    description: 'CareerPanda utilizes your data to provide personalized experience, including:',
    bullets: [
      'Operating our AI-driven resume builder and job-matching algorithms.',
      'Responding to your customer service inquiries.',
      'Analyzing platform usage to refine our "frictionless design" and user interface.',
    ],
  },
  {
    id: 'data-sharing',
    title: '3. Data Sharing',
    description: 'We do not sell your personal information. We only share data with:',
    bullets: [
      'Service Providers: Partners who assist in AI processing, cloud hosting, and analytics.',
      'Recruiters/Employers: Only when you explicitly choose to apply for a position or share your profile.',
      'Legal Compliance: When required by law to protect our users or our platform.',
    ],
  },
  {
    id: 'your-rights-and-choices',
    title: '4. Your Rights and Choices',
    description: 'You maintain control over your data. Depending on your jurisdiction, you may:',
    bullets: [
      'Access or Update: Review and edit your information through your account settings.',
      'Delete: Request the permanent removal of your data from our systems.',
      'Opt-Out: Manage your preferences for marketing communications and cookies.',
    ],
  },
  {
    id: 'security',
    title: '5. Security',
    description:
      'We prioritize the security of your information. We use administrative, technical, and physical safeguards to protect against unauthorized access, loss, or alteration of the data under our control.',
  },
  {
    id: 'updates-to-this-policy',
    title: '6. Updates to This Policy',
    description:
      'CareerPanda reserves the right to modify this Policy at any time. We will notify you of significant changes by posting the updated Policy on our website with a new "Last Updated" date.',
  },
];

export default function PrivacyPolicyLandingPage() {
  return (
    <div className="min-h-screen bg-[#F3F1E4] text-[#0F1729] selection:bg-gray-800 selection:text-white overflow-x-hidden">
      <Navbar />

      <main>
        <section className="w-full bg-[#F4FFFB] px-4 sm:px-6 lg:px-8 py-16 sm:py-20 md:py-24 lg:py-28">
          <div className="mx-auto max-w-[1280px] text-center">
            <h1 className="text-[clamp(2.1rem,5vw,4rem)] font-bold tracking-[-0.02em] leading-[1.08] text-[#30343B]">
              Privacy Policy
            </h1>
          </div>
        </section>

        <section className="w-full bg-[#F3F1E4] px-4 sm:px-6 lg:px-8 py-10 md:py-14 lg:py-16">
          <div className="mx-auto max-w-[1280px]">
            <h2 className="text-[clamp(2rem,3.8vw,3.25rem)] leading-[1.08] font-bold tracking-[-0.02em] text-[#111827]">
              Privacy Policy
            </h2>

            <div className="mt-6 space-y-5 text-[0.97rem] md:text-[1.02rem] leading-[1.55] text-[#111827]">
              <p>
                Welcome! This Privacy Statement (&quot;Policy&quot;) explains the online data practices, your data options,
                and the disclosure of the information you submit (&quot;Information&quot;) to CareerPanda (&quot;CareerPanda&quot;,
                &quot;we&quot;, or &quot;us&quot;) in connection with our Services. To the extent permissible by law, by visiting
                CareerPanda you agree to the processing of your information data as explained in this Policy and our
                User Agreement, herein incorporated by reference.
              </p>

              <p>
                If you need any support or have questions, you can reach out to our exceptional customer service team
                through our Contact Us page at careerpanda.com/contact-us.
              </p>
            </div>

            <div className="mt-12 space-y-10 md:space-y-12">
              {policySections.map((section) => (
                <article key={section.id} id={section.id}>
                  <h3 className="text-[clamp(1.45rem,2.6vw,2.1rem)] leading-[1.2] font-semibold text-[#069A6E]">
                    {section.title}
                  </h3>

                  <p className="mt-3 text-[0.98rem] md:text-[1.02rem] leading-[1.58] text-[#111827]">
                    {section.description}
                  </p>

                  {section.bullets && section.bullets.length > 0 ? (
                    <ul className="mt-3 list-disc pl-5 md:pl-6 space-y-2 text-[0.98rem] md:text-[1.02rem] leading-[1.58] text-[#111827]">
                      {section.bullets.map((bullet) => (
                        <li key={bullet}>{bullet}</li>
                      ))}
                    </ul>
                  ) : null}
                </article>
              ))}
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}